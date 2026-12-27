// Slutstation: ett tåg går mot ett hemligt resmål. Vid varje station kommer en ledtråd, från svår
// till lätt, och poängen sjunker: 10, 8, 6, 4, 2. Ett lag som tror att det vet drar i nödbromsen.
// Då stannar tåget, laget har stationens poäng i handen och väljer sitt svar medan tåget står stilla.
// Fel svar ger noll, aldrig minus.
// Barnresor och vuxenresor varvas. I barnresan väljer barnen bland sex bildbiljetter, och en biljett
// som en ledtråd utesluter stryks vid nästa station.
// Inspirerat av tv-formatet med tåg och ledtrådar. Namn, ledtrådar och grafik är egna.

import { ljus } from '../ljus.js';
import { RESMAL } from './resmal.js';
import { BARNMAL, EGENSKAPER } from './barn.js';
import { PLACE } from '../../public/slutstation-platser.js';
import { boxAround, project, SIZE } from '../../public/slutstation-projektion.js';
import { AR, PEKA, MELODIER, LATAR } from './platsfragor.js';
import * as R from './rakna.js';
import { speechLine } from '../../public/slutstation-repliker.js';
import { revealEnd, lokAfter } from '../../public/slutstation-tider.js';
import { PROGRAM } from './program.js';

export const meta = {
  icon: '🚂',
  name: 'Slutstation',
  tagline: 'Vart är vi på väg?',
  about: 'Ledtrådar från svåra till lätta. Dra i nödbromsen när ni tror att ni vet vart tåget ska, och svara medan det står stilla. Barnresor med bilder och vuxenresor med fakta, varannan gång. 25–40 minuter.',
  facts: ['Klura', '25–40 minuter', 'Från två personer'],
  teams: [2, 6],
};

export const POINTS = [10, 8, 6, 4, 2];
export const STATIONS = POINTS.length;
export const STATION_MS = { barn: 20_000, vuxen: 30_000 };
export const INTRO_MS = 20_000;
// Ankomsten varar tills alla lags svar har visats, ett i taget, och en stund till: längre när ställningen
// visas som tågrace (utan fråga på plats). Tiderna för svaren står i public/slutstation-tider.js.
export const ARRIVE_AFTER = { plats: 9000, race: 15_000 };
export const arriveMs = (g, guesses, teams, why) => revealEnd(guesses, teams, why) + (g.platsOn ? ARRIVE_AFTER.plats : ARRIVE_AFTER.race);
export const RUSH_MS = 3_000; // när alla lag har svarat går tåget fram direkt
export const ANSWER_MS = 20_000; // så länge har ett lag på sig att svara efter nödbromsen. Tåget står stilla under tiden.
export const BRAKE_MS = 3_000; // så länge står tåget minst stilla vid en nödbroms, så att alla hinner se vem som drog
export const RESUME_MS = 2_000; // så länge rullar tåget minst efter ett stopp innan nästa station kommer
export const JOURNEYS = [4, 6];
export const REMEMBER = 200; // så många resor sparas i resedagboken, så att samma resmål inte kommer för ofta
// På plats: en fråga efter varje resa som alla lag svarar på samtidigt. Närmast får PLATS_POINTS.
// I kvällens program är det tre frågor per resa: en bildfråga där varje rätt svar ger BILD_POINTS,
// en fråga om ett tal och en om kartan, där det lag som är närmast får PLATS_POINTS.
export const PLATS_KINDS = ['karta', 'ar', 'melodi'];
export const PLATS_KINDS_BARN = ['karta', 'melodi']; // bara barn: inga årtal
export const LAGEN = ['blandat', 'vuxen', 'barn']; // blandat: varannan resa barn, varannan vuxen
// Hela världen, för barnens kartfråga: alla barnresmål från Hawaii till Japan och Australien.
const WORLD = (() => {
  const [, top] = project(72, 0);
  const [, bottom] = project(-46, 0);
  return [0, top, SIZE, bottom - top];
})();
export const PLATS_MS = { karta: 30_000, ar: 30_000, melodi: 45_000, musik: 45_000, bild: 20_000, tal: 25_000 };
export const SVAR_MS = 12_000;
export const SVAR_NEXT_MS = 9000; // så länge visas svaren när en fråga till väntar
export const PLATS_POINTS = 2;
export const BILD_POINTS = 1;
// Frågorna på plats för resan: kvällens program har sina egna, annars lottas en.
const programQuestions = (g) => (g.program ? PROGRAM[g.program]?.resor[g.journey]?.plats : null) ?? null;
const lastQuestion = (g) => (g.qn ?? 0) + 1 >= (g.qTotal ?? 1);
export const FIRST_BONUS = 1; // till laget som drog i spaken först av dem som hade rätt
export const LOK_MS = { platssvar: 6000 }; // så länge visas svaren på plats innan lokföraren får trycka. Vid ankomsten: när alla svar har visats.
// Om lokföraren får trycka nu. Samma regel ritar knappen på storbilden.
export function lokReady(g, now) {
  if (g.step === 'intro') return true;
  if (g.step === 'arrive') return now - (g.results.at(-1)?.at ?? now) >= (g.lokAt ?? 7000);
  // Mellan två frågor på plats går spelet vidare av sig självt. Lokföraren kör när den sista är besvarad.
  if (g.step === 'platssvar') return lastQuestion(g) && now - (g.q?.result?.at ?? now) >= LOK_MS.platssvar;
  return false;
}
export const PHOTO_STATION = { vuxen: 3, barn: 2 }; // stationen där fotot visas första gången
export const YEAR_START = 1950;

const shuffle = (list, rng) => {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};
const pick = (list, rng) => list[Math.floor(rng() * list.length)];

// Resmålen i kvällens program lottas aldrig. Den som provspelar före kvällen ska inte få se dem i förväg.
const RESERVED = new Set(Object.values(PROGRAM).flatMap((p) => p.resor.map((r) => r.id)));
export const drawable = (pool) => pool.filter((d) => !RESERVED.has(d.id));

// Resmål som inte har besökts kommer först, sedan de som besöktes för längst sedan.
export function choose(pool, travelled, n, rng) {
  const last = new Map(travelled.map((t, i) => [t.id, i]));
  const fresh = shuffle(pool.filter((p) => !last.has(p.id)), rng);
  const old = pool.filter((p) => last.has(p.id)).sort((a, b) => last.get(a.id) - last.get(b.id));
  return [...fresh, ...old].slice(0, n).map((p) => p.id);
}

// En ledtråd i en vuxenresa har upp till tre trådar, en mening var, som tillsammans är högst så här
// många ord. Fler ryms inte läsbart på storbilden under en station.
export const THREADS = 3;
export const THREAD_WORDS = 30;
const wordCount = (t) => t.trim().split(/\s+/).length;

// Alla sätt att välja n saker ur en lista.
function combos(list, n) {
  if (n === 0) return [[]];
  if (list.length < n) return [];
  const [first, ...rest] = list;
  return [...combos(rest, n - 1).map((c) => [first, ...c]), ...combos(rest, n)];
}

