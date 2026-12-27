// Slutstation: någon har glömt en resväska på tåget. Vid varje station hoppar det upp en sak ur den och en ledtråd
// kommer med telegram, från svår till lätt, och poängen sjunker: 10, 8, 6, 4, 2. Ett lag som tror att det vet vart
// väskan ska drar i nödbromsen, och får en biljett med stationens poäng.
// Då stannar tåget och de andra lagen blir kontrollanter: är biljetten giltig, eller är de tjuvåkare? Rätt stämpel ger
// poäng. En falsk biljett som ingen avslöjar ger också poäng, så det lönar sig att se säker ut.
// Laget som har biljett får tuta i ångvisslan: tåget gasar, och de andra får kortare tid på sig.
// Mellan resorna kommer tullen: varje lag smugglar en sak i en av tre väskor, och nästa lag får öppna en.
// Inget ger minus. Reglerna står i REGLER.md.

import { ljus } from '../ljus.js';
import { draw, elected, holder, hurryLast, most, phones, pick, ranking, remember, seatedIn, shuffle, skipGone, voices } from '../kit.js';
import { RESMAL } from './resmal.js';
import { BARNMAL } from './barn.js';
import { PROGRAM } from './program.js';
import { BAGS, JUNK, label, thingName } from './vaska.js';
import { POINTS, STATIONS, choose, crossedAt, destination, drawable, makeTrip, nameOf, sixAt, spot, ticketTo } from './ledtradar.js';
import { QUIZ_MS, drawnQuestion, judge, readAnswer, writtenQuestion } from './plats.js';
import { HIDE_MS, LAST_HIDE_MS, SEARCH_MS, STARE_MS, closeBags, contents, outcome, pack } from './tull.js';
import * as R from './rakna.js';
import { PLACE } from '../../public/slutstation-platser.js';
import { BRAKES, CALLS, EARLY_COUNT, speechLine } from '../../public/slutstation-repliker.js';
import { BAG, bagsEnd, lokAfter } from '../../public/slutstation-tider.js';

export { POINTS, STATIONS } from './ledtradar.js';

export const meta = {
  icon: '🚂',
  name: 'Slutstation',
  tagline: 'Vart är vi på väg?',
  about: 'Någon har glömt sin resväska på tåget. Packa upp den, sak för sak, och dra i nödbromsen när ni vet vart den ska. Eller låtsas att ni vet.',
  facts: ['Klura och bluffa', '15–25 minuter', 'Från två personer'],
  teams: [2, 6],
};

export const JOURNEYS = [2, 4, 6];
export const LAGEN = ['blandat', 'vuxen', 'barn']; // blandat: varannan resa bestämmer barnen, varannan är alla med
export const STATION_MS = { barn: 20_000, vuxen: 25_000, written: 30_000 }; // written: de skrivna ledtrådarna i kvällens program är längre
export const INTRO_MS = 30_000;
export const ANSWER_MS = 20_000; // så länge har ett lag på sig att välja en av sex biljetter efter nödbromsen. Tåget står stilla.
export const SPELL_MS = 30_000; // och så länge när orten ska letas fram bokstav för bokstav
export const CONTROL_MS = 10_000; // och så länge har de andra minst på sig att stämpla biljetten
export const ASK_MS = 6000; // och så länge efter att laget har valt, så att alla hinner fråga om de är säkra. Alltid, också när de andra redan har stämplat
export const BRAKE_MS = 3000; // så länge står tåget minst, så att alla hinner se vem som drog
export const SEEN_MS = 1200; // och så länge efter det sista som hände
export const RESUME_MS = 2000; // så länge rullar tåget minst efter ett stopp innan nästa station kommer
export const RUSH_MS = 3000; // när alla lag har biljett går tåget fram direkt
export const READ_MS = 8000; // så länge visas en ledtråd minst, även när alla lag vill ha nästa
export const HURRY_MS = 1500; // så lång tid tar det sista stycket när tåget gasar
export const TOOT_MS = 4000; // så mycket längre än READ_MS räcker en station alltid när ett lag tutar, och så lång tid är minst kvar
export const ARRIVE_AFTER = 7000; // så länge står ankomsten kvar när allt har visats, om ingen trycker
export const ANSWERS_MS = 12_000; // så länge visas svaren på en fråga på plats
export const ANSWERS_NEXT_MS = 9000; // och när en fråga till väntar
export const PLATFORM_MS = 25_000;
export const MUSIC_LEAST_MS = 30_000; // så länge får det sista laget minst höra låten eller melodin
export const REMEMBER = 200; // så många resor sparas i resedagboken, så att samma resmål inte kommer för ofta
export const PHOTO_STATION = { vuxen: 3, barn: 2 }; // stationen där fotot visas första gången

// Allt bus är värt lika mycket: en falsk biljett, för dem som avslöjar den eller annars för dem som åkte på den, ett
// beslag eller en sak som kom igenom tullen, och närmast på kartan. Att stämpla en giltig biljett rätt ger mindre, för
// de flesta biljetter är giltiga. Annars skulle det alltid löna sig att säga det (tools/storm/slutstation.js).
export const TRICK_POINTS = 3;
export const VALID_POINTS = 1;

// Vad som händer mellan två resor. Tullen är med varannan gång, och finns det en högtalare kommer musiken tidigt.
const between = (g) => (g.speaker ? ['tull', 'musik', 'tull', 'karta'] : ['tull', 'karta', 'tull', 'musik'])[g.journey % 4];
const written = (g) => (g.program ? PROGRAM[g.program]?.resor[g.journey]?.plats : null) ?? null; // programmets egna frågor för resan
const last = (g) => g.journey >= g.journeys - 1;
const mult = (g) => (last(g) ? 2 : 1); // sista resan ger dubbla poäng för allt
const stationMs = (g) => STATION_MS[g.trip?.written ? 'written' : g.trip?.kind ?? 'vuxen'];
const enter = (g, step, now, ms) => { g.step = step; g.since = now; g.endsAt = ms == null ? null : now + ms; };

