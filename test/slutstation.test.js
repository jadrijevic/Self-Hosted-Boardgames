// Slutstation: innehållet, de uträknade ledtrådarna, barnens biljetter och spelets gång.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { setup, seeded } from './helpers.js';
import { viewFor, tick, normalize, apply as applyRoom } from '../server/room.js';
import { RESMAL } from '../games/slutstation/resmal.js';
import { BARNMAL, EGENSKAPER } from '../games/slutstation/barn.js';
import { PLACE, PLACES, LETTERS, letterOf } from '../public/slutstation-platser.js';
import * as R from '../games/slutstation/rakna.js';
import { adultLadder, kidsLadder, choose, POINTS, STATION_MS, INTRO_MS, ARRIVE_MS, RUSH_MS, ANSWER_MS, BRAKE_MS, RESUME_MS } from '../games/slutstation/game.js';
import * as V from '../public/slutstation.js';

const JULAFTON = Date.UTC(2026, 11, 24, 14, 0);
const words = (s) => s.trim().split(/\s+/).length;
// Namnet eller en form av det, i början av ett ord: "Rom" stoppar "romersk" men inte "från".
const leaks = (text, d) => {
  const names = [PLACE[d.id].name, ...PLACE[d.id].name.split(/[\s-]+/).filter((w) => w.length >= 4), ...(d.former ?? [])];
  return names.filter((n) => new RegExp(`(^|[^a-zåäö])${n.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`, 'i').test(text.toLowerCase()));
};

test('varje resmål finns i ortlistan, har en giltig tidszon och fakta på alla nivåer', () => {
  for (const d of RESMAL) {
    assert.ok(PLACE[d.id], `${d.id} saknas i ortlistan`);
    assert.doesNotThrow(() => R.clockAt(d.tz, JULAFTON), `${d.id}: tidszonen ${d.tz}`);
    for (const lv of [1, 2, 4]) assert.ok(d[lv]?.length, `${d.id} saknar fakta på nivå ${lv}`);
    assert.ok(d.sista && d.pop > 0 && d.landskap, `${d.id} saknar sista, folkmängd eller landskap`);
  }
  assert.equal(new Set(RESMAL.map((d) => d.id)).size, RESMAL.length);
  assert.equal(new Set(PLACES.map((p) => p.id)).size, PLACES.length, 'orterna har unika id');
});

test('ingen ledtråd avslöjar resmålets namn, och ingen är längre än 16 ord', () => {
  for (const d of RESMAL) {
    for (const lv of [1, 2, 4]) {
      for (const text of d[lv]) {
        assert.deepEqual(leaks(text, d), [], `${d.id}: "${text}"`);
        assert.ok(words(text) <= 16, `${d.id}: för lång: "${text}"`);
      }
    }
    assert.deepEqual(leaks(d.sista, d), [], `${d.id}: sista`);
  }
});

test('stegen har fem ledtrådar för varje resmål, olika datum och slump, utan namnet före sista', () => {
  const dates = Array.from({ length: 12 }, (_, m) => Date.UTC(2026, m, 15, 15, 0));
  for (const d of RESMAL) {
    for (const [k, now] of dates.entries()) {
      const l = adultLadder(d, now, seeded(k + 1));
      assert.equal(l.clues.length, 5);
      for (const [i, c] of l.clues.entries()) {
        assert.ok(c.text && typeof c.text === 'string', `${d.id} ledtråd ${i} saknas`);
        if (i < 4) assert.deepEqual(leaks(c.text, d), [], `${d.id} ledtråd ${i}: ${c.text}`);
      }
      assert.equal(new Set(l.clues.map((c) => c.text)).size, 5, `${d.id}: samma ledtråd två gånger`);
      // Kartcirkeln innehåller resmålet men har det inte i mitten.
      const off = R.distanceKm(l.circle, PLACE[d.id]);
      assert.ok(off < l.circle.km && off > l.circle.km * 0.2, `${d.id}: cirkeln ${off} km från mitten, radie ${l.circle.km}`);
    }
  }
});

test('de uträknade ledtrådarna stämmer för julafton 2026', () => {
  const lis = { ...PLACE.lissabon, tz: 'Europe/Lisbon', pop: 550_000 };
  assert.ok(Math.abs(R.distanceKm(R.HOME, lis) - 2759) < 15, 'Säffle–Lissabon ungefär 2 759 km');
  assert.equal(R.dayLength(R.HOME.lat, JULAFTON), 369); // 6 h 9 min
  assert.equal(R.dayLength(PLACE.kiruna.lat, JULAFTON), -1); // polarnatt
  assert.equal(R.dayLength(-80, JULAFTON), 1440); // midnattssol
  assert.equal(R.sunClue(lis, JULAFTON), 'Idag är solen uppe 9 timmar och 27 minuter här, 3 timmar och 18 minuter längre än i Säffle.');
  assert.equal(R.sunClue({ ...PLACE.kiruna }, JULAFTON), 'Idag går solen inte upp alls här.');
  assert.equal(R.sunClue({ ...PLACE.karlstad }, JULAFTON), null, 'under en halvtimmes skillnad säger inget');
  assert.equal(R.clockClue({ tz: 'Asia/Tokyo' }, JULAFTON), 'När klockan är 15.00 i Säffle är den 23.00 här.');
  assert.equal(R.clockClue({ tz: 'Europe/Oslo' }, JULAFTON), null);
  assert.equal(R.direction(R.bearing(R.HOME, PLACE.sydney)), 'sydost');
  assert.equal(R.direction(R.bearing(R.HOME, PLACE.kiruna)), 'norr');
  assert.equal(R.distanceClue(lis, 'i Portugals huvudstad'), 'Jag är 280 mil sydväst om Säffle, i Portugals huvudstad.');
  assert.equal(R.saffleClue({ pop: 14_000_000 }), 'Här bor lika många som i ungefär 1 600 Säffle.');
  assert.equal(R.saffleClue({ pop: 10_000 }), null);
  assert.deepEqual([4, 46, 190, 2759, 16_000].map((km) => R.mil(km)), [1, 5, 19, 280, 1600]);
});

test('varje bokstav i listan har orter, och varje ort har en bokstav', () => {
  for (const l of LETTERS) assert.ok(PLACES.some((p) => letterOf(p.name) === l), l);
  assert.equal(letterOf('Åmål'), 'Å');
  assert.equal(letterOf('Zürich'), 'Z');
  assert.equal(letterOf('Östersund'), 'Ö');
});

test('barnens biljetter: resmålet stryks aldrig, minst en biljett till står kvar och strykningarna är sanna', () => {
  for (const target of BARNMAL) {
    for (let k = 1; k <= 40; k++) {
      const l = kidsLadder(target, seeded(k));
      assert.equal(l.tickets.length, 6);
      assert.equal(new Set(l.tickets).size, 6);
      assert.ok(l.tickets.includes(target.id));
      assert.equal(l.clues.length, 5);
      const gone = new Set(l.clues.slice(0, 4).flatMap((c) => c.rules));
      assert.ok(!gone.has(target.id), `${target.id}: resmålet ströks`);
      assert.ok(6 - gone.size >= 2, `${target.id}: allt avgjort före sista ledtråden`);
      // Varje strykning bygger på en egenskap som biljetten säkert inte har.
      for (const c of l.clues.slice(0, 4)) {
        const key = Object.keys(EGENSKAPER).find((k2) => EGENSKAPER[k2].includes(c.text));
        if (!key) { assert.deepEqual(c.rules, []); continue; }
        for (const id of c.rules) {
          const b = BARNMAL.find((x) => x.id === id);
          assert.equal(b[key], !target[key], `${target.id}: ${id} ströks av "${c.text}"`);
        }
      }
      assert.deepEqual(new Set(l.clues[4].rules), new Set(l.tickets.filter((id) => id !== target.id)));
    }
  }
});

test('ett resmål som besökts kommer sist, de äldsta besöken först', () => {
  const pool = ['a', 'b', 'c', 'd'].map((id) => ({ id }));
  const out = choose(pool, [{ id: 'c' }, { id: 'a' }], 4, seeded(1));
  assert.deepEqual(out.slice(2), ['c', 'a']);
  assert.deepEqual(new Set(out.slice(0, 2)), new Set(['b', 'd']));
});

function game(teams = 4, seed = 2) {
  const g = setup(teams, seed);
  g.admin({ t: 'setGame', game: 'slutstation' });
  assert.equal(g.admin({ t: 'start' }), null);
  return { ...g, s: g.room.slutstation, ids: g.room.teams.map((t) => t.id) };
}
// Laget drar i nödbromsen, väljer resmål och trycker klart.
function answer(g, team, id) {
  assert.equal(g.as(team, { t: 'brake' }), null);
  assert.equal(g.as(team, { t: 'pick', id }), null);
  assert.equal(g.as(team, { t: 'klar' }), null);
}
// Värden låter tåget rulla vidare efter ett stopp.
const roll = (g) => { if (g.room.slutstation.stop) g.admin({ t: 'next' }); };

