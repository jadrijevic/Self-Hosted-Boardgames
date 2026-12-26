// Kontakten med Home Assistant och Kiwix, prövad mot påhittade svar i stället för riktiga tjänster.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHemma, firstPhoto, MOODS } from '../server/hemma.js';

// Ett påhittat nät: svaren väljs efter adressen, och varje anrop sparas.
function fakeNet(routes) {
  const calls = [];
  const fetchImpl = async (url, init = {}) => {
    calls.push({ url, init });
    for (const [pattern, answer] of routes) {
      if (url.includes(pattern)) {
        const a = typeof answer === 'function' ? await answer(url, init) : answer;
        const body = a.body ?? '';
        return {
          ok: (a.status ?? 200) < 400,
          status: a.status ?? 200,
          url,
          headers: new Map(Object.entries(a.headers ?? {})),
          json: async () => JSON.parse(body),
          text: async () => body,
          arrayBuffer: async () => new TextEncoder().encode(body).buffer,
        };
      }
    }
    return { ok: false, status: 404, url, headers: new Map(), text: async () => '' };
  };
  return { calls, fetchImpl };
}

test('fotot väljs ur artikeln: inte flaggor, kartor, vapen eller små bilder', () => {
  const html = '<img src="./I/Flag_of_Sweden.svg.png.webp" width="220"><img src="./I/Kiruna_vapen.png" width="200">'
    + '<img src="./I/Sverigekarta-Kiruna.png.webp" width="300"><img src="./I/liten.jpg.webp" width="40">'
    + '<img src="./I/Kiruna_kyrka_2010.jpg.webp" width="250" height="180"><img src="./I/annan.jpg">';
  assert.equal(firstPhoto(html), './I/Kiruna_kyrka_2010.jpg.webp');
  assert.equal(firstPhoto('<img src="../I/Utan_bredd.JPG">'), '../I/Utan_bredd.JPG');
  assert.equal(firstPhoto('<p>ingen bild</p>'), null);
});

test('högtalarna är Music Assistants spelare som går att nå, sorterade efter namn', async () => {
  const states = [
    { entity_id: 'media_player.koket', state: 'idle', attributes: { app_id: 'music_assistant', friendly_name: 'Köket' } },
    { entity_id: 'media_player.tv', state: 'idle', attributes: { friendly_name: 'TV' } },
    { entity_id: 'media_player.borta', state: 'unavailable', attributes: { app_id: 'music_assistant', friendly_name: 'Borta' } },
    { entity_id: 'media_player.altan', state: 'playing', attributes: { app_id: 'music_assistant', friendly_name: 'Altanen' } },
    { entity_id: 'light.lampa', state: 'on', attributes: { app_id: 'music_assistant' } },
  ];
  const rooms = { 'media_player.koket': { area: 'Kök', lights: [{ id: 'light.tak', color: false }, { id: 'light.ring', color: true }] }, 'media_player.altan': { area: null, lights: [] } };
  const net = fakeNet([['/api/states', { body: JSON.stringify(states) }], ['/api/template', { body: JSON.stringify(rooms) }]]);
  const h = createHemma({ haUrl: 'http://ha:8123/', haToken: 'hemlig', fetchImpl: net.fetchImpl });
  assert.equal(h.music, true);
  assert.deepEqual(await h.speakers(), [
    { id: 'media_player.altan', name: 'Altanen', area: null, lights: [] },
    { id: 'media_player.koket', name: 'Köket', area: 'Kök', lights: rooms['media_player.koket'].lights },
  ]);
  assert.equal(net.calls[0].url, 'http://ha:8123/api/states');
  assert.equal(net.calls[0].init.headers.Authorization, 'Bearer hemlig');
  // Mallen frågar efter rummen till just de högtalare som går att nå.
  const template = JSON.parse(net.calls[1].init.body).template;
  assert.ok(template.includes('["media_player.altan","media_player.koket"]'), template.slice(0, 120));
  // Går lamporna inte att hämta finns högtalarna kvar, utan lampor.
  const broken = fakeNet([['/api/states', { body: JSON.stringify(states) }], ['/api/template', { status: 500 }]]);
  const original = console.error;
  console.error = () => {};
  try {
    const list = await createHemma({ haUrl: 'http://ha:8123', haToken: 't', fetchImpl: broken.fetchImpl }).speakers();
    assert.deepEqual(list.map((s) => [s.id, s.lights.length]), [['media_player.altan', 0], ['media_player.koket', 0]]);
  } finally {
    console.error = original;
  }
  // Utan adress eller token finns ingen musik, och inget anrop görs.
  const none = createHemma({ haUrl: 'http://ha:8123', haToken: '', fetchImpl: net.fetchImpl });
  assert.equal(none.music, false);
  assert.deepEqual(await none.speakers(), []);
  await assert.rejects(none.play('media_player.koket', { artist: 'ABBA', title: 'Dancing Queen' }));
  assert.equal(net.calls.length, 2);
});

