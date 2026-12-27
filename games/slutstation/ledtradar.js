// Resorna i Slutstation: vart tåget går och vilka ledtrådar som kommer vid varje station, från svår till lätt.
// Ren logik: samma slumptal ger samma resa.

import { pick, shuffle } from '../kit.js';
import { RESMAL } from './resmal.js';
import { BARNMAL, EGENSKAPER } from './barn.js';
import { PROGRAM } from './program.js';
import { FLAGS, VASKA, isFlag } from './vaska.js';
import { PLACE } from '../../public/slutstation-platser.js';
import * as R from './rakna.js';

export const POINTS = [10, 8, 6, 4, 2];
export const STATIONS = POINTS.length;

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

// En lottad ledtråd är ett eller två fakta, tillsammans högst så här många ord. Fler orkar ingen lyssna på,
// och saken ur väskan säger redan något.
export const FACTS = 2;
export const FACT_WORDS = 24;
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

// Stegen för en resa där alla är med. Ledtrådarna för 10, 8 och 4 poäng är fakta ur resmålets lista för den nivån.
// 6-poängsledtråden räknas ut (sol, klocka eller Säffle-måttet) och får sällskap av ett faktum ur nivå 3.
// 2-poängsledtråden är avståndet från Säffle.
export function adultLadder(d, now, rng) {
  const place = { ...PLACE[d.id], tz: d.tz, pop: d.pop };
  const used = new Set();
  // Fakta ur den första nivån som har några kvar. Reservnivåerna ger ett enda.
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
      { kind: 'fakta', text: text(facts(FACTS, FACT_WORDS, 1, 2)) },
      { kind: 'fakta', text: text(facts(FACTS, FACT_WORDS, 2, 1)) },
      six
        ? { kind: 'uträknat', text: text([six, ...facts(FACTS - 1, FACT_WORDS - wordCount(six), 3)]) }
        : { kind: 'fakta', text: text(facts(FACTS, FACT_WORDS, 3, 1, 2, 4)) },
      { kind: 'karta', text: text(facts(FACTS, FACT_WORDS, 4, 2, 1)) },
      { kind: 'avstånd', text: R.distanceClue(place, d.sista) },
    ],
    ...onMap(place, km, rng),
  };
}

// Kartan. Cirkeln vid 4 poäng: resmålet ligger någonstans i den, men inte i mitten. Ringen vid 2 poäng: avståndet
// från Säffle.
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

// Från den tredje stationen ligger det sex biljetter framme också i allas resa, så att den som inte kan stava är med:
// resmålet, de två orterna som ligger närmast det, och tre andra. Det som redan har besökts i kväll är inte med.
export const SIX_STATION = 2;
export function sixTickets(id, visited, rng) {
  const pool = drawable(RESMAL).map((d) => d.id).filter((x) => x !== id && !visited.includes(x));
  const km = (x) => R.distanceKm(PLACE[x], PLACE[id]);
  const near = [...pool].sort((a, b) => km(a) - km(b)).slice(0, 2);
  const others = shuffle(pool.filter((x) => !near.includes(x)), rng).slice(0, 3);
  return shuffle([id, ...near, ...others], rng);
}
export const sixAt = (trip, station) => (trip?.six && station >= SIX_STATION ? trip.six : null);
// En biljett som den visas: orten, landet och flaggan. Har orten en egen flagga i väskan är det den som gäller.
export const ticketTo = (id) => {
  const { name, land } = PLACE[id];
  return { id, name, land, flag: VASKA[id]?.find((x) => isFlag(x.id))?.id ?? (FLAGS[land] ? `flagga-${FLAGS[land]}` : null) };
};

// Stegen för en resa i kvällens program: skrivna ledtrådar för 10, 8, 6 och 4 poäng, var och en med en förklaring
// som visas vid ankomsten. Ledtråden för 2 poäng är avståndet från Säffle, som vanligt.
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

// Stegen för en barnresa: fem biljetter till, och fyra ledtrådar i en ordning där biljetterna stryks ungefär en i
// taget. Den sista ledtråden pekar ut resmålet.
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

// Hela resan: ledtrådarna, sakerna i väskan, himlen som den är på resmålet just nu, och landskapet där.
// resa är raden i kvällens program, när det är den som gäller. visited är resmålen som redan har varit med i kväll.
export function makeTrip(kind, id, resa, now, rng, visited = []) {
  const d = (kind === 'vuxen' ? RESMAL : BARNMAL).find((x) => x.id === id);
  const place = kind === 'vuxen' ? PLACE[id] : d;
  const ladder = kind === 'barn' ? kidsLadder(d, rng) : resa?.steg ? programLadder(d, resa, rng) : adultLadder(d, now, rng);
  const trip = { kind, id, landskap: d.landskap, sky: R.sky(R.sunAltitude(place.lat, place.lon, now)), things: VASKA[id], written: Boolean(resa?.steg), ...ladder };
  if (kind === 'barn' && resa?.efter) trip.why = [{ p: null, text: resa.efter }];
  // Fotots adress får en ny nyckel varje resa, så att mobilerna inte visar förra resans bild ur sitt minne.
  trip.photo = Math.floor(rng() * 1e9).toString(36);
  if (kind === 'vuxen') trip.six = sixTickets(id, visited, rng);
  return trip;
}

// En ort i en resa där alla är med, ett land eller en ort i en barnresa: för kartan och avståndet.
export const spot = (kind, id) => (kind === 'vuxen' ? PLACE[id] : BARNMAL.find((b) => b.id === id)) ?? null;
export const nameOf = (kind, id) => spot(kind, id)?.name ?? id;

// Biljetterna som ledtrådarna till och med en station har strukit.
export const crossedAt = (trip, station) => new Set(trip.clues.slice(0, station).flatMap((c) => c.rules ?? []));

// Resmålet för en resa: kvällens program bestämmer, annars tas nästa ur den lottade planen.
export function destination(g, rng) {
  const kind = g.kinds[g.journey];
  const resa = g.program ? PROGRAM[g.program]?.resor[g.journey] : null;
  if (resa) return { kind, id: resa.id, resa };
  const n = g.kinds.slice(0, g.journey).filter((k) => k === kind).length;
  const plan = g.plan[kind];
  let id = plan[n % plan.length];
  // En kväll som lottades av en äldre version kan ha ett av programmets resmål i sin plan. Det byts ut.
  if (RESERVED.has(id)) {
    const pool = drawable(kind === 'vuxen' ? RESMAL : BARNMAL);
    const fresh = pool.filter((d) => !plan.includes(d.id));
    id = pick(fresh.length ? fresh : pool, rng).id;
    plan[n % plan.length] = id;
  }
  return { kind, id, resa: null };
}