test('tåget går av sig självt: från början till slutet utan värden', () => {
  const g = game();
  const { s } = g;
  assert.equal(s.step, 'intro');
  assert.deepEqual(s.kinds, ['barn', 'vuxen', 'barn', 'vuxen', 'barn', 'vuxen']);
  let guard = 0;
  while (s.step !== 'end' && guard++ < 200) {
    g.clock.add(Math.max(INTRO_MS, STATION_MS.vuxen, ARRIVE_MS));
    tick(g.room, g.clock.now);
  }
  assert.equal(s.step, 'end');
  assert.equal(s.results.length, 6);
  assert.equal(g.room.travelled.length, 6);
  assert.deepEqual(viewFor(g.room, null, 'stage').slutstation.standings.map((r) => r.place), [1, 1, 1, 1]);
});

test('rätt svar ger stationens poäng, fel svar noll, och sista resan dubbelt', () => {
  const g = game();
  const { s, ids } = g;
  g.admin({ t: 'next' }); // barnresa
  const [a, b, c] = ids;
  const right = s.trip.id;
  const wrong = s.trip.tickets.find((id) => id !== right && !s.trip.clues[0].rules.includes(id));
  assert.equal(g.as(a, { t: 'pick', id: right }), 'dra i nödbromsen först');
  assert.equal(g.as(a, { t: 'klar' }), 'dra i nödbromsen först');
  assert.equal(g.as(a, { t: 'brake' }), null); // vid 10
  assert.equal(g.as(a, { t: 'klar' }), 'välj först vart tåget ska');
  assert.equal(g.as(a, { t: 'pick', id: wrong }), null);
  assert.equal(g.as(a, { t: 'pick', id: right }), null, 'valet går att ändra tills laget är klart');
  assert.equal(g.as(a, { t: 'klar' }), null);
  assert.equal(g.as(a, { t: 'pick', id: wrong }), 'ni har redan svarat');
  assert.equal(g.as(a, { t: 'brake' }), 'ni har redan dragit i spaken');
  answer(g, b, wrong); // bromsar under samma stopp, också vid 10
  roll(g);
  assert.equal(s.station, 0, 'tåget rullar vidare vid samma station');
  for (let i = 0; i < 5; i++) g.admin({ t: 'next' });
  // Lag c drog aldrig i nödbromsen och svarar i sista chansen, för 2 poäng. Lag d svarar inte alls.
  assert.equal(s.step, 'ride');
  assert.equal(s.stop.final, true);
  assert.equal(g.as(c, { t: 'pick', id: right }), null);
  assert.equal(g.as(c, { t: 'klar' }), null);
  g.admin({ t: 'next' });
  assert.equal(s.step, 'arrive');
  // Lag a drog först av dem som hade rätt och får en poäng extra (FIRST_BONUS).
  assert.deepEqual([s.scores[a], s.scores[b], s.scores[c], s.scores[ids[3]]], [11, 0, 2, 0]);
  const v = viewFor(g.room, null, 'stage').slutstation;
  assert.equal(v.arrived.guesses[b].right, false);
  assert.ok(v.arrived.guesses[b].km >= 0);
  assert.equal(v.arrived.guesses[ids[3]], null);
  // Till sista resan: dubbla poäng.
  g.admin({ t: 'next' });
  while (s.journey < s.journeys - 1) { while (s.step === 'ride') g.admin({ t: 'next' }); g.admin({ t: 'next' }); }
  assert.equal(viewFor(g.room, null, 'stage').slutstation.double, true);
  const before = s.scores[a];
  g.admin({ t: 'next' });
  answer(g, a, s.trip.id); // vid 8, dubbelt: 16
  while (s.step === 'ride') g.admin({ t: 'next' });
  assert.equal(s.scores[a] - before, POINTS[1] * 2 + 1, 'dubbla poäng, och en extra för att laget drog först');
});

test('ett lags val syns bara för laget självt och värden, och ledtrådar och resmål syns först när det är dags', () => {
  const g = game();
  const { s, ids } = g;
  while (s.journey < 1) g.admin({ t: 'next' }); // förbi barnresan och frågan på plats
  assert.equal(s.trip.kind, 'vuxen');
  g.as(ids[0], { t: 'brake' });
  g.as(ids[0], { t: 'pick', id: 'rom' });
  const own = viewFor(g.room, `tok-${ids[0]}`, 'player').slutstation;
  const other = viewFor(g.room, `tok-${ids[1]}`, 'player').slutstation;
  const stage = viewFor(g.room, null, 'stage').slutstation;
  const host = viewFor(g.room, null, 'admin').slutstation;
  assert.deepEqual(own.mine.locked, { station: 0, id: 'rom', done: false, auto: false });
  assert.deepEqual(other.mine, { locked: null });
  assert.equal(other.braked[ids[0]], 0, 'de andra ser vid vilken station');
  assert.deepEqual(stage.stop.teams, [ids[0]], 'och vilket lag som svarar');
  assert.ok(!JSON.stringify(other).includes('"rom"') && !JSON.stringify(stage).includes('"rom"'));
  assert.equal(host.answers[ids[0]].locked.id, 'rom');
  assert.equal(stage.trip.clues.length, 1);
  assert.ok(!JSON.stringify(stage).includes(`"${s.trip.id}"`), 'resmålet syns inte före ankomsten');
  assert.equal(stage.trip.circle, null);
  // Värdsidan visar att laget svarar, men inte vad: värden kan spela med i ett annat lag.
  assert.ok(!V.admin(viewFor(g.room, null, 'admin'), g.clock.now, '').includes('Rom'));
  roll(g);
  for (let i = 0; i < 3; i++) g.admin({ t: 'next' });
  assert.ok(viewFor(g.room, null, 'stage').slutstation.trip.circle, 'kartcirkeln vid 4 poäng');
});

test('när alla lag har svarat går tåget fram direkt', () => {
  const g = game(3);
  const { s, ids } = g;
  g.admin({ t: 'next' });
  for (const id of ids) { g.clock.add(700); answer(g, id, s.trip.tickets[0]); }
  assert.equal(s.endsAt, g.clock.now + BRAKE_MS, 'den senaste nödbromsen syns en stund först');
  g.clock.add(BRAKE_MS);
  tick(g.room, g.clock.now);
  assert.equal(s.stop, null);
  assert.equal(viewFor(g.room, null, 'stage').slutstation.rush, true);
  assert.equal(s.endsAt, g.clock.now + RUSH_MS);
  g.clock.add(RUSH_MS);
  tick(g.room, g.clock.now);
  assert.equal(s.step, 'arrive');
});

test('en struken biljett går inte att välja, och okända orter avvisas', () => {
  const g = game();
  const { s, ids } = g;
  g.admin({ t: 'next' });
  const gone = s.trip.clues[0].rules[0];
  g.as(ids[0], { t: 'brake' });
  assert.equal(g.as(ids[0], { t: 'pick', id: 'rom' }), 'okänd biljett');
  assert.equal(g.as(ids[0], { t: 'pick', id: 7 }), 'okänt resmål');
  if (gone) {
    assert.equal(g.as(ids[0], { t: 'pick', id: gone }), null, 'före strykningen går den att välja');
    roll(g);
    g.admin({ t: 'next' });
    g.as(ids[1], { t: 'brake' });
    assert.equal(g.as(ids[1], { t: 'pick', id: gone }), 'den biljetten är struken');
  }
  g.as(ids[2], { t: 'brake' });
  assert.equal(g.as(ids[2], { t: 'pick', id: s.trip.id }), null);
  assert.equal(g.as(ids[2], { t: 'pick', id: '' }), null, 'laget kan välja om');
  assert.equal(s.locked[ids[2]].id, null);
  // En vuxenresa tar bara orter ur listan.
  while (s.trip.kind !== 'vuxen') g.admin({ t: 'next' });
  g.as(ids[0], { t: 'brake' });
  assert.equal(g.as(ids[0], { t: 'pick', id: 'atlantis' }), 'okänd ort');
  assert.equal(g.as(ids[0], { t: 'pick', id: '__proto__' }), 'okänd ort');
  assert.equal(g.as(ids[0], { t: 'pick', id: 'rom' }), null);
});

