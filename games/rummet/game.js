// Rummet svarar: en fråga om dem som är i rummet. Lagen gissar hur många, sedan räcker alla upp
// handen och barnen räknar. Närmast får poäng. Facit skapas på plats, så inget behöver förberedas.
import { QUESTIONS } from './questions.js';

export const meta = {
  icon: '🙋',
  name: 'Rummet svarar',
  tagline: 'Hur många här har …?',
  about: 'Lagen gissar hur många i rummet som har gjort något. Sedan räcker alla upp handen och barnen räknar. 10–15 minuter.',
  teams: [2, 6],
};

export const ROUNDS = 8;
export const GUESS_MS = 45_000;
export const PEOPLE = { min: 2, max: 40, start: 14 };
export const CLOSEST = 2; // närmast
export const EXACT = 1; // extra för exakt rätt

const shuffle = (list, rng) => {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};
const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));
const questionById = (id) => QUESTIONS.find((q) => q.id === id);

export function start(room, now = Date.now(), rng = Math.random) {
  const ids = room.teams.map((t) => t.id);
  const [min, max] = meta.teams;
  if (ids.length < min || ids.length > max) return `Rummet svarar spelas med ${min}–${max} lag`;
  const order = shuffle(QUESTIONS.map((q) => q.id), rng);
  room.rummet = {
    step: 'intro',
    round: 0,
    people: PEOPLE.start,
    questions: order.slice(0, ROUNDS),
    spare: order.slice(ROUNDS), // till värdens byt fråga
    guesses: {}, // lag -> { value, locked }
    count: null, // facit: händerna i rummet
    points: null,
    scores: Object.fromEntries(ids.map((id) => [id, 0])),
    exact: Object.fromEntries(ids.map((id) => [id, 0])), // antal exakta svar, avgör vid lika
    endsAt: null,
  };
  room.phase = 'game';
  return null;
}

function beginGuess(room, now) {
  const g = room.rummet;
  const mid = Math.round(g.people / 2);
  g.guesses = Object.fromEntries(room.teams.map((t) => [t.id, { value: mid, locked: false }]));
  g.count = mid;
  g.points = null;
  g.step = 'guess';
  g.endsAt = now + GUESS_MS;
}

// Närmast får 2, och exakt rätt 1 till. Lika nära delar inte: alla som är närmast får poängen.
export function scoreQuestion(guesses, count) {
  const given = Object.entries(guesses).filter(([, x]) => x.locked);
  const points = Object.fromEntries(Object.keys(guesses).map((id) => [id, 0]));
  if (!given.length) return points;
  const best = Math.min(...given.map(([, x]) => Math.abs(x.value - count)));
  for (const [id, x] of given) {
    if (Math.abs(x.value - count) === best) points[id] = CLOSEST + (best === 0 ? EXACT : 0);
  }
  return points;
}

// Medan gissningarna är hemliga kan ett lags mobil inte byta till ett annat lag och se dess gissning.
export function seatLocked(room, dev) {
  const g = room.rummet;
  return g?.step === 'guess' && dev?.role === 'team' ? 'medan lagen gissar går det inte att byta lag' : null;
}

