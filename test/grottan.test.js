// Grottan: skatter delas, en fara två gånger tömmer ryggsäckarna, och det burna hem försvinner aldrig.
import test from 'node:test';
import assert from 'node:assert/strict';
import { MOODS } from '../server/hemma.js';
import { viewFor } from '../server/room.js';
import { CHOOSE_MS, TURN_MS, EXPEDITIONS, STATUES, effect } from '../games/grottan/game.js';
import * as V from '../public/grottan.js';
import { setup } from './helpers.js';

const S = (v) => ({ kind: 'skatt', value: v });
const F = (h) => ({ kind: 'fara', hazard: h });

// Startar Grottan och lägger en bestämd lek i första expeditionen.
function grotta(teams = 3, cards = null) {
  const g = setup(teams, 4);
  g.admin({ t: 'setGame', game: 'grottan' });
  assert.equal(g.admin({ t: 'start' }), null);
  assert.equal(g.room.grottan.step, 'intro');
  g.admin({ t: 'next' });
  if (cards) {
    const s = g.room.grottan;
    // Första kortet är redan vänt. Lägg om stigen och leken så att kvällen går som testet vill.
    for (const id of s.inside) s.pack[id] = 0;
    s.path = [];
    s.deck = cards.slice(1);
    s.deck.unshift(cards[0]);
    s.step = 'turn';
    g.admin({ t: 'next' });
  }
  return g;
}

test('en skatt delas lika, resten blir kvar på stigen, och de som går hem tar den', () => {
  const g = grotta(3, [S(7), S(5), F('orm'), F('orm')]);
  const s = g.room.grottan;
  // 7 delat på 3: 2 var, 1 kvar.
  assert.deepEqual([s.pack.rod, s.pack.bla, s.pack.gron, s.path[0].left], [2, 2, 2, 1]);
  g.as('rod', { t: 'home' });
  g.as('bla', { t: 'stay' });
  assert.equal(s.step, 'choose', 'väntar på det sista laget');
  g.as('gron', { t: 'stay' });
  // Röd går hem ensam: 2 i ryggsäcken och 1 från stigen.
  assert.equal(s.step, 'turn');
  assert.deepEqual([s.tent.rod, s.pack.rod, s.path[0].left], [3, 0, 0]);
  assert.deepEqual(s.left, [{ team: 'rod', got: 3, gold: 0 }]);
  g.admin({ t: 'next' }); // 5 delat på 2: 2 var till de 2 de redan bär, 1 kvar
  assert.deepEqual([s.pack.bla, s.pack.gron, s.path[1].left], [4, 4, 1]);
  g.as('bla', { t: 'stay' }); g.as('gron', { t: 'stay' });
  g.admin({ t: 'next' }); // orm första gången: inget händer
  assert.equal(s.step, 'choose');
  g.as('bla', { t: 'stay' }); g.as('gron', { t: 'stay' });
  g.admin({ t: 'next' }); // orm igen
  assert.equal(s.step, 'bust');
  assert.deepEqual([s.pack.bla, s.pack.gron, s.tent.bla, s.tent.gron, s.tent.rod], [0, 0, 0, 0, 3]);
  assert.deepEqual(s.bust.lost, { bla: 4, gron: 4 });
  assert.equal(s.removed.orm, 1, 'en orm tas bort ur leken');
  g.admin({ t: 'next' });
  assert.equal(s.step, 'camp');
  g.admin({ t: 'next' });
  assert.equal(s.expedition, 1);
  assert.equal([...s.deck, ...s.path].filter((c) => c.kind === 'fara').length, 14, 'en fara färre i nästa expedition');
  assert.equal([...s.deck, ...s.path].filter((c) => c.kind === 'staty').length, 1, 'och en guldstaty från andra expeditionen');
});