test('värden kan stoppa tåget, och kan välja och bromsa åt ett lag utan mobil', () => {
  const g = game();
  const { s, ids } = g;
  g.admin({ t: 'next' });
  assert.equal(g.admin({ t: 'pause' }), null);
  g.clock.add(10 * 60_000);
  assert.equal(tick(g.room, g.clock.now), false);
  assert.equal(s.station, 0);
  g.admin({ t: 'pause' });
  assert.ok(s.endsAt > g.clock.now);
  assert.equal(g.admin({ t: 'brake', team: ids[3] }), null);
  assert.equal(g.admin({ t: 'pick', team: ids[3], id: s.trip.tickets[0] }), null);
  assert.equal(g.admin({ t: 'klar', team: ids[3] }), null);
  assert.deepEqual(s.locked[ids[3]], { id: s.trip.tickets[0], station: 0, at: g.clock.now, auto: false, done: true });
  assert.equal(g.as(ids[0], { t: 'next' }), 'bara värden går vidare');
  assert.equal(g.admin({ t: 'brake', team: 'finns-inte' }), 'bara ett lag kan dra i spaken');
  // Värdsidan har nödbromsen och svaret för ett lag utan mobil, bakom ett val av lag.
  const html = V.admin(viewFor(g.room, null, 'admin'), g.clock.now, '');
  assert.match(html, /Ett lag utan mobil/);
  assert.deepEqual(V.action({ do: 'brake', team: ids[1] }), { t: 'brake', team: ids[1] });
  assert.deepEqual(V.action({ do: 'pick', id: 'rom', team: ids[1] }), { t: 'pick', id: 'rom', team: ids[1] });
  assert.deepEqual(V.action({ do: 'klar', team: ids[1] }), { t: 'klar', team: ids[1] });
  assert.deepEqual(V.action({ do: 'pick', id: 'rom' }), { t: 'pick', id: 'rom' });
  assert.deepEqual(V.action({ do: 'klar' }), { t: 'klar' });
});

test('värden stoppar tåget mitt i ett svar: tiden för svaret står stilla, och ingen kan bromsa under tiden', () => {
  const g = game();
  const { s, ids } = g;
  g.admin({ t: 'next' });
  g.as(ids[0], { t: 'brake' });
  g.clock.add(5000);
  g.admin({ t: 'pause' });
  assert.equal(g.as(ids[1], { t: 'brake' }), 'tåget är stoppat av värden');
  g.clock.add(10 * 60_000);
  assert.equal(tick(g.room, g.clock.now), false);
  assert.equal(s.locked[ids[0]].done, false, 'laget har kvar sin tid');
  // Laget kan välja och bli klart medan tåget står. Då rullar det så snart värden släpper det.
  assert.equal(g.as(ids[0], { t: 'pick', id: s.trip.id }), null);
  g.admin({ t: 'pause' });
  assert.equal(s.endsAt, g.clock.now + ANSWER_MS - 5000);
  assert.equal(s.stop.until, s.endsAt);
  g.admin({ t: 'pause' });
  assert.equal(g.as(ids[0], { t: 'klar' }), null);
  assert.equal(s.endsAt, null, 'klockan står fortfarande');
  g.admin({ t: 'pause' });
  assert.equal(s.endsAt, g.clock.now, 'alla som bromsade har svarat');
  tick(g.room, g.clock.now);
  assert.equal(s.stop, null);
  assert.equal(s.step, 'ride');
});

test('nödbromsen stoppar tåget: stationens klocka står stilla medan laget svarar och fortsätter där den var', () => {
  const g = game();
  const { s, ids } = g;
  g.admin({ t: 'next' });
  const full = STATION_MS[s.trip.kind];
  g.clock.add(8000);
  assert.equal(g.as(ids[0], { t: 'brake' }), null);
  assert.deepEqual(s.stop, { at: g.clock.now, left: full - 8000, until: g.clock.now + ANSWER_MS, final: false });
  assert.equal(s.endsAt, g.clock.now + ANSWER_MS);
  // Stationens egen tid går ut under stoppet, men ingen ny ledtråd kommer: ingen får höra mer före sitt svar.
  g.clock.add(full - 8000 + 3000);
  assert.ok(g.clock.now < s.stop.until);
  assert.equal(tick(g.room, g.clock.now), false);
  assert.equal(s.station, 0);
  assert.equal(viewFor(g.room, null, 'stage').slutstation.trip.clues.length, 1);
  // Laget svarar. Tåget rullar vidare med lika mycket kvar av stationen som före bromsen.
  const waited = full - 8000 + 3000;
  g.as(ids[0], { t: 'pick', id: s.trip.id });
  g.as(ids[0], { t: 'klar' });
  assert.equal(s.endsAt, g.clock.now, 'bromsen har redan synts i tre sekunder');
  assert.equal(tick(g.room, g.clock.now), true);
  assert.equal(s.stop, null);
  assert.equal(s.stopped, waited);
  assert.equal(s.station, 0);
  assert.equal(s.endsAt, g.clock.now + full - 8000);
  const v = viewFor(g.room, null, 'stage').slutstation;
  assert.deepEqual([v.stop, v.stopped, v.resumed], [null, waited, { n: waited, early: 8000, at: g.clock.now }]);
  g.clock.add(full - 8000);
  tick(g.room, g.clock.now);
  assert.equal(s.station, 1);
  assert.equal(viewFor(g.room, null, 'stage').slutstation.resumed, null);
  // En broms i stationens sista sekund: tåget rullar ändå en stund efteråt, så att stoppet syns ta slut.
  g.clock.add(STATION_MS[s.trip.kind] - 300);
  answer(g, ids[1], s.trip.id);
  g.clock.add(BRAKE_MS);
  tick(g.room, g.clock.now);
  assert.equal(s.endsAt, g.clock.now + RESUME_MS);
});

test('ett lag som inte hinner trycka klart får sitt val, och utan val blir det inget svar', () => {
  const g = game();
  const { s, ids } = g;
  g.admin({ t: 'next' });
  const [a, b] = ids;
  g.as(a, { t: 'brake' });
  g.as(b, { t: 'brake' });
  g.as(a, { t: 'pick', id: s.trip.id }); // väljer men trycker aldrig klart
  g.clock.add(ANSWER_MS - 1);
  assert.equal(tick(g.room, g.clock.now), false);
  g.clock.add(1);
  assert.equal(tick(g.room, g.clock.now), true);
  assert.equal(s.stop, null);
  assert.deepEqual([s.locked[a].done, s.locked[a].id, s.locked[b].done, s.locked[b].id], [true, s.trip.id, true, null]);
  assert.equal(g.as(b, { t: 'pick', id: s.trip.id }), 'ni har redan svarat');
  assert.equal(g.as(b, { t: 'brake' }), 'ni har redan dragit i spaken');
  assert.match(V.player(viewFor(g.room, `tok-${b}`, 'player'), g.clock.now), /Ni hann inte svara/);
  while (s.step === 'ride') g.admin({ t: 'next' });
  const r = s.results.at(-1).guesses;
  assert.equal(r[a].points, POINTS[0] + 1);
  assert.equal(r[b], null);
  assert.match(V.stage(viewFor(g.room, null, 'stage'), g.clock.now + 60_000), /Ingen gissning/);
});

test('fler lag kan bromsa medan tåget står, för samma poäng, och tåget väntar på dem också', () => {
  const g = game();
  const { s, ids } = g;
  g.admin({ t: 'next' });
  g.admin({ t: 'next' }); // station 2, 8 poäng
  const [a, b, c] = ids;
  g.as(a, { t: 'brake' });
  g.clock.add(12_000);
  g.as(a, { t: 'pick', id: s.trip.id });
  assert.equal(g.as(b, { t: 'brake' }), null);
  assert.equal(s.locked[b].station, 1);
  assert.equal(s.stop.until, g.clock.now + ANSWER_MS, 'lag b får hela sin tid');
  g.as(a, { t: 'klar' });
  assert.equal(s.endsAt, s.stop.until, 'tåget väntar på lag b');
  g.clock.add(ANSWER_MS - 12_000);
  assert.equal(tick(g.room, g.clock.now), false, 'lag a:s tid är ute, men stoppet varar tills lag b har svarat');
  g.as(b, { t: 'pick', id: s.trip.id });
  g.as(b, { t: 'klar' });
  tick(g.room, g.clock.now);
  assert.equal(s.stop, null);
  assert.equal(s.locked[a].station, s.locked[b].station);
  // Ett lag som bromsar senare, när tåget rullar igen, stoppar det på nytt.
  g.clock.add(1000);
  assert.equal(g.as(c, { t: 'brake' }), null);
  assert.equal(s.stop.at, g.clock.now);
  assert.equal(viewFor(g.room, null, 'stage').slutstation.stopped, ANSWER_MS);
});