export function start(room, now = Date.now(), rng = Math.random) {
  const ids = room.teams.map((t) => t.id);
  const [min, max] = meta.teams;
  if (ids.length < min || ids.length > max) return `Slutstation spelas med ${min}–${max} lag`;
  // Kvällens program bestämmer resorna: hur många, vilken sort och vart. Utan program lottas de.
  const program = Object.hasOwn(PROGRAM, room.settings.program) ? room.settings.program : '';
  const fixed = program ? PROGRAM[program].resor : null;
  const journeys = fixed ? fixed.length : JOURNEYS.includes(room.settings.resor) ? room.settings.resor : 4;
  const lage = fixed ? (fixed.every((r) => r.kind === fixed[0].kind) ? fixed[0].kind : 'blandat') : LAGEN.includes(room.settings.lage) ? room.settings.lage : 'blandat';
  const kinds = fixed ? fixed.map((r) => r.kind) : Array.from({ length: journeys }, (_, i) => (lage === 'blandat' ? (i % 2 ? 'vuxen' : 'barn') : lage));
  const travelled = room.travelled ?? [];
  const each = (v) => Object.fromEntries(ids.map((id) => [id, typeof v === 'object' ? { ...v } : v]));
  room.slutstation = {
    v: 2,
    id: Math.floor(rng() * 1e9).toString(36), // spelets eget namn, så att huset inte blandar ihop två spel
    journey: 0,
    journeys,
    lage,
    kinds,
    program, // kvällens program, eller tomt när resmålen lottas
    plan: { vuxen: choose(drawable(RESMAL), travelled, journeys, rng), barn: choose(drawable(BARNMAL), travelled, journeys, rng) },
    trip: null,
    station: 0,
    tickets: {}, // lagens biljetter: { station, id, votes, done, doneAt, at, auto, re }
    stamps: {}, // kontrollanternas stämplar under resan: lag -> { on, ok, by }
    rebooked: {}, // lag som har bytt biljett i kväll. Det går en gång
    hurry: {}, // vilka av lagets mobiler som vill ha nästa ledtråd nu
    stop: null, // tåget står stilla: { at, left, until, final, line }
    stopped: 0, // hur länge tåget har stått stilla under resan, för landskapet utanför fönstret
    scores: each(0),
    before: each(0), // ställningen före resan, för tågen på perrongen
    results: [],
    rush: false,
    bags: null, // tullen: lag -> { thing, by, junk, hid, opened }
    q: null, // frågan på plats
    answers: {},
    done: {},
    tally: each({ caught: 0, dodged: 0, smuggled: 0, seized: 0, nearest: 0 }), // till passet
    speaker: room.settings.hogtalare || '', // högtalaren för låtarna och konduktören; tomt betyder plattans eget ljud
    voice: room.settings.konduktor !== false,
    turns: {}, // hur många gånger var och en har haft varje uppdrag: person -> { driver, brake, stamp }
    crew: null,
    call: 0, // utropet på perrongen
  };
  assignCrew(room, rng);
  enter(room.slutstation, 'intro', now, INTRO_MS);
  room.phase = 'game';
  return null;
}

// ---- uppdragen ----
// Inför varje resa får någon köra tåget, och i varje lag håller någon i bromsen och någon annan i stämpeln. Den som har
// haft uppdraget minst antal gånger kommer först, och sedan den som har haft minst att göra över huvud taget. I barnens
// resa är det barnen som bromsar och de vuxna som stämplar, och då nämns inga namn. Är sällskapet blandat är det barnen
// som stämplar i de andra resorna, och då nämns bara den som bromsar: spelet vet inte vilka som är barn.
function assignCrew(room, rng) {
  const g = room.slutstation;
  const taken = new Set();
  const had = (p, job) => g.turns[p.id]?.[job] ?? 0;
  const all = (p) => Object.values(g.turns[p.id] ?? {}).reduce((a, b) => a + b, 0);
  const least = (list, f) => { const low = Math.min(...list.map(f)); return list.filter((p) => f(p) === low); };
  const next = (job, list) => {
    const free = list.filter((p) => !taken.has(p.id));
    const from = free.length ? free : list;
    if (!from.length) return null;
    const p = pick(least(least(from, (x) => had(x, job)), all), rng);
    taken.add(p.id);
    g.turns[p.id] = { ...g.turns[p.id], [job]: had(p, job) + 1 };
    return p.id;
  };
  const crew = { driver: next('driver', (room.people ?? []).filter((p) => p.team)), brake: {}, stamp: {} };
  if (g.kinds[g.journey] === 'vuxen') for (const t of room.teams) { const folk = seatedIn(room, t.id); crew.brake[t.id] = next('brake', folk); crew.stamp[t.id] = g.lage === 'blandat' ? null : next('stamp', folk); }
  g.crew = crew;
}
// Lokföraren får trycka på plattan, eller i sin egen mobil.
const drives = (room, ctx) => ctx.isAdmin || Boolean(ctx.device && (room.people ?? []).some((p) => p.id === room.slutstation.crew?.driver && p.team && p.dev === ctx.device.id));

// Om lokföraren får trycka nu. Samma regel ritar knappen.
export function lokAt(g) {
  switch (g.step) {
    case 'intro': return g.since;
    case 'arrive': return g.since + g.shown;
    case 'bags': return g.since + bagsEnd(Object.keys(g.bags)) + BAG.after;
    case 'quizend': return lastQuestion(g) ? g.since + 6000 : null;
    case 'platform': return g.since + 3000;
    default: return null;
  }
}

// ---- resan ----

function depart(room, now, rng) {
  const g = room.slutstation;
  const { kind, id, resa } = destination(g, rng);
  g.trip = makeTrip(kind, id, resa, now, rng, g.results.map((r) => r.id));
  g.before = { ...g.scores };
  g.station = 0;
  g.departedAt = now; // när tåget gick: landskapet utanför fönstret räknas därifrån
  g.tickets = {};
  g.stamps = {};
  g.hurry = {};
  g.tooted = {};
  g.run = { x: 0, at: now };
  g.stop = null;
  g.stopped = 0;
  g.resumed = null;
  g.rush = false;
  g.bags = null;
  g.q = null;
  enter(g, 'ride', now, stationMs(g));
}

const open = (g) => Object.keys(g.scores).filter((id) => !g.tickets[id]); // lag som inte har någon biljett än
// Vill laget ha nästa sak? Mer än hälften av det ska ha tryckt, så att en ivrig mobil inte avgör för alla.
function eager(room, team) {
  const devs = room.slutstation.hurry[team];
  return Array.isArray(devs) ? devs.includes('host') || most(room, team, devs) : Boolean(devs); // en äldre version sparade bara ja
}
const answerMs = (g) => (g.trip.kind === 'barn' || sixAt(g.trip, g.station) ? ANSWER_MS : SPELL_MS);
// Hur länge tåget har rullat vid stationen. Stoppen räknas inte. En kväll från en äldre version saknar run.
const elapsed = (g, now) => (g.resumed?.station === g.station ? g.resumed.early + now - g.resumed.at : now - g.since);
// Var på sträckan till nästa station tåget är, 0 till 1. Klockan går att korta, och då gasar det från platsen där det är.
const along = (g, now) => {
  const run = g.run ?? { x: 0, at: now };
  return Math.min(1, run.x + ((1 - run.x) * (now - run.at)) / Math.max(1, g.endsAt - run.at));
};
function speedUp(g, now, ms) {
  if (g.endsAt <= now + ms) return;
  g.run = { x: along(g, now), at: now };
  g.endsAt = now + ms;
}
const waiting = (g) => Object.keys(g.tickets).filter((id) => !g.tickets[id].done); // lag som väljer just nu

