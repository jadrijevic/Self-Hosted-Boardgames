// Grottan: alla kryper ner i samma grotta och väljer i hemlighet, djupare eller hem. Det burna hem försvinner aldrig,
// samma fara två gånger tar det som bärs, och den som är hemma vet något som de andra inte vet.
import test from 'node:test';
import assert from 'node:assert/strict';
import { CUES, MOODS } from '../server/hemma.js';
import { addDevice, apply, logEntry, normalize, tick, viewFor } from '../server/room.js';
import { AWARD_KINDS, BUST_MS, CAMP_MS, CAVES, CHOOSE_MS, COPIES, CREW, ENTER_MS, FIRST_MS, HAZARDS, LAST, LOCK_MS, LOOT, PACK, SCARE_FLOOR_MS, SCARE_GAP_MS, SCARE_MS, SHOW_MS, STATUES, TREASURES, TURN_MS, WALK_MS, effect } from '../games/grottan/game.js';
import { CAVE_LIST, DOGS, FIGURE, HAZ, HOW, list, nameOf, odds, speechLine, tell } from '../public/grottan-repliker.js';
import { SAKER } from '../public/kludd-bilder.js';
import * as V from '../public/grottan.js';
import { seeded, setup } from './helpers.js';

const S = (value) => ({ kind: 'gems', value, size: 1 });
const F = (hazard) => ({ kind: 'hazard', hazard });
const G = (value) => ({ kind: 'statue', value });
const KOK = [{ id: 'kok', name: 'Kök', lights: [{ id: 'light.kok', color: true }] }];
const plain = (html) => html.replace(/\u00AD/g, '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();

// En kväll. people: namnen i varje lag, så som de sätter sig på lagets mobil. cards: fynden i den första grottan.
// utan hundar blir lagen så stora som antalet namn, om de är minst tre.
function grotta({ teams = 2, people = {}, cards = null, seed = 4, phones = {}, lampor = false } = {}) {
  const g = setup(teams, seed);
  for (const [team, names] of Object.entries(phones)) for (const who of names) { addDevice(g.room, `tok-${who}`, `dev-${who}`); apply(g.room, `tok-${who}`, { t: 'choose', role: 'team', team }); }
  for (const [who, names] of Object.entries(people)) for (const name of names) assert.equal(g.as(who, { t: 'person', name }), null);
  if (lampor) { g.room.rum = KOK; g.admin({ t: 'setLjusrum', id: 'kok', on: true }); }
  g.admin({ t: 'setGame', game: 'grottan' });
  assert.equal(g.admin({ t: 'start' }), null);
  g.s = g.room.grottan;
  g.wait = (ms) => { g.clock.add(ms); return tick(g.room, g.clock.now, g.rng); };
  g.stage = () => viewFor(g.room, null, 'stage').grottan;
  g.host = () => viewFor(g.room, null, 'admin').grottan;
  g.phone = (who) => viewFor(g.room, `tok-${who}`, who === 'aud' ? 'audience' : 'player').grottan;
  g.id = (name) => g.s.crew.find((e) => nameOf(g.room, e) === name)?.id;
  g.name = (id) => nameOf(g.room, g.s.crew.find((e) => e.id === id));
  g.team = (id) => g.s.crew.filter((e) => e.team === id).map((e) => e.id);
  // Var och en väljer. Den som inte nämns går djupare.
  g.pick = (home = []) => {
    assert.equal(g.s.step, 'choose');
    const ids = home.map((n) => g.id(n) ?? n);
    for (const id of [...g.s.inside]) assert.equal(g.admin({ t: ids.includes(id) ? 'home' : 'deep', who: id }), null);
    g.wait(SHOW_MS + LOCK_MS);
    assert.equal(g.s.step, 'turn');
  };
  g.on = () => { g.wait(TURN_MS.gold); return g.s.step; }; // visningen är klar: nästa fynd
  if (cards) {
    assert.equal(g.admin({ t: 'lok' }), null);
    g.s.deck = cards.map((c) => ({ ...c }));
    g.wait(ENTER_MS); // första fyndet
    if (cards.length > 1) g.wait(WALK_MS); // andra fyndet, och det första valet
  }
  return g;
}
const SIX = { rod: ['Signe', 'Bo', 'Yasmin'], bla: ['Tage', 'Tyra', 'Oskar'] };

test('alla som har satt sig kryper ner, och hundar gör lagen lika stora', () => {
  const g = grotta({ people: { rod: ['Signe', 'Bo', 'Yasmin', 'Farmor Inger'], bla: ['Tage', 'Tyra'] } });
  g.admin({ t: 'lok' });
  const crew = (id) => g.s.crew.filter((e) => e.team === id);
  assert.deepEqual(crew('rod').map((e) => nameOf(g.room, e)), ['Signe', 'Bo', 'Yasmin', 'Farmor Inger']);
  assert.equal(crew('bla').length, 4);
  assert.deepEqual(crew('bla').filter((e) => e.dog).map((e) => g.name(e.id)), DOGS.slice(0, 2));
  // Hundarna styrs av var sin i laget, och av någon annan i nästa grotta.
  const keeper = (n) => { const d = crew('bla').filter((e) => e.dog)[n]; return g.room.people.find((p) => p.id === d.who).name; };
  assert.deepEqual([keeper(0), keeper(1)], ['Tage', 'Tyra']);
  while (g.s.cave === 0) g.admin({ t: 'next' });
  assert.deepEqual([keeper(0), keeper(1)], ['Tyra', 'Tage']);
  // Är någon ensam i sitt lag har den högst två hundar. Minst tre går ner i varje lag.
  const small = grotta({ people: { rod: ['Signe'], bla: ['Tage'] } });
  assert.deepEqual([small.team('rod').length, small.team('bla').length], [PACK, PACK]);
  const odd = grotta({ people: { rod: ['Signe'], bla: Array.from({ length: 7 }, (_, i) => `Gäst ${i}`) } });
  assert.deepEqual([odd.team('rod').length, odd.team('bla').length], [3, 7]);
  // En hund heter aldrig som någon i sällskapet.
  const karo = grotta({ people: { rod: ['karo'], bla: ['Tage', 'Tyra', 'Oskar'] } });
  assert.ok(!karo.s.crew.some((e) => e.dog === 'Karo'));
});

test('en mobil som ingen har satt sitt namn på får en figur, och två får aldrig samma', () => {
  const g = grotta({ teams: 6, phones: { rod: ['r2', 'r3'], bla: ['b2'] } });
  g.admin({ t: 'lok' });
  const names = g.s.crew.filter((e) => !e.dog).map((e) => nameOf(g.room, e));
  assert.equal(names.length, 9);
  assert.equal(new Set(names).size, 9);
  for (const n of names) assert.ok(FIGURE.includes(n), n);
  // Den heter samma sak hela kvällen.
  const before = Object.fromEntries(g.s.crew.filter((e) => !e.dog).map((e) => [e.id, nameOf(g.room, e)]));
  while (g.s.cave < 2) g.admin({ t: 'next' });
  for (const e of g.s.crew.filter((x) => !x.dog)) assert.equal(nameOf(g.room, e), before[e.id]);
  assert.equal(FIGURE.length, SAKER.who.length, 'ett namn för varje figur');
  assert.ok(!FIGURE.some((n) => DOGS.includes(n)));
  // Ett lag utan mobil får en grottkrypare som värden styr. Den heter som laget.
  const lone = setup(2, 1);
  apply(lone.room, 'tok-bla', { t: 'leave' });
  lone.admin({ t: 'setGame', game: 'grottan' });
  assert.equal(lone.admin({ t: 'start' }), null);
  const v = viewFor(lone.room, null, 'admin').grottan;
  assert.ok(v.crew.some((e) => e.id === 'lag:bla'));
});

test('figuren för en mobil utan namn är aldrig någon i sällskapets, så länge de räcker', () => {
  for (let seed = 1; seed <= 12; seed++) {
    const g = grotta({ seed, people: { rod: ['Signe', 'Bo', 'Yasmin', 'Astrid', 'Viggo'] }, phones: { bla: ['b2', 'b3', 'b4'] } });
    const taken = g.room.people.map((p) => p.fig);
    const own = g.s.crew.filter((e) => !e.who && !e.dog).map((e) => e.fig);
    assert.equal(own.length, 4);
    assert.equal(new Set([...taken, ...own]).size, 9, `två likadana figurer: ${taken} och ${own}`);
  }
  // Är alla figurer tagna av sällskapet får mobilen ändå en, och två mobiler får olika.
  const many = grotta({ people: { rod: Array.from({ length: 16 }, (_, i) => `Gäst ${String.fromCharCode(65 + i)}`) }, phones: { bla: ['b2'] } });
  const own = many.s.crew.filter((e) => !e.who && !e.dog).map((e) => e.fig);
  assert.equal(new Set(own).size, 2);
  assert.ok(own.every((i) => FIGURE[i]));
});

test('namnen på surfplattan: alla när de går in, och så länge de ryms där nere', () => {
  const crew = (g) => { const [, body] = V.stage(viewFor(g.room, null, 'stage'), g.clock.now).split('data-k="folk"'); return { names: [...body.split('</ol>')[0].matchAll(/<b>([^<]+)<\/b>/g)].map((m) => m[1]), body }; };
  const start = (n, cards) => grotta({ people: { rod: Array.from({ length: n }, (_, i) => `Farfar ${String.fromCharCode(65 + i)}`), bla: Array.from({ length: n }, (_, i) => `Mormor ${String.fromCharCode(65 + i)}`) }, cards });
  for (const n of [3, 5, 6, 9]) {
    const g = start(n);
    g.admin({ t: 'lok' });
    assert.equal(g.s.step, 'enter');
    assert.equal(crew(g).names.length, 2 * n, `${2 * n} går in`);
  }
  assert.equal(crew(start(6, [S(40), F('fire'), S(40)])).names.length, 12, 'tolv ryms på en rad, vartannat namn ett snäpp lägre');
  assert.equal(crew(start(9, [S(40), F('fire'), S(40)])).names.length, 0, 'arton står i två rader utan namn');
});

test('vem ljög: en i taget, och surfplattan och mobilerna går i takt', () => {
  const g = grotta({ people: SIX, cards: [S(60), F('fire'), S(40), F('rocks'), F('snake'), F('fire')] });
  g.pick(['Signe', 'Tage', 'Bo']); g.on();
  while (g.s.step !== 'camp') g.admin({ t: 'next' });
  const rows = (html) => [...html.matchAll(/data-k="sag:([^"]+)" style="([^"]+)"/g)].map((m) => [m[1], m[2]]);
  const tablet = rows(V.stage(viewFor(g.room, null, 'stage'), g.clock.now));
  assert.equal(tablet.length, 3);
  assert.equal(new Set(tablet.map(([, when]) => when)).size, 3, 'ingen visas samtidigt som en annan');
  for (const who of ['rod', 'bla', 'aud']) assert.deepEqual(rows(V.player(viewFor(g.room, `tok-${who}`, 'player'), g.clock.now)), tablet);
  // Den sista har visats i god tid innan nästa grotta.
  const last = Math.max(...tablet.map(([, when]) => Number(when.match(/--saw:(\d+)ms/)[1])));
  assert.ok(last < CAMP_MS / 2);
});

test('leken: först en skatt, sedan en fara, och guldstatyn bland de fynd som de flesta hinner till', () => {
  for (let seed = 1; seed < 40; seed++) {
    const g = grotta({ people: SIX, seed });
    for (let c = 0; c < CAVES; c++) {
      g.admin({ t: 'next' });
      assert.equal(g.s.step, 'enter');
      const d = g.s.deck;
      assert.equal(d[0].kind, 'gems');
      assert.equal(d[1].kind, 'hazard');
      assert.equal(d.filter((x) => x.kind === 'gems').length, TREASURES);
      const statue = d.findIndex((x) => x.kind === 'statue');
      if (c === 0) assert.equal(statue, -1); else assert.ok(statue >= 2 && statue <= 5, `${statue}`);
      if (c) assert.equal(d[statue].value, STATUES[c] * (c === CAVES - 1 ? LAST : 1));
      for (const h of HAZARDS) assert.equal(d.filter((x) => x.hazard === h).length, COPIES - (g.s.removed[h] ?? 0), h);
      while (g.s.step !== 'camp') g.admin({ t: 'next' });
    }
  }
  assert.ok(LOOT.every((x, i) => !i || x > LOOT[i - 1]), 'värdet stiger med djupet');
});

test('skatterna växer med antalet som kryper ner, så att var och en får något att bära', () => {
  const worth = (people) => { let sum = 0; for (let seed = 1; seed <= 60; seed++) { const g = grotta({ people, seed }); g.admin({ t: 'lok' }); sum += g.s.deck.filter((c) => c.kind === 'gems').reduce((a, c) => a + c.value, 0); } return sum / 60; };
  const many = { rod: Array.from({ length: 6 }, (_, i) => `Röd ${i}`), bla: Array.from({ length: 6 }, (_, i) => `Blå ${i}`) };
  const ratio = worth(many) / worth(SIX);
  assert.ok(Math.abs(ratio - 12 / CREW) < 0.12, `${ratio}`);
});

test('en skatt delas efter hur stor del av laget som är kvar, allt delas ut, och resten går till laget som har minst', () => {
  const g = grotta({ people: SIX, cards: [S(25), F('snake'), S(31), S(10), F('fire')] });
  assert.deepEqual(g.s.pack, { rod: 13, bla: 12 });
  // Två av tre i det röda laget går hem: de tar två tredjedelar av det laget bär.
  g.pick(['Signe', 'Bo']);
  assert.deepEqual([g.s.tent.rod, g.s.pack.rod], [9, 4]);
  assert.deepEqual([g.s.hauls[g.id('Signe')], g.s.hauls[g.id('Bo')]], [5, 4]);
  // Nästa skatt: rött har en tredjedel kvar mot hela det blå laget, alltså en del av fyra.
  assert.equal(g.on(), 'choose');
  const { got } = g.s.path.at(-1);
  assert.equal(got.rod + got.bla, 31);
  assert.deepEqual(got, { rod: 7, bla: 24 });
  g.pick(['Yasmin']);
  assert.equal(g.s.tent.rod, 9 + 4 + 7);
  g.on();
  assert.deepEqual(g.s.path.at(-1).got, { bla: 10 }, 'den som är kvar får allt');
});

test('samma fara två gånger: det som bärs försvinner, det som är hemma är kvar, och faran blir ovanligare', () => {
  const g = grotta({ people: SIX, cards: [S(40), F('snake'), S(40), F('snake'), S(9)] });
  assert.equal(tell(g.stage(), g.room).big, HAZ.snake.first);
  g.pick(['Tyra']);
  const home = g.s.tent.bla;
  assert.ok(home > 0);
  g.on();
  g.pick(['Tage']);
  assert.equal(g.on(), 'bust');
  const v = g.stage();
  assert.equal(v.bust.hazard, 'snake');
  assert.deepEqual([...v.bust.ids].map(g.name).sort(), ['Bo', 'Oskar', 'Signe', 'Yasmin']);
  assert.ok(v.bust.lost.rod > 0 && v.bust.lost.bla > 0);
  assert.deepEqual(v.pack, { rod: 0, bla: 0 });
  assert.ok(v.tent.bla > home && v.tent.rod === 0);
  assert.equal(g.s.removed.snake, 1);
  assert.equal(tell(v, g.room).big, HAZ.snake.again);
  assert.equal(g.s.stats[g.id('Tage')].close, 1, 'gick precis i tid');
  assert.equal(g.s.stats[g.id('Tyra')].close, 0);
  g.wait(BUST_MS);
  assert.equal(g.s.step, 'camp');
  g.wait(CAMP_MS);
  assert.deepEqual([g.s.step, g.s.cave], ['enter', 1]);
  assert.equal(g.s.deck.filter((c) => c.hazard === 'snake').length, COPIES - 1);
});

test('guldstatyn går bara till den som smiter hem ensam. Går flera samtidigt blir den kvar', () => {
  const g = grotta({ people: SIX, cards: [S(30), F('rocks'), G(50), S(12), S(12), F('fire')] });
  g.pick();
  assert.equal(g.on(), 'choose');
  assert.equal(g.stage().statue, true);
  assert.equal(tell(g.stage(), g.room).small, 'Den som går hem ensam får den.');
  g.pick(['Signe', 'Tage']);
  assert.equal(g.stage().left.crowd, true);
  assert.equal(g.stage().left.gold, null);
  assert.match(tell(g.stage(), g.room).small, /^Trängsel i tunneln! Statyn ligger kvar\./);
  assert.equal(g.stage().statue, true);
  g.on();
  g.pick(['Bo']);
  const v = g.stage();
  assert.deepEqual(v.left.gold, { id: g.id('Bo'), value: 50 });
  assert.equal(tell(v, g.room).big, 'Bo tar guldstatyn!');
  assert.ok(v.tent.rod >= 50);
  assert.equal(v.statue, false);
  assert.ok(g.s.hauls[g.id('Bo')] >= 50);
  g.on();
  g.pick(['Yasmin']); // statyn är tagen: nästa ensamma får bara sitt
  assert.equal(g.stage().left.gold, null);
});

test('valet är hemligt för de andra lagen, surfplattan och värden, men syns med namn i det egna laget', () => {
  const g = grotta({ people: SIX, phones: { rod: ['r2'] }, cards: [S(30), F('rocks'), S(5), S(5)] });
  assert.equal(g.as('rod', { t: 'home', who: g.id('Signe') }), null);
  const choice = (v, name) => v.crew.find((e) => e.id === g.id(name)).choice;
  assert.equal(choice(g.phone('rod'), 'Signe'), 'home');
  assert.equal(choice(g.phone('r2'), 'Signe'), 'home');
  for (const v of [g.phone('bla'), g.phone('aud'), g.stage(), g.host()]) {
    assert.equal(choice(v, 'Signe'), undefined);
    assert.equal(v.crew.find((e) => e.id === g.id('Signe')).done, true);
    assert.doesNotMatch(JSON.stringify(v), /"home"/);
  }
  // Det går att ändra sig tills valen visas.
  assert.equal(g.as('rod', { t: 'deep', who: g.id('Signe') }), null);
  assert.equal(choice(g.phone('rod'), 'Signe'), 'deep');
  // Ingen annan kan välja åt henne.
  assert.equal(g.as('bla', { t: 'home', who: g.id('Signe') }), 'du har ingen i grottan');
  assert.equal(g.as('r2', { t: 'home', who: g.id('Signe') }), 'du har ingen i grottan');
  assert.equal(g.as('aud', { t: 'home' }), 'du har ingen i grottan');
  assert.equal(g.as('rod', { t: 'home', who: 'finns inte' }), 'du har ingen i grottan');
  assert.equal(g.as('rod', { t: 'home', who: { $: 1 } }), 'du har ingen i grottan');
  assert.equal(choice(g.phone('rod'), 'Signe'), 'deep');
});

test('när alla har valt visas valen strax, och den som inte hinner går djupare', () => {
  const g = grotta({ people: SIX, cards: [S(30), F('rocks'), S(5), S(5), S(5)] });
  assert.equal(g.stage().opens, g.clock.now + SHOW_MS, 'fyndet visas innan knapparna kommer');
  assert.equal(g.stage().endsAt - g.clock.now, SHOW_MS + CHOOSE_MS[0] + FIRST_MS, 'mer tid vid kvällens första val');
  g.wait(SHOW_MS);
  for (const id of g.team('rod')) g.as('rod', { t: 'deep', who: id });
  assert.equal(g.wait(1000), false, 'väntar på det andra laget');
  for (const id of g.team('bla')) g.as('bla', { t: 'home', who: id });
  assert.equal(g.stage().endsAt, g.clock.now + LOCK_MS);
  assert.equal(g.as('bla', { t: 'deep', who: g.id('Tyra') }), null, 'och det går att ångra sig in i det sista');
  g.wait(LOCK_MS);
  assert.equal(g.s.step, 'turn');
  assert.deepEqual(g.s.left.ids.map(g.name).sort(), ['Oskar', 'Tage']);
  // Nästa val: ingen trycker. Då går alla djupare när tiden är ute.
  g.on();
  assert.equal(g.stage().endsAt - g.clock.now, SHOW_MS + CHOOSE_MS[0]);
  assert.equal(g.wait(SHOW_MS + CHOOSE_MS[0] - 1), false);
  g.wait(1);
  assert.deepEqual(g.s.left.ids, []);
  assert.equal(tell(g.stage(), g.room).big, 'Alla går djupare');
});

test('en mobil som sover följer de andra i laget, och ingen väntar på den', () => {
  const g = grotta({ people: { rod: ['Signe', 'Bo'], r2: ['Yasmin'], bla: ['Tage', 'Tyra', 'Oskar'] }, phones: { rod: ['r2'] }, cards: [S(30), F('rocks'), S(6), S(6), S(6)] });
  g.room.online = ['dev-rod', 'dev-bla'];
  assert.equal(g.stage().crew.find((e) => e.id === g.id('Yasmin')).asleep, true);
  for (const id of g.team('bla')) g.as('bla', { t: 'deep', who: id });
  g.as('rod', { t: 'home', who: g.id('Signe') });
  g.as('rod', { t: 'home', who: g.id('Bo') });
  g.wait(SHOW_MS + LOCK_MS);
  assert.equal(g.s.step, 'turn', 'ingen väntar på den som sover');
  assert.deepEqual(g.s.left.ids.map(g.name).sort(), ['Bo', 'Signe', 'Yasmin'], 'följer laget hem');
  // Är hela laget vaket nog att gå djupare följer den som sover med dit. Är den ensam kvar går den hem.
  const h = grotta({ people: { rod: ['Signe', 'Bo'], r2: ['Yasmin'], bla: ['Tage', 'Tyra', 'Oskar'] }, phones: { rod: ['r2'] }, cards: [S(30), F('rocks'), S(6), S(6), S(6)] });
  h.room.online = ['dev-rod', 'dev-bla'];
  h.as('rod', { t: 'home', who: h.id('Signe') });
  h.as('rod', { t: 'deep', who: h.id('Bo') });
  for (const id of h.team('bla')) h.as('bla', { t: 'deep', who: id });
  h.wait(SHOW_MS + LOCK_MS);
  assert.deepEqual(h.s.left.ids.map(h.name), ['Signe'], 'hälften räcker inte för att gå hem');
  h.on();
  h.as('rod', { t: 'home', who: h.id('Bo') });
  for (const id of h.team('bla')) h.as('bla', { t: 'deep', who: id });
  h.wait(SHOW_MS + LOCK_MS);
  assert.deepEqual(h.s.left.ids.map(h.name).sort(), ['Bo', 'Yasmin']);
  // Värden får hjälpa den som sover, och ser då valet.
  const w = grotta({ people: SIX, cards: [S(30), F('rocks'), S(6)] });
  w.room.online = ['dev-rod'];
  assert.equal(w.admin({ t: 'home', who: w.id('Tage') }), null);
  assert.equal(w.host().crew.find((e) => e.id === w.id('Tage')).choice, 'home');
  // Somnar den sista som alla väntar på går spelet vidare av sig självt.
  for (const id of w.team('rod')) w.as('rod', { t: 'deep', who: id });
  w.wait(SHOW_MS);
  assert.ok(w.s.endsAt - w.clock.now <= LOCK_MS);
});

test('den som gick hem såg ett av fynden längre ner, och bara den mobilen vet det tills grottan är tom', () => {
  const cards = [S(30), F('rocks'), S(11), S(22), F('fire'), F('water'), S(44)];
  const g = grotta({ people: SIX, phones: { rod: ['r2'] }, cards });
  g.pick(['Signe']);
  const me = g.id('Signe');
  const saw = g.s.saw[me];
  assert.ok(saw.n >= 3 && saw.n <= 5, 'ett av de tre efter nästa');
  assert.deepEqual(saw.card, cards[saw.n]);
  const of = (v) => v.crew.find((e) => e.id === me).saw;
  assert.equal(of(g.phone('rod')).kind, saw.card.kind);
  assert.equal(of(g.phone('rod')).gone, false);
  for (const v of [g.phone('r2'), g.phone('bla'), g.phone('aud'), g.stage(), g.host()]) assert.equal(of(v), undefined);
  assert.doesNotMatch(plain(V.stage({ ...viewFor(g.room, null, 'stage') }, g.clock.now)), /såg/);
  // När de andra har kommit dit står det att det är förbi.
  while (g.s.path.length <= saw.n) { g.on(); if (g.s.step === 'choose') g.pick(); }
  assert.equal(of(g.phone('rod')).gone, true);
  // Uppe vid tälten får alla veta. Då syns det vem som ljög.
  while (g.s.step !== 'camp') g.admin({ t: 'next' });
  for (const v of [g.phone('bla'), g.stage()]) assert.equal(of(v).kind, saw.card.kind);
  assert.match(plain(V.stage(viewFor(g.room, null, 'stage'), g.clock.now)), /Vem ljög\? Det här såg de som gick hem Signe såg/);
});

test('de som går hem samtidigt ser olika fynd, och är grottan tom ser ingen något', () => {
  const g = grotta({ people: SIX, cards: [S(30), F('rocks'), S(1), S(2), S(3), S(4), S(5)] });
  g.pick(['Signe', 'Bo', 'Tage']);
  assert.equal(new Set(['Signe', 'Bo', 'Tage'].map((n) => g.s.saw[g.id(n)].n)).size, 3);
  g.on();
  g.pick(['Yasmin', 'Tyra', 'Oskar']);
  assert.equal(g.s.saw[g.id('Yasmin')], undefined);
  assert.match(tell(g.stage(), g.room).small, /Grottan är tom\.$/);
  g.on();
  assert.equal(g.s.step, 'camp', 'när ingen är kvar är grottan slut');
});

test('den som är hemma, och publiken, skräms en gång i varje grotta. Då får de andra bråttom', () => {
  const g = grotta({ people: SIX, cards: [S(30), F('rocks'), S(6), S(6), S(6)] });
  assert.equal(g.as('rod', { t: 'scare', kind: 'ghost' }), 'bara den som är hemma kan skrämmas, en gång i varje grotta');
  g.pick(['Signe', 'Bo']);
  assert.equal(g.as('rod', { t: 'scare', kind: 'ghost' }), 'vänta tills de väljer');
  g.on();
  assert.equal(g.as('rod', { t: 'scare', kind: 'drake' }), 'okänd skrämsel');
  const ends = g.s.endsAt;
  assert.equal(g.as('rod', { t: 'scare', kind: 'ghost' }), null);
  assert.equal(g.s.endsAt, ends - SCARE_MS);
  assert.deepEqual([g.stage().scare.kind, g.name(g.stage().scare.by)], ['ghost', 'Signe']);
  assert.equal(g.as('rod', { t: 'scare', kind: 'bats' }), 'någon annan skräms just nu');
  const dark = () => (V.player(viewFor(g.room, 'tok-aud', 'audience'), g.clock.now).match(/data-do="scare"[^>]* disabled data-nyss="1"/g) ?? []).length;
  assert.equal(dark(), 3, 'knapparna är släckta så länge');
  g.wait(SCARE_GAP_MS + 100);
  assert.equal(dark(), 0);
  assert.equal(g.as('rod', { t: 'scare', kind: 'bats' }), null, 'Bo har också en skrämsel');
  g.wait(SCARE_GAP_MS);
  assert.equal(g.as('rod', { t: 'scare', kind: 'bats' }), 'bara den som är hemma kan skrämmas, en gång i varje grotta');
  assert.equal(g.as('aud', { t: 'scare', kind: 'stones' }), null, 'den som bara tittar på får också');
  assert.equal(g.phone('aud').scared, true);
  g.wait(SCARE_GAP_MS);
  assert.equal(g.as('aud', { t: 'scare', kind: 'stones' }), 'du har redan skrämts i den här grottan');
  assert.equal(g.s.stats[g.id('Signe')].scares, 1);
  // Tiden blir aldrig kortare än fem sekunder av en skrämsel.
  assert.ok(g.s.endsAt - g.clock.now >= SCARE_FLOOR_MS - SCARE_GAP_MS);
  const h = grotta({ people: SIX, cards: [S(30), F('rocks'), S(6), S(6)] });
  h.pick(['Signe']);
  h.on();
  h.wait(h.s.endsAt - h.clock.now - 6_000);
  h.as('rod', { t: 'scare', kind: 'bats' });
  assert.equal(h.s.endsAt - h.clock.now, SCARE_FLOOR_MS);
  h.wait(1_000);
  h.as('aud', { t: 'scare', kind: 'bats' });
  assert.equal(h.s.endsAt - h.clock.now, SCARE_FLOOR_MS - 1_000, 'den som kommer sent tar ingen tid alls');
});

test('surfplattans knapp går in i grottan och vidare från tälten, men aldrig mitt i', () => {
  const g = grotta({ people: SIX });
  assert.equal(g.as('rod', { t: 'lok' }), 'bara storbilden har den knappen');
  assert.equal(g.as('rod', { t: 'next' }), 'bara värden går vidare');
  assert.deepEqual(V.stageKey('go'), { t: 'lok' });
  assert.equal(V.stageKey('annat'), null);
  assert.equal(g.admin({ t: 'lok' }), null);
  for (let k = 0; k < 200 && g.s.step !== 'camp'; k++) { assert.equal(g.admin({ t: 'lok' }), 'inte än'); g.admin({ t: 'next' }); }
  assert.equal(g.admin({ t: 'lok' }), null);
  assert.equal(g.s.cave, 1);
  // Uppe vid tälten går spelet vidare av sig självt, så att ingen behöver trycka.
  while (g.s.step !== 'camp') g.admin({ t: 'next' });
  assert.equal(g.wait(CAMP_MS - 1), false);
  g.wait(1);
  assert.equal(g.s.cave, 2);
});

test('den som är nere i grottan kan inte byta lag, men den som är hemma kan', () => {
  const g = grotta({ people: { rod: ['Signe', 'Bo'], bla: ['Tage', 'Tyra', 'Oskar'], r2: ['Yasmin'] }, phones: { rod: ['r2'] }, cards: [S(30), F('rocks'), S(6), S(6)] });
  assert.match(g.as('r2', { t: 'choose', role: 'team', team: 'bla' }), /nere i grottan/);
  assert.equal(V.locked(viewFor(g.room, 'tok-r2', 'player')), true);
  g.pick(['Yasmin']);
  assert.equal(V.locked(viewFor(g.room, 'tok-r2', 'player')), false);
  assert.equal(g.as('r2', { t: 'choose', role: 'team', team: 'bla' }), null);
  // Den som byter mobil styr från den nya.
  const h = grotta({ people: SIX, phones: { rod: ['r2'] }, cards: [S(30), F('rocks'), S(6), S(6)] });
  const who = h.id('Signe');
  h.room.people.find((p) => p.id === who).dev = 'dev-r2';
  assert.equal(h.as('rod', { t: 'home', who }), 'du har ingen i grottan');
  assert.equal(h.as('r2', { t: 'home', who }), null);
});

// En hel kväll där alla väljer på måfå, sedd från alla skärmar i varje steg.
function evening(teams, seed, see = () => {}) {
  const people = Object.fromEntries(['rod', 'bla'].map((id) => [id, [`<b>${id}</b>`, 'Å&Ö'].map((n) => `${n}`.slice(0, 12)).map((n, i) => `${n}${i}${id[0]}`.slice(0, 12))]));
  const g = grotta({ teams, seed, people });
  const rnd = seeded(seed * 7);
  for (let k = 0; k < 600 && g.s.step !== 'end'; k++) {
    see(g);
    if (g.s.step === 'intro') { g.admin({ t: 'lok' }); continue; }
    if (g.s.step === 'choose') {
      for (const id of [...g.s.inside]) if (rnd() < 0.8) g.admin({ t: rnd() < 0.3 ? 'home' : 'deep', who: id });
      for (const who of ['rod', 'bla', 'aud']) if (rnd() < 0.4) g.as(who, { t: 'scare', kind: ['ghost', 'bats', 'stones'][Math.floor(rnd() * 3)] });
      see(g);
    }
    g.wait(Math.max(0, g.s.endsAt - g.clock.now));
  }
  assert.equal(g.s.step, 'end');
  see(g);
  return g;
}

test('en hel kväll: tältet minskar aldrig, allt räknas ihop, och ordningen är rätt', () => {
  for (let seed = 1; seed <= 25; seed++) {
    let was = null;
    const g = evening(2 + (seed % 5), seed, ({ s }) => {
      if (was) for (const [id, n] of Object.entries(s.tent)) assert.ok(n >= was[id], 'det som är hemma är säkert');
      was = { ...s.tent };
      for (const n of [...Object.values(s.tent), ...Object.values(s.pack)]) assert.ok(Number.isInteger(n) && n >= 0);
    });
    const v = g.stage();
    assert.deepEqual(v.standings.map((r) => r.score), Object.values(g.s.tent).sort((a, b) => b - a));
    // Det var och en har burit hem blir tillsammans det som ligger i tälten.
    const carried = Object.values(g.s.stats).reduce((a, x) => a + x.home, 0);
    assert.equal(carried, Object.values(g.s.tent).reduce((a, b) => a + b, 0));
  }
});

test('lika många ädelstenar: laget med det största kapet vinner, och är det också lika delar de segern', () => {
  const g = evening(3, 2);
  g.s.tent = { rod: 100, bla: 100, gron: 40 };
  g.s.best = { rod: 30, bla: 60, gron: 40 };
  assert.deepEqual(g.stage().standings.map((r) => [r.team, r.place]), [['bla', 1], ['rod', 2], ['gron', 3]]);
  g.s.best.rod = 60;
  assert.deepEqual(g.stage().standings.map((r) => r.place), [1, 1, 3]);
  assert.match(speechLine(g.stage(), g.room).text, /delar segern med 100 ädelstenar\.$/);
});

test('alla får en utmärkelse, bara goda, och den som burit hem mest blir kvällens grottkrypare', () => {
  for (let seed = 1; seed <= 12; seed++) {
    const g = evening(2 + (seed % 3), seed);
    const v = g.stage();
    assert.deepEqual(v.awards.map((a) => a.id).sort(), g.s.crew.map((e) => e.id).sort(), 'en var');
    for (const a of v.awards) {
      assert.ok(AWARD_KINDS.includes(a.kind), a.kind);
      assert.match(a.line, /^[a-zåäö]/, 'raden fortsätter efter namnet');
      assert.doesNotMatch(`${a.title} ${a.line}`, /#|undefined|NaN|[Ss]ist|sämst|förlor|minst/);
    }
    const best = Math.max(...g.s.crew.map((e) => g.s.stats[e.id].home));
    assert.equal(v.star.home, best);
  }
});

test('vyerna ritas i varje steg, för alla skärmar, utan hål och med namnen säkra', () => {
  for (const [teams, seed] of [[2, 3], [3, 5], [6, 8]]) {
    const steps = new Set();
    evening(teams, seed, (g) => {
      steps.add(g.s.step);
      const now = g.clock.now;
      const all = [
        ['surfplattan', V.stage(viewFor(g.room, null, 'stage'), now)],
        ['värden', V.admin(viewFor(g.room, null, 'admin'), now, false)],
        ...['rod', 'bla', 'aud'].map((who) => [who, V.player(viewFor(g.room, `tok-${who}`, who === 'aud' ? 'audience' : 'player'), now)]),
      ];
      for (const [where, html] of all) {
        assert.doesNotMatch(html, /undefined|NaN|\[object|null</, `${where} i ${g.s.step}`);
        assert.doesNotMatch(html, /<b>rod<\/b>/, `${where} i ${g.s.step}`);
        assert.equal((html.match(/<(section|div|ol|ul|li|p|button)\b/g) ?? []).length, (html.match(/<\/(section|div|ol|ul|li|p|button)>/g) ?? []).length, `${where} i ${g.s.step}: lika många öppna som stänga`);
      }
    });
    for (const x of ['intro', 'enter', 'walk', 'choose', 'turn', 'camp', 'end']) assert.ok(steps.has(x), `${teams} lag: ${x}`);
  }
});

test('mobilen: en rad knappar per grottkrypare, och trycket säger vem det gäller', () => {
  const g = grotta({ people: SIX, cards: [S(30), F('rocks'), S(6), S(6)] });
  const html = V.player(viewFor(g.room, 'tok-rod', 'player'), g.clock.now);
  assert.equal(html.match(/data-do="deep"/g).length, 3);
  assert.equal(html.match(/data-do="home"/g).length, 3);
  for (const n of SIX.rod) assert.ok(html.includes(n), n);
  assert.deepEqual(V.action({ do: 'home', who: g.id('Bo') }), { t: 'home', who: g.id('Bo') });
  assert.deepEqual(V.action({ do: 'scare', kind: 'bats' }), { t: 'scare', kind: 'bats' });
  assert.equal(V.action({ do: 'annat' }), null);
  // Knapparna sänder det som servern tar emot.
  for (const m of html.matchAll(/data-do="(deep|home)" data-who="([^"]+)"/g)) assert.equal(g.as('rod', V.action({ do: m[1], who: m[2] })), null);
  // Den som är hemma får knappar att skrämmas med, och den som inget har kvar får dem inte.
  g.pick(['Signe', 'Bo', 'Yasmin']);
  g.on();
  assert.equal(V.player(viewFor(g.room, 'tok-rod', 'player'), g.clock.now).match(/data-do="scare"/g).length, 3);
  for (let k = 0; k < 3; k++) { g.as('rod', { t: 'scare', kind: 'ghost' }); g.wait(SCARE_GAP_MS); }
  assert.doesNotMatch(V.player(viewFor(g.room, 'tok-rod', 'player'), g.clock.now), /data-do="scare"/);
});

test('reglerna: fyra korta rader på surfplattan och i mobilen, och risken i ord', () => {
  const g = grotta({ people: SIX });
  assert.equal(HOW.length, 4);
  for (const [, text] of HOW) assert.ok(text.length <= 40, text);
  for (const html of [V.stage(viewFor(g.room, null, 'stage'), 0), V.player(viewFor(g.room, 'tok-rod', 'player'), 0)]) for (const [, text] of HOW) assert.ok(plain(html).includes(text), text);
  assert.equal(odds(0), '');
  assert.equal(odds(0.26), '1 på 4');
  assert.equal(odds(1), '1 på 1');
  assert.equal(CAVE_LIST.length, CAVES);
});

test('rösten säger vad som hände, aldrig vem som har valt vad eller vad någon såg', () => {
  const heard = new Map();
  for (const seed of [2, 6, 9]) evening(3, seed, (g) => {
    const s = viewFor(g.room, null, 'stage');
    const line = V.speech(s.grottan, s);
    assert.ok(line.text && !/undefined|NaN|  /.test(line.text), line.text);
    if (g.s.step === 'choose') assert.doesNotMatch(line.text, /såg|har valt/);
    heard.set(g.s.step, line.text);
  });
  assert.ok(heard.size >= 7);
  // Har huset en egen röst tiger surfplattan.
  const g = grotta({ people: SIX });
  g.room.speakers = [{ id: 'media_player.koket', name: 'Köket', lights: [] }];
  g.room.phase = 'lobby';
  g.admin({ t: 'setHogtalare', id: 'media_player.koket' });
  g.room.phase = 'game';
  const s = viewFor(g.room, null, 'stage');
  assert.equal(V.speech(s.grottan, s), null);
  assert.equal(effect(g.room).say.player, 'media_player.koket');
});

test('namnen på rad: högst tre, och resten räknas', () => {
  const g = grotta({ people: { rod: ['Signe', 'Bo', 'Yasmin', 'Viggo'], bla: ['Tage'] } });
  const ids = g.team('rod');
  assert.equal(list(g.room, g.s, ids.slice(0, 1)), 'Signe');
  assert.equal(list(g.room, g.s, ids.slice(0, 3)), 'Signe, Bo och Yasmin');
  assert.equal(list(g.room, g.s, ids), 'Signe, Bo och 2 till');
});

test('lamporna: en färg per grotta, mörkare för var och en som går hem, och svart när det rasar', () => {
  const g = grotta({ people: SIX, lampor: true });
  const fx = () => effect(g.room);
  assert.equal(fx().lights.mode, 'grotta');
  g.admin({ t: 'lok' });
  g.s.deck = [S(30), F('fire'), G(50), S(6), F('fire'), S(6)];
  assert.equal(fx().lights.mode, 'droppsten1');
  g.wait(ENTER_MS);
  assert.equal(fx().cue.name, 'skatt');
  g.wait(WALK_MS);
  assert.equal(fx().flash.color, '#FF5A1A');
  g.pick();
  g.on();
  g.pick(['Signe']);
  assert.equal(fx().cue.name, 'staty');
  const bright = [MOODS[fx().lights.mode].brightness_pct];
  g.on();
  g.as('rod', { t: 'scare', kind: 'ghost' });
  assert.equal(fx().cue.name, 'skram');
  g.pick(['Bo', 'Yasmin', 'Tage', 'Tyra']);
  bright.push(MOODS[fx().lights.mode].brightness_pct);
  assert.ok(bright[1] < bright[0], bright.join());
  g.on();
  assert.deepEqual([g.s.step, fx().lights.mode, fx().cue.name], ['bust', 'ras', 'ras']);
  const modes = new Set();
  evening(4, 3, ({ room }) => { room.rum = KOK; Object.assign(room.settings, { ljus: true, ljusrum: ['kok'] }); const e = effect(room); modes.add(e.lights.mode); assert.ok(MOODS[e.lights.mode], e.lights.mode); if (e.cue) assert.ok(CUES[e.cue.name], e.cue.name); });
  for (const c of CAVE_LIST) assert.ok([...modes].some((m) => m.startsWith(c.id)), c.id);
});

test('loggen: en rad per fynd och val, utan något hemligt', () => {
  const g = grotta({ people: SIX, cards: [S(30), F('rocks'), S(6), S(6), S(6)] });
  g.as('rod', { t: 'home', who: g.id('Signe') });
  const at = logEntry(g.room);
  assert.deepEqual([at.cave, at.step, at.card.kind], [1, 'choose', 'hazard']);
  assert.doesNotMatch(JSON.stringify(at), /Signe|"home"|saw/);
  g.pick(['Signe']);
  const row = logEntry(g.room);
  assert.deepEqual([row.step, row.inside, row.left.rod.n], ['turn', { rod: 2, bla: 3 }, 1]);
});

test('ett sparat spel av den gamla sorten släpps, och ett av den nya fortsätter', () => {
  const g = grotta({ people: SIX, cards: [S(30), F('rocks'), S(6), S(6)] });
  const again = normalize(JSON.parse(JSON.stringify(g.room)));
  assert.deepEqual(again.grottan, g.room.grottan);
  assert.equal(again.phase, 'game');
  const old = normalize({ ...JSON.parse(JSON.stringify(g.room)), grottan: { step: 'choose', expedition: 1, pack: {}, tent: {} } });
  assert.equal(old.grottan, null);
  assert.equal(old.phase, 'lobby');
});