// Så många fakta som ryms, högst max och helst så många som möjligt, i slumpad ordning.
function someFacts(list, max, budget, rng) {
  for (let n = Math.min(max, list.length); n > 0; n--) {
    const fits = combos(list, n).filter((c) => c.reduce((sum, t) => sum + wordCount(t), 0) <= budget);
    if (fits.length) return shuffle(pick(fits, rng), rng);
  }
  return [];
}

// Stegen för en vuxenresa. Ledtrådarna för 10, 8 och 4 poäng har upp till tre fakta var ur resmålets
// lista för den nivån. 6-poängsledtråden räknas ut (sol, klocka eller Säffle-måttet) och får sällskap av
// fakta ur nivå 3. 2-poängsledtråden är avståndet från Säffle.
export function adultLadder(d, now, rng) {
  const place = { ...PLACE[d.id], tz: d.tz, pop: d.pop };
  const used = new Set();
  // Fakta ur den första nivån som har några kvar. Reservnivåerna ger en enda, som förr.
  const facts = (max, budget, ...levels) => {
    for (const [i, lv] of levels.entries()) {
      const got = someFacts((d[lv] ?? []).filter((t) => !used.has(t)), i ? 1 : max, budget, rng);
      if (got.length) { got.forEach((t) => used.add(t)); return got; }
    }
    return [];
  };
  const text = (list) => list.join(' ') || null;
  const computed = [R.sunClue(place, now), R.clockClue(place, now), R.saffleClue(place)].filter(Boolean);
  const six = computed.length ? pick(computed, rng) : null;
  const km = R.distanceKm(R.HOME, place);
  return {
    clues: [
      { kind: 'fakta', text: text(facts(THREADS, THREAD_WORDS, 1, 2)) },
      { kind: 'fakta', text: text(facts(THREADS, THREAD_WORDS, 2, 1)) },
      six
        ? { kind: 'uträknat', text: text([six, ...facts(THREADS - 1, THREAD_WORDS - wordCount(six), 3)]) }
        : { kind: 'fakta', text: text(facts(THREADS, THREAD_WORDS, 3, 1, 2, 4)) },
      { kind: 'karta', text: text(facts(THREADS, THREAD_WORDS, 4, 2, 1)) },
      { kind: 'avstånd', text: R.distanceClue(place, d.sista) },
    ],
    ...onMap(place, km, rng),
  };
}

// Kartan i en vuxenresa. Cirkeln vid 4 poäng: resmålet ligger någonstans i den, men inte i mitten.
// Ringen vid 2 poäng: avståndet från Säffle.
function onMap(place, km, rng) {
  const radius = Math.min(800, Math.max(120, km * 0.12));
  const off = radius * (0.25 + 0.45 * rng());
  const dir = rng() * 2 * Math.PI;
  return {
    circle: {
      lat: place.lat + (off * Math.cos(dir)) / 111,
      lon: place.lon + (off * Math.sin(dir)) / (111 * Math.cos((place.lat * Math.PI) / 180)),
      km: Math.round(radius),
    },
    ring: { km: Math.round(km), dir: R.direction(R.bearing(R.HOME, place)) },
  };
}

// Stegen för en vuxenresa i kvällens program: skrivna ledtrådar för 10, 8, 6 och 4 poäng, var och en
// med en förklaring som visas vid ankomsten. Ledtråden för 2 poäng är avståndet från Säffle, som vanligt.
export function programLadder(d, resa, rng) {
  const place = { ...PLACE[d.id], tz: d.tz, pop: d.pop };
  const km = R.distanceKm(R.HOME, place);
  return {
    clues: [
      ...resa.steg.map((s, i) => ({ kind: i === 3 ? 'karta' : 'fakta', text: s.text })),
      { kind: 'avstånd', text: R.distanceClue(place, resa.sista ?? d.sista) },
    ],
    why: resa.steg.map((s, i) => ({ p: POINTS[i], text: s.why })),
    ...onMap(place, km, rng),
  };
}

// Stegen för en barnresa: fem biljetter till, och fyra ledtrådar i en ordning där biljetterna
// stryks ungefär en i taget. Den sista ledtråden pekar ut resmålet.
export function kidsLadder(target, rng) {
  const others = BARNMAL.filter((b) => b.id !== target.id);
  const facts = Object.entries(EGENSKAPER).flatMap(([key, texts]) => {
    const v = target[key];
    if (v !== true && v !== false) return [];
    const text = texts[v ? 0 : 1];
    return text ? [{ key, value: v, text }] : [];
  });
  const ideal = [5, 4, 3, 2];
  let best = null;
  for (let tries = 0; tries < 400; tries++) {
    const decoys = shuffle(others, rng).slice(0, 5);
    const order = shuffle(facts, rng).slice(0, 4);
    const gone = new Set();
    const out = [];
    const left = [];
    for (const c of order) {
      const e = decoys.filter((x) => x[c.key] === !c.value).map((x) => x.id);
      const fresh = e.filter((id) => !gone.has(id));
      e.forEach((id) => gone.add(id));
      out.push(e);
      left.push(6 - gone.size);
      if (!fresh.length) left[left.length - 1] += 0.5; // en ledtråd som inte stryker något är sämre
    }
    if (!order.length || 6 - gone.size < 2) continue;
    const score = left.reduce((s, r, i) => s + (r - ideal[i]) ** 2, 0) + (4 - order.length) * 3;
    if (!best || score < best.score) best = { score, decoys, order, out };
  }
  // Finns det inga ledtrådar som lämnar en biljett kvar blir det biljetter utan strykningar.
  best ??= { decoys: shuffle(others, rng).slice(0, 5), order: facts.slice(0, 1), out: [[]] };
  const clues = best.order.map((c, i) => ({ kind: 'fakta', text: c.text, rules: best.out[i] }));
  while (clues.length < 4) clues.push({ kind: 'fönster', text: 'Titta ut genom fönstret.', rules: [] });
  // Fönstret öppnas vid 6 poäng och visar landskapet. Den sista ledtråden utesluter resten.
  clues.splice(4);
  clues.push({ kind: 'sista', text: target.sista, rules: best.decoys.map((x) => x.id) });
  return { clues, tickets: shuffle([target.id, ...best.decoys.map((x) => x.id)], rng) };
}