// Konduktörens ord om bromsen: helst om något som laget har gjort, annars ett som inte har hörts på länge.
function brakeLine(room, team, re, rng) {
  const g = room.slutstation;
  const n = (g.stop?.line?.n ?? g.lines ?? 0) + 1;
  g.lines = n;
  const line = { team, n, i: 0 };
  const prev = g.results.at(-1)?.guesses[team];
  if (re) return { ...line, kind: 'change' };
  if (g.stop) return { ...line, kind: 'queue' };
  if (prev?.dodged && rng() < 0.7) return { ...line, kind: 'dodged' };
  if (prev && !prev.right && prev.km >= 300 && rng() < 0.7) return { ...line, kind: 'lost', km: prev.km };
  if (g.station === 0 && rng() < 0.6) return { ...line, kind: 'early', i: Math.floor(rng() * EARLY_COUNT) };
  const [i] = draw(room, 'slutstation-broms', BRAKES.map((_, k) => k), 1, rng, (x) => x);
  remember(room, 'slutstation-broms', i);
  return { ...line, kind: 'any', i };
}

// Nödbromsen: laget får en biljett med stationens poäng och väljer sedan vart den ska gälla. Tåget står stilla för alla,
// så att ingen får höra nästa ledtråd före sitt svar. auto är sista chansen vid slutet, för lag som aldrig drog i spaken.
// re är ombokningen: den gamla biljetten byts mot en ny, och de som har stämplat den får tillbaka sin stämpel.
function brake(room, team, now, rng, { auto = false, re = false } = {}) {
  const g = room.slutstation;
  const line = auto ? null : brakeLine(room, team, re, rng);
  const old = g.tickets[team];
  g.tickets[team] = { station: g.station, id: re ? old.id : null, votes: {}, done: false, doneAt: null, at: auto ? null : now, auto, re };
  if (re) {
    g.rebooked[team] = true;
    for (const [by, s] of Object.entries(g.stamps)) if (s.on === team) delete g.stamps[by];
  }
  const until = now + answerMs(g);
  if (!g.stop) g.stop = { at: now, left: Math.max(0, (g.endsAt ?? now) - now), early: elapsed(g, now), x: along(g, now), until, final: auto, line };
  else Object.assign(g.stop, { until: Math.max(g.stop.until, until), ...(line ? { line } : {}) });
  g.endsAt = g.stop.until;
}

// Biljetterna som laget kan stämpla: de andras, från den här bromsen. Varje lag har en stämpel per resa.
function stampable(g, team) {
  if (!g.stop || g.stamps[team]) return [];
  return Object.entries(g.tickets).filter(([id, t]) => id !== team && !t.auto && t.at >= g.stop.at).map(([id]) => id);
}

// Har alla som bromsade svarat, och alla som kan stämpla stämplat eller haft tid på sig, rullar tåget vidare. Körs när
// ett lag blir klart och när ett lag sätter sin stämpel. En stämpel som ändras flyttar inte avgången: då kunde en
// mobil hålla kvar tåget hur länge som helst. Ett lag utan ansluten mobil väntar ingen på.
function settle(room, now) {
  const g = room.slutstation;
  if (!g.stop || waiting(g).length) return;
  const mine = (id) => { const t = g.tickets[id]; return t && (t.auto || t.at >= g.stop.at) ? t.doneAt ?? 0 : 0; }; // laget var självt upptaget till dess
  const chosen = Object.values(g.tickets).filter((t) => !t.auto && t.at >= g.stop.at); // de som bromsade vid det här stoppet
  let until = Math.max(now + SEEN_MS, g.stop.at + BRAKE_MS, ...Object.values(g.tickets).map((t) => (t.at ?? 0) + BRAKE_MS), ...chosen.map((t) => (t.doneAt ?? now) + ASK_MS));
  for (const id of Object.keys(g.scores).filter((x) => phones(room, x).length)) for (const on of stampable(g, id)) until = Math.max(until, Math.max(g.tickets[on].at, mine(id)) + CONTROL_MS);
  g.stop.until = until;
  g.endsAt = until;
}

// Stoppet är slut. Lag som inte hann svara klart får det de hade valt, eller en tom biljett.
function endStop(room, now) {
  const g = room.slutstation;
  for (const id of waiting(g)) Object.assign(g.tickets[id], { done: true, doneAt: now });
  const { stop } = g;
  g.stopped += Math.max(0, now - stop.at);
  g.stop = null;
  // Var i stationen tåget stod, så att konduktören vet om ledtråden hann läsas klart före bromsen.
  g.resumed = { station: g.station, n: g.stopped, early: stop.early ?? Math.max(0, stationMs(g) - stop.left), at: now };
  g.run = { x: stop.x ?? 0, at: now };
  if (!open(g).length) {
    if (stop.final) return arrive(room, now);
    g.rush = true;
    g.endsAt = now + RUSH_MS;
    return;
  }
  g.endsAt = now + Math.max(RESUME_MS, stop.left);
}

function advance(room, now, rng) {
  const g = room.slutstation;
  if (g.stop) return endStop(room, now);
  if (g.rush) return arrive(room, now);
  if (g.station >= STATIONS - 1) {
    // Sista stationen är slut. Lag utan biljett får en sista chans att gissa, för stationens poäng.
    if (!open(g).length) return arrive(room, now);
    for (const id of open(g)) brake(room, id, now, rng, { auto: true });
    return;
  }
  g.station += 1;
  g.hurry = {};
  g.tooted = {};
  g.run = { x: 0, at: now };
  g.since = now;
  g.endsAt = now + stationMs(g);
}