test('sista chansen: lag som aldrig drog i nödbromsen får svara för 2 poäng när sista stationen är slut', () => {
  const g = game();
  const { s, ids } = g;
  g.admin({ t: 'next' });
  answer(g, ids[0], s.trip.id);
  roll(g);
  for (let i = 0; i < 4; i++) g.admin({ t: 'next' });
  assert.equal(s.station, 4);
  assert.equal(s.stop, null);
  g.clock.add(STATION_MS[s.trip.kind]);
  tick(g.room, g.clock.now);
  // Tåget står vid perrongen. De tre lagen som inte har bromsat svarar samtidigt.
  assert.equal(s.step, 'ride');
  assert.deepEqual(s.stop, { at: g.clock.now, left: 0, until: g.clock.now + ANSWER_MS, final: true });
  const v = viewFor(g.room, null, 'stage').slutstation;
  assert.deepEqual(v.stop.teams, ids.slice(1));
  assert.deepEqual(v.brakes, { [ids[0]]: s.locked[ids[0]].at }, 'sista chansen är ingen nödbroms');
  assert.equal(v.braked[ids[1]], 4);
  assert.equal(g.as(ids[1], { t: 'brake' }), 'ni har redan dragit i spaken');
  for (const id of ids.slice(1)) { g.as(id, { t: 'pick', id: s.trip.id }); g.as(id, { t: 'klar' }); }
  assert.equal(s.endsAt, g.clock.now + BRAKE_MS);
  g.clock.add(BRAKE_MS);
  tick(g.room, g.clock.now);
  assert.equal(s.step, 'arrive', 'efter sista chansen är tåget framme direkt');
  assert.deepEqual(ids.map((id) => s.scores[id]), [11, 2, 2, 2]);
  // Har alla bromsat före sista stationens slut blir det ingen sista chans.
  while (s.step !== 'ride') g.admin({ t: 'next' });
  for (const id of ids) answer(g, id, 'rom');
  while (s.step === 'ride') { assert.ok(!s.stop?.final); g.admin({ t: 'next' }); }
});

test('mobilen under resan: bara nödbromsen före, listan efter, och svaret överst medan tåget väntar', () => {
  const g = game();
  const { s, ids } = g;
  const phone = (id) => V.player(viewFor(g.room, `tok-${id}`, 'player'), g.clock.now);
  g.admin({ t: 'next' });
  // Barnresa: biljetterna syns men går inte att trycka på före bromsen.
  let html = phone(ids[0]);
  assert.match(html, /data-hold="brake"/);
  assert.match(html, /Håll in nödbromsen/);
  assert.ok(!html.includes('data-do="pick"') && !html.includes('data-do="klar"'));
  g.as(ids[0], { t: 'brake' });
  html = phone(ids[0]);
  assert.ok(!html.includes('data-hold'));
  assert.equal(html.match(/data-do="pick"/g).length, 6);
  assert.match(html, /Tåget väntar på er i <b data-ends="\d+">20<\/b> s/);
  assert.match(html, /data-do="klar" disabled/);
  assert.ok(html.indexOf('ss-answer') < html.indexOf('ss-pclue'), 'svaret ligger före ledtråden');
  // De andra lagen ser vem som svarar och kan bromsa själva.
  html = phone(ids[1]);
  assert.match(html, new RegExp(`Tåget står stilla\\. Lag ${g.room.teams[0].name} svarar\\.`));
  assert.match(html, /Bromsa ni också\?/);
  assert.match(V.player(viewFor(g.room, 'tok-aud', 'player'), g.clock.now), /Tåget står stilla/);
  g.as(ids[0], { t: 'pick', id: s.trip.id });
  assert.match(phone(ids[0]), /data-do="klar">Klart, vi svarar så/);
  g.as(ids[0], { t: 'klar' });
  html = phone(ids[0]);
  assert.match(html, /Ni bromsade vid 10 poäng/);
  assert.ok(!html.includes('data-do="pick"') && !html.includes('data-hold'));
  // Storbilden: nödbromsen först, sedan raden som säger vem som svarar.
  g.as(ids[1], { t: 'brake' });
  const stage = V.stage(viewFor(g.room, null, 'stage'), g.clock.now + 4000);
  assert.match(stage, /ss-stop/);
  assert.match(stage, new RegExp(`Lag ${g.room.teams[1].name}</span> svarar`));
  assert.match(stage, /10 poäng · <em>fler som bromsar\?/);
  assert.match(stage, /ss-flag answering/);
  assert.match(stage, /ss-train held/);
  assert.match(V.stage(viewFor(g.room, null, 'stage'), g.clock.now + 100), /drog i nödbromsen!/);
  // Vuxenresa: bokstäverna kommer först efter bromsen.
  while (s.trip.kind !== 'vuxen') g.admin({ t: 'next' });
  html = phone(ids[2]);
  assert.ok(!html.includes('data-ui="letter"'));
  g.as(ids[2], { t: 'brake' });
  html = phone(ids[2]);
  assert.match(html, /data-ui="letter"/);
  g.as(ids[2], { t: 'pick', id: 'rom' });
  assert.match(phone(ids[2]), /Ni tror<\/span><b>Rom/);
  // Sista chansen säger att det är den.
  while (!s.stop?.final) g.admin({ t: 'next' });
  assert.match(phone(ids[3]), /Sista chansen: svara för 2 poäng/);
  assert.match(V.stage(viewFor(g.room, null, 'stage'), g.clock.now + 4000), /<b>Sista chansen<\/b><span class="ss-whos">\d lag svarar/);
  // Värden har stoppat tåget: spaken går inte att dra i.
  while (s.step !== 'ride' || s.stop) g.admin({ t: 'next' });
  g.admin({ t: 'pause' });
  assert.match(phone(ids[0]), /Tåget är stoppat/);
  assert.ok(!phone(ids[0]).includes('data-hold'));
});

test('ett läge sparat av förra versionen går att läsa: gamla lås gäller, och val utan broms glöms', () => {
  const g = game();
  const { s, ids } = g;
  g.admin({ t: 'next' });
  // Så såg läget ut före nödbromsen: val för sig, lås utan done, och inget stopp.
  delete s.stop;
  delete s.stopped;
  delete s.resumed;
  s.draft = { [ids[1]]: s.trip.id };
  s.locked = { [ids[0]]: { id: s.trip.id, station: 0, at: g.clock.now } };
  const room = normalize(JSON.parse(JSON.stringify(g.room)));
  const old = { ...g, room, s: room.slutstation };
  const now = g.clock.now;
  const v = viewFor(room, `tok-${ids[0]}`, 'player');
  assert.deepEqual(v.slutstation.mine.locked, { station: 0, id: s.trip.id, done: true, auto: false });
  assert.deepEqual([v.slutstation.stop, v.slutstation.stopped], [null, 0]);
  for (const tok of ids.map((id) => `tok-${id}`)) assert.ok(V.player(viewFor(room, tok, 'player'), now).length > 100);
  assert.ok(V.stage(viewFor(room, null, 'stage'), now).length > 100);
  assert.ok(V.admin(viewFor(room, null, 'admin'), now, '').length > 100);
  void old;
  // Resan går att spela klart med de nya reglerna.
  const apply2 = (who, msg) => applyRoom(room, who, msg, who == null, now, g.rng);
  assert.equal(apply2(`tok-${ids[1]}`, { t: 'brake' }), null);
  assert.equal(apply2(`tok-${ids[1]}`, { t: 'pick', id: room.slutstation.trip.id }), null);
  assert.equal(apply2(`tok-${ids[1]}`, { t: 'klar' }), null);
  while (room.slutstation.step === 'ride') apply2(null, { t: 'next' });
  assert.deepEqual(ids.map((id) => room.slutstation.scores[id]), [11, 10, 0, 0]);
});

test('fyra resor går att välja i lobbyn, och resedagboken följer med till nästa kväll', () => {
  const g = setup(4, 5);
  assert.equal(g.admin({ t: 'setResor', n: 5 }), 'antal resor måste vara 4 eller 6');
  assert.equal(g.admin({ t: 'setResor', n: 4 }), null);
  g.admin({ t: 'setGame', game: 'slutstation' });
  g.admin({ t: 'start' });
  const s = g.room.slutstation;
  assert.equal(s.journeys, 4);
  for (let i = 0; i < 200 && s.step !== 'end'; i++) g.admin({ t: 'next' });
  const first = g.room.travelled.map((t) => t.id);
  const saved = normalize(JSON.parse(JSON.stringify(g.room)));
  assert.deepEqual(saved.travelled.map((t) => t.id), first);
  saved.phase = 'lobby';
  saved.slutstation = null;
  const g2 = { ...g, room: saved };
  g2.admin = (msg) => g.admin.call(null, msg);
  // En ny kväll väljer resmål som inte har besökts.
  const plan = choose(RESMAL, saved.travelled, 2, seeded(3));
  assert.ok(plan.every((id) => !first.includes(id)));
});