test('valen är hemliga tills alla har valt, och mobilen kan inte byta lag medan laget väljer', () => {
  const g = grotta(3, [S(9), S(4), S(4)]);
  g.as('rod', { t: 'home' });
  const other = viewFor(g.room, 'tok-bla', 'player').grottan.choices;
  assert.deepEqual(other, { rod: 'valt', bla: null, gron: null });
  assert.equal(viewFor(g.room, 'tok-rod', 'player').grottan.choices.rod, 'hem');
  assert.equal(viewFor(g.room, null, 'stage').grottan.choices.rod, 'valt');
  assert.equal(viewFor(g.room, null, 'admin').grottan.choices.rod, 'hem');
  assert.equal(g.as('rod', { t: 'choose', role: 'team', team: 'bla' }), 'medan ni väljer går det inte att byta lag');
  assert.equal(V.locked(viewFor(g.room, 'tok-rod', 'player')), true);
  // Laget kan ändra sig tills alla har valt.
  g.as('rod', { t: 'stay' });
  assert.equal(viewFor(g.room, 'tok-rod', 'player').grottan.choices.rod, 'stanna');
  assert.equal(g.as('judge', { t: 'stay' }), 'bara ett lag kan välja');
  assert.equal(g.as('aud', { t: 'next' }), 'bara värden går vidare');
});

test('tiden går ut: den som inte valt stannar, och storbilden går vidare av sig själv', async () => {
  const { tick } = await import('../server/room.js');
  const g = grotta(2, [S(4), S(6), S(2)]);
  const s = g.room.grottan;
  g.as('rod', { t: 'home' });
  assert.equal(tick(g.room, g.clock.now + CHOOSE_MS - 1), false);
  assert.equal(tick(g.room, g.clock.now + CHOOSE_MS), true);
  assert.deepEqual([s.step, s.inside], ['turn', ['bla']]);
  assert.equal(tick(g.room, g.clock.now + CHOOSE_MS + TURN_MS), true);
  assert.deepEqual([s.step, s.pack.bla], ['choose', 2 + 6]);
  // Ett lag som är hemma kan inte välja, och värden kan välja åt ett lag utan mobil.
  assert.equal(g.as('rod', { t: 'stay' }), 'laget är inte kvar i grottan');
  assert.equal(g.admin({ t: 'home', team: 'bla' }), null);
  assert.equal(s.step, 'turn');
  g.admin({ t: 'next' });
  assert.equal(s.step, 'camp', 'alla är hemma: expeditionen är slut');
});

test('en hel kväll: fyra expeditioner, det burna hem minskar aldrig, och slutet visar vinnaren utan plats', () => {
  const g = grotta(4);
  const s = g.room.grottan;
  let prev = { ...s.tent };
  for (let k = 0; k < 500 && s.step !== 'end'; k++) {
    if (s.step === 'choose') for (const id of [...s.inside]) { if (s.step === 'choose') g.as(id, { t: s.pack[id] >= 8 ? 'home' : 'stay' }); }
    else g.admin({ t: 'next' });
    for (const id of Object.keys(prev)) assert.ok(s.tent[id] >= prev[id]);
    prev = { ...s.tent };
  }
  assert.equal(s.step, 'end');
  assert.equal(s.expedition, EXPEDITIONS - 1);
  const v = viewFor(g.room, null, 'stage');
  const top = Math.max(...Object.values(s.tent));
  assert.ok(v.grottan.standings.filter((r) => r.place === 1).every((r) => r.score === top));
  const html = V.stage(v, g.clock.now);
  assert.match(html, /vinner|delar segern/);
  assert.doesNotMatch(html, /plats \d|\d\. Lag/);
  assert.equal(g.admin({ t: 'next' }), 'spelet är slut');
});

test('lika poäng avgörs av största fyndet som burits hem på en gång', () => {
  const g = grotta(2, [S(4), S(4), S(4)]);
  const s = g.room.grottan;
  s.tent = { rod: 10, bla: 10 };
  s.best = { rod: 6, bla: 9 };
  s.step = 'camp';
  s.expedition = EXPEDITIONS - 1;
  s.step = 'turn'; s.inside = [];
  g.admin({ t: 'next' });
  const rows = viewFor(g.room, null, 'stage').grottan.standings;
  assert.deepEqual(rows.map((r) => [r.team, r.place]), [['bla', 1], ['rod', 2]]);
});