export function start(room, now = Date.now(), rng = Math.random) {
  const ids = room.teams.map((t) => t.id);
  const [min, max] = meta.teams;
  if (ids.length < min || ids.length > max) return `Slutstation spelas med ${min}–${max} lag`;
  // Kvällens program bestämmer resorna: hur många, vilken sort och vart. Utan program lottas de.
  const program = Object.hasOwn(PROGRAM, room.settings.program) ? room.settings.program : '';
  const fixed = program ? PROGRAM[program].resor : null;
  const journeys = fixed ? fixed.length : JOURNEYS.includes(room.settings.resor) ? room.settings.resor : 6;
  const lage = fixed ? (fixed.every((r) => r.kind === fixed[0].kind) ? fixed[0].kind : 'blandat') : LAGEN.includes(room.settings.lage) ? room.settings.lage : 'blandat';
  const kinds = fixed ? fixed.map((r) => r.kind) : Array.from({ length: journeys }, (_, i) => (lage === 'blandat' ? (i % 2 ? 'vuxen' : 'barn') : lage));
  const travelled = room.travelled ?? [];
  room.slutstation = {
    step: 'intro',
    startedAt: now,
    journey: 0,
    journeys,
    lage, // blandat, vuxen eller barn
    kinds,
    program, // kvällens program, eller tomt när resmålen lottas
    plan: {
      vuxen: choose(drawable(RESMAL), travelled, journeys, rng),
      barn: choose(drawable(BARNMAL), travelled, journeys, rng),
    },
    station: 0,
    endsAt: now + INTRO_MS,
    paused: null,
    trip: null,
    locked: {}, // lag som har dragit i nödbromsen: { station, at, id, done, auto }
    stop: null, // tåget står stilla medan lag svarar: { at, left, until, final }
    stopped: 0, // hur länge tåget har stått stilla under resan, för landskapet på storbilden
    scores: Object.fromEntries(ids.map((id) => [id, 0])),
    results: [],
    rush: false,
    platsOn: room.settings.plats !== false,
    q: null, // frågan på plats
    answers: {}, // lagens svar på plats: { lat, lon } eller { year }
    done: {}, // lag som har svarat klart på plats
    usedQ: [], // frågor som redan har ställts i kväll
    musik: room.settings.hogtalare || '', // högtalaren för riktiga låtar; tomt betyder de inbyggda melodierna
    konduktor: room.settings.konduktor !== false, // konduktören läser upp i högtalaren
    hem: pickHem(room, rng), // hemresan efter slutställningen, eller null
    hemDone: false,
    platsWon: {}, // hur många gånger varje lag var närmast på plats, för passet
  };
  room.phase = 'game';
  return null;
}

const mult = (g) => (g.journey === g.journeys - 1 ? 2 : 1);

// Värden släpper tåget. Tiden det stod räknas in i tiden tåget har stått stilla, så att landskapet på
// storbilden fortsätter där det var. Under en nödbroms räknas tiden redan av stoppet.
function unpause(g, now) {
  if (g.paused != null && g.step === 'ride' && !g.stop && g.pausedAt != null) g.stopped = (g.stopped ?? 0) + Math.max(0, now - g.pausedAt);
  g.paused = null;
  g.pausedAt = null;
}

function depart(room, now, rng) {
  const g = room.slutstation;
  const kind = g.kinds[g.journey];
  const n = g.kinds.slice(0, g.journey).filter((k) => k === kind).length;
  // I kvällens program är resan bestämd. Annars tas nästa resmål ur den lottade planen.
  const resa = g.program ? PROGRAM[g.program]?.resor[g.journey] : null;
  let id = resa ? resa.id : g.plan[kind][n % g.plan[kind].length];
  // En kväll som lottades av en äldre version kan ha ett av programmets resmål i sin plan. Det byts ut.
  if (!resa && RESERVED.has(id)) {
    const pool = drawable(kind === 'vuxen' ? RESMAL : BARNMAL);
    const fresh = pool.filter((d) => !g.plan[kind].includes(d.id));
    id = pick(fresh.length ? fresh : pool, rng).id;
    g.plan[kind][n % g.plan[kind].length] = id;
  }
  if (kind === 'vuxen') {
    const d = RESMAL.find((x) => x.id === id);
    const place = PLACE[id];
    const ladder = resa?.steg ? programLadder(d, resa, rng) : adultLadder(d, now, rng);
    g.trip = { kind, id, landskap: d.landskap, sky: R.sky(R.sunAltitude(place.lat, place.lon, now)), ...ladder };
  } else {
    const t = BARNMAL.find((x) => x.id === id);
    g.trip = { kind, id, landskap: t.landskap, sky: R.sky(R.sunAltitude(t.lat, t.lon, now)), ...kidsLadder(t, rng) };
    if (resa?.efter) g.trip.why = [{ p: null, text: resa.efter }];
  }
  // Fotots adress får en ny nyckel varje resa, så att mobilerna inte visar förra resans bild ur sitt minne.
  g.trip.photo = Math.floor(rng() * 1e9).toString(36);
  g.step = 'ride';
  g.before = { ...g.scores }; // ställningen före resan, för tågracet på storbilden
  g.station = 0;
  g.departedAt = now; // när tåget gick: landskapet på storbilden räknas därifrån
  g.locked = {};
  g.stop = null;
  g.stopped = 0;
  g.resumed = null;
  g.rush = false;
  g.endsAt = now + STATION_MS[kind];
}

// Ett lås gäller när laget har svarat klart eller tiden har gått ut. Lås från en äldre version har inget
// done-fält och gäller alltid.
const final = (l) => Boolean(l) && l.done !== false;
const allLocked = (g) => Object.keys(g.scores).every((id) => g.locked[id]);

// Nödbromsen: laget låser stationens poäng och får sedan svara. Tåget står stilla för alla tills de lag
// som har bromsat har svarat, så att ingen får höra nästa ledtråd före sitt svar. auto är sista chansen
// vid ankomsten, för lag som aldrig drog i spaken.
function brake(g, team, now, auto) {
  g.locked[team] = { id: null, station: g.station, at: auto ? null : now, auto, done: false };
  if (!g.stop) g.stop = { at: now, left: Math.max(0, (g.endsAt ?? now) - now), until: now + ANSWER_MS, final: auto };
  else g.stop.until = Math.max(g.stop.until, now + ANSWER_MS);
  g.endsAt = g.stop.until;
}

// Har alla som bromsade svarat rullar tåget vidare, men tidigast när den senaste bromsen har synts en stund.
function settleStop(g, now) {
  if (!g.stop || Object.values(g.locked).some((l) => !final(l))) return;
  const last = Math.max(g.stop.at, ...Object.values(g.locked).map((l) => l.at ?? 0));
  g.stop.until = Math.max(now, last + BRAKE_MS);
  g.endsAt = g.stop.until;
}

// Stoppet är slut. Lag som inte hann svara klart får det de hade valt, eller inget svar.
function endStop(room, now) {
  const g = room.slutstation;
  for (const l of Object.values(g.locked)) if (!final(l)) l.done = true;
  const stop = g.stop;
  g.stopped = (g.stopped ?? 0) + Math.max(0, now - stop.at);
  g.stop = null;
  // Var i stationen tåget stod, så att konduktören vet om ledtråden hann läsas klart före bromsen.
  g.resumed = { station: g.station, n: g.stopped, early: Math.max(0, STATION_MS[g.trip.kind] - stop.left), at: now };
  if (allLocked(g)) {
    g.rush = true;
    if (stop.final) return arrive(room, now);
    g.endsAt = now + RUSH_MS;
    return;
  }
  g.endsAt = now + Math.max(RESUME_MS, stop.left);
}

// Där ett svar ligger, för kartan och avståndet: en ort i vuxenresan, ett land eller en ort i barnresan.
const spot = (kind, id) => (kind === 'vuxen' ? PLACE[id] : BARNMAL.find((b) => b.id === id)) ?? null;
const nameOf = (kind, id) => spot(kind, id)?.name ?? id;

