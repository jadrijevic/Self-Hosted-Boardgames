// Slutstation: ett tåg går mot ett hemligt resmål. Vid varje station kommer en ledtråd, från svår
// till lätt, och poängen sjunker: 10, 8, 6, 4, 2. Ett lag väljer vart det tror att tåget ska och
// drar i spaken när det vill låsa sitt svar. Fel svar ger noll, aldrig minus.
// Barnresor och vuxenresor varvas. I barnresan väljer barnen bland sex bildbiljetter, och en biljett
// som en ledtråd utesluter stryks vid nästa station.
// Inspirerat av tv-formatet med tåg och ledtrådar. Namn, ledtrådar och grafik är egna.

import { RESMAL } from './resmal.js';
import { BARNMAL, EGENSKAPER } from './barn.js';
import { PLACE } from '../../public/slutstation-platser.js';
import * as R from './rakna.js';

export const meta = {
  name: 'Slutstation',
  tagline: 'Vart är vi på väg?',
  about: 'Ledtrådar från svåra till lätta. Dra i spaken när ni tror att ni vet vart tåget ska. Barnresor med bilder och vuxenresor med fakta, varannan gång. 25–40 minuter.',
  teams: [2, 6],
};

export const POINTS = [10, 8, 6, 4, 2];
export const STATIONS = POINTS.length;
export const STATION_MS = { barn: 20_000, vuxen: 30_000 };
export const INTRO_MS = 20_000;
export const ARRIVE_MS = 25_000;
export const RUSH_MS = 3_000; // när alla lag har låst sina svar går tåget fram direkt
export const JOURNEYS = [4, 6];
export const REMEMBER = 200; // så många resor sparas i resedagboken, så att samma resmål inte kommer för ofta

const shuffle = (list, rng) => {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};
const pick = (list, rng) => list[Math.floor(rng() * list.length)];

// Resmål som inte har besökts kommer först, sedan de som besöktes för längst sedan.
export function choose(pool, travelled, n, rng) {
  const last = new Map(travelled.map((t, i) => [t.id, i]));
  const fresh = shuffle(pool.filter((p) => !last.has(p.id)), rng);
  const old = pool.filter((p) => last.has(p.id)).sort((a, b) => last.get(a.id) - last.get(b.id));
  return [...fresh, ...old].slice(0, n).map((p) => p.id);
}