// Tåget är framme: biljetterna, stämplarna och poängen räknas på en gång. Plattan visar dem en i taget.
function arrive(room, now) {
  const g = room.slutstation;
  const t = g.trip;
  const target = spot(t.kind, t.id);
  const guesses = {};
  for (const team of Object.keys(g.scores)) {
    const k = g.tickets[team];
    if (!k) { guesses[team] = null; continue; } // värden gick vidare innan laget hann
    const right = k.id === t.id;
    const at = k.id ? spot(t.kind, k.id) : null;
    guesses[team] = {
      id: k.id, name: k.id ? nameOf(t.kind, k.id) : null, station: k.station, right, empty: !k.id, auto: k.auto, re: k.re, at: k.at,
      points: right ? POINTS[k.station] * mult(g) : 0, km: at ? Math.round(R.distanceKm(at, target)) : null, lat: at?.lat, lon: at?.lon, dodged: false,
    };
  }
  const stamps = {};
  for (const [by, s] of Object.entries(g.stamps)) {
    const right = s.ok === guesses[s.on].right;
    const points = right ? (s.ok ? VALID_POINTS : TRICK_POINTS) * mult(g) : 0;
    stamps[by] = { on: s.on, ok: s.ok, right, points };
    if (right) { g.scores[by] += points; g.tally[by].caught += s.ok ? 0 : 1; g.tally[by].checked = (g.tally[by].checked ?? 0) + 1; }
  }
  for (const [team, x] of Object.entries(guesses)) {
    if (!x) continue;
    // En falsk biljett som ingen har avslöjat. I sista chansen finns det inga kontrollanter, och inget att lura.
    if (!x.right && !x.auto && !Object.values(stamps).some((s) => s.on === team && !s.ok)) {
      x.dodged = true;
      x.points = TRICK_POINTS * mult(g);
      g.tally[team].dodged += 1;
    }
    g.scores[team] += x.points;
  }
  g.results.push({ kind: t.kind, id: t.id, name: target.name, lat: target.lat, lon: target.lon, guesses, stamps, at: now });
  room.travelled ??= [];
  room.travelled.push({ id: t.id, kind: t.kind, at: now });
  room.travelled.splice(0, Math.max(0, room.travelled.length - REMEMBER));
  g.shown = lokAfter(guesses, room.teams, stamps, t.why); // så långt efter ankomsten får lokföraren trycka
  enter(g, 'arrive', now, g.shown + ARRIVE_AFTER);
}

// ---- mellan resorna ----

function afterArrival(room, now, rng) {
  const g = room.slutstation;
  if (written(g)) return ask(room, now, rng, 0);
  if (last(g)) return enter(g, 'end', now, null);
  const what = between(g);
  if (what !== 'tull') return ask(room, now, rng, 0, what);
  g.bags = pack(room, rng);
  enter(g, 'hide', now, HIDE_MS);
}

function openBags(room, now) {
  const g = room.slutstation;
  for (const [team, b] of Object.entries(outcome(g.bags))) {
    g.bags[team].found = b.found;
    const to = b.found ? b.by : team;
    g.scores[to] += TRICK_POINTS;
    g.tally[to][b.found ? 'seized' : 'smuggled'] += 1;
  }
  enter(g, 'bags', now, bagsEnd(Object.keys(g.bags)) + BAG.after + 5000);
}

const lastQuestion = (g) => g.q.n + 1 >= g.q.of;
function ask(room, now, rng, n, kind = null) {
  const g = room.slutstation;
  const specs = written(g);
  g.q = { ...(specs ? writtenQuestion(specs[n], rng) : drawnQuestion(room, kind, rng)), n, of: specs?.length ?? 1 };
  g.answers = {};
  g.done = {};
  enter(g, 'quiz', now, QUIZ_MS[g.q.kind]);
}
function reveal(room, now) {
  const g = room.slutstation;
  const { off, won } = judge(g.q, g.answers);
  for (const id of won) {
    g.scores[id] += TRICK_POINTS;
    if (g.q.input !== 'pick') g.tally[id].nearest += 1; // passet räknar gångerna laget var närmast
  }
  g.q.result = { off, won, points: TRICK_POINTS };
  enter(g, 'quizend', now, lastQuestion(g) ? ANSWERS_MS : ANSWERS_NEXT_MS);
}

// Perrongen: ställningen, nästa resa och vem som gör vad. Lokföraren trycker på Avgång.
function platform(room, now, rng) {
  const g = room.slutstation;
  if (last(g)) return enter(g, 'end', now, null);
  g.journey += 1;
  g.trip = null;
  assignCrew(room, rng);
  [g.call] = draw(room, 'slutstation-utrop', CALLS.map((_, i) => i), 1, rng, (x) => x);
  remember(room, 'slutstation-utrop', g.call);
  enter(g, 'platform', now, PLATFORM_MS);
}

// Nästa steg, av klockan, lokföraren eller värden.
function step(room, now, rng) {
  const g = room.slutstation;
  switch (g.step) {
    case 'intro': case 'platform': depart(room, now, rng); return true;
    case 'ride': advance(room, now, rng); return true;
    case 'arrive': afterArrival(room, now, rng); return true;
    case 'hide': closeBags(g.bags, rng); enter(g, 'search', now, SEARCH_MS); return true;
    case 'search': openBags(room, now); return true;
    case 'quiz': reveal(room, now); return true;
    case 'quizend': if (lastQuestion(g)) platform(room, now, rng); else ask(room, now, rng, g.q.n + 1); return true;
    case 'bags': platform(room, now, rng); return true;
    default: return false;
  }
}

export function tick(room, now = Date.now(), rng = Math.random) {
  const g = room.slutstation;
  if (!g || g.endsAt == null) return false;
  return now < g.endsAt ? alone(room, now) : step(room, now, rng);
}
// Ett lag vars mobiler har tappat kontakten ska inte hålla kvar tåget, tullen eller frågan.
function alone(room, now) {
  const g = room.slutstation;
  switch (g.step) {
    case 'ride': {
      if (!g.stop || !skipGone(room, g, (id) => g.tickets[id]?.done !== false, now)) return false;
      g.stop.until = g.endsAt;
      return true;
    }
    case 'hide': return skipGone(room, g, (id) => g.bags[id]?.hid, now);
    case 'search': return skipGone(room, g, (id) => Object.values(g.bags).find((b) => b.by === id)?.opened, now, g.since + STARE_MS);
    case 'quiz': return skipGone(room, g, (id) => g.done[id], now);
    default: return false;
  }
}

// ---- meddelandena ----

const teamOf = (ctx, msg, g) => {
  if (ctx.isAdmin && typeof msg.team === 'string' && Object.hasOwn(g.scores, msg.team)) return msg.team;
  return ctx.device?.role === 'team' && Object.hasOwn(g.scores, ctx.device.team) ? ctx.device.team : null;
};
const isBag = (id) => typeof id === 'string' && BAGS.some((b) => b.id === id);

// Medan lagen gömmer och letar kan en mobil inte byta lag och se var de andra har sin sak. Detsamma gäller biljetterna.
export function seatLocked(room, dev) {
  const g = room.slutstation;
  const secret = g?.step === 'ride' ? Object.keys(g.tickets).length > 0 : ['hide', 'search'].includes(g?.step);
  return secret && dev?.role === 'team' ? 'vänta till perrongen med att byta lag' : null;
}