test('konduktören och lamporna går till rätt tjänster i Home Assistant', async () => {
  const net = fakeNet([['/api/services/', { body: '[]' }]]);
  const h = createHemma({ haUrl: 'http://ha:8123', haToken: 't', tts: 'tts.piper', fetchImpl: net.fetchImpl });
  const body = (i) => JSON.parse(net.calls[i].init.body);
  const svc = (i) => net.calls[i].url.replace('http://ha:8123/api/services/', '');
  await h.say('media_player.vardagsrum', 'För 10 poäng. Här finns en gruva.');
  assert.equal(svc(0), 'tts/speak');
  assert.deepEqual(body(0), { entity_id: 'tts.piper', media_player_entity_id: 'media_player.vardagsrum', message: 'För 10 poäng. Här finns en gruva.', language: 'sv_SE', cache: true });
  await h.snapshot(['light.tak', 'light.ring']);
  assert.equal(svc(1), 'scene/create');
  assert.deepEqual(body(1), { scene_id: 'boardgames_fore', snapshot_entities: ['light.tak', 'light.ring'] });
  const lights = [{ id: 'light.tak', color: false }, { id: 'light.ring', color: true }];
  await h.mood(lights, 'skymning');
  assert.deepEqual([svc(2), body(2)], ['light/turn_on', { entity_id: ['light.tak'], brightness_pct: MOODS.skymning.brightness_pct, transition: 3 }]);
  assert.deepEqual(body(3).entity_id, ['light.ring']);
  assert.deepEqual(body(3).rgb_color, MOODS.skymning.rgb_color);
  assert.equal(body(3).brightness_pct, 40, 'färgen ska synas');
  await h.flash([lights[1]], '#E4572E');
  assert.deepEqual(body(4), { entity_id: ['light.ring'], brightness_pct: 100, rgb_color: [228, 87, 46], transition: 0 });
  await h.restore();
  assert.deepEqual([svc(5), body(5)], ['scene/turn_on', { entity_id: 'scene.boardgames_fore', transition: 2 }]);
  // Utan Home Assistant händer ingenting.
  const none = createHemma({ fetchImpl: net.fetchImpl });
  await none.say('media_player.x', 'hej');
  await none.mood(lights, 'dag');
  await none.cue(lights, 'prov');
  await none.restore();
  assert.equal(net.calls.length, 6);
});

test('låten spelas och stoppas via Home Assistant, och ett fel från Home Assistant syns', async () => {
  const net = fakeNet([
    ['play_media', (url, init) => (JSON.parse(init.body).media_id === 'Finns inte' ? { status: 500 } : { body: '[]' })],
    ['media_pause', { body: '[]' }],
  ]);
  const h = createHemma({ haUrl: 'http://ha:8123', haToken: 't', fetchImpl: net.fetchImpl });
  await h.play('media_player.koket', { artist: 'ABBA', title: 'Dancing Queen' });
  const sent = net.calls[0];
  assert.equal(sent.url, 'http://ha:8123/api/services/music_assistant/play_media');
  assert.equal(sent.init.method, 'POST');
  assert.deepEqual(JSON.parse(sent.init.body), { entity_id: 'media_player.koket', media_id: 'Dancing Queen', artist: 'ABBA', media_type: 'track', enqueue: 'replace' });
  await assert.rejects(h.play('media_player.koket', { artist: 'X', title: 'Finns inte' }), /500/);
  // Med en uppslagen inspelning spelas den, utan sökning på titel och artist.
  await h.play('media_player.koket', { artist: 'ABBA', title: 'Dancing Queen', uri: 'spotify://track/abc' });
  assert.deepEqual(JSON.parse(net.calls.at(-1).init.body), { entity_id: 'media_player.koket', media_id: 'spotify://track/abc', media_type: 'track', enqueue: 'replace' });
  // Går den uppslagna inspelningen inte att spela söks låten på titel och artist i stället.
  const before = net.calls.length;
  await h.play('media_player.koket', { artist: 'ABBA', title: 'Dancing Queen', uri: 'Finns inte' });
  assert.deepEqual(net.calls.slice(before).map((c) => JSON.parse(c.init.body).media_id), ['Finns inte', 'Dancing Queen']);
  assert.equal(JSON.parse(net.calls.at(-1).init.body).artist, 'ABBA');
  // Går inget av dem är det ett fel, och spelet visar låten som text.
  await assert.rejects(h.play('media_player.koket', { artist: 'X', title: 'Finns inte', uri: 'Finns inte' }), /500/);
  await h.stop('media_player.koket');
  assert.equal(net.calls.at(-1).url, 'http://ha:8123/api/services/media_player/media_pause');
  assert.deepEqual(JSON.parse(net.calls.at(-1).init.body), { entity_id: 'media_player.koket' });
});