// Stegen för en vuxenresa. 6-poängsledtråden räknas ut, 2-poängsledtråden är avståndet från Säffle.
export function adultLadder(d, now, rng) {
  const place = { ...PLACE[d.id], tz: d.tz, pop: d.pop };
  const used = new Set();
  const fact = (...levels) => {
    for (const lv of levels) {
      const left = (d[lv] ?? []).filter((t) => !used.has(t));
      if (left.length) { const t = pick(left, rng); used.add(t); return t; }
    }
    return null;
  };
  const computed = [R.sunClue(place, now), R.clockClue(place, now), R.saffleClue(place)].filter(Boolean);
  const km = R.distanceKm(R.HOME, place);
  // Kartcirkeln vid 4 poäng: resmålet ligger någonstans i den, men inte i mitten.
  const radius = Math.min(800, Math.max(120, km * 0.12));
  const off = radius * (0.25 + 0.45 * rng());
  const dir = rng() * 2 * Math.PI;
  const circle = {
    lat: place.lat + (off * Math.cos(dir)) / 111,
    lon: place.lon + (off * Math.sin(dir)) / (111 * Math.cos((place.lat * Math.PI) / 180)),
    km: Math.round(radius),
  };
  return {
    clues: [
      { kind: 'fakta', text: fact(1, 2) },
      { kind: 'fakta', text: fact(2, 1) },
      computed.length ? { kind: 'uträknat', text: pick(computed, rng) } : { kind: 'fakta', text: fact(1, 2, 4) },
      { kind: 'karta', text: fact(4, 2, 1) },
      { kind: 'avstånd', text: R.distanceClue(place, d.sista) },
    ],
    circle,
    ring: { km: Math.round(km), dir: R.direction(R.bearing(R.HOME, place)) },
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
  const journeys = JOURNEYS.includes(room.settings.resor) ? room.settings.resor : 6;
  const kinds = Array.from({ length: journeys }, (_, i) => (i % 2 ? 'vuxen' : 'barn'));
  const travelled = room.travelled ?? [];
  room.slutstation = {
    step: 'intro',
    journey: 0,
    journeys,
    kinds,
    plan: {
      vuxen: choose(RESMAL, travelled, journeys, rng),
      barn: choose(BARNMAL, travelled, journeys, rng),
    },
    station: 0,
    endsAt: now + INTRO_MS,
    paused: null,
    trip: null,
    draft: {},
    locked: {},
    scores: Object.fromEntries(ids.map((id) => [id, 0])),
    results: [],
    rush: false,
  };
  room.phase = 'game';
  return null;
}

const mult = (g) => (g.journey === g.journeys - 1 ? 2 : 1);

function depart(room, now, rng) {
  const g = room.slutstation;
  const kind = g.kinds[g.journey];
  const n = g.kinds.slice(0, g.journey).filter((k) => k === kind).length;
  const id = g.plan[kind][n % g.plan[kind].length];
  if (kind === 'vuxen') {
    const d = RESMAL.find((x) => x.id === id);
    const place = PLACE[id];
    const ladder = adultLadder(d, now, rng);
    g.trip = { kind, id, landskap: d.landskap, sky: R.sky(R.sunAltitude(place.lat, place.lon, now)), ...ladder };
  } else {
    const t = BARNMAL.find((x) => x.id === id);
    g.trip = { kind, id, landskap: t.landskap, sky: R.sky(R.sunAltitude(t.lat, t.lon, now)), ...kidsLadder(t, rng) };
  }
  g.step = 'ride';
  g.station = 0;
  g.draft = {};
  g.locked = {};
  g.rush = false;
  g.endsAt = now + STATION_MS[kind];
}

// Där ett svar ligger, för kartan och avståndet: en ort i vuxenresan, ett land eller en ort i barnresan.
const spot = (kind, id) => (kind === 'vuxen' ? PLACE[id] : BARNMAL.find((b) => b.id === id)) ?? null;
const nameOf = (kind, id) => spot(kind, id)?.name ?? id;

function arrive(room, now) {
  const g = room.slutstation;
  const t = g.trip;
  // Ett lag som har valt men inte dragit i spaken får sitt val låst vid sista stationen.
  for (const [team, id] of Object.entries(g.draft)) {
    if (!g.locked[team]) g.locked[team] = { id, station: STATIONS - 1, auto: true };
  }
  const target = spot(t.kind, t.id);
  const guesses = {};
  for (const team of Object.keys(g.scores)) {
    const l = g.locked[team];
    if (!l) { guesses[team] = null; continue; }
    const right = l.id === t.id;
    const points = right ? POINTS[l.station] * mult(g) : 0;
    g.scores[team] += points;
    const at = spot(t.kind, l.id);
    guesses[team] = { id: l.id, name: nameOf(t.kind, l.id), station: l.station, right, points, km: at && target ? Math.round(R.distanceKm(at, target)) : null, lat: at?.lat, lon: at?.lon, auto: Boolean(l.auto) };
  }
  g.results.push({ kind: t.kind, id: t.id, name: target.name, lat: target.lat, lon: target.lon, guesses });
  room.travelled ??= [];
  room.travelled.push({ id: t.id, kind: t.kind, at: now });
  room.travelled.splice(0, Math.max(0, room.travelled.length - REMEMBER));
  g.step = 'arrive';
  g.endsAt = now + ARRIVE_MS;
}

function advance(room, now) {
  const g = room.slutstation;
  if (g.rush || g.station >= STATIONS - 1) return arrive(room, now);
  g.station += 1;
  g.endsAt = now + STATION_MS[g.trip.kind];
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
    // Laget väljer vart det tror att tåget ska. Valet kan ändras tills laget har dragit i spaken.
    case 'pick': {
      if (g.step !== 'ride') return 'tåget har inte gått än';
      const team = teamOf(ctx, msg, room);
      if (!team) return 'bara ett lag kan välja';
      if (g.locked[team]) return 'ni har redan dragit i spaken';
      if (typeof msg.id !== 'string') return 'okänt resmål';
      if (msg.id === '') { delete g.draft[team]; return null; } // laget vill välja om
      if (g.trip.kind === 'vuxen') {
        if (!Object.hasOwn(PLACE, msg.id)) return 'okänd ort';
      } else {
        if (!g.trip.tickets.includes(msg.id)) return 'okänd biljett';
        if (crossedAt(g.trip, g.station).has(msg.id)) return 'den biljetten är struken';
      }
      g.draft[team] = msg.id;
      return null;
    }
    // Spaken låser lagets val på stationens poäng.
    case 'brake': {
      if (g.step !== 'ride') return 'tåget har inte gått än';
      const team = teamOf(ctx, msg, room);
      if (!team) return 'bara ett lag kan dra i spaken';
      if (g.locked[team]) return 'ni har redan dragit i spaken';
      if (!g.draft[team]) return 'välj först vart ni tror att tåget ska';
      g.locked[team] = { id: g.draft[team], station: g.station };
      if (Object.keys(g.scores).every((id) => g.locked[id])) {
        g.rush = true;
        if (g.paused == null) g.endsAt = Math.min(g.endsAt ?? Infinity, now + RUSH_MS);
      }
      return null;
    }
    case 'next': {
      if (!ctx.isAdmin) return 'bara värden går vidare';
      g.paused = null;
      if (g.step === 'intro') depart(room, now, rng);
      else if (g.step === 'ride') advance(room, now);
      else if (g.step === 'arrive') nextJourney(room, now, rng);
      else return 'resan är slut';
      return null;
    }
    // Värden kan stoppa tåget en stund, till exempel när maten är klar.
    case 'pause': {
      if (!ctx.isAdmin) return 'bara värden kan stoppa tåget';
      if (g.step === 'end') return 'resan är slut';
      if (g.paused != null) {
        g.endsAt = now + g.paused;
        g.paused = null;
      } else if (g.endsAt != null) {
        g.paused = Math.max(1000, g.endsAt - now);
        g.endsAt = null;
      }
      return null;
    }
    default:
      return 'okänt meddelande';
  }
}

