// Ljud och lampor, pausen och skärmarna: det som är gemensamt för alla spel.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import WebSocket from 'ws';
import { startServer } from '../server/server.js';
import { apply, normalize, tick, viewFor } from '../server/room.js';
import { GAMES } from '../server/games.js';
import { createHemma, CUES, MOODS, LIGHTS_TEMPLATE } from '../server/hemma.js';
import { lampor, ljus } from '../games/ljus.js';
import { huset, husetISpel, husetAction } from '../public/huset.js';
import { setup } from './helpers.js';

const TAK = [{ id: 'light.tak', color: false }];
const RING = [{ id: 'light.ring', color: true }];
const hus = (g) => {
  g.room.speakers = [{ id: 'media_player.koket', name: 'Köket', area: 'Kök', lights: TAK }];
  g.room.rum = [{ id: 'kok', name: 'Kök', lights: TAK }, { id: 'sal', name: '<Sal>', lights: RING }];
  return g;
};

test('lamporna: värden väljer rummen, och utan val gäller högtalarens rum', () => {
  const g = hus(setup(2, 1));
  assert.equal(ljus(g.room, 'intro'), null, 'av från början');
  assert.equal(g.admin({ t: 'setLjus', on: true }), null);
  assert.equal(ljus(g.room, 'intro'), null, 'ingen högtalare och inget rum: inga lampor');
  g.admin({ t: 'setHogtalare', id: 'media_player.koket' });
  assert.deepEqual(ljus(g.room, 'intro'), { mode: 'intro', lights: TAK });
  assert.equal(g.admin({ t: 'setLjusrum', id: 'sal', on: true }), null);
  assert.deepEqual(lampor(g.room), RING);
  g.admin({ t: 'setLjusrum', id: 'kok', on: true });
  assert.deepEqual(lampor(g.room), [...TAK, ...RING]);
  g.admin({ t: 'setLjusrum', id: 'sal', on: false });
  assert.deepEqual(g.room.settings.ljusrum, ['kok']);
  assert.equal(g.admin({ t: 'setLjusrum', id: 'garage', on: true }), 'okänt rum');
  assert.equal(g.admin({ t: 'setLjusrum', id: { $: 1 }, on: true }), 'okänt rum');
  assert.equal(apply(g.room, 'tok-rod', { t: 'setLjusrum', id: 'sal', on: true }), 'bara värden får göra det');
  // Mitt i ett spel går lamporna att slå av, men inte att byta rum för.
  g.admin({ t: 'setGame', game: 'grottan' });
  g.admin({ t: 'start' });
  assert.equal(g.admin({ t: 'setLjusrum', id: 'sal', on: true }), 'rummen väljs i lobbyn');
  assert.equal(g.admin({ t: 'setLjus', on: false }), null);
  assert.equal(GAMES.grottan.effect(g.room)?.lights, undefined);
});