function arrive(room, now) {
  const g = room.slutstation;
  const t = g.trip;
  const target = spot(t.kind, t.id);
  const guesses = {};
  for (const team of Object.keys(g.scores)) {
    const l = g.locked[team];
    if (!l?.id) { guesses[team] = null; continue; } // bromsade aldrig, eller bromsade utan att svara
    const right = l.id === t.id;
    const points = right ? POINTS[l.station] * mult(g) : 0;
    g.scores[team] += points;
    const at = spot(t.kind, l.id);
    guesses[team] = { id: l.id, name: nameOf(t.kind, l.id), station: l.station, right, points, km: at && target ? Math.round(R.distanceKm(at, target)) : null, lat: at?.lat, lon: at?.lon, auto: Boolean(l.auto), at: l.at ?? null };
  }
  // Laget som drog i spaken först av dem som hade rätt får en poäng extra. Ett svar i sista chansen
  // räknas inte som att dra i spaken.
  const first = Object.entries(guesses).filter(([team, x]) => x?.right && !x.auto && g.locked[team].at != null)
    .sort((a, b) => g.locked[a[0]].at - g.locked[b[0]].at)[0];
  if (first) {
    first[1].first = true;
    first[1].points += FIRST_BONUS;
    g.scores[first[0]] += FIRST_BONUS;
  }
  g.results.push({ kind: t.kind, id: t.id, name: target.name, lat: target.lat, lon: target.lon, guesses, at: now });
  room.travelled ??= [];
  room.travelled.push({ id: t.id, kind: t.kind, at: now });
  room.travelled.splice(0, Math.max(0, room.travelled.length - REMEMBER));
  g.step = 'arrive';
  g.lokAt = lokAfter(guesses, room.teams, t.why); // så långt efter ankomsten får lokföraren trycka
  g.endsAt = now + arriveMs(g, guesses, room.teams, t.why);
}

function advance(room, now) {
  const g = room.slutstation;
  if (g.stop) return endStop(room, now);
  if (g.rush) return arrive(room, now);
  if (g.station >= STATIONS - 1) {
    // Sista stationen är slut. Lag som inte har bromsat får en sista chans att svara, för stationens poäng.
    const rest = Object.keys(g.scores).filter((id) => !g.locked[id]);
    if (!rest.length) return arrive(room, now);
    for (const id of rest) brake(g, id, now, true);
    return;
  }
  g.station += 1;
  g.endsAt = now + STATION_MS[g.trip.kind];
}

// Frågan på plats. Sorten turas om. Kartfrågan pekar ut en ort i närheten av resmålet,
// årsfrågan hör till resmålet om det finns en sådan, och melodin är en av de fria melodierna.
export function platsQuestion(g, rng, { noMusic = false } = {}) {
  const kids = g.lage === 'barn';
  const kinds = kids ? PLATS_KINDS_BARN : PLATS_KINDS;
  let kind = kinds[g.journey % kinds.length];
  if (kind === 'melodi' && g.musik && !noMusic) kind = 'musik';
  const t = g.trip;
  const here = t.kind === 'vuxen' ? PLACE[t.id] : BARNMAL.find((b) => b.id === t.id);
  const fresh = (list, key) => list.filter((x) => !g.usedQ.includes(`${kind}:${x[key]}`));
  // Barnen pekar ut ett av de andra barnresmålen på en karta över hela världen.
  if (kind === 'karta' && kids) {
    const pool = fresh(BARNMAL, 'id').filter((b) => b.id !== t.id);
    const b = pick(pool.length ? pool : BARNMAL.filter((x) => x.id !== t.id), rng);
    return { kind, input: 'map', key: b.id, text: `Peka ut ${b.name} på kartan.`, answer: { name: b.name, lat: b.lat, lon: b.lon }, box: WORLD };
  }
  if (kind === 'karta') {
    const near = (lo, hi) => fresh(PEKA.map((id) => PLACE[id]), 'id').filter((p) => p.id !== t.id && R.distanceKm(here, p) >= lo && R.distanceKm(here, p) <= hi);
    const pool = near(300, 2500).length ? near(300, 2500) : near(0, 6000).length ? near(0, 6000) : PEKA.map((id) => PLACE[id]);
    const p = pick(pool, rng);
    // Kartan visar en ruta på 3 600 km där orten inte ligger i mitten.
    const [x, y, w, h] = boxAround(p.lat, p.lon, 3600);
    const box = [x + (rng() - 0.5) * w * 0.5, y + (rng() - 0.5) * h * 0.5, w, h];
    return { kind, input: 'map', key: p.id, text: `Peka ut ${p.name} på kartan.`, answer: { name: p.name, lat: p.lat, lon: p.lon }, box };
  }
  if (kind === 'ar') {
    const clues = t.clues.map((c) => c.text).join(' ');
    const ok = fresh(AR, 'text').filter((a) => !clues.includes(String(a.year)));
    const own = ok.filter((a) => a.near === t.id);
    const a = pick(own.length ? own : ok.length ? ok : AR, rng);
    return { kind, input: 'year', key: a.text, text: a.text, answer: { year: a.year } };
  }
  if (kind === 'musik') {
    // Barnen gissar aldrig årtal: bara låtar som har kartfrågan.
    const songs = kids ? LATAR.filter((s) => (s.fragor ?? ['ar', 'karta']).includes('karta')) : LATAR;
    const s = pick(fresh(songs, 'title').length ? fresh(songs, 'title') : songs, rng);
    const which = kids ? 'karta' : pick(s.fragor ?? ['ar', 'karta'], rng);
    const answer = { title: s.title, artist: s.artist, year: s.year, name: s.ort, lat: s.lat, lon: s.lon };
    return which === 'ar'
      ? { kind, input: 'year', key: s.title, text: 'Vilket år kom låten?', track: { artist: s.artist, title: s.title }, answer }
      : { kind, input: 'map', key: s.title, text: 'Var kommer artisten ifrån? Peka på kartan.', track: { artist: s.artist, title: s.title }, answer, box: boxAround(40, -40, 20000, 1.6) };
  }
  const m = pick(fresh(MELODIER, 'id').length ? fresh(MELODIER, 'id') : MELODIER, rng);
  return { kind: 'melodi', input: 'map', key: m.id, text: 'Varifrån kommer melodin? Peka på kartan.', notes: m.notes, tempo: m.tempo, answer: { name: m.land, title: m.title, lat: m.lat, lon: m.lon }, box: boxAround(40, -40, 20000, 1.6) };
}

// En fråga ur kvällens program. Bildfrågans fyra bilder blandas, så att den rätta inte står först.
export function programQuestion(spec, rng) {
  if (spec.kind === 'bild') {
    const order = shuffle(spec.val.map((_, i) => i), rng);
    const [pic, name] = spec.val[spec.ratt];
    return { kind: 'bild', input: 'pick', key: spec.text, text: spec.text, options: order.map((i) => ({ pic: spec.val[i][0], name: spec.val[i][1] })), answer: { i: order.indexOf(spec.ratt), pic, name } };
  }
  if (spec.kind === 'tal') {
    return { kind: 'tal', input: 'number', key: spec.text, text: spec.text, min: spec.min, max: spec.max, start: spec.start, unit: spec.enhet, answer: { n: spec.svar, text: spec.visa, say: spec.sag ?? null, fact: spec.fakta ?? null } };
  }
  const p = PLACE[spec.ort];
  // Kartan visar en ruta där orten inte ligger i mitten.
  const [x, y, w, h] = boxAround(p.lat, p.lon, spec.km ?? 3600);
  const box = [x + (rng() - 0.5) * w * 0.5, y + (rng() - 0.5) * h * 0.5, w, h];
  return { kind: 'karta', input: 'map', key: p.name, text: `Peka ut ${p.name} på kartan.`, answer: { name: p.name, lat: p.lat, lon: p.lon }, box };
}

