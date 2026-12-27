// Slutstations innehåll: resmålen, ledtrådarna, sakerna i väskan, barnens biljetter, frågorna och kvällens program.
// Spelets gång provas i slutstation.test.js och skärmarna i slutstation-vyer.test.js.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync } from 'node:fs';
import { seeded, setup } from './helpers.js';
import { RESMAL } from '../games/slutstation/resmal.js';
import { BARNMAL, EGENSKAPER } from '../games/slutstation/barn.js';
import { PROGRAM } from '../games/slutstation/program.js';
import { BAGS, FLAGS, JUNK, SAKER, VASKA, isFlag, label, thingName } from '../games/slutstation/vaska.js';
import { LATAR, MELODIER, PEKA, parseNotes } from '../games/slutstation/platsfragor.js';
import { FACTS, FACT_WORDS, POINTS, adultLadder, choose, drawable, kidsLadder, makeTrip, programLadder } from '../games/slutstation/ledtradar.js';
import { drawnQuestion, judge, readAnswer, writtenQuestion } from '../games/slutstation/plats.js';
import { STATION_MS } from '../games/slutstation/game.js';
import * as R from '../games/slutstation/rakna.js';
import { PLACE, PLACES, LETTERS, letterOf } from '../public/slutstation-platser.js';
import { project } from '../public/slutstation-projektion.js';
import { threads, threadPlan } from '../public/slutstation-tider.js';
import { BRAKES, CALLS } from '../public/slutstation-repliker.js';
import { PICTURES } from '../public/latlinjen.js';

const JULAFTON = Date.UTC(2026, 11, 24, 14, 0);
const words = (s) => s.trim().split(/\s+/).length;
// Namnet eller en form av det, i början av ett ord: "Rom" stoppar "romersk" men inte "från".
const leaks = (text, d) => {
  const names = [PLACE[d.id].name, ...PLACE[d.id].name.split(/[\s-]+/).filter((w) => w.length >= 4), ...(d.former ?? [])];
  return names.filter((n) => new RegExp(`(^|[^a-zåäö])${n.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`, 'i').test(text.toLowerCase()));
};

// ---- resmålen ----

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

test('ett faktum är en kort mening, står en gång och avslöjar inte resmålets namn', () => {
  for (const d of RESMAL) {
    const all = [1, 2, 3, 4].flatMap((lv) => d[lv] ?? []);
    assert.equal(new Set(all).size, all.length, `${d.id}: samma faktum står två gånger`);
    for (const text of all) {
      assert.deepEqual(leaks(text, d), [], `${d.id}: "${text}"`);
      assert.ok(words(text) <= 14, `${d.id}: för lång: "${text}"`);
      assert.equal(threads(text).length, 1, `${d.id}: ett faktum är en mening: "${text}"`);
      assert.match(text, /^[A-ZÅÄÖ0-9].*[.!]$/, `${d.id}: "${text}"`);
    }
    assert.deepEqual(leaks(d.sista, d), [], `${d.id}: sista`);
  }
});