test('vyerna går att rita i varje steg för lag, publik, konduktör och värd', () => {
  const g = game(6, 9);
  const { s } = g;
  const draw = () => {
    for (const tok of ['tok-rod', 'tok-aud', 'tok-judge']) assert.ok(V.player(viewFor(g.room, tok, 'player'), g.clock.now).length > 100);
    assert.ok(V.stage(viewFor(g.room, null, 'stage'), g.clock.now).includes('ss'));
    assert.ok(V.admin(viewFor(g.room, null, 'admin'), g.clock.now, '').length > 100);
    assert.ok(V.speech(viewFor(g.room, null, 'stage').slutstation).text);
  };
  draw();
  const ids = g.room.teams.map((t) => t.id);
  for (let i = 0; i < 200 && s.step !== 'end'; i++) {
    g.admin({ t: 'next' });
    draw();
    // Under resan drar ett lag i taget i nödbromsen, väljer och blir klart, och allt ritas i varje läge.
    if (s.step !== 'ride' || s.stop) continue;
    const id = ids.find((x) => !s.locked[x]);
    if (!id) continue;
    g.as(id, { t: 'brake' });
    draw();
    g.as(id, { t: 'pick', id: s.trip.kind === 'barn' ? s.trip.tickets[0] : 'rom' });
    draw();
    if (i % 2) { g.as(id, { t: 'klar' }); draw(); }
  }
  assert.equal(s.step, 'end');
});

import { platsQuestion, PLATS_MS, SVAR_MS, PLATS_POINTS } from '../games/slutstation/game.js';
import { AR, PEKA, MELODIER, parseNotes } from '../games/slutstation/platsfragor.js';

test('frågorna på plats: årtal, orter och melodier som går att spela', () => {
  for (const a of AR) assert.ok(Number.isInteger(a.year) && a.year > 1000 && a.year <= 2026, a.text);
  for (const id of PEKA) assert.ok(PLACE[id], id);
  for (const m of MELODIER) {
    const notes = parseNotes(m.notes);
    const secs = (notes.reduce((t, n) => t + n.beats, 0) * 60) / m.tempo;
    assert.ok(secs > 5 && secs < 25, `${m.id}: ${secs} s`);
    assert.ok(notes.every((n) => n.hz === null || (n.hz > 150 && n.hz < 1200)), `${m.id}: en ton utanför rösten`);
  }
  assert.throws(() => parseNotes('H4'));
});

function toPlats(g) {
  const { s } = g;
  if (s.step === 'intro') g.admin({ t: 'next' });
  while (s.step === 'ride') g.admin({ t: 'next' });
  g.admin({ t: 'next' }); // framme → på plats
  assert.equal(s.step, 'plats');
}

test('på plats: närmast får poängen, lika delar, och svaren syns först när tiden är slut', () => {
  const g = game();
  const { s, ids } = g;
  toPlats(g);
  assert.equal(s.q.kind, 'karta');
  const { lat, lon } = s.q.answer;
  assert.equal(g.as(ids[0], { t: 'klar' }), 'svara först');
  g.as(ids[0], { t: 'svar', lat: lat + 1, lon });
  g.as(ids[1], { t: 'svar', lat: lat - 1, lon });
  g.as(ids[2], { t: 'svar', lat: lat + 5, lon });
  g.as(ids[0], { t: 'klar' });
  assert.equal(g.as(ids[0], { t: 'svar', lat, lon }), 'ni har redan svarat');
  const other = viewFor(g.room, `tok-${ids[1]}`, 'player').slutstation;
  const stage = viewFor(g.room, null, 'stage').slutstation;
  assert.deepEqual(Object.keys(other.svar), [ids[1]], 'laget ser bara sitt eget svar');
  assert.deepEqual(stage.svar, {});
  assert.equal(stage.q.answer, null);
  assert.equal(stage.done[ids[0]], true);
  const before = { ...s.scores };
  g.clock.add(PLATS_MS.karta);
  tick(g.room, g.clock.now);
  assert.equal(s.step, 'platssvar');
  // En grad nord och en grad syd är nästan lika långt: båda får poäng om avstånden blir lika.
  const won = s.q.result.won;
  assert.ok(won.includes(ids[0]) || won.includes(ids[1]));
  assert.ok(!won.includes(ids[2]) && !won.includes(ids[3]));
  for (const id of won) assert.equal(s.scores[id] - before[id], PLATS_POINTS);
  assert.ok(viewFor(g.room, null, 'stage').slutstation.q.answer.name);
  g.clock.add(SVAR_MS);
  tick(g.room, g.clock.now);
  assert.equal(s.step, 'ride');
  assert.equal(s.journey, 1);
});

test('på plats: årsfrågan, melodin, ogiltiga svar och att frågan kan slås av', () => {
  const g = game();
  const { s, ids } = g;
  toPlats(g);
  g.admin({ t: 'next' });
  g.admin({ t: 'next' }); // nästa resa
  toPlats(g);
  assert.equal(s.q.kind, 'ar');
  assert.equal(g.as(ids[0], { t: 'svar', year: 1969.5 }), 'ogiltigt år');
  assert.equal(g.as(ids[0], { t: 'svar', lat: 1, lon: 1 }), 'ogiltigt år');
  g.as(ids[0], { t: 'svar', year: s.q.answer.year });
  g.as(ids[1], { t: 'svar', year: s.q.answer.year + 3 });
  for (const id of ids) { g.as(id, { t: 'svar', year: 1900 }); g.as(id, { t: 'klar' }); }
  g.clock.add(RUSH_MS);
  tick(g.room, g.clock.now);
  assert.equal(s.step, 'platssvar', 'alla klara: svaren visas direkt');
  g.admin({ t: 'next' });
  toPlats(g);
  assert.equal(s.q.kind, 'melodi');
  assert.ok(viewFor(g.room, null, 'stage').slutstation.q.notes, 'storbilden får tonerna');
  assert.equal(g.as(ids[0], { t: 'svar', lat: 91, lon: 0 }), 'ogiltig plats');
  assert.equal(g.as(ids[0], { t: 'svar', lat: 'x', lon: 0 }), 'ogiltig plats');

  const h = setup(3, 4);
  h.admin({ t: 'setPlats', on: false });
  h.admin({ t: 'setGame', game: 'slutstation' });
  h.admin({ t: 'start' });
  const t = h.room.slutstation;
  h.admin({ t: 'next' });
  while (t.step === 'ride') h.admin({ t: 'next' });
  h.admin({ t: 'next' });
  assert.equal(t.step, 'ride', 'utan frågan på plats går nästa resa direkt');
});

test('kartfrågan pekar ut en annan ort i närheten, och samma fråga kommer inte två gånger', () => {
  for (let k = 1; k <= 30; k++) {
    const g = game(3, k);
    g.admin({ t: 'next' });
    const q = platsQuestion(g.s, seeded(k));
    assert.notEqual(q.key, g.s.trip.id);
    assert.ok(q.box.every(Number.isFinite));
  }
  const g = game(3, 7);
  const { s } = g;
  const keys = [];
  for (let i = 0; i < 200 && s.step !== 'end'; i++) {
    if (s.step === 'plats') keys.push(`${s.q.kind}:${s.q.key}`);
    g.admin({ t: 'next' });
  }
  assert.equal(new Set(keys).size, keys.length);
  assert.equal(keys.length, 6);
});

import { LATAR } from '../games/slutstation/platsfragor.js';
import { effect, picture, PHOTO_STATION } from '../games/slutstation/game.js';
import { apply } from '../server/room.js';

// Ett spel där värden har valt en högtalare i lobbyn.
function musikspel(seed = 2) {
  const g = setup(4, seed);
  g.room.speakers = [{ id: 'media_player.koket', name: 'Köket' }];
  g.admin({ t: 'setGame', game: 'slutstation' });
  assert.equal(g.admin({ t: 'setHogtalare', id: 'media_player.koket' }), null);
  assert.equal(g.admin({ t: 'start' }), null);
  return { ...g, s: g.room.slutstation, ids: g.room.teams.map((t) => t.id) };
}

test('låtarna: år, plats och vilka frågor de passar för', () => {
  const titles = new Set();
  for (const s of LATAR) {
    assert.ok(Number.isInteger(s.year) && s.year >= 1950 && s.year <= 2026, s.title);
    assert.ok(Math.abs(s.lat) <= 90 && Math.abs(s.lon) <= 180, s.title);
    assert.ok(s.artist && s.title && s.ort, s.title);
    assert.ok((s.fragor ?? ['ar', 'karta']).every((f) => ['ar', 'karta'].includes(f)), s.title);
    assert.ok(!titles.has(s.title), `${s.title} finns två gånger`);
    titles.add(s.title);
  }
  assert.ok(LATAR.length >= 20);
});