// Ett Home Assistant där Spotify är upptaget tills musiken i holder stoppas.
function busyHouse(states, holder) {
  let taken = true;
  const net = fakeNet([
    ['play_media', () => (taken ? { status: 500 } : { body: '[]' })],
    ['api/states', { body: JSON.stringify(states) }],
    ['media_stop', (url, init) => { if (JSON.parse(init.body).entity_id.includes(holder)) taken = false; return { body: '[]' }; }],
  ]);
  const h = createHemma({ haUrl: 'http://ha:8123', haToken: 't', releaseMs: 0, fetchImpl: net.fetchImpl });
  const to = (service) => net.calls.filter((c) => c.url.endsWith(service)).map((c) => JSON.parse(c.init.body));
  return { h, to };
}
const mass = (id, state, extra = {}) => ({ entity_id: `media_player.${id}`, state, attributes: { app_id: 'music_assistant', media_content_id: 'spotify--abc://track/1', ...extra } });

test('den valda högtalaren går före: husets egen musik ur Spotify stoppas och låten spelas', async () => {
  const original = console.error;
  console.error = () => {};
  try {
    // Som juldagen 2026: den valda högtalaren ingår i gruppen som spelar.
    const states = [
      mass('vardagsrum', 'playing', { active_queue: 'grupp1', mass_player_type: 'player' }),
      mass('grupp', 'playing', { active_queue: 'grupp1', mass_player_type: 'group' }),
      mass('hall', 'playing', { active_queue: 'grupp1', mass_player_type: 'player' }),
      mass('kok', 'paused'),
      mass('barnrum', 'playing', { media_content_id: 'library://radio/3' }),
      { entity_id: 'media_player.tv', state: 'playing', attributes: {} },
    ];
    const song = { artist: 'Aretha Franklin', title: 'Respect', uri: 'spotify://track/abc' };
    const { h, to } = busyHouse(states, 'media_player.grupp');
    await h.play('media_player.vardagsrum', song);
    assert.deepEqual(to('media_stop'), [{ entity_id: ['media_player.grupp'] }], 'gruppen en gång, och varken radion eller tv:n');
    assert.equal(to('play_media').at(-1).media_id, 'spotify://track/abc');
    assert.equal(to('play_media').at(-1).entity_id, 'media_player.vardagsrum');

    // Är frågan redan över stoppas ingenting.
    const late = busyHouse(states, 'media_player.grupp');
    await assert.rejects(late.h.play('media_player.vardagsrum', song, () => false), /500/);
    assert.deepEqual(late.to('media_stop'), []);

    // Nekas låten av ett annat skäl får resten av huset spela vidare.
    const other = busyHouse([mass('barnrum', 'playing', { media_content_id: 'library://radio/3' })], 'ingen');
    await assert.rejects(other.h.play('media_player.vardagsrum', song), /500/);
    assert.deepEqual(other.to('media_stop'), []);

    // Hjälper det inte att stoppa är det ett fel, och spelet visar låten som text.
    const stuck = busyHouse(states, 'media_player.nagonannan');
    await assert.rejects(stuck.h.play('media_player.vardagsrum', song), /500/);
    assert.equal(stuck.to('media_stop').length, 1, 'ett försök');
  } finally {
    console.error = original;
  }
});

test('fotot hämtas ur Kiwix en gång, även när många mobiler frågar samtidigt', async () => {
  const feed = '<feed><entry><link type="text/html" href="/content/wikipedia_en_all_2026-01"/></entry>'
    + '<entry><link type="text/html" href="/content/wikipedia_sv_all_maxi_2026-07"/></entry></feed>';
  const net = fakeNet([
    ['/catalog/', { body: feed }],
    ['/content/wikipedia_sv_all_maxi_2026-07/New_York', { body: '<img src="./I/Flag_of_New_York.svg.png.webp" width="300"><img src="./I/Manhattan.jpg.webp" width="320">' }],
    ['/content/wikipedia_sv_all_maxi_2026-07/Tomt', { body: '<p>ingen bild</p>' }],
    ['/I/Manhattan.jpg.webp', { body: 'BILD', headers: { 'content-type': 'image/webp' } }],
  ]);
  const h = createHemma({ kiwixUrl: 'http://kiwix:8080/', fetchImpl: net.fetchImpl });
  assert.equal(h.pictures, true);
  const all = await Promise.all([h.photo('New York'), h.photo('New York'), h.photo('New York')]);
  for (const p of all) {
    assert.equal(p.type, 'image/webp');
    assert.equal(p.body.toString(), 'BILD');
  }
  assert.deepEqual(net.calls.map((c) => c.url), [
    'http://kiwix:8080/catalog/v2/entries?count=500',
    'http://kiwix:8080/content/wikipedia_sv_all_maxi_2026-07/New_York',
    'http://kiwix:8080/content/wikipedia_sv_all_maxi_2026-07/I/Manhattan.jpg.webp',
  ]);
  assert.equal(await h.photo('Tomt'), null);
  // Ett fel sparas inte: nästa försök görs på nytt.
  await assert.rejects(h.photo('Saknas'));
  await assert.rejects(h.photo('Saknas'));
  assert.equal(net.calls.filter((c) => c.url.endsWith('/Saknas')).length, 2);
  assert.equal(await createHemma({}).photo('New York'), null);
});