test('stegen har fem korta ledtrådar för varje resmål, vilket datum och vilken slump som än gäller', () => {
  for (const d of RESMAL) {
    for (let k = 0; k < 24; k++) {
      const l = adultLadder(d, Date.UTC(2026, k % 12, 15, 9 + (k % 3) * 5, 0), seeded(k + 1));
      assert.equal(l.clues.length, 5);
      assert.deepEqual(l.clues.map((c) => c.kind), ['fakta', 'fakta', l.clues[2].kind, 'karta', 'avstånd']);
      for (const [i, c] of l.clues.entries()) {
        const where = `${d.id}, ${POINTS[i]} poäng, omgång ${k}: ${c.text}`;
        assert.ok(c.text, where);
        if (i === 4) continue;
        assert.deepEqual(leaks(c.text, d), [], where);
        assert.ok(threads(c.text).length <= FACTS, where);
        assert.ok(words(c.text) <= FACT_WORDS, `${where} (${words(c.text)} ord)`);
        // Rösten hinner läsa klart, och laget hinner tänka, före nästa station.
        assert.ok(threadPlan(c.text, i).at(-1).at < STATION_MS.vuxen - 12_000, where);
      }
      const shown = l.clues.flatMap((c) => threads(c.text));
      assert.equal(new Set(shown).size, shown.length, `${d.id}: samma mening två gånger under resan`);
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

test('ett resmål som har besökts kommer sist, de äldsta besöken först', () => {
  const pool = ['a', 'b', 'c', 'd'].map((id) => ({ id }));
  const out = choose(pool, [{ id: 'c' }, { id: 'a' }], 4, seeded(1));
  assert.deepEqual(out.slice(2), ['c', 'a']);
  assert.deepEqual(new Set(out.slice(0, 2)), new Set(['b', 'd']));
});

// ---- barnen ----

test('barnens biljetter stryks ungefär en i taget, aldrig resmålet, och varje strykning är sann', () => {
  for (const target of BARNMAL) {
    for (const key of Object.keys(EGENSKAPER)) assert.ok([true, false, null].includes(target[key]), `${target.id}: ${key} saknas`);
    for (let k = 1; k <= 40; k++) {
      const l = kidsLadder(target, seeded(k));
      assert.equal(new Set(l.tickets).size, 6);
      assert.ok(l.tickets.includes(target.id));
      assert.equal(l.clues.length, 5);
      const gone = new Set();
      for (const [i, c] of l.clues.slice(0, 4).entries()) {
        c.rules.forEach((id) => gone.add(id));
        assert.ok(6 - gone.size <= 6 - i && 6 - gone.size >= 2, `${target.id}, frö ${k}: ${6 - gone.size} biljetter kvar efter ledtråd ${i + 1}`);
        // Varje strykning bygger på en egenskap som biljetten säkert inte har.
        const key = Object.keys(EGENSKAPER).find((x) => EGENSKAPER[x].includes(c.text));
        assert.ok(key, c.text);
        for (const id of c.rules) assert.equal(BARNMAL.find((x) => x.id === id)[key], !target[key], `${target.id}: ${id} ströks av "${c.text}"`);
      }
      assert.ok(!gone.has(target.id), `${target.id}: resmålet ströks`);
      assert.deepEqual(new Set(l.clues[4].rules), new Set(l.tickets.filter((id) => id !== target.id)));
    }
  }
  for (const [yes, no] of Object.values(EGENSKAPER)) for (const text of [yes, no]) if (text) assert.ok(words(text) <= 10 && /\.$/.test(text), text);
});

// ---- väskan ----

test('varje resmål har fem saker i väskan, med bild, namn och ett skäl, från svår till lätt', () => {
  const pics = new Set(readdirSync(new URL('../public/saker/', import.meta.url)));
  assert.ok(pics.has('LICENS.txt'), 'bildernas licens följer med');
  for (const d of [...RESMAL, ...BARNMAL]) {
    const things = VASKA[d.id];
    assert.equal(things?.length, 5, d.id);
    assert.equal(new Set(things.map((t) => t.id)).size, 5, `${d.id}: samma sak två gånger`);
    for (const t of things) {
      assert.ok(isFlag(t.id) || SAKER[t.id], `${d.id}: ${t.id} har inget namn`);
      assert.ok(pics.has(`${t.id}.webp`), `${d.id}: bilden ${t.id}.webp saknas`);
      assert.ok(t.why && t.why.length <= 44 && /^[A-ZÅÄÖ0-9]/.test(t.why) && !/[.!?]$/.test(t.why), `${d.id}: skälet till ${t.id}: ${t.why}`);
      // Den sista saken får säga nästan allt: en hamburgare för Hamburg.
      if (PLACE[d.id] && t !== things.at(-1)) assert.deepEqual(leaks(thingName(t.id), d), [], `${d.id}: ${thingName(t.id)}`);
      assert.ok(label(t.id).length <= 13, `${label(t.id)} är för långt på etiketten`);
    }
    assert.ok(things.slice(0, 3).every((t) => !isFlag(t.id)), `${d.id}: flaggan kommer för tidigt`);
    assert.ok(things.filter((t) => !isFlag(t.id)).length >= 4, `${d.id}: för få saker att smuggla`);
  }
  for (const id of [...BAGS.map((b) => b.id), ...Object.keys(JUNK), 'tullare', 'tullhund', 'tjuvakare', 'kontrollant']) assert.ok(pics.has(`${id}.webp`), id);
  for (const id of Object.keys(JUNK)) assert.ok(!SAKER[id], `${id} är både skräp och en sak i väskan`);
  // Ingen bild ligger kvar utan att användas.
  const used = new Set([...Object.values(VASKA).flat().map((t) => t.id), ...BAGS.map((b) => b.id), ...Object.keys(JUNK), 'tullare', 'tullhund', 'tjuvakare', 'kontrollant']);
  const awards = ['raket', 'kompass', 'medalj', 'rullvaska', 'portfolj'];
  const tickets = Object.values(FLAGS).map((x) => `flagga-${x}`); // biljetterna till de resmål som inte har sin flagga i väskan
  for (const id of tickets) assert.ok(pics.has(`${id}.webp`), id);
  const cave = ['spoke', 'fladdermus', 'sten']; // de som skräms i Grottan. PICTURES är bilderna till Låtlinjens barnlåtar
  for (const f of pics) if (f.endsWith('.webp')) assert.ok([...used, ...awards, ...tickets, ...cave, ...Object.keys(PICTURES)].includes(f.slice(0, -5)), `${f} används inte`);
});

// ---- repliker ----

test('konduktörens repliker ryms på skylten och hinner sägas', () => {
  for (const t of CALLS) assert.ok(t.length <= 90, `${t.length} tecken: ${t}`);
  for (const t of BRAKES) assert.ok(t.includes('{who}') && t.length <= 60, t);
  assert.equal(new Set([...CALLS, ...BRAKES]).size, CALLS.length + BRAKES.length);
});

test('en ledtråd med flera meningar kommer en mening i taget, i den takt rösten läser', () => {
  // Meningar delas vid punkt, frågetecken och utropstecken. Initialer och förkortningar delar inte.
  assert.deepEqual(threads('Här finns inga bilar. Man åker gondol eller båt.'), ['Här finns inga bilar.', 'Man åker gondol eller båt.']);
  assert.deepEqual(threads('Sagoförfattaren H.C. Andersen bodde här större delen av sitt liv.'), ['Sagoförfattaren H.C. Andersen bodde här större delen av sitt liv.']);
  assert.deepEqual(threads('Det ligger ca. 30 mil bort. Ja! Där bor många älgar'), ['Det ligger ca. 30 mil bort. Ja!', 'Där bor många älgar']);
  assert.deepEqual(threads('Vad heter staden? Den ligger vid havet.'), ['Vad heter staden?', 'Den ligger vid havet.']);
  assert.deepEqual(threads('En mening utan punkt'), ['En mening utan punkt']);
  assert.deepEqual(threads(''), []);
  // Vid resans första station säger rösten först vilken resa det är, och då väntar den andra meningen längre.
  const text = 'Ett två tre fyra. Fem sex sju. Åtta nio tio elva tolv.';
  const [a, b, c] = threadPlan(text, 2).map((p) => p.at);
  assert.ok(a < b && b < c);
  assert.equal(c - b, threadPlan(text, 0)[2].at - threadPlan(text, 0)[1].at);
  assert.ok(threadPlan(text, 0)[1].at > b);
});

// ---- frågorna ----

test('orterna, melodierna och låtarna: allt går att peka på och spela', () => {
  for (const id of PEKA) assert.ok(PLACE[id], id);
  for (const m of MELODIER) {
    const notes = parseNotes(m.notes);
    assert.ok(notes.length >= 12 && notes.every((n) => n.beats > 0 && (n.midi == null || (n.midi > 40 && n.midi < 100))), m.id);
  }
  for (const s of LATAR) assert.ok(s.artist && s.title && s.year >= 1950 && s.year <= 2026 && s.ort && !('fragor' in s), s.title);
  // Svaret ligger alltid inom kartan, en bit från kanten.
  const g = setup(2, 3);
  g.admin({ t: 'setGame', game: 'slutstation' });
  g.admin({ t: 'start' });
  g.admin({ t: 'next' });
  for (const speaker of ['', 'media_player.kok']) {
    g.room.slutstation.speaker = speaker;
    for (const kind of ['karta', 'musik']) {
      for (let i = 0; i < 60; i++) {
        const q = drawnQuestion(g.room, kind, g.rng);
        const [x, y, w, h] = q.box;
        const [px, py] = project(q.answer.lat, q.answer.lon);
        assert.ok(px > x + w * 0.03 && px < x + w * 0.97 && py > y + h * 0.03 && py < y + h * 0.97, `${q.kind}: ${q.answer.name} hamnar utanför kartan`);
        assert.match(q.text, /kartan\.$/);
      }
    }
  }
});

test('närmast på kartan vinner, och lika nära vinner båda', () => {
  const q = { kind: 'karta', input: 'map', answer: { name: 'Rom', lat: 41.9, lon: 12.5 } };
  assert.deepEqual(judge(q, { a: { lat: 41.9, lon: 12.5 }, b: { lat: 48, lon: 2 } }).won, ['a']);
  assert.deepEqual(judge(q, { a: { lat: 45, lon: 9 }, b: { lat: 45, lon: 9 } }).won, ['a', 'b']);
  assert.deepEqual(judge(q, {}).won, []);
  for (const bad of [{}, { lat: 91, lon: 0 }, { lat: 1, lon: 181 }, { lat: '1', lon: 2 }, { lat: NaN, lon: 1 }]) assert.equal(readAnswer(q, bad), 'ogiltig plats');
  assert.deepEqual(readAnswer(q, { lat: 1.23456, lon: 2.34567, by: 'x' }), { lat: 1.235, lon: 2.346 });
  // Ett tal kan ha ett spann som svar, och allt i spannet är rätt.
  const n = { kind: 'tal', input: 'number', min: 0, max: 100, answer: { n: [40, 50] } };
  assert.deepEqual(judge(n, { a: { n: 45 }, b: { n: 50 }, c: { n: 52 } }), { off: { a: 0, b: 0, c: 2 }, won: ['a', 'b'] });
  assert.equal(readAnswer(n, { n: 101 }), 'ogiltigt tal');
  // I bildfrågan vinner alla som valde rätt, och ingen om ingen hade rätt.
  const p = { kind: 'bild', input: 'pick', options: [{}, {}, {}, {}], answer: { i: 2 } };
  assert.deepEqual(judge(p, { a: { pick: 2 }, b: { pick: 1 } }).won, ['a']);
  assert.deepEqual(judge(p, { a: { pick: 0 }, b: { pick: 1 } }).won, []);
  assert.equal(readAnswer(p, { pick: 4 }), 'ogiltigt val');
});

// ---- kvällens program ----

test('programmets resmål lottas aldrig, så att ingen ser dem före kvällen', () => {
  const reserved = new Set(Object.values(PROGRAM).flatMap((p) => p.resor.map((r) => r.id)));
  assert.ok(reserved.size >= 4);
  assert.equal(drawable(RESMAL).length + drawable(BARNMAL).length, RESMAL.length + BARNMAL.length - reserved.size);
  // Det finns resmål kvar till den längsta kvällen av varje sort.
  assert.ok(drawable(RESMAL).length >= 6 && drawable(BARNMAL).length >= 6);
  for (let seed = 1; seed <= 90; seed++) {
    const g = setup(2, seed);
    g.admin({ t: 'setGame', game: 'slutstation' });
    g.admin({ t: 'setLage', lage: ['blandat', 'vuxen', 'barn'][seed % 3] });
    assert.equal(g.admin({ t: 'setResor', n: seed % 2 ? 4 : 6 }), null);
    assert.equal(g.admin({ t: 'start' }), null);
    const s = g.room.slutstation;
    assert.ok(![...s.plan.vuxen, ...s.plan.barn].some((id) => reserved.has(id)), `planen i kväll ${seed}`);
    for (let guard = 0; s.step !== 'end' && guard < 400; guard++) {
      if (s.step === 'ride' && s.station === 0) assert.ok(!reserved.has(s.trip.id), `resan i kväll ${seed}`);
      g.admin({ t: 'next' });
    }
    assert.equal(s.step, 'end');
    assert.ok(!g.room.travelled.some((t) => reserved.has(t.id)));
  }
});

test('kvällens program: varje resa finns, ledtrådarna avslöjar inget och varje uppgift har en källa', () => {
  for (const [key, p] of Object.entries(PROGRAM)) {
    assert.ok(p.resor.length >= 4 && p.resor.length <= 6, key);
    assert.equal(new Set(p.resor.map((r) => r.id)).size, p.resor.length, 'inget resmål två gånger');
    for (const [no, r] of p.resor.entries()) {
      const where = `${key}, resa ${no + 1}`;
      if (r.kind === 'barn') {
        assert.ok(BARNMAL.some((b) => b.id === r.id), where);
        assert.ok(words(r.efter) >= 6 && words(r.efter) <= 22, `${where}: det rösten berättar vid ankomsten`);
        assert.ok(r.kalla.length, where);
        continue;
      }
      const d = RESMAL.find((x) => x.id === r.id);
      assert.ok(d, where);
      assert.equal(r.steg.length, 4, `${where}: ledtrådar för 10, 8, 6 och 4 poäng`);
      const place = PLACE[r.id];
      const hidden = [place.name, ...place.name.split(/[\s-]+/).filter((w) => w.length >= 4), ...(d.former ?? []), place.land].map((x) => x.toLowerCase());
      for (const [i, s] of r.steg.entries()) {
        const at = `${where}, ${POINTS[i]} poäng`;
        for (const h of hidden) assert.ok(!s.text.toLowerCase().includes(h), `${at}: ledtråden avslöjar resmålet`);
        assert.ok(words(s.text) >= 12 && words(s.text) <= 34, `${at}: ${words(s.text)} ord`);
        assert.ok(words(s.why) >= 3 && words(s.why) <= 13, `${at}: förklaringen är ${words(s.why)} ord`);
        assert.ok(Array.isArray(s.kalla) && s.kalla.length >= 1, `${at}: källa saknas`);
        assert.equal(threads(s.text).length, 3, at);
        // Alla meningar har kommit i god tid före nästa station.
        assert.ok(threadPlan(s.text, i).at(-1).at < STATION_MS.written - 10_000, `${at}: sista meningen kommer för sent`);
      }
      const ladder = programLadder(d, r, seeded(3));
      assert.deepEqual(ladder.clues.map((c) => c.kind), ['fakta', 'fakta', 'fakta', 'karta', 'avstånd']);
      assert.ok(ladder.clues[4].text.endsWith(`${r.sista}.`), where);
      assert.deepEqual(ladder.why.map((w) => w.p), [10, 8, 6, 4]);
      assert.ok(R.distanceKm(ladder.circle, place) < ladder.circle.km, `${where}: resmålet ligger i cirkeln`);
      assert.ok(makeTrip('vuxen', r.id, r, JULAFTON, seeded(1)).written, `${where}: skrivna ledtrådar ger längre stationer`);
    }
  }
});

test('kvällens program: varje resa har tre frågor på plats, en bild, ett tal och kartan', () => {
  for (const [key, p] of Object.entries(PROGRAM)) {
    for (const [no, r] of p.resor.entries()) {
      const where = `${key}, resa ${no + 1}`;
      assert.deepEqual(r.plats.map((q) => q.kind), ['bild', 'tal', 'karta'], where);
      const [bild, tal, karta] = r.plats;
      assert.match(bild.text, /\?$/, where);
      for (const i of [0, 1]) assert.equal(new Set(bild.val.map((v) => v[i])).size, 4, where);
      for (const [pic, name] of bild.val) assert.ok(pic && name && name.length <= 10, where);
      assert.ok(Number.isInteger(bild.ratt) && bild.ratt >= 0 && bild.ratt < 4, where);
      // Talfrågan: svaret ligger inom gränserna, knapparna börjar en bit ifrån, och svaret har en källa.
      const [lo, hi] = Array.isArray(tal.svar) ? tal.svar : [tal.svar, tal.svar];
      assert.ok(tal.min <= tal.start && tal.start <= tal.max && tal.min < lo && lo <= hi && hi < tal.max, where);
      assert.ok(tal.start < lo - 2 || tal.start > hi + 2, `${where}: knapparna börjar på svaret`);
      assert.ok(tal.visa && tal.visa.length <= 9 && tal.enhet && tal.kalla.length, where);
      // Kartfrågan: en ort ur ortlistan, som inte är resmålet, på en karta där orten syns.
      const ort = PLACE[karta.ort];
      assert.ok(ort && karta.ort !== r.id, where);
      for (let seed = 1; seed <= 20; seed++) {
        const q = writtenQuestion(karta, seeded(seed));
        const [x, y, w, h] = q.box;
        const [px, py] = project(ort.lat, ort.lon);
        assert.ok(px > x + w * 0.04 && px < x + w * 0.96 && py > y + h * 0.04 && py < y + h * 0.96, `${where}: orten hamnar utanför kartan (frö ${seed})`);
      }
      // Bilderna blandas, och den rätta följer med.
      const seen = new Set();
      const rnd = seeded(11);
      for (let k = 0; k < 60; k++) {
        const q = writtenQuestion(bild, rnd);
        assert.deepEqual(q.options[q.answer.i], { pic: bild.val[bild.ratt][0], name: bild.val[bild.ratt][1] });
        seen.add(q.answer.i);
      }
      assert.equal(seen.size, 4, `${where}: den rätta bilden står inte alltid på samma plats`);
    }
  }
});