export function apply(room, ctx, msg, now = Date.now(), rng = Math.random) {
  const g = room.slutstation;
  if (!g) return 'inget spel pågår';
  const team = teamOf(ctx, msg, g);
  const ticket = team && g.tickets[team];
  const from = ctx.device?.role === 'team' && ctx.device.team === team ? ctx.device.id : 'host'; // rösten hör till mobilen
  switch (msg.t) {
    // Nödbromsen kommer först: laget får en biljett med stationens poäng och tåget stannar. re byter en gammal biljett.
    case 'brake': {
      if (g.step !== 'ride') return 'tåget har inte gått än';
      if (!team) return 'bara ett lag kan dra i spaken';
      if (g.rush) return 'tåget är redan på väg in';
      if (msg.re === true) {
        if (!ticket) return 'ni har ingen biljett att byta';
        if (!ticket.done) return 'ni väljer redan';
        if (g.rebooked[team]) return 'ni har redan bytt biljett i kväll';
        if (g.station <= ticket.station) return 'vänta på nästa ledtråd';
        brake(room, team, now, rng, { re: true });
        return null;
      }
      if (ticket) return 'ni har redan en biljett';
      brake(room, team, now, rng);
      return null;
    }
    // Vart biljetten ska gälla. Varje mobil i laget röstar, och det flest tror på gäller.
    case 'pick': {
      if (g.step !== 'ride') return 'tåget har inte gått än';
      if (!team) return 'bara ett lag kan välja';
      if (!ticket) return 'dra i nödbromsen först';
      if (ticket.done) return 'ni har redan svarat';
      if (typeof msg.id !== 'string') return 'okänt resmål';
      if (msg.id === '') delete ticket.votes[from]; // mobilen ångrar sig
      else {
        const six = sixAt(g.trip, ticket.station);
        if (six) {
          if (!six.includes(msg.id)) return 'okänd biljett';
        } else if (g.trip.kind === 'vuxen') {
          if (!Object.hasOwn(PLACE, msg.id)) return 'okänd ort';
        } else {
          if (!g.trip.tickets.includes(msg.id)) return 'okänd biljett';
          if (crossedAt(g.trip, ticket.station).has(msg.id)) return 'den biljetten är struken';
        }
        ticket.votes[from] = { id: msg.id, at: now };
      }
      ticket.id = elected(ticket.votes, voices(room));
      return null;
    }
    // Laget är klart: med resmålet under resan, eller med svaret på plats.
    case 'done': {
      if (!team) return 'bara ett lag kan svara';
      if (g.step === 'ride') {
        if (!ticket) return 'dra i nödbromsen först';
        if (ticket.done) return 'ni har redan svarat';
        if (!ticket.id) return 'välj först vart tåget ska';
        if (ticket.re && !Object.keys(ticket.votes).length) return 'välj en ny biljett först'; // den gamla är inget nytt svar
        Object.assign(ticket, { done: true, doneAt: now });
        settle(room, now);
        return null;
      }
      if (g.step !== 'quiz') return 'det är ingen fråga nu';
      if (!g.answers[team]) return 'svara först';
      g.done[team] = true;
      if (Object.keys(g.scores).every((id) => g.done[id])) g.endsAt = Math.min(g.endsAt, now + RUSH_MS);
      hurryLast(room, g, (id) => g.done[id], now, { least: ['musik', 'melodi'].includes(g.q.kind) ? g.since + MUSIC_LEAST_MS : 0 });
      return null;
    }
    // Kontrollanterna: är biljetten giltig? Stämpeln går att ändra så länge tåget står.
    case 'stamp': {
      if (g.step !== 'ride') return 'det finns inget att stämpla';
      if (!team) return 'bara ett lag kan stämpla';
      if (typeof msg.ok !== 'boolean') return 'giltig eller tjuvåkare';
      const mine = g.stamps[team];
      const onto = typeof msg.on === 'string' ? msg.on : mine?.on ?? stampable(g, team)[0];
      if (mine ? !(g.stop && mine.on === onto && g.tickets[onto].at >= g.stop.at) : !stampable(g, team).includes(onto)) return mine ? 'ni har redan stämplat' : 'det finns ingen biljett att stämpla nu';
      g.stamps[team] = { on: onto, ok: msg.ok, by: from };
      if (!mine) settle(room, now);
      return null;
    }
    // Lagen som inte har någon biljett vill ha nästa ledtråd. När alla som har en mobil vill det gasar tåget.
    case 'hurry': {
      if (g.step !== 'ride' || g.stop || g.rush) return 'det går inte nu';
      if (!team) return 'bara ett lag kan be om nästa ledtråd';
      if (ticket) return 'ni har redan en biljett';
      g.hurry[team] = [...new Set([...[].concat(g.hurry[team] || []).filter((x) => x !== true), from])];
      if (open(g).every((id) => eager(room, id) || !phones(room, id).length)) {
        speedUp(g, now, Math.max(HURRY_MS, READ_MS - elapsed(g, now)));
      }
      return null;
    }
    // Ångvisslan: laget som har biljett tutar, en gång per station. Den första tutningen halverar det som är kvar av
    // stationen, men de andra hinner alltid läsa ledtråden och bromsa. Tutningarna efter den hörs bara.
    case 'toot': {
      if (g.step !== 'ride' || g.stop || g.rush) return 'det går inte nu';
      if (!team) return 'bara ett lag kan tuta';
      if (!ticket) return 'ni får tuta när ni har en biljett';
      g.tooted ??= {}; // en resa som började i en äldre version
      if (g.tooted[team]) return 'ni har redan tutat vid den här stationen';
      if (!Object.keys(g.tooted).length) speedUp(g, now, Math.max(TOOT_MS, (g.endsAt - now) / 2, READ_MS + TOOT_MS - elapsed(g, now)));
      g.tooted[team] = now;
      g.tally[team].toots = (g.tally[team].toots ?? 0) + 1;
      return null;
    }
    // Tullen: laget gömmer sin sak, och öppnar sedan en av de andras väskor.
    case 'hide': {
      if (g.step !== 'hide') return 'tullen är inte här';
      if (!team) return 'bara ett lag kan gömma';
      if (!isBag(msg.bag)) return 'okänd väska';
      Object.assign(g.bags[team], { hid: msg.bag, who: from });
      if (Object.values(g.bags).every((b) => b.hid)) g.endsAt = Math.min(g.endsAt, now + 1500);
      hurryLast(room, g, (id) => g.bags[id].hid, now, { ms: LAST_HIDE_MS });
      return null;
    }
    case 'open': {
      if (g.step !== 'search') return 'väskorna är inte framme än';
      if (!team) return 'bara ett lag kan öppna';
      if (!isBag(msg.bag)) return 'okänd väska';
      Object.assign(Object.values(g.bags).find((b) => b.by === team), { opened: msg.bag, openedBy: from });
      if (Object.values(g.bags).every((b) => b.opened)) g.endsAt = Math.min(g.endsAt, Math.max(now + 2000, g.since + STARE_MS));
      hurryLast(room, g, (id) => Object.values(g.bags).find((b) => b.by === id)?.opened, now, { least: g.since + STARE_MS });
      return null;
    }
    // Frågan på plats. Svaret går att ändra tills laget är klart, och alla i laget ser det.
    case 'answer': {
      if (g.step !== 'quiz') return 'det är ingen fråga nu';
      if (!team) return 'bara ett lag kan svara';
      if (g.done[team]) return 'ni har redan svarat';
      const a = readAnswer(g.q, msg);
      if (typeof a === 'string') return a;
      g.answers[team] = { ...a, by: from };
      return null;
    }
    // Servern säger till när låten inte gick att spela. Då blir frågan en av de inbyggda melodierna.
    case 'ljud': {
      if (!ctx.isAdmin) return 'bara servern säger det';
      if (g.step !== 'quiz' || g.q.kind !== 'musik' || msg.ok !== false) return null;
      g.q = { ...drawnQuestion(room, 'musik', rng, { noSong: true }), n: g.q.n, of: g.q.of };
      g.answers = {};
      g.done = {};
      enter(g, 'quiz', now, QUIZ_MS[g.q.kind]);
      return null;
    }
    // Lokföraren kör: på plattan, eller i mobilen hos den som har fått uppdraget.
    case 'lok': {
      if (!drives(room, ctx)) return 'bara lokföraren kan köra';
      const at = lokAt(g);
      if (at == null || now < at) return 'vänta lite';
      step(room, now, rng);
      return null;
    }
    case 'next': {
      if (!ctx.isAdmin) return 'bara värden går vidare';
      return step(room, now, rng) ? null : 'resan är slut';
    }
    default:
      return 'okänt meddelande';
  }
}