function beginPlats(room, now, rng, n = 0) {
  const g = room.slutstation;
  const specs = programQuestions(g);
  g.qn = n;
  g.qTotal = specs ? specs.length : 1;
  g.q = specs ? programQuestion(specs[n], rng) : platsQuestion(g, rng);
  g.usedQ.push(`${g.q.kind}:${g.q.key}`);
  g.answers = {};
  g.done = {};
  g.rush = false;
  g.step = 'plats';
  g.endsAt = now + PLATS_MS[g.q.kind];
}

// Hur långt ett tal är från svaret. Svaret kan vara ett spann (från, till): allt i spannet är rätt.
const numberOff = (n, answer) => {
  const [lo, hi] = Array.isArray(answer) ? answer : [answer, answer];
  return Math.round((n < lo ? lo - n : n > hi ? n - hi : 0) * 10) / 10;
};

// Svaren på plats räknas: avståndet i km, i år eller i talets enhet. Närmast får poängen, och delar vid
// lika. I bildfrågan får varje lag som valde rätt bild sin poäng, och ingen om ingen hade rätt.
function revealPlats(room, now) {
  const g = room.slutstation;
  const q = g.q;
  const off = {};
  for (const [team, a] of Object.entries(g.answers)) {
    off[team] = q.input === 'pick' ? (a.pick === q.answer.i ? 0 : 1)
      : q.input === 'year' ? Math.abs(a.year - q.answer.year)
        : q.input === 'number' ? numberOff(a.n, q.answer.n)
          : Math.round(R.distanceKm(a, q.answer));
  }
  const best = q.input === 'pick' ? 0 : Math.min(...Object.values(off));
  const won = Object.keys(off).filter((id) => off[id] === best);
  const points = q.input === 'pick' ? BILD_POINTS : PLATS_POINTS;
  for (const id of won) {
    g.scores[id] += points;
    if (q.input === 'pick') continue; // passets stämpel räknar gångerna laget var närmast
    g.platsWon ??= {};
    g.platsWon[id] = (g.platsWon[id] ?? 0) + 1;
  }
  q.result = { off, won, points, at: now };
  g.step = 'platssvar';
  g.endsAt = now + (lastQuestion(g) ? SVAR_MS : SVAR_NEXT_MS);
}

function nextJourney(room, now, rng) {
  const g = room.slutstation;
  if (g.journey + 1 >= g.journeys) {
    g.step = 'end';
    g.endsAt = null;
    return;
  }
  g.journey += 1;
  depart(room, now, rng);
}

const crossedAt = (trip, station) => new Set(trip.clues.slice(0, station).flatMap((c) => c.rules ?? []));
const teamOf = (ctx, msg, room) => {
  if (ctx.isAdmin && typeof msg.team === 'string' && Object.hasOwn(room.slutstation.scores, msg.team)) return msg.team;
  return ctx.device?.role === 'team' ? ctx.device.team : null;
};

export function apply(room, ctx, msg, now = Date.now(), rng = Math.random) {
  const g = room.slutstation;
  if (!g) return 'inget spel pågår';
  switch (msg.t) {
    // Nödbromsen kommer först: laget låser stationens poäng och tåget stannar. Sedan svarar laget.
    case 'brake': {
      if (g.step !== 'ride') return 'tåget har inte gått än';
      const team = teamOf(ctx, msg, room);
      if (!team) return 'bara ett lag kan dra i spaken';
      if (g.locked[team]) return 'ni har redan dragit i spaken';
      if (g.paused != null) return 'tåget är stoppat av värden';
      if (g.rush) return 'tåget är redan på väg in';
      brake(g, team, now, false);
      return null;
    }
    // Laget väljer vart det tror att tåget ska. Valet kan ändras tills laget trycker klart eller tiden är ute.
    case 'pick': {
      if (g.step !== 'ride') return 'tåget har inte gått än';
      const team = teamOf(ctx, msg, room);
      if (!team) return 'bara ett lag kan välja';
      const l = g.locked[team];
      if (!l) return 'dra i nödbromsen först';
      if (final(l)) return 'ni har redan svarat';
      if (typeof msg.id !== 'string') return 'okänt resmål';
      if (msg.id === '') { l.id = null; return null; } // laget vill välja om
      if (g.trip.kind === 'vuxen') {
        if (!Object.hasOwn(PLACE, msg.id)) return 'okänd ort';
      } else {
        if (!g.trip.tickets.includes(msg.id)) return 'okänd biljett';
        if (crossedAt(g.trip, l.station).has(msg.id)) return 'den biljetten är struken';
      }
      l.id = msg.id;
      return null;
    }
    case 'next': {
      if (!ctx.isAdmin) return 'bara värden går vidare';
      unpause(g, now);
      if (!step(room, now, rng)) return 'resan är slut';
      return null;
    }
    // Hemresan: laget sätter en nål där det tror att resmålet ligger, och kan flytta den tills tåget är framme.
    case 'hemsvar': {
      if (g.step !== 'hem') return 'hemresan har inte börjat';
      const team = teamOf(ctx, msg, room);
      if (!team) return 'bara ett lag kan svara';
      if (!Number.isFinite(msg.lat) || !Number.isFinite(msg.lon) || Math.abs(msg.lat) > 90 || Math.abs(msg.lon) > 180) return 'ogiltig plats';
      g.hemPins[team] = { lat: msg.lat, lon: msg.lon };
      return null;
    }
    // På plats: laget sätter en nål på kartan eller ställer in ett år. Det går att ändra tills laget är klart.
    case 'svar': {
      if (g.step !== 'plats') return 'det är ingen fråga nu';
      const team = teamOf(ctx, msg, room);
      if (!team) return 'bara ett lag kan svara';
      if (g.done[team]) return 'ni har redan svarat';
      if (g.q.input === 'year') {
        if (!Number.isInteger(msg.year) || msg.year < 0 || msg.year > 2100) return 'ogiltigt år';
        g.answers[team] = { year: msg.year };
      } else if (g.q.input === 'pick') {
        if (!Number.isInteger(msg.pick) || msg.pick < 0 || msg.pick >= g.q.options.length) return 'ogiltigt val';
        g.answers[team] = { pick: msg.pick };
      } else if (g.q.input === 'number') {
        if (!Number.isInteger(msg.n) || msg.n < g.q.min || msg.n > g.q.max) return 'ogiltigt tal';
        g.answers[team] = { n: msg.n };
      } else {
        const { lat, lon } = msg;
        if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) return 'ogiltig plats';
        g.answers[team] = { lat: Math.round(lat * 1000) / 1000, lon: Math.round(lon * 1000) / 1000 };
      }
      return null;
    }
    // Servern säger till när låten inte gick att spela. Då blir frågan en av de inbyggda melodierna.
    case 'ljud': {
      if (!ctx.isAdmin) return 'bara servern säger det';
      if (g.step !== 'plats' || g.q.kind !== 'musik' || msg.ok !== false) return null;
      g.q = platsQuestion(g, rng, { noMusic: true });
      g.usedQ.push(`${g.q.kind}:${g.q.key}`);
      g.answers = {};
      g.done = {};
      g.endsAt = now + PLATS_MS[g.q.kind];
      return null;
    }
    case 'klar': {
      // Under resan: laget är klart med sitt svar efter nödbromsen.
      if (g.step === 'ride') {
        const team = teamOf(ctx, msg, room);
        if (!team) return 'bara ett lag kan svara';
        const l = g.locked[team];
        if (!l) return 'dra i nödbromsen först';
        if (final(l)) return 'ni har redan svarat';
        if (!l.id) return 'välj först vart tåget ska';
        l.done = true;
        if (g.paused == null) settleStop(g, now); // har värden stoppat tåget räknas det när tåget går igen
        return null;
      }
      if (g.step !== 'plats') return 'det är ingen fråga nu';
      const team = teamOf(ctx, msg, room);
      if (!team) return 'bara ett lag kan svara';
      if (!g.answers[team]) return 'svara först';
      g.done[team] = true;
      if (Object.keys(g.scores).every((id) => g.done[id]) && g.paused == null) g.endsAt = Math.min(g.endsAt ?? Infinity, now + RUSH_MS);
      return null;
    }
    // Lokföraren: ett barn trycker på storbilden för att tåget ska gå. Det går före introt är slut,
    // och när ankomsten och svaren på plats har hunnit visas en stund.
    case 'lok': {
      if (!ctx.isAdmin) return 'bara storbilden har den knappen';
      if (g.paused != null) return 'tåget är stoppat av värden'; // bara värden släpper tåget igen
      if (!lokReady(g, now)) return 'vänta lite';
      step(room, now, rng);
      return null;
    }
    // Värden kan stoppa tåget en stund, till exempel när maten är klar.
    case 'pause': {
      if (!ctx.isAdmin) return 'bara värden kan stoppa tåget';
      if (g.step === 'end') return 'resan är slut';
      if (g.paused != null) {
        g.endsAt = now + g.paused;
        unpause(g, now);
        // Stoppet för svaren fortsätter där det var. Har alla hunnit svara under tiden rullar tåget strax.
        if (g.stop) { g.stop.until = g.endsAt; settleStop(g, now); }
      } else if (g.endsAt != null) {
        g.paused = Math.max(1000, g.endsAt - now);
        g.pausedAt = now;
        g.endsAt = null;
      }
      return null;
    }
    default:
      return 'okänt meddelande';
  }
}