test('högtalaren väljs av värden i lobbyn, och bara bland dem Home Assistant har', () => {
  const g = setup(4, 1);
  g.room.speakers = [{ id: 'media_player.koket', name: 'Köket' }];
  assert.equal(apply(g.room, 'tok-rod', { t: 'setHogtalare', id: 'media_player.koket' }), 'bara värden får göra det');
  assert.equal(g.admin({ t: 'setHogtalare', id: 'media_player.sovrum' }), 'okänd högtalare');
  assert.equal(g.admin({ t: 'setHogtalare', id: 42 }), 'okänd högtalare');
  assert.equal(g.admin({ t: 'setHogtalare', id: 'media_player.koket' }), null);
  assert.equal(g.room.settings.hogtalare, 'media_player.koket');
  assert.deepEqual(viewFor(g.room, null, 'admin').speakers, g.room.speakers);
  assert.equal(viewFor(g.room, 'tok-rod', 'player').speakers, undefined, 'mobilerna behöver inte högtalarlistan');
  g.admin({ t: 'setGame', game: 'slutstation' });
  g.admin({ t: 'start' });
  assert.equal(g.admin({ t: 'setHogtalare', id: '' }), 'inställningen kan bara ändras i lobbyn');
  // Ett läge från versionen före högtalarna går att läsa.
  const old = JSON.parse(JSON.stringify(g.room));
  delete old.settings.hogtalare;
  delete old.speakers;
  normalize(old);
  assert.equal(old.settings.hogtalare, '');
  assert.deepEqual(old.speakers, []);
});

test('låtfrågan: musiken spelas bara medan frågan pågår, och låten syns först i svaret', () => {
  const inputs = new Set();
  for (let seed = 1; seed <= 8; seed++) {
    const g = musikspel(seed);
    const { s, ids } = g;
    while (s.journey < 2) {
      if (s.step !== 'plats') assert.equal(effect(g.room)?.play, undefined, `ingen musik i steget ${s.step}`);
      g.admin({ t: 'next' });
    }
    while (s.step !== 'plats') g.admin({ t: 'next' });
    assert.equal(s.q.kind, 'musik');
    inputs.add(s.q.input);
    const want = effect(g.room);
    assert.deepEqual(want.play, { player: 'media_player.koket', artist: s.q.track.artist, title: s.q.track.title, journey: 2 });
    assert.equal(want.say, undefined, 'konduktören tiger medan låten spelas');
    const stage = viewFor(g.room, null, 'stage').slutstation;
    assert.ok(!JSON.stringify(stage).includes(s.q.track.title), 'låtens namn syns inte under frågan');
    assert.equal(stage.q.answer, null);
    if (s.q.input === 'year') g.as(ids[0], { t: 'svar', year: s.q.answer.year + 2 });
    else g.as(ids[0], { t: 'svar', lat: s.q.answer.lat, lon: s.q.answer.lon });
    g.admin({ t: 'next' });
    assert.equal(s.step, 'platssvar');
    assert.equal(effect(g.room)?.play, undefined, 'musiken slutar när svaren visas');
    assert.equal(viewFor(g.room, null, 'stage').slutstation.q.answer.title, s.q.track.title);
    assert.equal(s.scores[ids[0]] >= PLATS_POINTS, true);
  }
  assert.deepEqual([...inputs].sort(), ['map', 'year'], 'både årtal och karta förekommer');
});

test('hörs inte låten blir frågan en melodi, med full tid och utan gamla svar', () => {
  const g = musikspel(3);
  const { s, ids } = g;
  while (!(s.step === 'plats' && s.journey === 2)) g.admin({ t: 'next' });
  assert.equal(s.q.kind, 'musik');
  if (s.q.input === 'year') g.as(ids[0], { t: 'svar', year: 1990 });
  else g.as(ids[0], { t: 'svar', lat: 10, lon: 10 });
  g.clock.add(20_000);
  assert.equal(g.as(ids[0], { t: 'ljud', ok: false }), 'bara servern säger det');
  assert.equal(g.admin({ t: 'ljud', ok: true }), null);
  assert.equal(s.q.kind, 'musik', 'ok: true ändrar inget');
  assert.equal(g.admin({ t: 'ljud', ok: false }), null);
  assert.equal(s.q.kind, 'melodi');
  assert.equal(s.q.input, 'map');
  assert.deepEqual(s.answers, {});
  assert.equal(s.endsAt, g.clock.now + PLATS_MS.melodi);
  assert.equal(effect(g.room)?.play, undefined);
  assert.ok(s.usedQ.some((k) => k.startsWith('melodi:')));
  // Utan högtalare blir det melodin direkt.
  const h = game();
  while (!(h.s.step === 'plats' && h.s.journey === 2)) h.admin({ t: 'next' });
  assert.equal(h.s.q.kind, 'melodi');
  assert.equal(effect(h.room), null);
});

test('fotot ur Wikipedia: först vid 4 poäng (6 för barnen), med en ny nyckel varje resa', () => {
  for (const d of [...RESMAL, ...BARNMAL]) assert.ok(typeof d.wiki === 'string' && d.wiki.length > 1, d.id);
  const g = game();
  const { s } = g;
  const keys = new Set();
  g.admin({ t: 'next' });
  for (let j = 0; j < 2; j++) {
    const kind = s.trip.kind;
    while (s.step === 'ride') {
      const v = viewFor(g.room, null, 'stage').slutstation;
      const open = s.station >= PHOTO_STATION[kind];
      assert.equal(Boolean(picture(g.room)), open, `${kind}, station ${s.station}`);
      assert.equal(Boolean(v.photo), open);
      if (open) keys.add(v.photo);
      g.admin({ t: 'next' });
    }
    assert.ok(picture(g.room), 'framme');
    while (s.step !== 'ride') g.admin({ t: 'next' });
  }
  assert.equal(keys.size, 2, 'en nyckel per resa');
  assert.equal(PHOTO_STATION.vuxen, 3);
  assert.equal(POINTS[PHOTO_STATION.vuxen], 4);
  assert.equal(POINTS[PHOTO_STATION.barn], 6);
});

test('mobilen och storbilden ritar låtfrågan, svaren och högtalarvalet', () => {
  const g = musikspel(4);
  const { s, ids } = g;
  while (!(s.step === 'plats' && s.journey === 2)) g.admin({ t: 'next' });
  const stage = viewFor(g.room, null, 'stage');
  const phone = viewFor(g.room, `tok-${ids[0]}`, 'player');
  assert.match(V.stage(stage, g.clock.now), /Låten/);
  assert.match(V.player(phone, g.clock.now), /Låten/);
  assert.match(V.admin(viewFor(g.room, null, 'admin'), g.clock.now, false), /data-do="ljud"/);
  g.admin({ t: 'next' });
  const open = V.stage(viewFor(g.room, null, 'stage'), g.clock.now);
  assert.ok(open.includes(s.q.track.artist.replace('&', '&amp;')), 'artisten visas i svaret');
  const lobby = setup(4, 1);
  lobby.room.speakers = [{ id: 'media_player.koket', name: '<b>Köket</b>' }];
  lobby.admin({ t: 'setGame', game: 'slutstation' });
  const html = V.lobby(viewFor(lobby.room, null, 'admin'));
  assert.match(html, /data-do="setHogtalare" data-id=""/);
  assert.match(html, /&lt;b&gt;Köket/);
  assert.deepEqual(V.action({ do: 'setHogtalare', id: 'media_player.koket' }), { t: 'setHogtalare', id: 'media_player.koket' });
  assert.deepEqual(V.action({ do: 'ljud' }), { t: 'ljud', ok: false });
});

test('läget: blandat, bara vuxna eller bara barn, och barnen får inga årtal på plats', () => {
  for (const [lage, want] of [['blandat', ['barn', 'vuxen', 'barn', 'vuxen', 'barn', 'vuxen']], ['vuxen', Array(6).fill('vuxen')], ['barn', Array(6).fill('barn')]]) {
    const g = setup(4, 3);
    g.admin({ t: 'setGame', game: 'slutstation' });
    assert.equal(g.admin({ t: 'setLage', lage }), null);
    g.admin({ t: 'start' });
    const s = g.room.slutstation;
    assert.deepEqual(s.kinds, want, lage);
    assert.equal(viewFor(g.room, null, 'stage').slutstation.lage, lage);
    assert.match(V.stage(viewFor(g.room, null, 'stage'), g.clock.now), lage === 'barn' ? /Alla resor är barnresor/ : lage === 'vuxen' ? /Alla resor är vuxenresor/ : /Varannan resa/);
    // Hela kvällen igenom: varje resa har rätt sort, och barnen får bara kartan och melodin.
    const kinds = [];
    while (s.step !== 'end') {
      if (s.step === 'ride') assert.equal(s.trip.kind, want[s.journey]);
      if (s.step === 'plats') {
        kinds.push(s.q.kind);
        if (s.q.kind === 'karta' && lage === 'barn') assert.ok(BARNMAL.some((b) => b.name === s.q.answer.name));
      }
      g.admin({ t: 'next' });
    }
    if (lage === 'barn') assert.deepEqual(kinds, ['karta', 'melodi', 'karta', 'melodi', 'karta', 'melodi']);
    else assert.deepEqual(kinds, ['karta', 'ar', 'melodi', 'karta', 'ar', 'melodi']);
  }
  const g = setup(4, 1);
  assert.equal(g.admin({ t: 'setLage', lage: 'tåg' }), 'okänt läge');
  assert.equal(apply(g.room, 'tok-rod', { t: 'setLage', lage: 'barn' }), 'bara värden får göra det');
  const old = JSON.parse(JSON.stringify(g.room));
  delete old.settings.lage;
  assert.equal(normalize(old).settings.lage, 'blandat');
});