// ---- passet ----
// Varje lag får en stämpel på slutet, räknad ur kvällen. Alla är positiva, och ett lag som inte vann något särskilt
// får "Bästa resesällskapet". En stämpel går till ett lag i taget.
export function awards(room) {
  const g = room.slutstation;
  const ids = room.teams.map((t) => t.id);
  const right = (id) => g.results.filter((r) => r.guesses[id]?.right);
  const own = (id) => right(id).map((r) => r.guesses[id]).filter((x) => !x.auto); // sista chansen är ingen egen bromsning
  const best = (id) => Math.max(0, ...own(id).map((x) => POINTS[x.station]));
  const gave = (id) => Math.max(...own(id).filter((x) => POINTS[x.station] === best(id)).map((x) => x.points));
  const n = (id, k) => g.tally[id]?.[k] ?? 0;
  const times = (x) => `${x} ${x === 1 ? 'gång' : 'gånger'}`;
  const LIST = [
    { pic: 'raket', title: 'Snabbast av alla', score: best, text: (id) => `Rätt redan vid ${gave(id)} poäng` },
    { pic: 'tjuvakare', title: 'Bästa tjuvåkarna', score: (id) => n(id, 'dodged'), text: (id) => `${n(id, 'dodged')} ${n(id, 'dodged') === 1 ? 'falsk biljett' : 'falska biljetter'} slank förbi` },
    { pic: 'kontrollant', title: 'Skarpaste kontrollanterna', score: (id) => n(id, 'checked'), text: (id) => `Rätt stämpel ${times(n(id, 'checked'))}` },
    { pic: 'portfolj', title: 'Mästarsmugglarna', score: (id) => n(id, 'smuggled'), text: (id) => `Genom tullen ${times(n(id, 'smuggled'))}` },
    { pic: 'tullhund', title: 'Tullens bästa nosar', score: (id) => n(id, 'seized'), text: (id) => `${n(id, 'seized')} beslag` },
    { pic: 'kompass', title: 'Hittar alltid hem', score: (id) => n(id, 'nearest'), text: (id) => `Närmast på kartan ${times(n(id, 'nearest'))}` },
    { pic: 'medalj', title: 'Flest rätta biljetter', score: (id) => right(id).length, text: (id) => `${right(id).length} rätt` },
    { pic: 'lok', title: 'Tutade mest', score: (id) => n(id, 'toots'), text: (id) => (n(id, 'toots') > 1 ? times(n(id, 'toots')) : 'En gång, men den hördes') },
  ];
  const out = {};
  for (const a of LIST) {
    const free = ids.filter((id) => !out[id] && a.score(id) > 0);
    if (!free.length) continue;
    const top = Math.max(...ids.map(a.score));
    const id = free.find((x) => a.score(x) === top);
    if (id) out[id] = { pic: a.pic, title: a.title, text: a.text(id) };
  }
  for (const id of ids) out[id] ??= { pic: 'rullvaska', title: 'Bästa resesällskapet', text: 'Med hela vägen' };
  return out;
}