// Nästa steg, av klockan eller av värden.
function step(room, now, rng) {
  const g = room.slutstation;
  if (g.step === 'intro') depart(room, now, rng);
  else if (g.step === 'ride') advance(room, now);
  else if (g.step === 'arrive') { if (g.platsOn) beginPlats(room, now, rng); else nextJourney(room, now, rng); }
  else if (g.step === 'plats') revealPlats(room, now);
  else if (g.step === 'platssvar') { if (lastQuestion(g)) nextJourney(room, now, rng); else beginPlats(room, now, rng, (g.qn ?? 0) + 1); }
  else if (g.step === 'end' && g.hem && !g.hemDone) beginHem(room, now);
  else if (g.step === 'hem') advanceHem(room, now);
  else return false;
  return true;
}

export function tick(room, now = Date.now(), rng = Math.random) {
  const g = room.slutstation;
  if (!g || g.paused != null || g.endsAt == null || now < g.endsAt) return false;
  return step(room, now, rng);
}

// ---- Hemresan ----
// Efter slutställningen kan kvällen avslutas med en resa till ett av familjens egna resmål, utan poäng.
// Värden lägger in resmålen i förväg (room.hemresor). Ledtrådarna börjar med riktning och avstånd från
// Säffle och slutar med värdens egna. Lagen sätter en nål på kartan, och närmast får guldnålen.
export const HEM_MS = 25_000; // en station i hemresan
export const HEM_MAX = 10; // så många egna resmål går att spara
const HEM_BOXES = [600, 1500, 3000, 6000, 20000]; // kartans bredd i km, efter hur långt bort resmålet är

export function hemLadder(h) {
  const km = R.distanceKm(R.HOME, h);
  const clues = [];
  if (km >= 15) {
    clues.push(`Resmålet ligger åt ${R.direction(R.bearing(R.HOME, h))} från Säffle.`);
    clues.push(`Det är ${R.num(R.mil(km))} mil dit fågelvägen.`);
  } else {
    clues.push('Resmålet ligger nära Säffle.');
  }
  return [...clues, ...h.clues];
}

// Kartan i hemresan: runt Säffle, så stor att resmålet får plats, i några fasta storlekar så att
// kartan i sig inte avslöjar avståndet.
export function hemBox(h) {
  const km = R.distanceKm(R.HOME, h);
  const width = HEM_BOXES.find((w) => w >= km * 2.4) ?? HEM_BOXES.at(-1);
  return boxAround(R.HOME.lat, R.HOME.lon, width, 1.2);
}

function pickHem(room, rng) {
  const list = room.hemresor ?? [];
  if (!list.length || room.settings.hemresa === false) return null;
  const been = new Set((room.travelled ?? []).filter((t) => t.kind === 'hem').map((t) => t.id));
  const fresh = list.filter((h) => !been.has(h.id));
  const h = pick(fresh.length ? fresh : list, rng);
  return { id: h.id, name: h.name, lat: h.lat, lon: h.lon, clues: [...h.clues] };
}

function beginHem(room, now) {
  const g = room.slutstation;
  g.step = 'hem';
  g.hemClues = hemLadder(g.hem);
  g.station = 0;
  g.hemPins = {};
  g.endsAt = now + HEM_MS;
}

function advanceHem(room, now) {
  const g = room.slutstation;
  if (g.station < g.hemClues.length - 1) {
    g.station += 1;
    g.endsAt = now + HEM_MS;
    return;
  }
  const km = Object.fromEntries(Object.entries(g.hemPins).map(([team, p]) => [team, Math.round(R.distanceKm(p, g.hem))]));
  const best = Math.min(...Object.values(km));
  g.hemResult = { km, best: Object.keys(km).filter((t) => km[t] === best), at: now };
  g.step = 'hemma';
  g.endsAt = null;
  g.hemDone = true;
  room.travelled ??= [];
  room.travelled.push({ id: g.hem.id, kind: 'hem', at: now });
}