export function tick(room, now = Date.now(), rng = Math.random) {
  const g = room.slutstation;
  if (!g || g.paused != null || g.endsAt == null || now < g.endsAt) return false;
  if (g.step === 'intro') depart(room, now, rng);
  else if (g.step === 'ride') advance(room, now);
  else if (g.step === 'arrive') nextJourney(room, now, rng);
  else return false;
  return true;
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
    double: mult(g) === 2,
    station: g.station,
    points: POINTS.map((p) => p * mult(g)),
    endsAt: g.endsAt,
    stationMs: t ? STATION_MS[t.kind] : null,
    paused: g.paused != null,
    scores: g.scores,
    braked: Object.fromEntries(Object.entries(g.locked).map(([team, l]) => [team, l.station])),
    mine: own ? { draft: g.draft[own] ?? null, locked: g.locked[own] ?? null } : null,
    history: g.results.map((r) => ({ kind: r.kind, name: r.name, lat: r.lat, lon: r.lon })),
  };
  if (ctx.isAdmin) out.answers = Object.fromEntries(Object.keys(g.scores).map((id) => [id, { draft: g.draft[id] ?? null, locked: g.locked[id] ?? null, name: g.draft[id] && t ? nameOf(t.kind, g.locked[id]?.id ?? g.draft[id]) : null }]));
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
    };
  }
  if (g.step === 'end') out.standings = standings(room);
  return out;
}

// Händelseloggen: en rad per station, broms och ankomst.
export const logKey = (room) => {
  const g = room.slutstation;
  return g ? `${g.journey}|${g.step}|${g.station}|${Object.keys(g.locked).length}` : '';
};
export function logEntry(v) {
  return {
    journey: v.journey, kind: v.kind, step: v.step, station: v.station, braked: v.braked,
    clue: v.trip?.clues.at(-1)?.text, arrived: v.arrived ? { name: v.arrived.name, guesses: v.arrived.guesses } : undefined,
    scores: v.scores, standings: v.standings,
  };
}