// ---- vyn ----
// Det en enhet får se. Saker och ledtrådar som inte har kommit än och resmålet syns inte förrän de har kommit. Vart ett lag
// vill, vad det har stämplat och var det har gömt sin sak syns bara för laget självt och för värden.
export function view(room, ctx) {
  const g = room.slutstation;
  if (!g) return null;
  const own = ctx.device?.role === 'team' ? ctx.device.team : null;
  const t = g.trip;
  const ids = Object.keys(g.scores);
  const each = (f) => Object.fromEntries(ids.map((id) => [id, f(id)]));
  const who = (dev) => { const d = Object.values(room.devices).find((x) => x.id === dev && x.role === 'team'); return d ? holder(room, d) : { ids: [], name: dev === 'host' ? 'Värden' : '' }; };
  const thing = (x) => ({ id: x.id, name: thingName(x.id), label: label(x.id) }); // rösten säger name, och på lappen står label
  const out = {
    step: g.step,
    since: g.since,
    journey: g.journey,
    journeys: g.journeys,
    lage: g.lage,
    kind: g.kinds[g.journey],
    kinds: g.kinds,
    program: g.program ? PROGRAM[g.program]?.name ?? '' : '', // bara namnet: resmålen är hemliga
    konduktor: Boolean(g.voice && g.speaker), // då läser högtalaren upp, och plattan tiger
    double: mult(g) === 2,
    station: g.station,
    points: POINTS.map((p) => p * mult(g)),
    endsAt: g.endsAt,
    stationMs: t ? stationMs(g) : null,
    scores: g.scores,
    before: g.before,
    crew: g.crew,
    lokAt: lokAt(g),
    history: g.results.map((r) => ({ kind: r.kind, name: r.name, lat: r.lat, lon: r.lon })),
    photo: picture(room) ? t.photo ?? 'x' : null, // nyckel till /bild/nu när ett foto får visas, annars null
    foto: fotoView(room), // värdens eget foto av resmålet, i den version som får visas nu
    mine: own && Object.hasOwn(g.scores, own) ? { team: own, drives: drives(room, { ...ctx, isAdmin: false }), rebook: !g.rebooked[own] } : null,
  };
  if (g.step === 'ride') {
    const crossed = crossedAt(t, g.station);
    const seen = (id) => g.tickets[id] && { station: g.tickets[id].station, at: g.tickets[id].at, auto: g.tickets[id].auto, re: g.tickets[id].re, done: g.tickets[id].done };
    Object.assign(out, {
      // Vilka som har biljett och vid vilken station syns för alla, men inte vart de tror att tåget ska.
      tickets: each((id) => seen(id) ?? null),
      stop: g.stop ? { ...g.stop, teams: waiting(g) } : null,
      stamp: { open: ids.filter((id) => stampable(g, id).length), done: Object.fromEntries(Object.entries(g.stamps).map(([by, s]) => [by, s.on])), valid: VALID_POINTS * mult(g), trick: TRICK_POINTS * mult(g) },
      stopped: g.stopped,
      departed: g.departedAt,
      rush: g.rush,
      hurry: ids.filter((id) => eager(room, id)),
      tooted: { ...g.tooted }, // lagen som har tutat vid den här stationen, och när
      run: g.run ?? null, // var på sträckan tåget var när farten ändrades senast
      // Tåget rullar igen efter ett stopp vid den här stationen: konduktören läser inte om hela ledtråden i onödan.
      resumed: !g.stop && g.resumed?.station === g.station ? g.resumed : null,
      trip: {
        kind: t.kind,
        sky: t.sky,
        landskap: g.station >= PHOTO_STATION[t.kind] ? t.landskap : null,
        things: t.things.slice(0, g.station + 1).map(thing),
        clues: t.clues.slice(0, g.station + 1).map((c) => ({ kind: c.kind, text: c.text })),
        circle: t.kind === 'vuxen' && g.station >= 3 ? t.circle : null,
        ring: t.kind === 'vuxen' && g.station >= 4 ? t.ring : null,
        six: sixAt(t, g.station)?.map(ticketTo) ?? null, // de sex biljetterna i allas resa, från den tredje stationen
        tickets: t.kind === 'barn' ? t.tickets.map((id) => { const b = BARNMAL.find((x) => x.id === id); return { id, name: b.name, pic: b.pic, bg: b.bg, crossed: crossed.has(id) }; }) : null,
      },
    });
    const secret = (id) => {
      const k = g.tickets[id];
      if (!k) return null;
      const votes = {};
      for (const [dev, v] of Object.entries(k.votes)) (votes[v.id] ??= []).push(who(dev));
      return { ...seen(id), id: k.id, name: k.id ? nameOf(t.kind, k.id) : null, votes: Object.entries(votes).map(([to, by]) => ({ id: to, name: nameOf(t.kind, to), by })) };
    };
    // Vill den här mobilen ha nästa sak, hur många i laget vill det, och räcker det?
    const voice = voices(room);
    const wanted = (id) => {
      const [devs, here] = [[].concat(g.hurry[id] || []), phones(room, id).map((d) => d.id)];
      const sum = (list) => list.reduce((n, dev) => n + voice(dev), 0);
      return { me: devs.includes(ctx.device.id), n: sum(here.filter((dev) => devs.includes(dev))), of: sum(here), all: eager(room, id) };
    };
    if (out.mine) Object.assign(out.mine, { ticket: secret(own), stamp: g.stamps[own] ? { ...g.stamps[own], by: who(g.stamps[own].by) } : null, stampable: stampable(g, own), hurry: wanted(own), tooted: Boolean(g.tooted?.[own]) });
    if (ctx.isAdmin) out.host = { tickets: each(secret), stamps: Object.fromEntries(Object.entries(g.stamps).map(([id, x]) => [id, { ...x, by: who(x.by) }])) };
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
      stamps: r.stamps,
      things: t.things.map((x) => ({ ...thing(x), why: x.why })),
      clues: t.clues.map((c) => c.text),
      why: t.why ?? null, // förklaringarna till ledtrådarna i kvällens program: visas först när tåget är framme
    };
  }
  if (['hide', 'search', 'bags'].includes(g.step)) {
    // Vad varje lag smugglar vet alla. Var saken ligger vet bara laget, tills väskorna öppnas.
    const shown = g.step === 'bags';
    const bagName = (id) => BAGS.find((b) => b.id === id)?.name ?? null;
    out.bags = Object.fromEntries(Object.entries(g.bags).map(([id, b]) => [id, {
      thing: thing({ id: b.thing }), by: b.by, points: TRICK_POINTS, hidden: Boolean(b.hid), chosen: Boolean(b.opened),
      ...(shown ? { opened: b.opened, hid: b.hid, found: b.found, bag: bagName(b.hid), in: b.opened ? contents(b)[b.opened] : null, junk: b.opened && !b.found ? JUNK[contents(b)[b.opened]] : null } : {}),
    }]));
    if (out.mine) {
      const [target] = Object.entries(g.bags).find(([, b]) => b.by === own);
      out.mine.bags = { hid: g.bags[own].hid, hidBy: who(g.bags[own].who), packed: Boolean(g.bags[own].auto), target, opened: g.bags[target].opened, openedBy: who(g.bags[target].openedBy) };
    }
    if (ctx.isAdmin) out.host = { bags: each((id) => ({ hid: g.bags[id].hid, opened: g.bags[id].opened })) };
  }
  if (g.step === 'quiz' || g.step === 'quizend') {
    const { q } = g;
    const shown = g.step === 'quizend';
    out.q = {
      kind: q.kind, input: q.input, text: q.text, box: q.box ?? null, notes: q.notes ?? null, tempo: q.tempo ?? null,
      n: q.n, of: q.of, points: TRICK_POINTS,
      options: q.options ?? null, // bildfrågans fyra bilder. Vilken som är rätt står i answer.
      min: q.min ?? null, max: q.max ?? null, start: q.start ?? null, unit: q.unit ?? null,
      answer: shown ? q.answer : null, result: shown ? q.result : null,
    };
    // Lagens svar syns för alla först när svaren visas. Innan dess ser laget bara sitt eget, och vem som satte det.
    const answer = (id) => { const { by, ...a } = g.answers[id]; return { ...a, by: who(by) }; };
    out.answers = shown ? Object.fromEntries(Object.keys(g.answers).map((id) => [id, answer(id)])) : own && g.answers[own] ? { [own]: answer(own) } : {};
    out.done = each((id) => Boolean(g.done[id]) || (shown && Boolean(g.answers[id])));
    out.answered = each((id) => Boolean(g.answers[id]));
  }
  if (g.step === 'platform') out.call = g.call;
  if (g.step === 'end') {
    out.standings = ranking(room, g.scores);
    out.awards = awards(room);
    out.best = bestTicket(room);
  }
  return out;
}