// ---- Passet ----
// Varje lag får en utmärkelse på slutet, räknad ur kvällens svar. Alla är positiva, och ett lag som
// inte vann något särskilt får "Bästa resesällskapet". En utmärkelse går till ett lag i taget.
export function awards(room) {
  const g = room.slutstation;
  const ids = room.teams.map((t) => t.id);
  const right = (id) => g.results.filter((r) => r.guesses[id]?.right);
  const answered = (id) => g.results.filter((r) => r.guesses[id] && !r.guesses[id].auto);
  const wrongKm = (id) => g.results.map((r) => r.guesses[id]).filter((x) => x && !x.right && x.km != null).map((x) => x.km);
  const best = (id) => Math.max(0, ...right(id).filter((r) => !r.guesses[id].auto).map((r) => POINTS[r.guesses[id].station]));
  const LIST = [
    { icon: '⚡', title: 'Tidigast i spaken', score: (id) => best(id), text: (id) => `Rätt vid ${best(id)} poäng` },
    { icon: '📍', title: 'Närmast på plats', score: (id) => g.platsWon?.[id] ?? 0, text: (id) => `Närmast ${g.platsWon[id]} ${g.platsWon[id] === 1 ? 'gång' : 'gånger'}` },
    { icon: '🧸', title: 'Barnens stjärnor', score: (id) => right(id).filter((r) => r.kind === 'barn').length, text: (id) => `${right(id).filter((r) => r.kind === 'barn').length} barnresor rätt` },
    { icon: '🎯', title: 'Flest rätt', score: (id) => right(id).length, text: (id) => `${right(id).length} rätt` },
    { icon: '🧭', title: 'Bäst kartkänsla', score: (id) => (wrongKm(id).length ? 1e6 - wrongKm(id).reduce((a, b) => a + b, 0) / wrongKm(id).length : 0), text: (id) => `Nära även när det blev fel` },
    { icon: '🎫', title: 'Alltid med', score: (id) => (answered(id).length === g.results.length && g.results.length ? 1 : 0), text: () => `Svarade på varje resa` },
  ];
  const out = {};
  for (const a of LIST) {
    const open = ids.filter((id) => !out[id] && a.score(id) > 0);
    if (!open.length) continue;
    const top = Math.max(...open.map(a.score));
    const id = open.find((x) => a.score(x) === top);
    out[id] = { icon: a.icon, title: a.title, text: a.text(id) };
  }
  for (const id of ids) out[id] ??= { icon: '🧳', title: 'Bästa resesällskapet', text: 'Med hela vägen' };
  return out;
}

function standings(room) {
  const g = room.slutstation;
  const rows = room.teams.map((t) => ({ team: t.id, score: g.scores[t.id] ?? 0 }));
  rows.sort((x, y) => y.score - x.score);
  rows.forEach((r, i) => { r.place = i && rows[i - 1].score === r.score ? rows[i - 1].place : i + 1; });
  return rows;
}

// Det en enhet får se. Ledtrådar som inte har kommit än och resmålet syns inte förrän tåget är framme.
// Ett lags val syns bara för laget självt och värden; de andra ser bara vid vilken station laget bromsade.
export function view(room, ctx) {
  const g = room.slutstation;
  if (!g) return null;
  const own = ctx.device?.role === 'team' ? ctx.device.team : null;
  const t = g.trip;
  const out = {
    step: g.step,
    journey: g.journey,
    journeys: g.journeys,
    kind: g.step === 'intro' ? g.kinds[0] : t?.kind ?? null,
    kinds: g.kinds,
    lage: g.lage ?? 'blandat',
    program: g.program ? PROGRAM[g.program]?.name ?? '' : '', // bara namnet: resmålen är hemliga
    konduktor: Boolean(g.konduktor && g.musik), // då läser högtalaren upp, och storbilden tiger
    double: mult(g) === 2,
    station: g.station,
    points: POINTS.map((p) => p * mult(g)),
    endsAt: g.endsAt,
    stationMs: t ? STATION_MS[t.kind] : null,
    paused: g.paused != null,
    // När värden stoppade tåget och hur mycket tid som var kvar, så att tåget och landskapet står där de var.
    pausedAt: g.paused != null ? g.pausedAt ?? null : null,
    pauseLeft: g.paused,
    scores: g.scores,
    braked: Object.fromEntries(Object.entries(g.locked).map(([team, l]) => [team, l.station])),
    // När lagen drog i spaken, för nödbromsen på storbilden. Sista chansen vid ankomsten räknas inte.
    brakes: Object.fromEntries(Object.entries(g.locked).filter(([, l]) => l.at).map(([team, l]) => [team, l.at])),
    // Tåget står stilla medan lag svarar. Vilka som svarar syns för alla, men inte vad de svarar.
    stop: g.stop ? { at: g.stop.at, until: g.stop.until, left: g.stop.left, final: Boolean(g.stop.final), teams: Object.keys(g.locked).filter((id) => !final(g.locked[id])) } : null,
    stopped: g.stopped ?? 0,
    departed: g.departedAt ?? 0,
    rush: g.step === 'ride' && Boolean(g.rush), // alla har svarat och tåget kör in
    // Tåget rullar igen efter ett stopp vid den här stationen: konduktören läser inte om hela ledtråden i onödan.
    resumed: g.step === 'ride' && !g.stop && g.resumed?.station === g.station ? { n: g.resumed.n, early: g.resumed.early, at: g.resumed.at } : null,
    answerMs: ANSWER_MS,
    before: g.before ?? g.scores, // ställningen före resan
    mine: own ? { locked: g.locked[own] ? { station: g.locked[own].station, id: g.locked[own].id ?? null, done: final(g.locked[own]), auto: Boolean(g.locked[own].auto) } : null } : null,
    history: g.results.map((r) => ({ kind: r.kind, name: r.name, lat: r.lat, lon: r.lon })),
    photo: picture(room) ? t.photo ?? 'x' : null, // nyckel till /bild/nu när ett foto får visas, annars null
    foto: fotoView(room), // värdens eget foto av resmålet, i den version som får visas nu
  };
  if (ctx.isAdmin) out.answers = Object.fromEntries(Object.keys(g.scores).map((id) => [id, { locked: g.locked[id] ? { station: g.locked[id].station, id: g.locked[id].id ?? null, done: final(g.locked[id]) } : null, name: g.locked[id]?.id && t ? nameOf(t.kind, g.locked[id].id) : null }]));
  if (g.step === 'ride') {
    const crossed = crossedAt(t, g.station);
    out.trip = {
      kind: t.kind,
      sky: t.sky,
      landskap: g.station >= (t.kind === 'barn' ? 2 : 3) ? t.landskap : null,
      clues: t.clues.slice(0, g.station + 1).map((c) => ({ kind: c.kind, text: c.text })),
      circle: t.kind === 'vuxen' && g.station >= 3 ? t.circle : null,
      ring: t.kind === 'vuxen' && g.station >= 4 ? t.ring : null,
      tickets: t.kind === 'barn' ? t.tickets.map((id) => {
        const b = BARNMAL.find((x) => x.id === id);
        return { id, name: b.name, pic: b.pic, bg: b.bg, crossed: crossed.has(id) };
      }) : null,
    };
  }
  if (g.step === 'arrive') {
    const r = g.results.at(-1);
    const b = t.kind === 'barn' ? BARNMAL.find((x) => x.id === t.id) : null;
    out.arrived = {
      kind: r.kind, id: r.id, name: r.name, lat: r.lat, lon: r.lon,
      land: t.kind === 'vuxen' ? PLACE[t.id].land : null,
      pic: b?.pic ?? null, bg: b?.bg ?? null, landskap: t.landskap, sky: t.sky,
      km: Math.round(R.distanceKm(R.HOME, r)),
      guesses: r.guesses,
      clues: t.clues.map((c) => c.text),
      at: r.at ?? null, // när tåget kom fram: ankomstscenen räknas därifrån
      lokAt: g.lokAt ?? 7000, // så långt efter ankomsten får lokföraren trycka
      why: t.why ?? null, // förklaringarna till ledtrådarna i kvällens program: visas först när tåget är framme
    };
  }
  if (g.step === 'plats' || g.step === 'platssvar') {
    const q = g.q;
    const open = g.step === 'platssvar';
    out.q = {
      kind: q.kind, input: q.input, text: q.text, box: q.box ?? null, notes: q.notes ?? null, tempo: q.tempo ?? null,
      n: g.qn ?? 0, of: g.qTotal ?? 1, points: q.input === 'pick' ? BILD_POINTS : PLATS_POINTS,
      options: q.options ?? null, // bildfrågans fyra bilder. Vilken som är rätt står i answer.
      min: q.min ?? null, max: q.max ?? null, start: q.start ?? null, unit: q.unit ?? null,
      answer: open ? q.answer : null, result: open ? q.result : null,
    };
    // Lagens svar syns för alla först när svaren visas. Innan dess ser laget bara sitt eget.
    out.svar = open ? g.answers : own && g.answers[own] ? { [own]: g.answers[own] } : {};
    out.done = Object.fromEntries(Object.keys(g.scores).map((id) => [id, Boolean(g.done[id]) || (open && Boolean(g.answers[id]))]));
    out.answered = Object.fromEntries(Object.keys(g.scores).map((id) => [id, Boolean(g.answers[id])]));
  }
  if (g.step === 'end') {
    out.standings = standings(room);
    out.awards = awards(room);
    out.hemNext = Boolean(g.hem && !g.hemDone); // värden kan starta hemresan
  }
  // Hemresan: ledtrådarna som har kommit, kartan, och bara lagets egen nål tills tåget är framme.
  if (g.step === 'hem') {
    out.hem = {
      clues: g.hemClues.slice(0, g.station + 1),
      total: g.hemClues.length,
      box: hemBox(g.hem),
      placed: Object.fromEntries(Object.keys(g.hemPins).map((t) => [t, true])),
      mine: own ? g.hemPins[own] ?? null : null,
      stationMs: HEM_MS,
    };
  }
  if (g.step === 'hemma') {
    out.hemma = {
      name: g.hem.name, lat: g.hem.lat, lon: g.hem.lon,
      km: Math.round(R.distanceKm(R.HOME, g.hem)),
      pins: Object.fromEntries(Object.entries(g.hemPins).map(([t, p]) => [t, { ...p, km: g.hemResult.km[t] }])),
      best: g.hemResult.best,
      at: g.hemResult.at,
      clues: g.hemClues,
      standings: standings(room),
    };
  }
  return out;
}