test('rummen ur Home Assistant: namn och lampor, i bokstavsordning', async () => {
  const calls = [];
  const svar = [{ id: 'sal', name: 'Sal', lights: RING }, { id: 'kok', name: 'Kök', lights: TAK }];
  const fetchImpl = async (url, init) => { calls.push(JSON.parse(init.body)); return { ok: true, status: 200, url, text: async () => JSON.stringify(svar) }; };
  const h = createHemma({ haUrl: 'http://ha:8123', haToken: 't', fetchImpl });
  assert.deepEqual((await h.rooms()).map((r) => r.name), ['Kök', 'Sal']);
  assert.match(calls[0].template, /areas\(\)/);
  // Surfplattans skärm och kamerans strålkastare är också lampor i Home Assistant. Ett spel får inte släcka dem.
  for (const mall of [calls[0].template, LIGHTS_TEMPLATE(['media_player.koket'])]) assert.match(mall, /not e is search\('_\(screen\|.*\(camera\|assist_satellite\)/);
  assert.deepEqual(await createHemma({}).rooms(), []);
});

test('ett ljusögonblick går steg för steg, på alla lampor', async () => {
  const calls = [];
  const fetchImpl = async (url, init) => { calls.push(JSON.parse(init.body)); return { ok: true, status: 200, url, text: async () => '[]' }; };
  const h = createHemma({ haUrl: 'http://ha:8123', haToken: 't', fetchImpl });
  await h.cue([...TAK, ...RING], 'tunnel');
  assert.deepEqual(calls.map((c) => [c.entity_id[0], c.brightness_pct]), [['light.tak', CUES.tunnel[0][0]], ['light.ring', CUES.tunnel[0][0]]]);
  assert.equal(calls[0].rgb_color, undefined, 'en lampa utan färg får ingen färg');
  assert.ok(Array.isArray(calls[1].rgb_color));
  await h.flash([...TAK, ...RING], '#00FF00');
  assert.deepEqual([calls[2].brightness_pct, calls[3].rgb_color], [100, [0, 255, 0]]);
  // Ett mörkt läge är mörkt också för lampor med färg. Annars lyser de så att färgen syns.
  await h.mood(RING, 'ras');
  assert.equal(calls[4].brightness_pct, MOODS.ras.brightness_pct);
  for (const [name, steps] of Object.entries(CUES)) {
    assert.ok(steps.reduce((ms, [, , hold]) => ms + hold, 0) <= 4500, `${name} håller lamporna för länge`);
    for (const [pct, seconds, hold] of steps) assert.ok(pct >= 1 && pct <= 100 && seconds >= 0 && hold > 0, name);
  }
});

test('alla spel: stämningarna och ljusögonblicken som spelen ber om finns', () => {
  for (const id of Object.keys(GAMES)) {
    const g = hus(setup(2, 3));
    g.admin({ t: 'setGame', game: id });
    g.admin({ t: 'setLjusrum', id: 'kok', on: true });
    assert.equal(g.admin({ t: 'start' }), null, id);
    const modes = new Set();
    for (let k = 0; k < 60 && g.room.phase === 'game'; k++) {
      const want = GAMES[id].effect?.(g.room);
      if (want?.lights) { modes.add(want.lights.mode); assert.ok(MOODS[want.lights.mode], `${id}: ${want.lights.mode}`); }
      if (want?.cue) { assert.ok(CUES[want.cue.name], `${id}: ${want.cue.name}`); assert.ok(want.cue.key); }
      g.clock.add(60_000);
      if (g.admin({ t: 'next' })) tick(g.room, g.clock.now, g.rng);
    }
    if (LYSER.includes(id)) assert.ok(modes.size >= 2, `${id} lyser likadant hela spelet: ${[...modes]}`);
  }
});
const LYSER = ['slutstation', 'latlinjen', 'grottan'];

test('pausen: klockan står still, trycken väntar och alla tider flyttas lika långt', () => {
  const g = setup(2, 1);
  g.clock.add(Date.UTC(2027, 0, 1)); // riktiga klockslag: pausen känner igen tiderna på storleken
  g.admin({ t: 'setGame', game: 'latlinjen' });
  assert.equal(g.admin({ t: 'paus', on: true }), 'inget spel pågår');
  g.admin({ t: 'start' });
  g.admin({ t: 'next' });
  const s = g.room.latlinjen;
  assert.equal(s.step, 'listen');
  const ends = s.endsAt;
  const spot = s.spot ?? 'rod';
  g.clock.add(5000);
  assert.equal(g.as('rod', { t: 'paus', on: true }), 'bara värden och storbilden kan pausa');
  assert.equal(g.admin({ t: 'paus', on: true }), null);
  assert.deepEqual(viewFor(g.room, 'tok-rod', 'player').paus, { at: g.clock.now });
  assert.equal(g.as(spot, { t: 'place', slot: 0 }), 'spelet är pausat');
  assert.equal(g.admin({ t: 'next' }), 'spelet är pausat');
  g.clock.add(10 * 60_000);
  assert.equal(g.admin({ t: 'paus', on: true }), null, 'en paus till ändrar inget');
  assert.equal(tick(g.room, g.clock.now, g.rng), false);
  assert.equal(s.step, 'listen');
  assert.equal(g.admin({ t: 'paus', on: false }), null);
  assert.equal(s.endsAt, ends + 10 * 60_000);
  assert.equal(viewFor(g.room, null, 'stage').paus, null);
  assert.equal(g.as(spot, { t: 'place', slot: 0 }), null);
  // Avslutas spelet under en paus följer pausen inte med till nästa.
  g.admin({ t: 'paus', on: true });
  g.admin({ t: 'endGame' });
  assert.equal(g.room.paus, null);
});

test('pausen: en omstart av servern behåller den, men inte i lobbyn', () => {
  const g = setup(2, 1);
  g.admin({ t: 'setGame', game: 'grottan' });
  g.admin({ t: 'start' });
  g.admin({ t: 'paus', on: true });
  const again = normalize(JSON.parse(JSON.stringify({ ...g.room, ljudskarm: 'abcdef' })));
  assert.ok(again.paus.at);
  assert.equal(again.ljudskarm, null, 'surfplattan anmäler sig på nytt');
  assert.equal(normalize({ ...JSON.parse(JSON.stringify(g.room)), phase: 'lobby' }).paus, null);
  const old = JSON.parse(JSON.stringify(g.room));
  for (const k of ['paus', 'rum', 'prov', 'ljudskarm']) delete old[k];
  delete old.settings.ljusrum;
  assert.deepEqual(normalize(old).settings.ljusrum, []);
});

test('värdsidans ruta: högtalare, röst, rum och prov, och namnen är ofarliga', () => {
  const g = hus(setup(2, 1));
  const view = () => viewFor(g.room, null, 'admin');
  let html = huset(view());
  assert.match(html, /data-do="setHogtalare" data-id=""/);
  assert.match(html, /&lt;Sal&gt;/);
  assert.doesNotMatch(html, /provaHus|setKonduktor/, 'inget att prova än');
  g.admin(husetAction({ do: 'setHogtalare', id: 'media_player.koket' }));
  g.admin(husetAction({ do: 'setLjusrum', id: 'sal', on: '1' }));
  html = huset(view());
  assert.match(html, /provaHus/);
  assert.match(html, /1 lampa dimmas/);
  assert.equal(g.room.settings.ljus, true, 'ett valt rum slår på lamporna');
  assert.deepEqual(husetAction({ do: 'provaHus' }), { t: 'provaHus' });
  assert.equal(husetAction({ do: 'start' }), null);
  // Provet släpper av sig självt.
  assert.equal(g.admin({ t: 'provaHus' }), null);
  assert.ok(view().prov);
  g.clock.add(3000);
  assert.equal(tick(g.room, g.clock.now, g.rng), false);
  g.clock.add(4000);
  assert.equal(tick(g.room, g.clock.now, g.rng), true);
  assert.equal(view().prov, null);
  // Utan Home Assistant sägs det rakt ut.
  assert.match(huset(viewFor(setup(2, 1).room, null, 'admin')), /Home Assistant/);
  g.admin({ t: 'setGame', game: 'grottan' });
  g.admin({ t: 'start' });
  assert.match(husetISpel(view()), /Pausa spelet[\s\S]*Lamporna: på/);
  g.admin({ t: 'paus', on: true });
  assert.match(husetISpel(view()), /Fortsätt spelet/);
});

// En liten klient som sparar det senaste läget.
function skarm(port, hello) {
  const ws = new WebSocket(`ws://127.0.0.1:${port}/ws`);
  const c = { ws, state: null, errors: [], send: (m) => ws.send(JSON.stringify(m)), close: () => new Promise((r) => { ws.on('close', r); ws.close(); }) };
  ws.on('open', () => c.send({ t: 'hello', ...hello }));
  ws.on('message', (raw) => { const m = JSON.parse(raw); if (m.t === 'state') c.state = m.state; if (m.t === 'error') c.errors.push(m.error); });
  return c;
}
async function until(what, ok, ms = 3000) {
  const end = Date.now() + ms;
  while (!ok()) {
    if (Date.now() > end) assert.fail(`hände aldrig: ${what}`);
    await new Promise((r) => setTimeout(r, 10));
  }
}

test('en surfplatta i taget låter, storbilden får pausa, och provet når huset', async () => {
  const lamps = [];
  const said = [];
  const hemma = {
    music: true,
    pictures: false,
    speakers: async () => [{ id: 'media_player.koket', name: 'Köket', area: 'Kök', lights: TAK }],
    rooms: async () => [{ id: 'sal', name: 'Sal', lights: RING }],
    say: async (player, text) => { said.push(text); },
    snapshot: async (ids) => { lamps.push(`bild:${ids.join(',')}`); },
    restore: async () => { lamps.push('tillbaka'); },
    mood: async (lights, mode) => { lamps.push(mode); },
    cue: async (lights, name) => { lamps.push(`cue:${name}`); },
    flash: async () => {}, play: async () => {}, stop: async () => {}, photo: async () => null,
  };
  const app = await startServer({ port: 0, dataDir: mkdtempSync(path.join(tmpdir(), 'boardgames-')), adminPin: '4321', hemma });
  try {
    const host = skarm(app.port, { kind: 'admin', pin: '4321' });
    await until('rummen kommer', () => host.state?.rum?.length);
    const a = skarm(app.port, { kind: 'stage', skarm: 'plattaa' });
    const b = skarm(app.port, { kind: 'stage', skarm: 'plattab' });
    const c = skarm(app.port, { kind: 'stage' });
    await until('skärmarna är med', () => a.state && b.state && c.state);
    assert.deepEqual(a.state.ljud, { jag: false, finns: false });
    assert.equal(host.state.ljud, undefined);
    a.send({ t: 'ljudskarm', on: true });
    await until('a låter', () => a.state.ljud.jag && b.state.ljud.finns && !b.state.ljud.jag);
    b.send({ t: 'ljudskarm', on: true });
    await until('ljudet flyttas till b', () => b.state.ljud.jag && !a.state.ljud.jag);
    a.send({ t: 'ljudskarm', on: false });
    c.send({ t: 'ljudskarm', on: true });
    await until('en skärm utan nummer får ett fel', () => c.errors.includes('okänd skärm'));
    assert.equal(b.state.ljud.jag, true, 'a stänger inte av b:s ljud');
    // Plattan med ljudet laddas om: ljudet är ledigt en stund och kommer tillbaka till den.
    await b.close();
    await until('ljudet är ledigt', () => !a.state.ljud.finns);
    const b2 = skarm(app.port, { kind: 'stage', skarm: 'plattab', ljud: true });
    await until('b får tillbaka ljudet', () => b2.state?.ljud.jag);
    // Provet: rösten och lamporna, och tillbaka.
    host.send({ t: 'setHogtalare', id: 'media_player.koket' });
    host.send({ t: 'setLjusrum', id: 'sal', on: true });
    host.send({ t: 'provaHus' });
    await until('provet', () => said.length && lamps.includes('intro'));
    assert.deepEqual(lamps, ['bild:light.ring', 'cue:prov', 'intro']);
    // Storbilden pausar. Då lyser det upp, och ingen mobil kan göra det.
    host.send({ t: 'setGame', game: 'grottan' });
    host.send({ t: 'start' });
    await until('spelet är igång', () => a.state.phase === 'game');
    const mobil = skarm(app.port, { kind: 'player' });
    await until('mobilen är med', () => mobil.state);
    mobil.send({ t: 'paus', on: true });
    await until('mobilen nekas', () => mobil.errors.length);
    a.send({ t: 'paus', on: true });
    await until('pausat överallt', () => mobil.state.paus && host.state.paus && b2.state.paus);
    await until('ljust under pausen', () => lamps.at(-1) === 'paus');
    a.send({ t: 'next' });
    await until('storbilden får bara det den ska', () => a.errors.length);
    b2.send({ t: 'paus', on: false });
    await until('spelet går vidare', () => !mobil.state.paus && lamps.at(-1) === 'grotta');
    for (const x of [host, a, b2, c, mobil]) x.ws.close();
  } finally {
    await app.close();
  }
});