// Kvällens djärvaste biljett: rätt vid den tidigaste stationen, för slutbilden. Poängen är de som den gav.
function bestTicket(room) {
  const all = room.slutstation.results.flatMap((r) => Object.entries(r.guesses).filter(([, x]) => x?.right && !x.auto).map(([team, x]) => ({ team, name: r.name, station: x.station, points: x.points })));
  const [top] = all.sort((a, b) => a.station - b.station || b.points - a.points);
  return top ? { team: top.team, name: top.name, points: top.points } : null;
}

// ---- huset ----
// Det som ska hända i huset, via Home Assistant. Servern gör det, en gång per ny önskan (server/server.js).
//   play: låten i låtfrågan
//   say: konduktören läser upp samma sak som plattan skulle säga, utom när musik eller melodi spelas
//   lights: hur lamporna ska lysa. Under resan är det ljuset utanför tåget: dag, skymning eller natt
//   cue: tunneln före varje station, mörkret innan skylten slår om, och tullens lampa
//   flash: lagets färg när det drar i spaken eller tutar
export function effect(room) {
  const g = room.slutstation;
  if (!g) return null;
  const out = {};
  const music = g.step === 'quiz' && ['musik', 'melodi'].includes(g.q?.kind);
  if (g.speaker && music && g.q.kind === 'musik') out.play = { player: g.speaker, artist: g.q.track.artist, title: g.q.track.title, journey: g.journey };
  if (g.speaker && g.voice && !music) {
    const line = speechLine(view(room, { device: null, isAdmin: false }), room.teams, room.people ?? []);
    // Vid ankomsten väntar konduktören tills tavlan har visat namnet.
    if (line) out.say = { player: g.speaker, key: `${g.id}:${line.key}`, text: line.text, delay: g.step === 'arrive' ? 2200 : 0, then: line.then ?? undefined };
  }
  const mood = { ride: g.trip?.sky ?? 'dag', arrive: 'arrive', hide: 'smuggla', search: 'forhor', bags: 'forhor', quiz: 'plats', quizend: 'plats', platform: 'perrong', end: 'end' }[g.step] ?? 'intro';
  const lights = ljus(room, mood);
  if (lights) {
    out.lights = lights;
    const key = (k) => `${g.id}:${g.journey}:${k}`;
    // Den senaste som bromsade eller tutade.
    const seen = [...Object.entries(g.tickets).filter(([, k]) => k.at).map(([id, k]) => ({ id, at: k.at, what: k.station })), ...Object.entries(g.tooted ?? {}).map(([id, at]) => ({ id, at, what: `tut${g.station}` }))];
    const [latest] = seen.sort((a, b) => b.at - a.at);
    if (latest && g.step === 'ride') out.flash = { key: key(`${latest.id}:${latest.what}`), color: room.teams.find((x) => x.id === latest.id)?.color ?? '#FFFFFF' };
    if (g.step === 'ride' && g.station > 0) out.cue = { key: key(g.station), name: 'tunnel' };
    if (g.step === 'arrive') out.cue = { key: key('framme'), name: 'framme' };
    if (g.step === 'bags') out.cue = { key: key('tull'), name: Object.values(g.bags).some((b) => b.found) ? 'beslag' : 'undan' };
  }
  return Object.keys(out).length ? out : null;
}

// ---- fotona ----
// Det klienterna får veta om fotot: vilken version som gäller, en nyckel som byts med resan och fotot, och vem som har
// tagit det när den skarpa bilden visas.
function fotoView(room) {
  const f = fotoNow(room);
  if (!f) return null;
  const { v, by, licens } = room.foton[f.key];
  return { n: f.level, k: `${room.slutstation.journey}.${v}`, ...(f.level === 5 ? { by, licens } : {}) };
}

const AT_PLACE = ['arrive', 'hide', 'search', 'bags', 'quiz', 'quizend'];
// Fotot som värden har lagt upp för resan, och hur skarp version som får visas nu: 0 till 4 för resans fem stationer och
// 5, den skarpa, när tåget är framme. Servern lämnar aldrig ut en skarpare version än så. Nyckeln säger vilken resa i
// programmet det är, inte vart resan går.
const fotoKey = (g) => (g.program && PROGRAM[g.program] ? `${g.program}-${g.journey + 1}` : null);
export function fotoNow(room) {
  const g = room.slutstation;
  if (!g?.trip) return null;
  const key = fotoKey(g);
  if (!key || !Object.hasOwn(room.foton ?? {}, key)) return null;
  if (g.step === 'ride') return { key, level: Math.min(g.station, STATIONS - 1) };
  return AT_PLACE.includes(g.step) ? { key, level: 5 } : null;
}

// Artikeln i svenska Wikipedia vars foto får visas just nu: från den station där landskapet syns, och när tåget är framme.
// Före det finns ingen bild att hämta, så adressen avslöjar inget.
export function picture(room) {
  const g = room.slutstation;
  const t = g?.trip;
  if (!t) return null;
  if (!AT_PLACE.includes(g.step) && !(g.step === 'ride' && g.station >= PHOTO_STATION[t.kind])) return null;
  return (t.kind === 'vuxen' ? RESMAL : BARNMAL).find((d) => d.id === t.id)?.wiki ?? null;
}

// ---- händelseloggen ----
// En rad per station, broms, stämpel, tutning och steg.
export const logKey = (room) => {
  const g = room.slutstation;
  return g ? [g.journey, g.step, g.station, Object.keys(g.tickets).length, Object.keys(g.rebooked).length, Object.keys(g.stamps).length, Object.keys(g.tooted ?? {}).length, g.q?.n ?? 0].join('|') : '';
};
export function logEntry(v) {
  return {
    journey: v.journey, kind: v.kind, step: v.step, station: v.station,
    braked: v.tickets ? Object.fromEntries(Object.entries(v.tickets).filter(([, k]) => k).map(([id, k]) => [id, k.station])) : undefined,
    tooted: v.tooted && Object.keys(v.tooted).length ? Object.keys(v.tooted) : undefined,
    thing: v.trip?.things.at(-1)?.id, clue: v.trip?.clues.at(-1)?.text,
    arrived: v.arrived ? { name: v.arrived.name, guesses: v.arrived.guesses, stamps: v.arrived.stamps } : undefined,
    bags: v.step === 'bags' ? v.bags : undefined,
    scores: v.scores, standings: v.standings,
  };
}