// Det servern ska göra utanför spelet: spela låten på högtalaren medan frågan om den pågår.
// Det som ska hända i huset, via Home Assistant. Servern gör det, en gång per ny önskan (server/server.js).
//   play: låten i låtfrågan
//   say: konduktören läser upp samma sak som storbilden skulle säga, utom när musik eller melodi spelas
//   lights: hur lamporna ska lysa. Under resan är det ljuset utanför tåget: dag, skymning eller natt
//   cue: tunneln före varje station och mörkret innan skylten slår om, och flash: lagets färg när det drar i spaken
export function effect(room) {
  const g = room.slutstation;
  if (!g) return null;
  const out = {};
  if (g.musik && g.step === 'plats' && g.q?.kind === 'musik') out.play = { player: g.musik, artist: g.q.track.artist, title: g.q.track.title, journey: g.journey };
  if (g.musik && g.konduktor && !(g.step === 'plats' && ['musik', 'melodi'].includes(g.q?.kind))) {
    const line = speechLine(view(room, { device: null, isAdmin: false }), room.teams);
    // Vid ankomsten väntar konduktören tills flipptavlan har visat namnet.
    if (line) out.say = { player: g.musik, key: `${g.startedAt ?? ''}:${line.key}`, text: line.text, delay: g.step === 'arrive' ? 2200 : 0, then: line.then ?? undefined };
  }
  const lights = ljus(room, { ride: g.trip?.sky ?? 'dag', arrive: 'arrive', plats: 'plats', platssvar: 'plats', end: 'end', hem: 'natt', hemma: 'arrive' }[g.step] ?? 'intro');
  if (lights) {
    out.lights = lights;
    const last = Object.entries(g.locked).filter(([, l]) => l.at).sort((a, b) => b[1].at - a[1].at)[0];
    if (last && g.step === 'ride') out.flash = { key: `${g.journey}:${last[0]}`, color: room.teams.find((t) => t.id === last[0])?.color ?? '#FFFFFF' };
    if (g.step === 'ride' && g.station > 0) out.cue = { key: `${g.startedAt ?? ''}:${g.journey}:${g.station}`, name: 'tunnel' };
    if (g.step === 'arrive') out.cue = { key: `${g.startedAt ?? ''}:${g.journey}:framme`, name: 'framme' };
  }
  return Object.keys(out).length ? out : null;
}

// Artikeln i svenska Wikipedia vars foto får visas just nu: från 4 poäng för vuxna, 6 poäng för barnen,
// och när tåget är framme. Före det finns ingen bild att hämta, så adressen avslöjar inget.
// Det klienterna får veta om fotot: vilken version som gäller, en nyckel som byts med resan och fotot,
// och vem som har tagit det när den skarpa bilden visas.
function fotoView(room) {
  const f = fotoNow(room);
  if (!f) return null;
  const { v, by, licens } = room.foton[f.key];
  return { n: f.level, k: `${room.slutstation.journey}.${v}`, ...(f.level === 5 ? { by, licens } : {}) };
}

// Fotot som värden har lagt upp för resan, och hur skarp version som får visas nu: 0 till 4 för
// resans fem stationer och 5, den skarpa, när tåget är framme. Servern lämnar aldrig ut en skarpare
// version än så. Nyckeln säger vilken resa i programmet det är, inte vart resan går.
const fotoKey = (g) => (g.program && PROGRAM[g.program] ? `${g.program}-${g.journey + 1}` : null);
export function fotoNow(room) {
  const g = room.slutstation;
  if (!g?.trip) return null;
  const key = fotoKey(g);
  if (!key || !Object.hasOwn(room.foton ?? {}, key)) return null;
  if (g.step === 'ride') return { key, level: Math.min(g.station, STATIONS - 1) };
  return ['arrive', 'plats', 'platssvar'].includes(g.step) ? { key, level: 5 } : null;
}

export function picture(room) {
  const g = room.slutstation;
  const t = g?.trip;
  if (!t) return null;
  const open = ['arrive', 'plats', 'platssvar'].includes(g.step) || (g.step === 'ride' && g.station >= PHOTO_STATION[t.kind]);
  if (!open) return null;
  return (t.kind === 'vuxen' ? RESMAL.find((d) => d.id === t.id)?.wiki : BARNMAL.find((b) => b.id === t.id)?.wiki) ?? null;
}

// Händelseloggen: en rad per station, broms och ankomst.
export const logKey = (room) => {
  const g = room.slutstation;
  return g ? `${g.journey}|${g.step}|${g.station}|${Object.keys(g.locked).length}|${g.qn ?? 0}` : '';
};
export function logEntry(v) {
  return {
    journey: v.journey, kind: v.kind, step: v.step, station: v.station, braked: v.braked,
    clue: v.trip?.clues.at(-1)?.text, arrived: v.arrived ? { name: v.arrived.name, guesses: v.arrived.guesses } : undefined,
    scores: v.scores, standings: v.standings,
  };
}