test('alla vyer går att rita i varje steg, och mobilen visar knapparna bara när laget väljer', () => {
  const g = grotta(3, [S(5), F('ras'), F('ras')]);
  const seen = new Set();
  const draw = () => {
    const s = g.room.grottan;
    seen.add(s.step);
    for (const kind of ['stage', 'admin']) assert.ok((kind === 'stage' ? V.stage : V.admin)(viewFor(g.room, null, kind), g.clock.now, ''));
    const phone = V.player(viewFor(g.room, 'tok-rod', 'player'), g.clock.now);
    assert.equal(/data-do="home"/.test(phone), s.step === 'choose' && s.inside.includes('rod'), s.step);
    V.player(viewFor(g.room, 'tok-aud', 'player'), g.clock.now);
  };
  draw();
  for (let k = 0; k < 400 && g.room.grottan.step !== 'end'; k++) {
    const s = g.room.grottan;
    if (s.step === 'choose') g.as(s.inside[0], { t: 'stay' }), s.step === 'choose' && s.inside.slice(1).forEach((id) => s.step === 'choose' && g.as(id, { t: 'stay' }));
    else g.admin({ t: 'next' });
    draw();
  }
  for (const step of ['choose', 'bust', 'camp', 'end']) assert.ok(seen.has(step), step);
  const end = viewFor(g.room, null, 'stage');
  assert.match(V.speech(end.grottan, end).text, /^Grottan är tömd\. .+ (vinner|delar segern) med \d+ ädelstenar\.$/);
  // Alla lag får en utmärkelse, och ingen av dem pekar ut någon som sämst.
  assert.equal(Object.keys(end.grottan.awards).length, 3);
  for (const a of Object.values(end.grottan.awards)) assert.ok(a.text && !/sist|sämst|förlor/i.test(a.text));
});

const G = (v) => ({ kind: 'staty', value: v });

test('guldstatyn går bara till ett lag som går hem ensamt, och ligger annars kvar', () => {
  const g = grotta(3, [S(6), G(5), S(3)]);
  const s = g.room.grottan;
  for (const id of ['rod', 'bla', 'gron']) g.as(id, { t: 'stay' });
  g.admin({ t: 'next' }); // statyn vänds: inget delas ut
  assert.equal(s.step, 'choose');
  assert.deepEqual(s.pack, { rod: 2, bla: 2, gron: 2 });
  assert.equal(viewFor(g.room, null, 'stage').grottan.path[1].kind, 'staty');
  // Två går hem samtidigt: ingen får statyn.
  g.as('rod', { t: 'home' }); g.as('bla', { t: 'home' }); g.as('gron', { t: 'stay' });
  assert.deepEqual(s.left.map((l) => [l.team, l.got, l.gold]), [['rod', 2, 0], ['bla', 2, 0]]);
  assert.equal(s.path[1].taken, false);
  g.admin({ t: 'next' }); // 3 till det sista laget
  // Nu går det sista laget hem ensamt och tar statyn.
  g.as('gron', { t: 'home' });
  assert.deepEqual(s.left, [{ team: 'gron', got: 2 + 3 + 5, gold: 5 }]);
  assert.equal(s.path[1].taken, true);
  assert.equal(s.tent.gron, 10);
  assert.equal(s.stats.gron.statues, 1);
  const html = V.stage(viewFor(g.room, null, 'stage'), g.clock.now);
  assert.match(html, /smet ensamt och tar guldstatyn/);
});

test('första expeditionen har ingen guldstaty, de senare har en var', () => {
  const g = grotta(2);
  const s = g.room.grottan;
  const statues = () => [...s.path, ...s.deck].filter((c) => c.kind === 'staty').map((c) => c.value);
  assert.deepEqual(statues(), []);
  for (let e = 1; e < EXPEDITIONS; e++) {
    s.step = 'camp';
    g.admin({ t: 'next' });
    assert.equal(s.expedition, e);
    assert.deepEqual(statues(), [STATUES[e]]);
  }
});

test('storbildens knapp går in i grottan och vidare från lägret, men inte mitt i en expedition', () => {
  const g = setup(2, 4);
  g.admin({ t: 'setGame', game: 'grottan' });
  g.admin({ t: 'start' });
  const s = g.room.grottan;
  assert.deepEqual(V.stageKey(' ', viewFor(g.room, null, 'stage')), { t: 'lok' });
  assert.equal(g.admin({ t: 'lok' }), null);
  assert.equal(s.step, 'choose');
  assert.equal(V.stageKey(' ', viewFor(g.room, null, 'stage')), null);
  assert.equal(g.admin({ t: 'lok' }), 'inte än');
  s.step = 'camp';
  assert.equal(g.admin({ t: 'lok' }), null);
  assert.equal(s.expedition, 1);
});

test('risken är andelen kort i leken som är en fara som redan har synts', () => {
  const g = grotta(2, [F('orm'), S(4), F('orm'), F('eld'), S(1)]);
  const v = () => viewFor(g.room, null, 'stage').grottan;
  assert.equal(v().risk, 1 / 4); // ormen har synts, och en orm till ligger bland fyra kort
  g.as('rod', { t: 'stay' }); g.as('bla', { t: 'stay' });
  g.admin({ t: 'next' });
  assert.equal(v().risk, 1 / 3);
});