test('barnläget med högtalare: låtfrågan är alltid kartan', () => {
  for (let seed = 1; seed <= 5; seed++) {
    const g = setup(4, seed);
    g.room.speakers = [{ id: 'media_player.koket', name: 'Köket' }];
    g.admin({ t: 'setGame', game: 'slutstation' });
    g.admin({ t: 'setLage', lage: 'barn' });
    g.admin({ t: 'setHogtalare', id: 'media_player.koket' });
    g.admin({ t: 'start' });
    const s = g.room.slutstation;
    while (!(s.step === 'plats' && s.journey === 1)) g.admin({ t: 'next' });
    assert.equal(s.q.kind, 'musik');
    assert.equal(s.q.input, 'map');
  }
});

import { hemLadder, HEM_MS, awards } from '../games/slutstation/game.js';
import { speechLine } from '../public/slutstation-repliker.js';

// Ett spel med ett eller flera egna resmål, spelat fram till slutställningen.
function hemspel(hemresor, seed = 2) {
  const g = setup(4, seed);
  g.admin({ t: 'setGame', game: 'slutstation' });
  g.admin({ t: 'setResor', n: 4 });
  for (const h of hemresor) assert.equal(g.admin({ t: 'hemresaAdd', ...h }), null);
  g.admin({ t: 'start' });
  const s = g.room.slutstation;
  while (s.step !== 'end') g.admin({ t: 'next' });
  return { ...g, s, ids: g.room.teams.map((t) => t.id) };
}
const STUGAN = { name: 'Mormors stuga', lat: 59.75, lon: 13.2, clues: ['Här fyllde mormor 70.', 'Hit åker vi och plockar svamp.'] };

test('hemresans resmål: värden lägger till och tar bort i lobbyn, och felaktiga avvisas', () => {
  const g = setup(4, 1);
  for (const [msg, err] of [
    [{ ...STUGAN, name: '  ' }, 'resmålet behöver ett namn'],
    [{ ...STUGAN, clues: ['', ' '] }, 'skriv minst en ledtråd'],
    [{ ...STUGAN, lat: undefined }, 'tryck på kartan där resmålet ligger'],
    [{ ...STUGAN, lat: 95 }, 'tryck på kartan där resmålet ligger'],
  ]) assert.equal(g.admin({ t: 'hemresaAdd', ...msg }), err);
  assert.equal(apply(g.room, 'tok-rod', { t: 'hemresaAdd', ...STUGAN }), 'bara värden får göra det');
  assert.equal(g.admin({ t: 'hemresaAdd', ...STUGAN, clues: ['a', 'b', 'c', 'd'], name: 'x'.repeat(50) }), null);
  const h = g.room.hemresor[0];
  assert.equal(h.clues.length, 3);
  assert.equal(h.name.length, 30);
  assert.deepEqual(viewFor(g.room, null, 'admin').hemresor, g.room.hemresor);
  assert.equal(viewFor(g.room, null, 'stage').hemresor, undefined, 'storbilden ser inte resmålen i förväg');
  assert.equal(viewFor(g.room, 'tok-rod', 'player').hemresor, undefined);
  assert.equal(g.admin({ t: 'hemresaDel', id: 'finns-inte' }), 'okänt resmål');
  assert.equal(g.admin({ t: 'hemresaDel', id: h.id }), null);
  for (let i = 0; i < 10; i++) g.admin({ t: 'hemresaAdd', ...STUGAN });
  assert.equal(g.admin({ t: 'hemresaAdd', ...STUGAN }), 'det får plats tio egna resmål');
  const old = JSON.parse(JSON.stringify(g.room));
  delete old.hemresor;
  delete old.settings.hemresa;
  normalize(old);
  assert.deepEqual(old.hemresor, []);
  assert.equal(old.settings.hemresa, true);
});

test('hemresan: efter slutställningen, ledtrådar från riktning till egna, egna nålar och guldnålen utan poäng', () => {
  const g = hemspel([STUGAN]);
  const { s, ids } = g;
  const view = () => viewFor(g.room, null, 'stage').slutstation;
  assert.equal(view().hemNext, true);
  const scores = { ...s.scores };
  assert.deepEqual(hemLadder(s.hem), ['Resmålet ligger åt norr från Säffle.', 'Det är 7 mil dit fågelvägen.', ...STUGAN.clues]);
  g.admin({ t: 'next' });
  assert.equal(s.step, 'hem');
  assert.equal(g.as(ids[0], { t: 'hemsvar', lat: 'x', lon: 1 }), 'ogiltig plats');
  g.as(ids[0], { t: 'hemsvar', lat: 59.7, lon: 13.1 });
  g.as(ids[1], { t: 'hemsvar', lat: 58, lon: 15 });
  assert.equal(g.as(ids[0], { t: 'brake' }), 'tåget har inte gått än');
  // Resmålet och de andra lagens nålar syns inte under resan.
  assert.ok(!JSON.stringify(view()).includes('Mormors stuga'));
  assert.deepEqual(view().hem.placed, { [ids[0]]: true, [ids[1]]: true });
  assert.equal(view().hem.mine, null);
  assert.deepEqual(viewFor(g.room, `tok-${ids[0]}`, 'player').slutstation.hem.mine, { lat: 59.7, lon: 13.1 });
  assert.deepEqual(view().hem.clues, [hemLadder(s.hem)[0]]);
  assert.equal(speechLine(view()).text, 'Hemresan. Utan poäng, bara för nöjes skull. Resmålet ligger åt norr från Säffle.');
  // Klockan går vidare av sig själv, en ledtråd i taget.
  for (let i = 1; i < 4; i++) {
    g.clock.add(HEM_MS);
    tick(g.room, g.clock.now);
    assert.equal(view().hem.clues.length, i + 1);
  }
  g.clock.add(HEM_MS);
  tick(g.room, g.clock.now);
  assert.equal(s.step, 'hemma');
  const h = view().hemma;
  assert.equal(h.name, 'Mormors stuga');
  assert.deepEqual(h.best, [ids[0]]);
  assert.ok(h.pins[ids[0]].km < h.pins[ids[1]].km);
  assert.deepEqual(s.scores, scores, 'hemresan ger inga poäng');
  assert.equal(speechLine(view()).text, 'Framme! Vi är i Mormors stuga.');
  assert.equal(g.admin({ t: 'next' }), 'resan är slut');
  assert.ok(g.room.travelled.some((t) => t.kind === 'hem' && t.id === s.hem.id));
});

test('hemresan: nästa kväll väljs ett annat resmål, och utan resmål eller avslagen blir det ingen', () => {
  const two = [STUGAN, { name: 'Lissabon 2023', lat: 38.72, lon: -9.14, clues: ['Här åt vi pastel de nata.'] }];
  const g = hemspel(two, 4);
  const first = g.s.hem.name;
  g.admin({ t: 'next' });
  while (g.s.step === 'hem') g.admin({ t: 'next' });
  g.admin({ t: 'endGame' });
  g.admin({ t: 'start' });
  assert.notEqual(g.room.slutstation.hem.name, first);
  assert.equal(hemLadder(g.room.slutstation.hem.name === 'Lissabon 2023' ? two[1] : two[0]).length > 1, true);
  const none = hemspel([]);
  assert.equal(none.s.hem, null);
  assert.equal(viewFor(none.room, null, 'stage').slutstation.hemNext, false);
  assert.equal(none.admin({ t: 'next' }), 'resan är slut');
  const g2 = setup(4, 1);
  g2.admin({ t: 'setGame', game: 'slutstation' });
  g2.admin({ t: 'hemresaAdd', ...STUGAN });
  g2.admin({ t: 'setHemresa', on: false });
  g2.admin({ t: 'start' });
  assert.equal(g2.room.slutstation.hem, null);
});