export function apply(room, ctx, msg, now = Date.now(), rng = Math.random) {
  const g = room.rummet;
  if (!g) return 'inget spel pågår';
  const host = ctx.isAdmin;
  switch (msg.t) {
    case 'setPeople': {
      if (!host) return 'bara värden får ändra antalet';
      if (!['intro', 'guess'].includes(g.step)) return 'antalet ändras före gissningen';
      const n = Number(msg.value);
      if (!Number.isInteger(n) || n < PEOPLE.min || n > PEOPLE.max) return `antalet ska vara ${PEOPLE.min}–${PEOPLE.max}`;
      g.people = n;
      if (g.step === 'guess') for (const x of Object.values(g.guesses)) x.value = clamp(x.value, 0, n);
      return null;
    }
    case 'guess':
    case 'lockGuess': {
      if (g.step !== 'guess') return 'det är inte dags att gissa';
      const team = host && typeof msg.team === 'string' ? msg.team : ctx.device?.role === 'team' ? ctx.device.team : null;
      const x = team && Object.hasOwn(g.guesses, team) ? g.guesses[team] : null;
      if (!x) return 'bara ett lag kan gissa';
      if (x.locked) return 'gissningen är låst';
      if (msg.t === 'guess') {
        const n = Number(msg.value);
        if (!Number.isInteger(n) || n < 0 || n > g.people) return `gissa 0–${g.people}`;
        x.value = n;
        x.touched = true;
        return null;
      }
      x.locked = true;
      if (Object.values(g.guesses).every((y) => y.locked)) toHands(room);
      return null;
    }
    case 'count': {
      if (!host) return 'bara värden räknar in händerna';
      if (g.step !== 'hands') return 'det är inte dags att räkna';
      const n = Number(msg.value);
      if (!Number.isInteger(n) || n < 0 || n > g.people) return `antalet ska vara 0–${g.people}`;
      g.count = n;
      return null;
    }
    case 'swap': {
      if (!host) return 'bara värden byter fråga';
      if (g.step !== 'guess' || Object.values(g.guesses).some((x) => x.locked)) return 'frågan byts innan någon har låst';
      if (!g.spare.length) return 'inga fler frågor';
      g.questions[g.round] = g.spare.shift();
      return null;
    }
    case 'recount': {
      if (!host) return 'bara värden räknar in händerna';
      if (g.step !== 'score') return 'det finns inget att räkna om';
      g.step = 'hands';
      g.points = null;
      return null;
    }
    case 'next': {
      if (!host) return 'bara värden går vidare';
      if (g.step === 'intro') beginGuess(room, now);
      else if (g.step === 'guess') toHands(room); // värden visar gissningarna nu
      else if (g.step === 'hands') { g.points = scoreQuestion(g.guesses, g.count); g.step = 'score'; }
      else if (g.step === 'score') {
        for (const [id, p] of Object.entries(g.points)) {
          g.scores[id] += p;
          if (p > CLOSEST) g.exact[id] += 1;
        }
        g.round += 1;
        if (g.round >= g.questions.length) { g.step = 'end'; g.endsAt = null; } else beginGuess(room, now);
      } else return 'spelet är slut';
      return null;
    }
    default:
      return 'okänt meddelande';
  }
}

// Gissningarna visas. Ett lag som har ställt in ett tal men inte hunnit låsa får det talet låst.
// Ett lag som inte har rört talet är utan gissning.
function toHands(room) {
  const g = room.rummet;
  for (const x of Object.values(g.guesses)) if (x.touched) x.locked = true;
  g.count = 0; // värden räknar från noll, så att antalet inte kan godkännas utan att någon har räknat
  g.step = 'hands';
  g.endsAt = null;
}

export function tick(room, now = Date.now()) {
  const g = room.rummet;
  if (!g || g.step !== 'guess' || g.endsAt == null || now < g.endsAt) return false;
  toHands(room);
  return true;
}

function standings(room) {
  const g = room.rummet;
  const rows = room.teams.map((t) => ({ team: t.id, score: g.scores[t.id] ?? 0, exact: g.exact[t.id] ?? 0 }));
  rows.sort((x, y) => y.score - x.score || y.exact - x.exact);
  rows.forEach((r, i) => { r.place = i && rows[i - 1].score === r.score && rows[i - 1].exact === r.exact ? rows[i - 1].place : i + 1; });
  return rows;
}

// Gissningarna är hemliga tills alla har låst. Laget ser sin egen, värden ser alla.
export function view(room, ctx) {
  const g = room.rummet;
  if (!g) return null;
  const own = ctx.device?.role === 'team' ? ctx.device.team : null;
  const open = g.step !== 'guess';
  const guesses = {};
  for (const [id, x] of Object.entries(g.guesses)) guesses[id] = { locked: x.locked, value: open || ctx.isAdmin || own === id ? x.value : null };
  const q = questionById(g.questions[g.round]) ?? null;
  const out = {
    step: g.step,
    round: g.round,
    rounds: g.questions.length,
    people: g.people,
    question: q && g.step !== 'intro' && g.step !== 'end' ? q : null,
    guesses,
    count: g.step === 'score' ? g.count : g.step === 'hands' && ctx.isAdmin ? g.count : null,
    points: g.points,
    scores: g.scores,
    endsAt: g.endsAt,
    spare: ctx.isAdmin ? g.spare.length : undefined,
  };
  if (g.step === 'end') out.standings = standings(room);
  return out;
}

export const logKey = (room) => (room.rummet ? `${room.rummet.round}|${room.rummet.step}` : '');
export function logEntry(v) {
  return { round: v.round, step: v.step, question: v.question?.id ?? null, guesses: v.guesses, count: v.count, points: v.points, scores: v.scores, standings: v.standings };
}