test('Hasse berättar i högtalaren, lamporna följer med, och storbilden tiger då', () => {
  const g = setup(2, 4);
  g.room.speakers = [{ id: 'media_player.koket', name: 'Köket', area: 'Kök', lights: [{ id: 'light.tak', color: false }, { id: 'light.ring', color: true }] }];
  g.admin({ t: 'setGame', game: 'grottan' });
  assert.equal(effect(g.room), null, 'ingenting i lobbyn');
  g.admin({ t: 'start' });
  assert.equal(effect(g.room), null, 'utan högtalare sköter storbilden rösten');
  const stage = () => viewFor(g.room, null, 'stage');
  assert.match(V.speech(stage().grottan, stage()).text, /^Välkomna till grottan/);
  g.room.settings.hogtalare = 'media_player.koket';
  g.room.settings.ljus = true;
  let e = effect(g.room);
  assert.equal(e.say.player, 'media_player.koket');
  assert.match(e.say.text, /^Välkomna till grottan/);
  assert.equal(e.lights.mode, 'intro');
  assert.equal(V.speech(stage().grottan, stage()), null, 'Hasse talar i högtalaren');
  g.admin({ t: 'next' });
  const s = g.room.grottan;
  // En orm, och sedan ormen igen: första gången förklarar Hasse, andra gången blixtrar lamporna till och slocknar.
  s.path = []; s.deck = [F('orm'), S(8), F('orm')]; s.step = 'turn';
  for (const id of s.inside) s.pack[id] = 0;
  g.admin({ t: 'next' });
  e = effect(g.room);
  assert.match(e.say.text, /^En orm\. Ingen fara än\. Men kommer ormen tillbaka/);
  assert.equal(e.lights.mode, 'djup1');
  const first = e.flash;
  assert.ok(first.color && first.color !== '#FF2A1A');
  g.as('rod', { t: 'stay' }); g.as('bla', { t: 'stay' });
  assert.match(effect(g.room).say.text, /^Alla går djupare\.$/);
  g.admin({ t: 'next' });
  assert.match(effect(g.room).say.text, /^8 ädelstenar\. 4 var\.$/);
  g.as('rod', { t: 'home' }); g.as('bla', { t: 'stay' });
  assert.match(effect(g.room).say.text, /^Lag Röd går hem med 4\.$/);
  g.admin({ t: 'next' });
  e = effect(g.room);
  assert.equal(s.step, 'bust');
  assert.match(e.say.text, /^Ormen igen! Lag Blå tappar allt de bar\.$/);
  assert.deepEqual([e.lights.mode, e.cue.name, e.flash], ['ras', 'ras', undefined]);
  assert.notEqual(e.cue.key, first.key);
  // Mörkare för varje kort, tills det är nästan svart.
  s.step = 'choose';
  const mode = (n) => { s.path = Array.from({ length: n }, () => S(1)); return effect(g.room).lights.mode; };
  assert.deepEqual([0, 1, 2, 3, 5, 9, 14].map(mode), ['grotta', 'djup1', 'djup1', 'djup2', 'djup3', 'djup5', 'djup5']);
  const pct = [0, 1, 3, 5, 7, 9].map((n) => MOODS[mode(n)].brightness_pct);
  assert.deepEqual(pct, [...pct].sort((a, b) => b - a));
  // Varje rad har en egen nyckel, så att den sägs en gång.
  g.room.settings.konduktor = false;
  assert.equal(effect(g.room).say, undefined);
});

test('ett läge som sparades före ombyggnaden går att rita och spela vidare', () => {
  const g = grotta(2, [S(4), S(2), F('ras')]);
  const s = g.room.grottan;
  for (const k of ['stats', 'cardAt', 'turnAt', 'chosenAt', 'startedAt']) delete s[k];
  for (const kind of ['stage', 'admin']) assert.ok((kind === 'stage' ? V.stage : V.admin)(viewFor(g.room, null, kind), g.clock.now, ''));
  assert.ok(V.player(viewFor(g.room, 'tok-rod', 'player'), g.clock.now));
  assert.equal(g.as('rod', { t: 'home' }), null);
  assert.equal(g.as('bla', { t: 'home' }), null);
  assert.equal(s.step, 'turn');
});