test('passet: varje lag får en utmärkelse, olika när det går, och bara positiva', () => {
  const g = setup(4, 5);
  g.admin({ t: 'setGame', game: 'slutstation' });
  g.admin({ t: 'setResor', n: 4 });
  g.admin({ t: 'start' });
  const s = g.room.slutstation;
  const ids = g.room.teams.map((t) => t.id);
  g.admin({ t: 'next' });
  // Första laget svarar rätt vid första stationen. De andra väntar.
  answer(g, ids[0], s.trip.id);
  while (s.step !== 'end') g.admin({ t: 'next' });
  const aw = awards(g.room);
  assert.deepEqual(Object.keys(aw).sort(), [...ids].sort());
  assert.equal(aw[ids[0]].title, 'Tidigast i spaken');
  assert.equal(aw[ids[0]].text, 'Rätt vid 10 poäng');
  const titles = Object.values(aw).map((a) => a.title);
  assert.ok(titles.every((t) => !/sämst|sist|fel|förlor/i.test(t)));
  assert.deepEqual(viewFor(g.room, null, 'stage').slutstation.awards, aw);
  assert.match(V.stage(viewFor(g.room, null, 'stage'), g.clock.now), /Tidigast i spaken/);
  assert.match(V.player(viewFor(g.room, `tok-${ids[0]}`, 'player'), g.clock.now), /Ert pass/);
});

test('huset: konduktören läser det storbilden visar, lamporna följer resan och blinkar i lagets färg', () => {
  const g = setup(4, 2);
  g.room.speakers = [{ id: 'media_player.vardagsrum', name: 'Vardagsrum', area: 'Vardagsrum', lights: [{ id: 'light.tak', color: false }, { id: 'light.ring', color: true }] }];
  g.admin({ t: 'setGame', game: 'slutstation' });
  g.admin({ t: 'setHogtalare', id: 'media_player.vardagsrum' });
  g.admin({ t: 'setLjus', on: true });
  g.admin({ t: 'start' });
  const s = g.room.slutstation;
  const ids = g.room.teams.map((t) => t.id);
  assert.equal(viewFor(g.room, null, 'stage').slutstation.konduktor, true);
  assert.equal(V.speech(viewFor(g.room, null, 'stage').slutstation), null, 'storbilden tiger när konduktören läser');
  let want = effect(g.room);
  assert.equal(want.lights.mode, 'intro');
  assert.match(want.say.text, /^Slutstation\. Vid varje station/);
  g.admin({ t: 'next' });
  want = effect(g.room);
  assert.equal(want.lights.mode, 'ride');
  assert.equal(want.say.player, 'media_player.vardagsrum');
  assert.ok(want.say.text.includes(s.trip.clues[0].text));
  assert.equal(want.flash, undefined);
  const key = want.say.key;
  g.as(ids[2], { t: 'brake' });
  want = effect(g.room);
  assert.equal(want.say.text, `Nödbroms! Lag ${g.room.teams[2].name} svarar.`);
  assert.equal(want.flash.color, g.room.teams[2].color);
  const stopKey = want.say.key;
  g.clock.add(500);
  g.as(ids[1], { t: 'brake' });
  assert.equal(effect(g.room).say.key, stopKey, 'fler lag i samma stopp: inget nytt utrop');
  assert.equal(effect(g.room).flash.color, g.room.teams[1].color);
  // Bromsen kom innan ledtråden hade hunnit läsas: den läses om när tåget rullar.
  g.admin({ t: 'next' });
  want = effect(g.room);
  assert.ok(want.say.text.startsWith('Tåget rullar vidare. '));
  assert.ok(want.say.text.includes(s.trip.clues[0].text));
  assert.notEqual(want.say.key, key);
  // En broms sent i stationen: ledtråden är redan läst.
  g.clock.add(STATION_MS[s.trip.kind] - 2000);
  g.as(ids[0], { t: 'brake' });
  g.admin({ t: 'next' });
  assert.equal(effect(g.room).say.text, 'Tåget rullar vidare.');
  g.admin({ t: 'next' });
  assert.equal(s.station, 1);
  assert.ok(effect(g.room).say.text.includes(s.trip.clues[1].text));
  // Sista chansen: konduktören säger vilka som svarar.
  while (!s.stop?.final) g.admin({ t: 'next' });
  assert.equal(effect(g.room).say.text, `Sista chansen. Lag ${g.room.teams[3].name} svarar för 2 poäng.`);
  while (s.step !== 'arrive') g.admin({ t: 'next' });
  want = effect(g.room);
  assert.equal(want.lights.mode, 'arrive');
  assert.equal(want.say.delay, 2200, 'konduktören väntar in flipptavlan');
  // Vid melodin tiger konduktören.
  while (!(s.step === 'plats' && s.q.kind !== 'karta')) g.admin({ t: 'next' });
  if (['melodi', 'musik'].includes(s.q.kind)) assert.equal(effect(g.room).say, undefined);
  // Konduktören avslagen, och lamporna avslagna.
  const h = setup(4, 2);
  h.room.speakers = g.room.speakers;
  h.admin({ t: 'setGame', game: 'slutstation' });
  h.admin({ t: 'setHogtalare', id: 'media_player.vardagsrum' });
  h.admin({ t: 'setKonduktor', on: false });
  h.admin({ t: 'start' });
  assert.deepEqual(effect(h.room), {});
  assert.equal(viewFor(h.room, null, 'stage').slutstation.konduktor, false);
});

test('lokföraren: storbildens knapp får tåget att gå i introt, och efter en stund vid ankomsten och svaren', () => {
  const g = game();
  const { s } = g;
  assert.equal(g.as('rod', { t: 'lok' }), 'bara storbilden har lokförarens knapp');
  assert.equal(g.admin({ t: 'lok' }), null);
  assert.equal(s.step, 'ride');
  assert.equal(g.admin({ t: 'lok' }), 'vänta lite', 'inte under resan');
  while (s.step !== 'arrive') g.admin({ t: 'next' });
  assert.equal(g.admin({ t: 'lok' }), 'vänta lite', 'ankomsten visas först');
  g.clock.add(7000);
  assert.equal(g.admin({ t: 'lok' }), null);
  assert.equal(s.step, 'plats');
  g.admin({ t: 'next' });
  assert.equal(s.step, 'platssvar');
  assert.equal(g.admin({ t: 'lok' }), 'vänta lite');
  g.clock.add(6000);
  assert.equal(g.admin({ t: 'lok' }), null);
  assert.equal(s.step, 'ride');
  assert.deepEqual(V.stageKey(' ', viewFor(g.room, null, 'stage')), null, 'mellanslag under resan gör inget');
  assert.match(V.stage(viewFor(g.room, null, 'stage'), g.clock.now), /^(?!.*data-stage="lok")/s);
});

test('första laget som drar i spaken och har rätt får en poäng extra', () => {
  const g = game();
  const { s, ids } = g;
  g.admin({ t: 'next' });
  // Barnresa: lag 0 drar fel först, lag 1 drar rätt, lag 2 drar rätt senare vid samma station,
  // lag 3 svarar rätt i sista chansen.
  const wrong = s.trip.tickets.find((id) => id !== s.trip.id);
  answer(g, ids[0], wrong);
  g.clock.add(1000);
  answer(g, ids[1], s.trip.id);
  g.clock.add(1000);
  answer(g, ids[2], s.trip.id);
  while (!s.stop?.final) g.admin({ t: 'next' });
  assert.deepEqual(viewFor(g.room, null, 'stage').slutstation.stop.teams, [ids[3]]);
  g.as(ids[3], { t: 'pick', id: s.trip.id });
  while (s.step === 'ride') g.admin({ t: 'next' });
  const r = s.results.at(-1).guesses;
  assert.equal(r[ids[1]].first, true);
  assert.equal(r[ids[1]].points, POINTS[0] + 1);
  assert.equal(r[ids[2]].first, undefined);
  assert.equal(r[ids[2]].points, POINTS[0]);
  assert.equal(r[ids[3]].points, POINTS[4], 'sista chansen ger stationens poäng, också utan att laget hann trycka klart');
  assert.equal(r[ids[3]].auto, true);
  assert.deepEqual([s.scores[ids[0]], s.scores[ids[1]], s.scores[ids[2]]], [0, 11, 10]);
  assert.match(V.stage(viewFor(g.room, null, 'stage'), g.clock.now), /först<\/small><b class="ss-pts">\+11/);
  // Ingen drog i nödbromsen, men ett lag svarar rätt i sista chansen: ingen extra poäng.
  while (s.step !== 'ride') g.admin({ t: 'next' });
  while (!s.stop?.final) g.admin({ t: 'next' });
  g.as(ids[0], { t: 'pick', id: s.trip.id });
  g.as(ids[0], { t: 'klar' });
  while (s.step === 'ride') g.admin({ t: 'next' });
  const last = s.results.at(-1).guesses;
  assert.equal(last[ids[0]].points, POINTS[4]);
  assert.ok(Object.values(last).every((x) => !x?.first));
});
