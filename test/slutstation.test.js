// Slutstation: innehållet, de uträknade ledtrådarna, barnens biljetter och spelets gång.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MOODS } from '../server/hemma.js';
import { setup, seeded } from './helpers.js';
import { viewFor, tick, normalize, apply as applyRoom } from '../server/room.js';
import { RESMAL } from '../games/slutstation/resmal.js';
import { BARNMAL, EGENSKAPER } from '../games/slutstation/barn.js';
import { PLACE, PLACES, LETTERS, letterOf } from '../public/slutstation-platser.js';
import * as R from '../games/slutstation/rakna.js';
import { adultLadder, kidsLadder, choose, POINTS, STATION_MS, INTRO_MS, ARRIVE_AFTER, RUSH_MS, ANSWER_MS, BRAKE_MS, RESUME_MS } from '../games/slutstation/game.js';
import * as V from '../public/slutstation.js';
import { REVEAL, revealOrder, revealEnd, lokAfter } from '../public/slutstation-tider.js';
import { scene, motion, sky, sunAt, LANDS, GLIDE_MS, TILE } from '../public/slutstation-landskap.js';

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
    for (const lv of [1, 2, 3, 4]) {
      for (const text of d[lv] ?? []) {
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
    g.clock.add(Math.max(INTRO_MS, STATION_MS.vuxen, 40_000)); // längre än något steg, också ankomsten med fyra lag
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
  assert.match(V.stage(viewFor(g.room, null, 'stage'), g.clock.now + 60_000), /Inget svar/);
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
  assert.match(stage, /ss-hud ss-stop/);
  assert.match(stage, new RegExp(`Lag ${g.room.teams[1].name}</span><i>svarar`));
  assert.match(stage, /Fler som bromsar för 10 poäng\?/);
  assert.match(stage, /ss-flag answering/);
  assert.match(stage, /ss-train held/);
  assert.match(stage, /ss-lay brake/, 'landskapet bromsar in och står stilla');
  assert.ok(!stage.includes('ss-blixt'), 'blinken är över efter en sekund');
  assert.match(V.stage(viewFor(g.room, null, 'stage'), g.clock.now + 100), /class="ss ss-dark ss-resa ss-kidsride stopped shake".*ss-blixt/s);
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
  assert.match(V.stage(viewFor(g.room, null, 'stage'), g.clock.now + 4000), /Sista chansen · 2 poäng<\/b><span class="ss-whos"><b>3 lag<\/b><i>svarar/);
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
  delete s.departedAt;
  delete s.pausedAt;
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
  // En ankomst sparad av förra versionen har ingen tid för lokföraren och inga tider för bromsarna.
  delete room.slutstation.lokAt;
  for (const x of Object.values(room.slutstation.results.at(-1).guesses)) if (x) delete x.at;
  const arrived = viewFor(room, null, 'stage');
  assert.equal(arrived.slutstation.arrived.lokAt, 7000);
  assert.match(V.stage(arrived, now), /ss-arrive/);
  assert.equal(revealOrder(arrived.slutstation.arrived.guesses, room.teams).length, 4);
  assert.equal(applyRoom(room, null, { t: 'lok' }, true, now + 6999, g.rng), 'vänta lite');
  assert.equal(applyRoom(room, null, { t: 'lok' }, true, now + 7000, g.rng), null);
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
  assert.doesNotMatch(html, /setHogtalare/, 'högtalaren väljs i rutan Ljud och lampor');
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
  assert.equal(want.lights.mode, s.trip.sky, 'lamporna lyser som himlen utanför tåget');
  assert.ok(MOODS[want.lights.mode]);
  assert.equal(want.cue, undefined, 'ingen tunnel före första stationen');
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
  assert.equal(effect(g.room).cue.name, 'tunnel');
  // Sista chansen: konduktören säger vilka som svarar.
  while (!s.stop?.final) g.admin({ t: 'next' });
  assert.equal(effect(g.room).say.text, `Sista chansen. Lag ${g.room.teams[3].name} svarar för 2 poäng.`);
  while (s.step !== 'arrive') g.admin({ t: 'next' });
  want = effect(g.room);
  assert.equal(want.lights.mode, 'arrive');
  assert.equal(want.cue.name, 'framme');
  assert.equal(want.say.delay, 2200, 'konduktören väntar in flipptavlan');
  // När alla lags svar har visats säger konduktören vilka som hade rätt.
  assert.equal(want.say.then.length, 1);
  assert.equal(want.say.then[0].delay, revealEnd(s.results.at(-1).guesses, g.room.teams));
  assert.match(want.say.then[0].text, /hade rätt/);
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
  assert.equal(effect(h.room), null);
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
  // Lokföraren får trycka när alla lags svar har visats. Ingen svarade, så de fyra korten går fort.
  const after = lokAfter(s.results.at(-1).guesses, g.room.teams);
  assert.equal(after, REVEAL.first + 3 * REVEAL.blank + REVEAL.gap + REVEAL.after);
  assert.equal(viewFor(g.room, null, 'stage').slutstation.arrived.lokAt, after);
  g.clock.add(after - 1);
  assert.equal(g.admin({ t: 'lok' }), 'vänta lite');
  assert.match(V.stage(viewFor(g.room, null, 'stage'), g.clock.now), new RegExp(`data-stage="lok" style="--p:1ms"`));
  g.clock.add(1);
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

// ---- resan på hela skärmen och ankomsten som en scen ----

test('landskapet: varje landskap går att rita i varje läge av himlen, och ser likadant ut varje gång', () => {
  assert.deepEqual([...LANDS].sort(), ['berg', 'hav', 'oken', 'savann', 'skog', 'sno', 'stad']);
  for (const land of LANDS) {
    for (const progress of [0, 1.5, 3, 5]) {
      const html = scene({ land, progress, rolled: 123_456 });
      assert.equal(html.match(/class="ss-lay"/g).length, 5, `${land}: fem lager`);
      assert.match(html, /^<div class="ss-scene moving" data-clip aria-hidden="true">/);
      assert.ok(!/NaN|undefined|Infinity/.test(html), `${land} vid ${progress}`);
      assert.equal(html, scene({ land, progress, rolled: 123_456 }), 'samma bild varje gång');
    }
  }
  // Ett landskap som inte finns blir skog, som före stationen där landskapet visas.
  assert.equal(scene({ land: 'finns-inte', rolled: 5 }), scene({ land: 'skog', rolled: 5 }));
  assert.equal(scene({ land: '__proto__', rolled: 5 }), scene({ land: 'skog', rolled: 5 }));
  assert.match(scene({ land: 'sno' }), /ss-flake2/);
  assert.ok(!scene({ land: 'hav' }).includes('ss-flake2'));
  // Himlen följer resan: gryning först, ljust mitt på resan, skymning med stjärnor och tända fönster sist.
  assert.deepEqual([sky(0).dark > 0, sky(2).dark, sky(5).dark > sky(0).dark], [true, 0, true]);
  assert.ok(scene({ land: 'stad', progress: 5 }).includes('ss-stars') && scene({ land: 'stad', progress: 5 }).includes('#FFD86B'));
  assert.ok(!scene({ land: 'stad', progress: 2 }).includes('ss-stars') && !scene({ land: 'stad', progress: 2 }).includes('#FFD86B'));
  // Solen går upp i öster, står högst mitt på resan och går ner i väster.
  const [[x0, y0], [x1, y1], [x2, y2]] = [sunAt(0), sunAt(2.5), sunAt(5)];
  assert.ok(x0 < x1 && x1 < x2 && y1 < y0 && y1 < y2 && y0 === y2);
});

test('landskapet står stilla där tåget står: inbromsning, stopp och start hänger ihop utan hopp', () => {
  const T = 10_000;
  const tile = 100 / 3;
  const near = (a, b) => Math.abs(a - b) < 1e-6 || Math.abs(Math.abs(a - b) - tile) < 1e-6; // samma läge, eller en hel bildbredd ifrån
  const half = (tile * GLIDE_MS) / 2 / T;
  // Rullar: läget följer tiden tåget har rullat, och går runt efter en bildbredd.
  assert.equal(motion(T, 2500, true, null).x, -tile / 4);
  assert.equal(motion(T, 12_500, true, null).style, '--t:10000ms;--p:-2500ms');
  assert.equal(motion(T, 2500, false, null).cls, ' still');
  // Inbromsningen börjar där lagret var och hinner halva sträckan det annars hade gått.
  const from = 2500;
  assert.ok(near(motion(T, from, false, { kind: 'brake', from, tau: 0 }).x, motion(T, from, true, null).x));
  const stoppedAt = motion(T, from, false, { kind: 'brake', from, tau: GLIDE_MS }).x;
  assert.ok(near(stoppedAt, -tile / 4 - half));
  assert.equal(motion(T, from, false, { kind: 'brake', from, tau: 60_000 }).x, stoppedAt, 'och står sedan stilla hur länge stoppet än varar');
  assert.equal(motion(T, from, false, { kind: 'brake', from, tau: 60_000 }).cls, ' brake');
  // Starten börjar där lagret stod, och efteråt ligger lagret där det hade legat om tåget aldrig stått.
  assert.ok(near(motion(T, from, true, { kind: 'start', from, tau: 0 }).x, stoppedAt));
  const after = motion(T, from + GLIDE_MS, true, { kind: 'start', from, tau: GLIDE_MS });
  assert.equal(after.cls, '');
  assert.ok(near(after.x, stoppedAt - half));
  assert.ok(near(after.x, motion(T, from + GLIDE_MS, true, null).x));
  // Lagren är tre bildbredder långa, så inbromsningen ryms också när lagret nästan har gått runt.
  const late = motion(3200, 3199, false, { kind: 'brake', from: 3199, tau: GLIDE_MS }).x;
  assert.ok(late > -2 * tile);
  assert.equal(TILE, 1600);
});

test('storbilden under resan: tunnel och skylt vid en ny station, och landskapet följer nödbromsen och värdens stopp', () => {
  const g = game();
  const { s, ids } = g;
  const stage = (plus = 0) => V.stage(viewFor(g.room, null, 'stage'), g.clock.now + plus);
  // Introt: tåget står på stationen i Säffle.
  assert.match(stage(), /ss-intro.*ss-lay still.*<b>Säffle<\/b><span>Avgång<\/span>/s);
  g.admin({ t: 'next' });
  // Avgång: landskapet får upp farten, Säffle-skylten glider undan och ingen tunnel.
  let html = stage(200);
  assert.match(html, /class="ss ss-dark ss-resa ss-kidsride"/);
  assert.match(html, /ss-lay start/);
  assert.match(html, /<b>Säffle<\/b><span>Avgång<\/span>/);
  assert.ok(!html.includes('ss-tunnel'));
  assert.match(html, /ss-cluebox in/);
  assert.ok(stage(3000).includes('class="ss-lay"') && !stage(3000).includes('ss-lay start'));
  // Nästa station: tunnel först, sedan stationens skylt.
  g.clock.add(STATION_MS[s.trip.kind]);
  tick(g.room, g.clock.now);
  assert.equal(s.station, 1);
  assert.match(stage(300), /ss-tunnel" style="--p:-300ms"/);
  assert.ok(!stage(2000).includes('ss-tunnel'));
  assert.match(stage(2000), /<b>Station 2<\/b><span>8 poäng<\/span>/);
  // Nödbromsen: landskapet bromsar in och står, ingen tunnel, och ledtråden kommer inte in på nytt.
  g.clock.add(4000);
  g.as(ids[0], { t: 'brake' });
  html = stage(5000);
  assert.match(html, /ss-resa ss-kidsride stopped"/);
  assert.equal(html.match(/class="ss-lay brake"/g).length, 5);
  assert.ok(!html.includes('ss-cluebox in') && !html.includes('ss-tunnel'));
  const frozen = (h) => h.match(/--x0:[^;]+;--x1:[^;]+/g).join('|');
  assert.equal(frozen(stage(1000)), frozen(stage(15_000)), 'lagren står på samma ställe hela stoppet');
  // Tåget rullar igen: en start, och sedan samma läge som om klockan hade stått under stoppet.
  g.clock.add(5000);
  g.as(ids[0], { t: 'pick', id: s.trip.id });
  g.as(ids[0], { t: 'klar' });
  tick(g.room, g.clock.now);
  assert.equal(s.stop, null);
  assert.match(stage(100), /ss-lay start/);
  assert.ok(!stage(GLIDE_MS + 100).includes('ss-lay start'));
  // Värden stoppar tåget: landskapet och tåget på linjen står där de var, hur länge det än varar.
  g.clock.add(3000);
  g.admin({ t: 'pause' });
  const v = viewFor(g.room, null, 'stage').slutstation;
  assert.deepEqual([v.pausedAt, v.pauseLeft], [g.clock.now, s.paused]);
  const still = (plus) => stage(plus).match(/class="ss-lay still" style="[^"]+"|class="ss-train held" style="[^"]+"/g).join('|');
  assert.equal(still(0).split('|').length, 6);
  assert.equal(still(0), still(600_000));
  // När tåget går igen räknas stoppet in, så att landskapet fortsätter där det var.
  const before = s.stopped;
  g.clock.add(60_000);
  g.admin({ t: 'pause' });
  assert.equal(s.stopped, before + 60_000);
  assert.equal(viewFor(g.room, null, 'stage').slutstation.pausedAt, null);
});

test('ankomsten: svaren visas ett i taget, det djärvaste sist, och lika på mobilen', () => {
  const g = game();
  const { s, ids } = g;
  g.admin({ t: 'next' });
  const [a, b, c, d] = ids;
  // a bromsar först vid 10 poäng och b strax efter. c bromsar vid 8 och har fel. d svarar aldrig.
  answer(g, a, s.trip.id);
  g.clock.add(700);
  answer(g, b, s.trip.id);
  roll(g);
  g.admin({ t: 'next' });
  // En fel biljett som ingen ledtråd har strukit än, vilket resmål som än lottas.
  const struck = new Set(s.trip.clues.slice(0, s.station).flatMap((cl) => cl.rules ?? []));
  const wrong = s.trip.tickets.find((id) => id !== s.trip.id && !struck.has(id));
  answer(g, c, wrong);
  while (s.step === 'ride') g.admin({ t: 'next' });
  const r = s.results.at(-1);
  assert.equal(r.guesses[a].at < r.guesses[b].at, true);
  const order = revealOrder(r.guesses, g.room.teams);
  assert.deepEqual(order, [
    { team: d, at: REVEAL.first },
    { team: c, at: REVEAL.first + REVEAL.blank },
    { team: b, at: REVEAL.first + REVEAL.blank + REVEAL.gap },
    { team: a, at: REVEAL.first + REVEAL.blank + 2 * REVEAL.gap },
  ]);
  const end = revealEnd(r.guesses, g.room.teams);
  assert.equal(end, order.at(-1).at + REVEAL.gap);
  // Två lag i samma ögonblick: det som får extrapoängen visas sist, vilken ordning lagen än står i.
  const tie = { x: { station: 0, at: 5, right: true }, y: { station: 0, at: 5, right: true, first: true } };
  assert.deepEqual(revealOrder(tie, [{ id: 'y' }, { id: 'x' }]).map((o) => o.team), ['x', 'y']);
  assert.deepEqual(revealOrder(tie, [{ id: 'x' }, { id: 'y' }]).map((o) => o.team), ['x', 'y']);
  // Ankomsten varar tills alla svar har visats och en stund till.
  assert.equal(s.endsAt, g.clock.now + end + ARRIVE_AFTER.plats);
  // Storbilden: korten i den ordningen, vart och ett med sin tid, räknat från ankomsten.
  const stage = V.stage(viewFor(g.room, null, 'stage'), g.clock.now + 2000);
  const cards = [...stage.matchAll(/class="ss-card" style="--c:([^;]+);--d:(-?\d+)ms/g)].map((m) => [m[1], Number(m[2])]);
  assert.deepEqual(cards, order.map((o) => [g.room.teams.find((t) => t.id === o.team).color, o.at - 2000]));
  assert.match(stage, /class="ss-cards n4"/);
  assert.match(stage, /ss-lay brake/, 'tåget bromsar in vid perrongen');
  // Mobilen: samma ordning och samma tider, och lagets egen dom kommer med dess kort.
  const phone = V.player(viewFor(g.room, `tok-${a}`, 'player'), g.clock.now + 2000);
  const mobile = [...phone.matchAll(/class="ss-card" style="--c:([^;]+);--d:(-?\d+)ms/g)].map((m) => Number(m[2]));
  assert.deepEqual(mobile, order.map((o) => o.at - 2000));
  assert.match(phone, new RegExp(`class="ss-late" style="--d:${order.at(-1).at + 450 - 2000}ms"><p class="ss-good">Rätt!`));
  // Rösten säger först var vi är, och vilka som hade rätt när alla svar har visats.
  const speech = () => { const v = viewFor(g.room, null, 'stage'); return V.speech(v.slutstation, v); };
  const say = speech();
  const name = (id) => `Lag ${g.room.teams.find((t) => t.id === id).name}`;
  assert.match(say.text, /^Framme! Vi är i /);
  assert.deepEqual(say.then, [{ text: `Rätt svar hade ${name(a)} och ${name(b)}. ${name(a)} drog i nödbromsen först och får en poäng extra.`, delay: end }]);
  // Utan fråga på plats visas ställningen som tågrace efter svaren, och ankomsten varar längre.
  while (s.step !== 'end') g.admin({ t: 'next' });
  g.admin({ t: 'endGame' });
  g.admin({ t: 'setPlats', on: false });
  g.admin({ t: 'start' });
  const n = g.room.slutstation; // ett nytt spel
  g.admin({ t: 'next' });
  answer(g, a, n.trip.tickets.find((id) => id !== n.trip.id)); // ensam om att svara, och har fel
  while (n.step === 'ride') g.admin({ t: 'next' });
  const r2 = n.results.at(-1).guesses;
  assert.equal(n.endsAt, g.clock.now + revealEnd(r2, g.room.teams) + ARRIVE_AFTER.race);
  assert.equal(speech().then.at(-1).text, 'Ingen hade rätt den här gången.');
  // Ett lag ensamt om rätt svar, och alla lag rätt.
  g.admin({ t: 'next' });
  assert.equal(n.step, 'ride');
  answer(g, b, n.trip.id);
  while (n.step === 'ride') g.admin({ t: 'next' });
  assert.equal(speech().then.at(-1).text, `${name(b)} hade rätt, vid 10 poäng.`);
  g.admin({ t: 'next' });
  for (const id of ids) answer(g, id, n.trip.id);
  while (n.step === 'ride') g.admin({ t: 'next' });
  assert.equal(speech().then.at(-1).text, `Alla hade rätt! ${name(a)} drog i nödbromsen först och får en poäng extra.`);
});

// ---- kvällens program ----
import { PROGRAM } from '../games/slutstation/program.js';
import { programLadder } from '../games/slutstation/game.js';
import { whyPlan, whyMs, WHY_AT, threads, threadPlan, THREAD } from '../public/slutstation-tider.js';

test('kvällens program: varje resa finns, ledtrådarna avslöjar inte resmålet och varje uppgift har en källa', () => {
  assert.deepEqual(Object.fromEntries(Object.entries(PROGRAM).map(([id, p]) => [id, p.name])), V.PROGRAMS, 'lobbyn visar samma program som servern har');
  const words = (text) => text.trim().split(/\s+/).length;
  for (const [key, p] of Object.entries(PROGRAM)) {
    assert.ok(p.resor.length >= 4 && p.resor.length <= 6, key);
    assert.equal(new Set(p.resor.map((r) => r.id)).size, p.resor.length, 'inget resmål två gånger');
    for (const r of p.resor) {
      if (r.kind === 'barn') {
        assert.ok(BARNMAL.some((b) => b.id === r.id), r.id);
        assert.ok(words(r.efter) >= 6 && words(r.efter) <= 22, `${r.id}: det rösten berättar vid ankomsten`);
        assert.ok(r.kalla.length);
        continue;
      }
      const d = RESMAL.find((x) => x.id === r.id);
      assert.ok(d, r.id);
      assert.equal(r.steg.length, 4, `${r.id}: ledtrådar för 10, 8, 6 och 4 poäng`);
      // Varken ortens namn, former av det eller landets namn får stå i en ledtråd.
      const place = PLACE[r.id];
      const hidden = [place.name, ...place.name.split(/[\s-]+/).filter((w) => w.length >= 4), ...(d.former ?? []), place.land].map((x) => x.toLowerCase());
      for (const [i, s] of r.steg.entries()) {
        for (const h of hidden) assert.ok(!s.text.toLowerCase().includes(h), `${r.id}, ${POINTS[i]} poäng: "${h}" står i ledtråden`);
        assert.ok(words(s.text) >= 12 && words(s.text) <= 34, `${r.id}, ${POINTS[i]} poäng: ${words(s.text)} ord`);
        assert.ok(words(s.why) >= 3 && words(s.why) <= 13, `${r.id}, ${POINTS[i]} poäng: förklaringen är ${words(s.why)} ord`);
        assert.ok(Array.isArray(s.kalla) && s.kalla.length >= 1, `${r.id}, ${POINTS[i]} poäng: källa saknas`);
        assert.match(s.text, /[.!?]$/);
        // Tre trådar per ledtråd, en mening var, och ingen så kort att den inte säger något.
        const parts = threads(s.text);
        assert.equal(parts.length, 3, `${r.id}, ${POINTS[i]} poäng: ${parts.length} trådar`);
        for (const part of parts) assert.ok(words(part) >= 3, `${r.id}, ${POINTS[i]} poäng: "${part}"`);
        // Alla trådar har kommit, och rösten har läst klart, i god tid före nästa station.
        const plan = threadPlan(s.text, i);
        assert.ok(plan.at(-1).at + words(plan.at(-1).text) * THREAD.word < STATION_MS.vuxen - 10_000, `${r.id}, ${POINTS[i]} poäng: sista tråden kommer för sent`);
      }
      // Ledtrådarna blir kortare och lättare: den för 4 poäng är kortast.
      assert.ok(words(r.steg[3].text) < words(r.steg[0].text));
      const ladder = programLadder(d, r, seeded(3));
      assert.equal(ladder.clues.length, 5);
      assert.deepEqual(ladder.clues.map((c) => c.kind), ['fakta', 'fakta', 'fakta', 'karta', 'avstånd']);
      assert.match(ladder.clues[4].text, /^Jag är \d[\d ]* mil .* om Säffle, /);
      assert.ok(ladder.clues[4].text.endsWith(`${r.sista}.`));
      assert.deepEqual(ladder.why.map((w) => w.p), [10, 8, 6, 4]);
      assert.ok(R.distanceKm(ladder.circle, place) < ladder.circle.km, 'resmålet ligger i cirkeln');
    }
  }
});

test('flaggorna på storbildens linje läggs i rader så att ingen täcker en annan', () => {
  const names = { a: 'Röd', b: 'Blå', c: 'Mormors gänget', d: 'Kusinerna Berg', e: 'Tomtenissarna', f: 'Grön' };
  // Korta namn vid var sin station ryms på samma rad. Långa namn vid grannstationer får var sin rad.
  assert.deepEqual(V.flagRows({ braked: { a: 0, b: 1, f: 2 } }, names), { a: 0, b: 0, f: 0 });
  assert.deepEqual(V.flagRows({ braked: { c: 0, d: 1 } }, names), { c: 0, d: 1 });
  assert.deepEqual(V.flagRows({ braked: { c: 0, d: 1, e: 2 } }, names), { c: 0, d: 1, e: 0 });
  // Flera lag vid samma station staplas. Ett lag som inte har bromsat har ingen flagga.
  assert.deepEqual(V.flagRows({ braked: { a: 3, b: 3, c: 3, d: null } }, names), { a: 0, b: 1, c: 2 });
  assert.deepEqual(V.flagRows({ braked: {} }, names), {});
  assert.deepEqual(V.flagRows({}, names), {});
  // På en stående platta står stationerna tätare. Det som ryms bredvid varandra på bredden får två rader där.
  const near = { x: 'Kusinerna', y: 'Tomtarna' };
  assert.deepEqual(V.flagRows({ braked: { x: 1, y: 2 } }, near), { x: 0, y: 0 });
  assert.deepEqual(V.flagRows({ braked: { x: 1, y: 2 } }, near, 91), { x: 0, y: 1 });
  // På storbilden står raden på varje flagga, och i mobilens lilla linje finns inga namn.
  const g = setup(4, 2);
  g.admin({ t: 'setGame', game: 'slutstation' });
  g.admin({ t: 'start' });
  g.admin({ t: 'next' });
  const ids = g.room.teams.map((t) => t.id);
  ids.slice(0, 2).forEach((id) => g.as(id, { t: 'brake' }));
  const html = V.stage(viewFor(g.room, null, 'stage'), g.clock.now);
  assert.deepEqual([...html.matchAll(/class="ss-flag[^"]*" style="--c:[^;"]+;--row:(\d)"/g)].map((m) => m[1]), ['0', '1']);
  assert.ok(!V.player(viewFor(g.room, `tok-${ids[2]}`, 'player'), g.clock.now).includes('--row:'));
});

test('en ledtråd med flera meningar kommer en tråd i taget, i den takt rösten läser', () => {
  // Meningar delas vid punkt, frågetecken och utropstecken. Initialer och förkortningar delar inte.
  assert.deepEqual(threads('Här finns inga bilar. Man åker gondol eller båt.'), ['Här finns inga bilar.', 'Man åker gondol eller båt.']);
  assert.deepEqual(threads('Sagoförfattaren H.C. Andersen bodde här större delen av sitt liv.'), ['Sagoförfattaren H.C. Andersen bodde här större delen av sitt liv.']);
  assert.deepEqual(threads('Det ligger ca. 30 mil bort. Ja! Där bor många älgar'), ['Det ligger ca. 30 mil bort. Ja!', 'Där bor många älgar']);
  assert.deepEqual(threads('Vad heter staden? Den ligger vid havet.'), ['Vad heter staden?', 'Den ligger vid havet.']);
  assert.deepEqual(threads('En mening utan punkt'), ['En mening utan punkt']);
  assert.deepEqual(threads(''), []);
  // Den första tråden kommer med ledtråden. Nästa kommer när rösten har sagt poängen och läst den första.
  const text = 'Ett två tre fyra. Fem sex sju. Åtta nio tio elva tolv.';
  const read = (n) => n * THREAD.word + THREAD.gap;
  assert.deepEqual(threadPlan(text, 2).map((p) => p.at), [1100, 1100 + 1300 + read(4), 1100 + 1300 + read(4) + read(3)]);
  // Vid resans första station säger rösten först vilken resa det är.
  assert.deepEqual(threadPlan(text, 0).map((p) => p.at), [500, 500 + 3000 + read(4), 500 + 3000 + read(4) + read(3)]);
  assert.equal(threadPlan(text, 2)[2].at - threadPlan(text, 2)[1].at, 3 * THREAD.word + THREAD.gap);

  // På storbilden och i mobilen: alla trådar ligger på plats från början, och kommer fram en i taget.
  const g = setup(4, 2);
  g.admin({ t: 'setGame', game: 'slutstation' });
  g.admin({ t: 'setProgram', id: 'jul2026' });
  g.admin({ t: 'start' });
  const s = g.room.slutstation;
  const ids = g.room.teams.map((t) => t.id);
  while (!(s.step === 'ride' && s.trip.kind === 'vuxen')) g.admin({ t: 'next' });
  const clue = viewFor(g.room, null, 'stage').slutstation.trip.clues.at(-1).text;
  const plan = threadPlan(clue, 0);
  assert.equal(plan.length, 3);
  const stage = (ms) => V.stage(viewFor(g.room, null, 'stage'), g.clock.now + ms);
  const phone = (ms) => V.player(viewFor(g.room, `tok-${ids[0]}`, 'player'), g.clock.now + ms);
  const spans = (html) => [...html.matchAll(/<span class="ss-tr( in| soon)?"(?: style="--d:(-?\d+)ms")?>([^<]*)<\/span>/g)].map((m) => [m[1]?.trim() ?? '', m[2] == null ? null : Number(m[2]), m[3]]);
  for (const html of [stage(0), phone(0)]) {
    const got = spans(html);
    assert.deepEqual(got.map((x) => x[2].replace(/&#39;/g, "'")), plan.map((p) => p.text));
    assert.deepEqual(got.map((x) => x[0]), ['in', 'in', 'in']);
    assert.deepEqual(got.map((x) => x[1]), plan.map((p) => p.at), 'varje tråd väntar tills det är dess tur');
  }
  assert.match(stage(0), /<p class="ss-text tr">/);
  // Fyra sekunder in: den första står där, den andra är på väg.
  g.clock.add(plan[1].at - 500);
  tick(g.room, g.clock.now);
  assert.deepEqual(spans(stage(0)).map((x) => [x[0], x[1]]), [['', null], ['in', 500], ['in', plan[2].at - plan[1].at + 500]]);
  // Nödbroms: stationens klocka står, och ingen ny tråd kommer medan tåget står stilla.
  g.as(ids[0], { t: 'brake' });
  g.clock.add(BRAKE_MS + 5000);
  tick(g.room, g.clock.now);
  assert.ok(s.stop);
  for (const html of [stage(0), phone(0)]) assert.deepEqual(spans(html).map((x) => x[0]), ['', 'soon', 'soon']);
  // En ledtråd med en enda mening ritas som förut.
  while (!(s.step === 'ride' && s.trip.kind === 'barn')) g.admin({ t: 'next' });
  assert.equal(spans(stage(0)).length, 0);
  assert.match(stage(0), /<p class="ss-text">/);
});

test('kvällens program väljs i lobbyn och bestämmer resorna, och förklaringarna syns först när tåget är framme', () => {
  const g = setup(4, 2);
  g.admin({ t: 'setGame', game: 'slutstation' });
  assert.equal(g.as('rod', { t: 'setProgram', id: 'jul2026' }), 'bara värden får göra det');
  assert.equal(g.admin({ t: 'setProgram', id: 'finns-inte' }), 'okänt program');
  assert.equal(g.admin({ t: 'setProgram', id: '__proto__' }), 'okänt program');
  assert.equal(g.admin({ t: 'setProgram', id: 7 }), 'okänt program');
  assert.equal(g.admin({ t: 'setProgram', id: 'jul2026' }), null);
  // Lobbyn säger att resorna är bestämda, men inte vart de går.
  const lobby = V.lobby(viewFor(g.room, null, 'admin'));
  assert.match(lobby, /class="btn ghost on" data-do="setProgram" data-id="jul2026">Julafton 2026/);
  assert.match(lobby, /Resmålen är hemliga, också för dig/);
  assert.ok(!lobby.includes('data-do="setLage"') && !lobby.includes('data-do="setResor"'));
  for (const r of PROGRAM.jul2026.resor) assert.ok(!lobby.toLowerCase().includes(r.id));
  g.admin({ t: 'setResor', n: 6 });
  g.admin({ t: 'setLage', lage: 'vuxen' });
  assert.equal(g.admin({ t: 'start' }), null);
  assert.equal(g.admin({ t: 'setProgram', id: '' }), 'inställningen kan bara ändras i lobbyn');
  const s = g.room.slutstation;
  const ids = g.room.teams.map((t) => t.id);
  const plan = PROGRAM.jul2026.resor;
  assert.deepEqual([s.journeys, s.kinds, s.lage, s.program], [4, plan.map((r) => r.kind), 'blandat', 'jul2026']);
  assert.equal(viewFor(g.room, null, 'stage').slutstation.program, 'Julafton 2026');
  const secret = (v) => JSON.stringify(v);
  for (const [j, r] of plan.entries()) {
    if (s.step !== 'ride') g.admin({ t: 'next' });
    assert.deepEqual([s.step, s.journey, s.trip.kind, s.trip.id], ['ride', j, r.kind, r.id]);
    // Under resan: de skrivna ledtrådarna en station i taget, och inga förklaringar någonstans.
    for (let st = 0; st < 5; st++) {
      const v = viewFor(g.room, null, 'stage').slutstation;
      if (r.kind === 'vuxen' && st < 4) assert.equal(v.trip.clues.at(-1).text, r.steg[st].text);
      for (const view of [v, viewFor(g.room, `tok-${ids[0]}`, 'player').slutstation, viewFor(g.room, null, 'admin').slutstation]) {
        assert.equal(view.trip.why, undefined);
        for (const w of s.trip.why) assert.ok(!secret(view).includes(w.text), 'förklaringen syns under resan');
      }
      assert.ok(V.stage(viewFor(g.room, null, 'stage'), g.clock.now).includes('ss-resa'));
      if (st === 0) { g.as(ids[0], { t: 'brake' }); g.as(ids[0], { t: 'pick', id: r.id }); g.as(ids[0], { t: 'klar' }); g.admin({ t: 'next' }); }
      if (st < 4) g.admin({ t: 'next' });
    }
    while (s.step === 'ride') g.admin({ t: 'next' });
    assert.equal(s.step, 'arrive');
    // Framme: förklaringarna, i ordning, före svaren.
    const view = viewFor(g.room, null, 'stage');
    const a = view.slutstation.arrived;
    const want = r.kind === 'vuxen' ? r.steg.map((x, i) => ({ p: POINTS[i], text: x.why })) : [{ p: null, text: r.efter }];
    assert.deepEqual(a.why, want);
    const lines = whyPlan(a.why);
    assert.equal(lines[0].at, WHY_AT);
    lines.slice(1).forEach((w, i) => assert.equal(w.at, lines[i].at + whyMs(lines[i].text)));
    const order = revealOrder(a.guesses, g.room.teams, a.why);
    assert.equal(order[0].at, lines.at(-1).at + lines.at(-1).ms + 600, 'första svaret visas när sista förklaringen är klar');
    assert.equal(s.endsAt, g.clock.now + revealEnd(a.guesses, g.room.teams, a.why) + ARRIVE_AFTER.plats);
    assert.equal(a.lokAt, lokAfter(a.guesses, g.room.teams, a.why));
    const html = V.stage(view, g.clock.now + 1000);
    assert.equal(html.match(/class="ss-why"/g).length, want.length);
    assert.match(html, new RegExp(`class="ss-why" style="--d:${WHY_AT - 1000}ms;--ms:${lines[0].ms}ms">`));
    const phone = V.player(viewFor(g.room, `tok-${ids[1]}`, 'player'), g.clock.now + 1000);
    assert.equal(phone.match(/<li class="ss-late"/g).length, want.length);
    // Rösten: var vi är, sedan förklaringarna i takt med storbilden, och sist vilka som hade rätt.
    const say = V.speech(view.slutstation, view);
    assert.equal(say.text, `Framme! Vi är i ${a.name}.`);
    assert.deepEqual(say.then.slice(0, -1), lines.map((w) => ({ text: w.text, delay: w.at })));
    assert.deepEqual(say.then.at(-1), { text: `Lag ${g.room.teams[0].name} hade rätt, vid ${view.slutstation.points[0]} poäng.`, delay: revealEnd(a.guesses, g.room.teams, a.why) });
    while (s.step !== 'ride' && s.step !== 'end') g.admin({ t: 'next' });
  }
  assert.equal(s.step, 'end');
  assert.equal(s.results.length, 4);
  // Sista resan gav dubbla poäng, som alltid: 10 + 1, 10 + 1, 10 + 1 och 20 + 1.
  assert.equal(s.results.reduce((sum, x) => sum + x.guesses[ids[0]].points, 0), 54);
  // Ett program som inte längre finns: resorna lottas som vanligt.
  g.admin({ t: 'endGame' });
  g.room.settings.program = 'jul2019';
  g.admin({ t: 'start' });
  assert.deepEqual([g.room.slutstation.program, g.room.slutstation.journeys], ['', 6]);
  assert.match(V.lobby({ ...viewFor(g.room, null, 'admin'), phase: 'lobby' }), /class="btn ghost on" data-do="setProgram" data-id="">Lottade resmål/);
});

// ---- frågorna på plats i kvällens program ----

import { programQuestion, SVAR_NEXT_MS, BILD_POINTS, lokReady, LOK_MS } from '../games/slutstation/game.js';
import { project } from '../public/slutstation-projektion.js';

test('kvällens program: varje resa har tre frågor på plats, en bild, ett tal och kartan', () => {
  for (const [key, p] of Object.entries(PROGRAM)) {
    for (const r of p.resor) {
      const where = `${key}, ${r.id}`;
      assert.deepEqual(r.plats.map((q) => q.kind), ['bild', 'tal', 'karta'], where);
      const [bild, tal, karta] = r.plats;
      // Bildfrågan: fyra olika bilder med var sitt ord, och en av dem är rätt.
      assert.match(bild.text, /\?$/, where);
      assert.equal(bild.val.length, 4, where);
      assert.equal(new Set(bild.val.map((v) => v[0])).size, 4, where);
      assert.equal(new Set(bild.val.map((v) => v[1])).size, 4, where);
      for (const [pic, name] of bild.val) assert.ok(pic && name && name.length <= 10, `${where}: ${name}`);
      assert.ok(Number.isInteger(bild.ratt) && bild.ratt >= 0 && bild.ratt < 4, where);
      // Talfrågan: svaret ligger inom gränserna, knapparna börjar en bit ifrån, och svaret har en källa.
      assert.ok(Number.isInteger(tal.min) && Number.isInteger(tal.max) && Number.isInteger(tal.start), where);
      const [lo, hi] = Array.isArray(tal.svar) ? tal.svar : [tal.svar, tal.svar];
      assert.ok(tal.min <= tal.start && tal.start <= tal.max && tal.min < lo && lo <= hi && hi < tal.max, where);
      assert.ok(tal.start < lo - 2 || tal.start > hi + 2, `${where}: knapparna börjar på svaret`);
      assert.ok(tal.visa && tal.visa.length <= 9 && tal.enhet, `${where}: svaret som det visas`);
      assert.ok(Array.isArray(tal.kalla) && tal.kalla.length, `${where}: källa saknas`);
      // Kartfrågan: en ort ur ortlistan, som inte är resmålet, på en karta där orten syns.
      const ort = PLACE[karta.ort];
      assert.ok(ort && karta.ort !== r.id, `${where}: ${karta.ort}`);
      for (let seed = 1; seed <= 20; seed++) {
        const q = programQuestion(karta, seeded(seed));
        const [x, y, w, h] = q.box;
        const [px, py] = project(ort.lat, ort.lon);
        assert.ok(px > x + w * 0.04 && px < x + w * 0.96 && py > y + h * 0.04 && py < y + h * 0.96, `${where}: orten hamnar utanför kartan (frö ${seed})`);
        assert.equal(q.text, `Peka ut ${ort.name} på kartan.`);
        assert.deepEqual(q.answer, { name: ort.name, lat: ort.lat, lon: ort.lon });
      }
      // Bilderna blandas, och den rätta följer med.
      const seen = new Set();
      const rnd = seeded(11);
      for (let k = 0; k < 60; k++) {
        const q = programQuestion(bild, rnd);
        assert.deepEqual(q.options[q.answer.i], { pic: bild.val[bild.ratt][0], name: bild.val[bild.ratt][1] });
        assert.deepEqual(q.options.map((o) => o.name).sort(), bild.val.map((v) => v[1]).sort());
        seen.add(q.answer.i);
      }
      assert.equal(seen.size, 4, `${where}: den rätta bilden står inte alltid på samma plats`);
    }
  }
});

test('frågorna på plats i programmet: ordning, poäng, tider och vad som syns', () => {
  const g = setup(4, 5);
  g.admin({ t: 'setGame', game: 'slutstation' });
  g.admin({ t: 'setProgram', id: 'jul2026' });
  g.admin({ t: 'start' });
  const s = g.room.slutstation;
  const ids = g.room.teams.map((t) => t.id);
  const stage = () => viewFor(g.room, null, 'stage');
  const phone = (id) => viewFor(g.room, `tok-${id}`, 'player');
  const toArrive = () => { while (s.step !== 'arrive') g.admin({ t: 'next' }); };
  const wait = (ms) => { g.clock.add(ms); tick(g.room, g.clock.now); };
  toArrive();
  const before = { ...s.scores };
  g.admin({ t: 'next' });

  // Första frågan: bilden. Alla ser de fyra bilderna, ingen ser vilken som är rätt.
  assert.deepEqual([s.step, s.q.kind, s.qn, s.qTotal], ['plats', 'bild', 0, 3]);
  assert.equal(s.endsAt, g.clock.now + PLATS_MS.bild);
  let q = stage().slutstation.q;
  assert.deepEqual([q.kind, q.input, q.n, q.of, q.points, q.answer, q.result], ['bild', 'pick', 0, 3, BILD_POINTS, null, null]);
  assert.equal(q.options.length, 4);
  assert.ok(!JSON.stringify(stage().slutstation).includes('"i":'));
  assert.equal(speechLine(stage().slutstation, g.room.teams).text, 'På plats. Vilket djur drar tomtens släde?');
  assert.equal(speechLine(stage().slutstation, g.room.teams).key, '0:plats:0');
  const right = s.q.answer.i;
  const wrong = (right + 1) % 4;
  for (const bad of [4, -1, 1.5, '1', null, undefined]) assert.equal(g.as(ids[0], { t: 'svar', pick: bad }), 'ogiltigt val', String(bad));
  assert.equal(g.as(ids[0], { t: 'svar', n: 3 }), 'ogiltigt val');
  assert.equal(g.as(ids[0], { t: 'svar', lat: 1, lon: 1 }), 'ogiltigt val');
  assert.equal(g.as(ids[0], { t: 'klar' }), 'svara först');
  assert.equal(g.as(ids[0], { t: 'svar', pick: wrong }), null);
  assert.equal(g.as(ids[0], { t: 'svar', pick: right }), null, 'valet går att byta');
  assert.equal(g.as(ids[1], { t: 'svar', pick: wrong }), null);
  assert.equal(g.as(ids[2], { t: 'svar', pick: right }), null);
  assert.equal(g.as(ids[0], { t: 'klar' }), null);
  assert.equal(g.as(ids[0], { t: 'svar', pick: wrong }), 'ni har redan svarat');
  // Laget ser sitt eget val, inget annat lags, och storbilden inget alls.
  assert.deepEqual(phone(ids[0]).slutstation.svar, { [ids[0]]: { pick: right } });
  assert.deepEqual(phone(ids[3]).slutstation.svar, {});
  assert.deepEqual(stage().slutstation.svar, {});
  let html = V.stage(stage(), g.clock.now);
  assert.equal(html.match(/class="ss-opt"/g).length, 4);
  assert.ok(!html.includes('ss-opt right') && !html.includes('ss-lok'));
  assert.match(html, /På plats · fråga 1 av 3 · rätt bild ger 1 poäng/);
  let mob = V.player(phone(ids[0]), g.clock.now);
  assert.equal(mob.match(/class="ss-tix1/g).length, 4);
  assert.equal(mob.match(/class="ss-tix1 on" disabled/g).length, 1, 'laget som är klart ser sitt val men kan inte ändra det');
  mob = V.player(phone(ids[1]), g.clock.now);
  assert.equal(mob.match(/data-ui="bild" data-i="\d"/g).length, 4);
  assert.match(mob, /data-do="klar"/);
  assert.equal(V.player(viewFor(g.room, 'tok-aud', 'player'), g.clock.now).match(/class="ss-tix1" disabled/g).length, 4, 'publiken ser bilderna');

  // Svaren: varje rätt bild ger en poäng. Ingen stämpel för närmast, ingen lokförare, och snart nästa fråga.
  g.admin({ t: 'next' });
  assert.deepEqual([s.step, s.qn], ['platssvar', 0]);
  assert.deepEqual(s.q.result.won.sort(), [ids[0], ids[2]].sort());
  assert.deepEqual(s.q.result.off, { [ids[0]]: 0, [ids[1]]: 1, [ids[2]]: 0 });
  assert.equal(s.q.result.points, 1);
  for (const id of ids) assert.equal(s.scores[id] - before[id], [ids[0], ids[2]].includes(id) ? 1 : 0, id);
  assert.deepEqual(s.platsWon ?? {}, {});
  assert.equal(s.endsAt, g.clock.now + SVAR_NEXT_MS);
  q = stage().slutstation.q;
  assert.deepEqual(q.answer, { i: right, pic: '🦌', name: 'Ren' });
  assert.equal(speechLine(stage().slutstation, g.room.teams).text, 'Rätt svar: ren.');
  html = V.stage(stage(), g.clock.now + 7000);
  assert.equal(html.match(/class="ss-opt right"/g).length, 1);
  assert.equal(html.match(/class="ss-opt dim"/g).length, 3);
  assert.equal(html.match(/class="ss-pts">\+1</g).length, 2);
  assert.match(html, /Svarade inte: /);
  assert.ok(!html.includes('ss-lok') && !html.includes('ss-race'), 'ingen lokförare och inget tågrace mellan frågorna');
  assert.match(V.player(phone(ids[0]), g.clock.now), /Rätt! \+1 poäng/);
  assert.match(V.player(phone(ids[1]), g.clock.now), /Det var inte rätt bild\./);
  assert.match(V.player(phone(ids[3]), g.clock.now), /Ni svarade inte\./);
  assert.match(V.player(phone(ids[3]), g.clock.now), /Strax kommer nästa fråga\./);
  wait(LOK_MS.platssvar + 500);
  assert.equal(lokReady(s, g.clock.now), false);
  assert.equal(g.admin({ t: 'lok' }), 'vänta lite');
  assert.equal(V.stageKey(' ', stage()), null, 'mellanslag gör ingenting mellan frågorna');

  // Andra frågan kommer av sig själv: talet. Närmast får två poäng.
  wait(SVAR_NEXT_MS);
  assert.deepEqual([s.step, s.q.kind, s.qn], ['plats', 'tal', 1]);
  assert.equal(s.endsAt, g.clock.now + PLATS_MS.tal);
  q = stage().slutstation.q;
  assert.deepEqual([q.input, q.min, q.max, q.start, q.unit, q.points, q.answer], ['number', -90, 0, -30, '°C', PLATS_POINTS, null]);
  assert.equal(speechLine(stage().slutstation, g.room.teams).text, 'Nästa fråga. Hur kallt var det när Sverige slog sitt köldrekord? Svara i grader.');
  for (const bad of [1.5, -91, 1, 'x', null, NaN]) assert.equal(g.as(ids[0], { t: 'svar', n: bad }), 'ogiltigt tal', String(bad));
  assert.equal(g.as(ids[0], { t: 'svar', pick: 1 }), 'ogiltigt tal');
  mob = V.player(phone(ids[0]), g.clock.now);
  assert.match(mob, /<div class="ss-pyear dim">−30 °C<\/div>/);
  assert.deepEqual([...mob.matchAll(/data-ui="tal" data-n="(-?\d+)"/g)].map((m) => Number(m[1])), [-40, -31, -29, -20]);
  g.as(ids[0], { t: 'svar', n: -50 });
  g.as(ids[1], { t: 'svar', n: -55 });
  g.as(ids[2], { t: 'svar', n: -10 });
  mob = V.player(phone(ids[2]), g.clock.now);
  assert.match(mob, /<div class="ss-pyear">−10 °C<\/div>/);
  assert.deepEqual([...mob.matchAll(/data-ui="tal" data-n="(-?\d+)"/g)].map((m) => Number(m[1])), [-20, -11, -9, 0], 'knapparna stannar vid gränsen');
  g.admin({ t: 'next' });
  assert.deepEqual(s.q.result.off, { [ids[0]]: 2.6, [ids[1]]: 2.4, [ids[2]]: 42.6 });
  assert.deepEqual(s.q.result.won, [ids[1]]);
  assert.equal(s.scores[ids[1]] - before[ids[1]], 2);
  assert.deepEqual(s.platsWon, { [ids[1]]: 1 });
  assert.equal(speechLine(stage().slutstation, g.room.teams).text, 'Rätt svar: minus 52,6 grader. I Vuoggatjålme i Lappland den 2 februari 1966.');
  html = V.stage(stage(), g.clock.now);
  assert.match(html, /<div class="ss-year long">−52,6 °C<\/div><p class="ss-sub">I Vuoggatjålme i Lappland den 2 februari 1966\.<\/p>/);
  assert.match(html, /<b>−55 °C<\/b><span class="ss-pts">\+2<\/span>/);
  assert.match(html, /<b>−50 °C<\/b><small>2,6 ifrån<\/small>/);
  assert.match(V.player(phone(ids[1]), g.clock.now), /Närmast! \+2 poäng/);
  assert.match(V.player(phone(ids[0]), g.clock.now), /Ni var 2,6 ifrån\./);

  // Tredje frågan: kartan. När alla har svarat klart går det fort. Efter den kör lokföraren.
  wait(SVAR_NEXT_MS);
  assert.deepEqual([s.step, s.q.kind, s.qn], ['plats', 'karta', 2]);
  assert.equal(speechLine(stage().slutstation, g.room.teams).text, 'Sista frågan. Peka ut Kiruna på kartan.');
  ids.forEach((id, i) => { g.as(id, { t: 'svar', lat: 67.9 - i * 4, lon: 20 + i * 3 }); g.as(id, { t: 'klar' }); });
  assert.equal(s.endsAt, g.clock.now + RUSH_MS);
  wait(RUSH_MS);
  assert.deepEqual([s.step, s.qn], ['platssvar', 2]);
  assert.deepEqual(s.q.result.won, [ids[0]]);
  assert.equal(s.endsAt, g.clock.now + SVAR_MS);
  assert.deepEqual(s.platsWon, { [ids[1]]: 1, [ids[0]]: 1 });
  html = V.stage(stage(), g.clock.now + 7000);
  assert.ok(html.includes('ss-lok') && html.includes('ss-race'), 'efter sista frågan kommer tågracet och lokföraren');
  assert.match(html, /På plats · fråga 3 av 3/);
  assert.equal(lokReady(s, g.clock.now), false);
  wait(LOK_MS.platssvar);
  assert.equal(lokReady(s, g.clock.now), true);
  assert.deepEqual(V.stageKey(' ', stage()), { t: 'lok' });
  assert.equal(g.admin({ t: 'lok' }), null);
  assert.deepEqual([s.step, s.journey], ['ride', 1]);
  // På en resa: högst en poäng för bilden och två gånger två för att vara närmast.
  assert.deepEqual(ids.map((id) => s.scores[id] - before[id]), [3, 2, 1, 0]);

  // Tredje resans talfråga: både 5 och 6 meter är närmast, och båda lagen får sina poäng.
  while (!(s.step === 'plats' && s.journey === 2 && s.q.kind === 'tal')) g.admin({ t: 'next' });
  const mid = { ...s.scores };
  g.as(ids[0], { t: 'svar', n: 5 });
  g.as(ids[1], { t: 'svar', n: 6 });
  g.as(ids[2], { t: 'svar', n: 9 });
  g.admin({ t: 'next' });
  assert.deepEqual(s.q.result.off, { [ids[0]]: 0, [ids[1]]: 0, [ids[2]]: 3 });
  assert.deepEqual(s.q.result.won.sort(), [ids[0], ids[1]].sort());
  assert.deepEqual(ids.map((id) => s.scores[id] - mid[id]), [2, 2, 0, 0]);
  assert.match(V.stage(stage(), g.clock.now), /<div class="ss-year long">Över 5 m<\/div>/);
  assert.equal(speechLine(stage().slutstation, g.room.teams).text, 'Rätt svar: över fem meter.');

  // En bildfråga där ingen har rätt ger ingen poäng, och ingen kallas närmast.
  while (!(s.step === 'plats' && s.journey === 3 && s.q.kind === 'bild')) g.admin({ t: 'next' });
  const late = { ...s.scores };
  const miss = (s.q.answer.i + 2) % 4;
  ids.slice(0, 3).forEach((id) => g.as(id, { t: 'svar', pick: miss }));
  g.admin({ t: 'next' });
  assert.deepEqual(s.q.result.won, []);
  assert.deepEqual(s.scores, late);
  assert.ok(!V.stage(stage(), g.clock.now).includes('ss-pts'));
  // Ett sparat läge från före frågekön har inget nummer på frågan: då är frågan resans enda.
  delete s.qn;
  delete s.qTotal;
  assert.deepEqual([stage().slutstation.q.n, stage().slutstation.q.of], [0, 1]);
  g.admin({ t: 'next' });
  assert.notEqual(s.step, 'plats');
});

test('utan frågor på plats har kvällens program inga, och lottade resor har en som förut', () => {
  const g = setup(3, 2);
  g.admin({ t: 'setGame', game: 'slutstation' });
  g.admin({ t: 'setProgram', id: 'jul2026' });
  g.admin({ t: 'setPlats', on: false });
  g.admin({ t: 'start' });
  const s = g.room.slutstation;
  while (s.step !== 'arrive') g.admin({ t: 'next' });
  g.admin({ t: 'next' });
  assert.deepEqual([s.step, s.journey], ['ride', 1]);

  const h = setup(3, 2);
  h.admin({ t: 'setGame', game: 'slutstation' });
  h.admin({ t: 'start' });
  const r = h.room.slutstation;
  while (r.step !== 'arrive') h.admin({ t: 'next' });
  h.admin({ t: 'next' });
  assert.deepEqual([r.step, r.qn, r.qTotal], ['plats', 0, 1]);
  assert.ok(['karta', 'ar', 'melodi'].includes(r.q.kind));
  const q = viewFor(h.room, null, 'stage').slutstation.q;
  assert.deepEqual([q.n, q.of, q.points, q.options], [0, 1, PLATS_POINTS, null]);
  assert.match(V.stage(viewFor(h.room, null, 'stage'), h.clock.now), /På plats · (Peka på kartan|Gissa året|Melodin) · närmast får 2 poäng/);
  h.admin({ t: 'next' });
  assert.equal(r.step, 'platssvar');
  h.admin({ t: 'next' });
  assert.deepEqual([r.step, r.journey], ['ride', 1]);
});

// ---- värdens foton, som klarnar under resan ----

import { fotoNow } from '../games/slutstation/game.js';

test('värdens foto klarnar station för station, och den skarpa bilden kommer vid ankomsten', () => {
  const g = setup(4, 3);
  g.admin({ t: 'setGame', game: 'slutstation' });
  g.admin({ t: 'setProgram', id: 'jul2026' });
  // Servern säger till när ett foto är upplagt. Ingen annan får det, och nyckeln ska gå att ha som mapp.
  assert.equal(g.as('rod', { t: 'foto', key: 'jul2026-1' }), 'bara servern säger det');
  for (const bad of ['', 'Fel', '../x', 'a b', '__proto__', 7, null]) assert.equal(g.admin({ t: 'foto', key: bad }), 'ogiltig nyckel', String(bad));
  assert.equal(g.admin({ t: 'foto', key: 'jul2026-1', by: 'Anna Andersson', licens: 'CC BY-SA 4.0' }), null);
  assert.equal(g.admin({ t: 'foto', key: 'jul2026-2', by: '<script>x</script>'.repeat(20) }), null);
  assert.equal(g.room.foton['jul2026-2'].by.length, 80);
  assert.ok(!/[<>]/.test(g.room.foton['jul2026-2'].by));
  assert.equal(g.admin({ t: 'fotoBort', key: 'finns-inte' }), 'fotot finns inte');
  assert.equal(g.as('rod', { t: 'fotoBort', key: 'jul2026-2' }), 'bara värden får göra det');
  // Värden ser vilka foton som finns och vilka programmet vill ha. Titlarna ritas aldrig i lobbyn.
  const admin = viewFor(g.room, null, 'admin');
  assert.deepEqual(admin.foton, ['jul2026-1', 'jul2026-2']);
  assert.equal(admin.fotoJobb.length, 4);
  const lobby = V.lobby(admin);
  assert.match(lobby, /2 av 4 foton finns på servern/);
  assert.match(lobby, /data-ui="foton">Hämta fotona igen</);
  for (const j of admin.fotoJobb) assert.ok(!lobby.includes(j.titel) && !lobby.includes(j.titel.split(' ')[0]), 'fotots titel står i lobbyn');
  // Varje foto har en titel på Commons, och upphovsman och licens att falla tillbaka på. Egna steg är
  // fem bredder som växer, från några få punkter till högst 80: fotot ska klarna, aldrig bli suddigare.
  for (const j of admin.fotoJobb) {
    assert.match(j.titel, /^[^/\\:]+\.jpe?g$/i);
    assert.ok(j.av && j.licens, `foto ${j.key} saknar upphovsman eller licens`);
    if (!j.steg) continue;
    assert.equal(j.steg.length, 5);
    assert.ok(j.steg.every((w, i) => Number.isInteger(w) && w >= 3 && w <= 80 && (i === 0 || w > j.steg[i - 1])), `foto ${j.key} har stegen ${j.steg}`);
  }
  for (const who of [viewFor(g.room, 'tok-rod', 'player'), viewFor(g.room, null, 'stage')]) assert.deepEqual([who.foton, who.fotoJobb], [undefined, undefined]);
  assert.equal(fotoNow(g.room), null, 'i lobbyn finns inget foto att visa');

  g.admin({ t: 'start' });
  const s = g.room.slutstation;
  assert.equal(fotoNow(g.room), null, 'inte i introt heller');
  g.admin({ t: 'next' });
  const stage = () => viewFor(g.room, null, 'stage');
  const phone = () => viewFor(g.room, 'tok-rod', 'player');
  const v = g.room.foton['jul2026-1'].v;
  // Barnresan: en version per station, från den suddigaste. Fotot fyller storbilden bakom biljetterna.
  for (let st = 0; st < 5; st++) {
    assert.deepEqual(fotoNow(g.room), { key: 'jul2026-1', level: st });
    for (const view of [stage(), phone()]) assert.deepEqual(view.slutstation.foto, { n: st, k: `0.${v}` });
    const html = V.stage(stage(), g.clock.now);
    const want = st === 0 ? [0] : [st - 1, st]; // den förra versionen ligger under medan den nya tonar in
    assert.deepEqual([...html.matchAll(/src="\/foto\/nu\/(\d)\?k=0\.\d+"/g)].map((m) => Number(m[1])), want);
    assert.match(html, /<div class="ss-fotobg ride" data-clip aria-hidden="true"><img class="ss-photo fill/);
    assert.ok(!html.includes('ss-scene'), 'i barnresan står fotot i stället för landskapet');
    assert.ok(!html.includes('/bild/nu'), 'med värdens foto visas inte fotot ur Kiwix');
    assert.match(V.player(phone(), g.clock.now), new RegExp(`src="/foto/nu/${st}\\?k=0\\.${v}"`));
    if (st < 4) g.admin({ t: 'next' });
  }
  while (s.step === 'ride') g.admin({ t: 'next' });
  // Framme: den skarpa bilden fyller storbilden, med namnet på den som tog den.
  assert.deepEqual(fotoNow(g.room), { key: 'jul2026-1', level: 5 });
  assert.deepEqual(stage().slutstation.foto, { n: 5, k: `0.${v}`, by: 'Anna Andersson', licens: 'CC BY-SA 4.0' });
  let html = V.stage(stage(), g.clock.now + 4000);
  assert.match(html, /class="ss ss-dark ss-arrive hasfoto"/);
  assert.match(html, /<div class="ss-fotobg" data-clip aria-hidden="true"><img class="ss-photo fill" src="\/foto\/nu\/5\?k=/);
  assert.match(html, /<p class="ss-fotoby" data-solo>Foto: Anna Andersson, CC BY-SA 4\.0<\/p>/);
  assert.ok(!html.includes('ss-scene'), 'fotot står i stället för landskapet');
  assert.match(V.player(phone(), g.clock.now + 4000), /<div class="ss-pphoto"><img class="ss-photo " src="\/foto\/nu\/5\?k=[^"]+"[^>]*><span>Foto: Anna Andersson, CC BY-SA 4\.0<\/span>/);
  // Fotot står kvar under frågorna på plats.
  g.admin({ t: 'next' });
  assert.deepEqual([s.step, fotoNow(g.room).level], ['plats', 5]);

  // Vuxenresan: fotot står i en ram bredvid ledtråden, lika stort hela resan. Från 4 poäng ligger kartan
  // som en liten ruta i fotots hörn, med texten om ringen under.
  while (!(s.step === 'ride' && s.journey === 1)) g.admin({ t: 'next' });
  html = V.stage(stage(), g.clock.now);
  assert.match(html, /<div class="ss-aside"><div class="ss-frame foto" data-solo><img class="ss-photo fill/);
  assert.ok(!html.includes('ss-resa wide'), 'ledtråden delar bredden med fotot');
  g.admin({ t: 'next' }); g.admin({ t: 'next' }); g.admin({ t: 'next' });
  assert.equal(s.station, 3);
  html = V.stage(stage(), g.clock.now);
  assert.match(html, /<div class="ss-aside"><div class="ss-frame foto" data-solo><img class="ss-photo fill[^>]*><img class="ss-photo fill[^>]*><div class="ss-frame map inset"><svg.*<\/svg><\/div><\/div><p class="ss-cap">Någonstans i ringen<\/p><\/div>/s);
  assert.equal(html.split('class="ss-frame map').length - 1, 1, 'kartan ritas en gång');
  // Tas fotot bort försvinner det ur spelet direkt.
  assert.equal(g.admin({ t: 'fotoBort', key: 'jul2026-2' }), null);
  assert.equal(fotoNow(g.room), null);
  assert.equal(stage().slutstation.foto, null);
  assert.ok(!V.stage(stage(), g.clock.now).includes('/foto/nu/'));
  // En resa utan foto på servern, och en kväll med lottade resmål, har inget.
  while (!(s.step === 'ride' && s.journey === 2)) g.admin({ t: 'next' });
  assert.equal(fotoNow(g.room), null);
  const h = setup(3, 2);
  h.admin({ t: 'foto', key: 'jul2026-1' });
  h.admin({ t: 'setGame', game: 'slutstation' });
  h.admin({ t: 'start' });
  h.admin({ t: 'next' });
  assert.equal(fotoNow(h.room), null);
  assert.equal(viewFor(h.room, null, 'stage').slutstation.foto, null);
  // Ett sparat läge från före fotona saknar listan över foton.
  delete h.room.foton;
  normalize(h.room);
  assert.deepEqual(h.room.foton, {});
});

test('ankomstkartan: resmålet, namnet och lagens nålar ligger inom den del av kartan som alltid syns', () => {
  // Kartans ruta är olika bred med en och två rader svarskort och på olika skärmar, och kartan klipps
  // där den inte ryms. Förr ritades kartan högre än rutan, så att ett resmål rakt söder om lagens
  // gissningar hamnade i kanten med namnet halvt utanför.
  const g = game(6, 5);
  const { s } = g;
  g.admin({ t: 'next' });
  while (s.step !== 'arrive') g.admin({ t: 'next' });
  const view = viewFor(g.room, null, 'stage');
  const ids = g.ids;
  // Ett litet slumptal med frö, så att provet är detsamma varje gång.
  let seed = 12345;
  const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
  const names = ['Rom', 'Rio de Janeiro', 'Köpenhamn Mw', 'San Francisco', 'Ushuaia'];
  for (let round = 0; round < 300; round++) {
    const a = view.slutstation.arrived;
    Object.assign(a, { name: names[round % names.length], lat: -50 + rnd() * 115, lon: -150 + rnd() * 300 });
    a.guesses = Object.fromEntries(ids.map((id, i) => [id, i === 0 ? { ...(a.guesses[id] ?? {}), right: true, name: a.name, points: 2 }
      : rnd() < 0.2 ? null : { right: false, name: 'Fel', points: 0, lat: -50 + rnd() * 115, lon: -150 + rnd() * 300 }]));
    const html = V.stage(view, g.clock.now + 60_000);
    const svg = html.slice(html.indexOf('<div class="ss-amap">'), html.indexOf('</svg>', html.indexOf('<div class="ss-amap">')));
    const [x0, y0, w, h] = svg.match(/viewBox="([^"]+)"/)[1].split(' ').map(Number);
    assert.ok(Math.abs(w / h - 1.45) < 0.01, 'kartan ritas i ungefär rutans form');
    const u = w / 100;
    // Rutan är mellan 1,1 och 1,7 gånger så bred som hög. Det som syns i alla de formerna:
    const safe = { x0: x0 + (w * (1 - 1.1 / 1.45)) / 2, x1: x0 + w - (w * (1 - 1.1 / 1.45)) / 2, y0: y0 + (h * (1 - 1.45 / 1.7)) / 2, y1: y0 + h - (h * (1 - 1.45 / 1.7)) / 2 };
    const inside = (x, y, what) => assert.ok(x >= safe.x0 - 1e-6 && x <= safe.x1 + 1e-6 && y >= safe.y0 - 1e-6 && y <= safe.y1 + 1e-6, `${what} i omgång ${round} (${a.name}): ${x.toFixed(1)}, ${y.toFixed(1)} utanför ${JSON.stringify(safe)}`);
    const t = svg.match(/<circle cx="([-\d.]+)" cy="([-\d.]+)" r="[-\d.]+" class="ss-target"/);
    inside(Number(t[1]) - 1.6 * u, Number(t[2]) - 1.6 * u, 'resmålets punkt');
    inside(Number(t[1]) + 1.6 * u, Number(t[2]) + 1.6 * u, 'resmålets punkt');
    for (const p of svg.matchAll(/<path class="ss-pin" d="M([-\d.]+) ([-\d.]+) /g)) {
      inside(Number(p[1]) - 1.25 * u, Number(p[2]) - 4.1 * u, 'nålens huvud');
      inside(Number(p[1]) + 1.25 * u, Number(p[2]), 'nålens spets');
    }
    const l = svg.match(/<text x="([-\d.]+)" y="([-\d.]+)" text-anchor="(\w+)" style="font-size:([-\d.]+)px" class="ss-mlabel big">/);
    const [lx, ly, size] = [Number(l[1]), Number(l[2]), Number(l[4])];
    const len = a.name.length * size * 0.6; // ungefär så bred blir texten med appens typsnitt
    const from = l[3] === 'start' ? lx : l[3] === 'end' ? lx - len : lx - len / 2;
    inside(from, ly - size * 0.75, 'namnets början');
    inside(from + len, ly + size * 0.25, 'namnets slut');
  }
});

test('programmets resmål lottas aldrig, så att ingen ser dem före kvällen', async () => {
  const { drawable } = await import('../games/slutstation/game.js');
  const { BARNMAL: KIDS } = await import('../games/slutstation/barn.js');
  const reserved = new Set(Object.values(PROGRAM).flatMap((p) => p.resor.map((r) => r.id)));
  assert.ok(reserved.size >= 4);
  assert.equal(drawable(RESMAL).length + drawable(KIDS).length, RESMAL.length + KIDS.length - reserved.size);
  // Det finns resmål kvar till den längsta kvällen av varje sort.
  assert.ok(drawable(RESMAL).length >= 6 && drawable(KIDS).length >= 6);
  // Många kvällar i alla lägen: varken planen eller någon resa går till ett av programmets resmål.
  for (let seed = 1; seed <= 120; seed++) {
    const g = setup(4, seed);
    g.admin({ t: 'setGame', game: 'slutstation' });
    g.admin({ t: 'setLage', lage: ['blandat', 'vuxen', 'barn'][seed % 3] });
    assert.equal(g.admin({ t: 'setResor', n: seed % 2 ? 4 : 6 }), null);
    assert.equal(g.admin({ t: 'start' }), null);
    const s = g.room.slutstation;
    assert.ok(![...s.plan.vuxen, ...s.plan.barn].some((id) => reserved.has(id)), `planen i kväll ${seed}`);
    let guard = 0;
    while (s.step !== 'end' && guard++ < 400) {
      if (s.step === 'ride' && s.station === 0) assert.ok(!reserved.has(s.trip.id), `resan i kväll ${seed}`);
      g.admin({ t: 'next' });
    }
    assert.equal(s.step, 'end');
    assert.ok(!g.room.travelled.some((t) => reserved.has(t.id)));
  }
  // En kväll som lottades av en äldre version har ett av programmets resmål i sin plan. Det byts ut när
  // resan börjar, mot ett resmål som inte redan står i planen.
  const g = game(4, 7);
  const s = g.room.slutstation;
  const kind = s.kinds[0];
  const secret = PROGRAM.jul2026.resor.find((r) => r.kind === kind).id;
  s.plan[kind][0] = secret;
  const before = [...s.plan[kind]];
  g.admin({ t: 'next' });
  assert.equal(s.step, 'ride');
  assert.ok(!reserved.has(s.trip.id));
  assert.ok(!before.includes(s.trip.id), 'det nya resmålet stod inte redan i planen');
  assert.equal(s.plan[kind][0], s.trip.id);
  // Programmet självt går till sina resmål.
  const p = setup(4, 3);
  p.admin({ t: 'setGame', game: 'slutstation' });
  p.admin({ t: 'setProgram', id: 'jul2026' });
  assert.equal(p.admin({ t: 'start' }), null);
  p.admin({ t: 'next' });
  assert.equal(p.room.slutstation.trip.id, PROGRAM.jul2026.resor[0].id);
});

test('en lottad vuxenresa har tre trådar per ledtråd vid 10, 8 och 4 poäng, och minst två vid 6', async () => {
  const { drawable, THREADS, THREAD_WORDS } = await import('../games/slutstation/game.js');
  const { threads } = await import('../public/slutstation-tider.js');
  assert.equal(THREADS, 3);
  const pool = drawable(RESMAL);
  assert.equal(pool.length, 61);
  for (const d of pool) {
    // Varje nivå har fakta nog, och tre av dem ryms tillsammans.
    for (const lv of [1, 2, 4]) assert.ok(d[lv].length >= 3, `${d.id} har ${d[lv].length} fakta på nivå ${lv}`);
    assert.ok((d[3] ?? []).length >= 2, `${d.id} har ${(d[3] ?? []).length} fakta på nivå 3`);
    const all = [...d[1], ...d[2], ...d[3], ...d[4]];
    assert.equal(new Set(all).size, all.length, `${d.id}: samma faktum står två gånger`);
    for (const t of all) assert.equal(threads(t).length, 1, `${d.id}: ett faktum är en mening: "${t}"`);
    // Olika datum och slump: solen och klockan ger olika långa ledtrådar vid 6 poäng.
    for (let k = 0; k < 24; k++) {
      const l = adultLadder(d, Date.UTC(2026, k % 12, 15, 9 + (k % 3) * 5, 0), seeded(k + 1));
      for (const i of [0, 1, 3]) assert.equal(threads(l.clues[i].text).length, 3, `${d.id}, ${POINTS[i]} poäng, omgång ${k}: ${l.clues[i].text}`);
      assert.ok(threads(l.clues[2].text).length >= 2, `${d.id}, 6 poäng, omgång ${k}: ${l.clues[2].text}`);
      for (const i of [0, 1, 2, 3]) {
        assert.ok(words(l.clues[i].text) <= THREAD_WORDS, `${d.id}, ${POINTS[i]} poäng: ${words(l.clues[i].text)} ord`);
        assert.deepEqual(leaks(l.clues[i].text, d), [], `${d.id}: ${l.clues[i].text}`);
      }
      const shown = l.clues.slice(0, 4).flatMap((c) => threads(c.text));
      assert.equal(new Set(shown).size, shown.length, `${d.id}: en tråd visas två gånger under resan`);
    }
  }
});

test('lokföraren kan inte häva värdens stopp', () => {
  const g = game();
  const { s } = g;
  g.admin({ t: 'pause' });
  const stage = () => viewFor(g.room, null, 'stage');
  assert.equal(g.admin({ t: 'lok' }), 'tåget är stoppat av värden');
  assert.equal(s.step, 'intro');
  assert.doesNotMatch(V.stage(stage(), g.clock.now), /data-stage="lok"/, 'knappen syns inte medan tåget är stoppat');
  assert.equal(V.stageKey(' ', stage()), null);
  g.admin({ t: 'pause' });
  assert.match(V.stage(stage(), g.clock.now), /data-stage="lok"/);
  assert.equal(g.admin({ t: 'lok' }), null);
  assert.equal(s.step, 'ride');
});

test('mobilen läser bara upp de meningar som har visats', () => {
  const text = 'Första meningen kommer genast här. Den andra kommer lite senare. Den tredje kommer sist av alla.';
  const [, b, c] = threadPlan(text, 1);
  const g = { station: 1, stationMs: 40_000, endsAt: 40_000, now: 0 };
  const r = V.readable(g, text, 1000);
  assert.equal(V.shownText(r, 1000), 'Första meningen kommer genast här.');
  assert.equal(V.shownText(r, 1000 + b.at), 'Första meningen kommer genast här. Den andra kommer lite senare.');
  assert.equal(V.shownText(r, 1000 + c.at), text);
  // Står tåget stilla kommer inga nya meningar, hur länge man än väntar.
  assert.equal(V.shownText(V.readable({ ...g, paused: true, pauseLeft: 40_000 }, text, 1000), 900_000), 'Första meningen kommer genast här.');
  const h = game();
  h.admin({ t: 'next' });
  const phone = V.player(viewFor(h.room, `tok-${h.ids[0]}`, 'player'), h.clock.now);
  assert.match(phone, /data-do="say" data-clue="1"/, 'hela ledtråden ligger inte i knappen');
});

test('år och tal ställs in med hundrasteg när det kan vara långt, och håller sig inom gränserna', () => {
  const g = game();
  const { s, ids } = g;
  while (s.step !== 'plats') g.admin({ t: 'next' });
  const show = (q) => { s.q = q; s.answers = {}; return V.player(viewFor(g.room, `tok-${ids[0]}`, 'player'), g.clock.now); };
  const has = (html, ui) => [...html.matchAll(new RegExp(`data-ui="${ui}" data-n="(-?\\d+)"`, 'g'))].map((m) => Number(m[1]));
  assert.deepEqual(has(show({ kind: 'ar', input: 'year', key: 'x', text: 'När?', answer: { year: 1523 } }), 'year'), [1850, 1940, 1949, 2050, 1960, 1951]);
  assert.deepEqual(has(show({ kind: 'musik', input: 'year', key: 'x', text: 'När?', track: {}, answer: { year: 1985 } }), 'year'), [1975, 1984, 1986, 1995]);
  assert.deepEqual(has(show({ kind: 'tal', input: 'number', key: 'x', text: 'Hur många?', min: 0, max: 500, start: 60, answer: { n: 300 } }), 'tal'), [0, 50, 59, 160, 70, 61]);
  assert.deepEqual(has(show({ kind: 'tal', input: 'number', key: 'x', text: 'Hur många?', min: 0, max: 30, start: 5, answer: { n: 3 } }), 'tal'), [0, 4, 6, 15]);
});

test('värden svarar åt ett lag utan mobil också på plats, utan att se andra lags svar', () => {
  const g = game();
  const { s, ids } = g;
  while (s.step !== 'plats') g.admin({ t: 'next' });
  s.q = { kind: 'ar', input: 'year', key: 'x', text: 'När var det?', answer: { year: 1523 } };
  g.as(ids[0], { t: 'svar', year: 1777 });
  const view = () => viewFor(g.room, null, 'admin');
  // En låtsad sida: knapparna trycks genom de lyssnare som värdsidan lägger på.
  const clicks = [];
  const card = { set outerHTML(html) { this.html = html; }, html: '' };
  const app = { addEventListener: (type, f) => { if (type === 'click') clicks.push(f); }, querySelector: (q) => (q === '#ss-proxy' ? card : null) };
  const link = { send: (msg) => assert.equal(g.admin(msg), null) };
  const press = (dataset) => { for (const f of clicks) f({ target: { closest: (q) => (q === '#ss-proxy [data-ui]' ? { dataset } : null) } }); };
  V.adminAfter(app, view(), link);
  assert.match(V.admin(view(), g.clock.now, ''), /Ett lag utan mobil/);
  press({ ui: 'proxy', team: ids[3] });
  assert.match(card.html, /data-ui="year"/);
  assert.doesNotMatch(card.html, /data-do="klar"/, 'klart går att trycka först när laget har svarat');
  press({ ui: 'year', n: '1850' });
  assert.deepEqual(s.answers[ids[3]], { year: 1850 });
  const html = V.admin(view(), g.clock.now, '');
  assert.match(html, /class="ss-pyear">1850</);
  assert.match(html, new RegExp(`data-do="klar" data-team="${ids[3]}"`));
  press({ ui: 'proxy', team: ids[0] });
  assert.doesNotMatch(card.html, /1777/, 'ett annat lags svar visas inte för värden');
  assert.equal(g.admin({ t: 'klar', team: ids[3] }), null);
  assert.equal(s.done[ids[3]], true);
});

test('kartfrågan om musik: svaret ligger alltid inom kartan, så att det går att peka på', async () => {
  const { LATAR: MUSIK, MELODIER: MEL } = await import('../games/slutstation/platsfragor.js');
  const { boxAround, project } = await import('../public/slutstation-projektion.js');
  const [x, y, w, h] = boxAround(40, -40, 20000, 1.6); // samma ruta som platsQuestion
  for (const s of [...MUSIK.filter((l) => (l.fragor ?? ['ar', 'karta']).includes('karta')), ...MEL]) {
    const [px, py] = project(s.lat, s.lon);
    assert.ok(px > x + w * 0.03 && px < x + w * 0.97 && py > y + h * 0.03 && py < y + h * 0.97, `${s.title}: ${s.ort ?? s.land}`);
  }
});
