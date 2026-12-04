// Gubben: varje lag ritar en gubbe i tre delar, huvud, kropp och ben, en del i taget och utan att se
// delen innan mer än en remsa i kanten. Varje del har ett hemligt ord. När gubben visas gissar de
// andra lagen orden bland fyra förslag. Rätt gissning ger 1 poäng till laget som gissade och 1 till
// laget som ritade. Gubbarna sparas i släktens galleri.
import { PARTS } from './words.js';

export const meta = {
  icon: '✏️',
  name: 'Gubben',
  tagline: 'Rita en del var. Gissa vad det blev.',
  about: 'Varje lag ritar en gubbe i tre delar med hemliga ord, utan att se de andra delarna. Sedan gissar de andra lagen orden. Gubbarna sparas i galleriet. 15–20 minuter.',
  teams: [2, 6],
};

export const DRAW_MS = 90_000;
export const GUESS_MS = 45_000;
export const W = 1000; // ritytans bredd
export const H = 600; // höjd per del. Tre delar staplas till en gubbe
export const STRIP = 90; // remsan av delen innan som syns när nästa del ritas
export const MAX_STROKE = 280; // punkter per drag, så att ett meddelande håller sig under serverns gräns
export const MAX_STROKES = 150; // drag per del
export const MAX_POINTS = 2500; // punkter per del
export const GALLERY = 30; // så många gubbar sparas

const shuffle = (list, rng) => {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};
const pointsIn = (part) => part.reduce((n, s) => n + s.length / 2, 0);

export function start(room, now = Date.now(), rng = Math.random) {
  const ids = room.teams.map((t) => t.id);
  const [min, max] = meta.teams;
  if (ids.length < min || ids.length > max) return `Gubben spelas med ${min}–${max} lag`;
  // Varje lag får ett eget ord per del, och fyra förslag att gissa bland: ordet och tre andra.
  const words = {};
  const options = {};
  PARTS.forEach((p, k) => {
    const pool = shuffle(p.words, rng);
    ids.forEach((id, i) => {
      (words[id] ??= [])[k] = pool[i];
      const decoys = shuffle(p.words.filter((w) => w !== pool[i]), rng).slice(0, 3);
      (options[id] ??= [])[k] = shuffle([pool[i], ...decoys], rng);
    });
  });
  room.gubben = {
    step: 'intro',
    part: 0, // delen som ritas
    words,
    options,
    drawings: Object.fromEntries(ids.map((id) => [id, [[], [], []]])), // lag -> delar -> drag -> [x, y, x, y, …]
    done: {}, // lag som är klara med delen
    showing: 0, // laget vars gubbe visas, som index i lagen
    answers: {}, // gissande lag -> [svar per del]
    points: null,
    scores: Object.fromEntries(ids.map((id) => [id, 0])),
    endsAt: null,
    date: new Date(now).toISOString().slice(0, 10),
  };
  room.phase = 'game';
  return null;
}

const order = (room) => room.teams.map((t) => t.id);
const shownTeam = (room) => order(room)[room.gubben.showing];

function beginDraw(room, now) {
  const g = room.gubben;
  g.step = 'draw';
  g.done = {};
  g.endsAt = now + DRAW_MS;
}

function endDraw(room, now) {
  const g = room.gubben;
  if (g.part < PARTS.length - 1) { g.part += 1; beginDraw(room, now); return; }
  g.showing = 0;
  beginGuess(room, now);
}

function beginGuess(room, now) {
  const g = room.gubben;
  g.step = 'guess';
  g.answers = {};
  g.points = null;
  g.endsAt = now + GUESS_MS;
}

function reveal(room) {
  const g = room.gubben;
  const shown = shownTeam(room);
  const points = Object.fromEntries(order(room).map((id) => [id, 0]));
  for (const [id, ans] of Object.entries(g.answers)) {
    ans.forEach((a, k) => {
      if (a && a === g.words[shown][k]) { points[id] += 1; points[shown] += 1; }
    });
  }
  for (const [id, p] of Object.entries(points)) g.scores[id] += p;
  g.points = points;
  g.step = 'reveal';
  g.endsAt = null;
}

// Kvällens gubbar läggs först i galleriet. Det äldsta faller bort när det är fullt.
function finish(room) {
  const g = room.gubben;
  g.step = 'end';
  g.endsAt = null;
  room.gallery ??= [];
  const saved = order(room).map((id) => {
    const t = room.teams.find((x) => x.id === id);
    return { game: 'gubben', date: g.date, team: t.name, color: t.color, words: [...g.words[id]], parts: g.drawings[id] };
  });
  room.gallery = [...saved, ...room.gallery].slice(0, GALLERY);
}

// Ett drag från mobilen: heltal, inom ytan, inte för många.
function validStroke(points) {
  if (!Array.isArray(points) || points.length < 2 || points.length > MAX_STROKE * 2 || points.length % 2) return false;
  return points.every((v, i) => Number.isInteger(v) && v >= 0 && v <= (i % 2 ? H : W));
}

export function seatLocked(room, dev) {
  const g = room.gubben;
  if (dev?.role !== 'team' || !g) return null;
  if (g.step === 'draw') return 'medan lagen ritar går det inte att byta lag';
  if (g.step === 'guess') return 'medan lagen gissar går det inte att byta lag';
  return null;
}

export function apply(room, ctx, msg, now = Date.now(), rng = Math.random) {
  const g = room.gubben;
  if (!g) return 'inget spel pågår';
  const team = ctx.isAdmin && typeof msg.team === 'string' && Object.hasOwn(g.scores, msg.team) ? msg.team : ctx.device?.role === 'team' ? ctx.device.team : null;
  switch (msg.t) {
    case 'stroke':
    case 'undoStroke':
    case 'clearPart':
    case 'donePart': {
      // Ett streck som kommer efter tiden eller efter "klar" var på väg från fingret. Det ignoreras tyst.
      if (msg.t === 'stroke' && (g.step !== 'draw' || g.done[team])) return null;
      if (g.step !== 'draw') return 'det är inte dags att rita';
      if (!team || !Object.hasOwn(g.drawings, team)) return 'bara ett lag kan rita';
      const part = g.drawings[team][g.part];
      if (msg.t === 'donePart') {
        g.done[team] = true;
        if (order(room).every((id) => g.done[id])) endDraw(room, now);
        return null;
      }
      if (g.done[team]) return 'delen är klar';
      if (msg.t === 'undoStroke') { part.pop(); return null; }
      if (msg.t === 'clearPart') { part.length = 0; return null; }
      if (!validStroke(msg.points)) return 'draget gick inte att läsa';
      if (part.length >= MAX_STROKES || pointsIn(part) + msg.points.length / 2 > MAX_POINTS) return 'delen är full. Tryck Klar';
      part.push(msg.points);
      return null;
    }
    case 'answer': {
      if (g.step !== 'guess') return 'det är inte dags att gissa';
      if (!team || !Object.hasOwn(g.scores, team)) return 'bara ett lag kan gissa';
      if (team === shownTeam(room)) return 'ni ritade den här gubben';
      const k = Number(msg.part);
      if (!Number.isInteger(k) || k < 0 || k >= PARTS.length) return 'okänd del';
      const opts = g.options[shownTeam(room)][k];
      if (!opts.includes(msg.word)) return 'okänt ord';
      (g.answers[team] ??= [null, null, null])[k] = msg.word;
      const guessers = order(room).filter((id) => id !== shownTeam(room));
      if (guessers.every((id) => g.answers[id]?.every(Boolean))) reveal(room);
      return null;
    }
    case 'next': {
      if (!ctx.isAdmin) return 'bara värden går vidare';
      if (g.step === 'intro') beginDraw(room, now);
      else if (g.step === 'draw') endDraw(room, now);
      else if (g.step === 'guess') reveal(room);
      else if (g.step === 'reveal') {
        if (g.showing + 1 < order(room).length) { g.showing += 1; beginGuess(room, now); } else finish(room);
      } else return 'spelet är slut';
      return null;
    }
    default:
      return 'okänt meddelande';
  }
}

export function tick(room, now = Date.now()) {
  const g = room.gubben;
  if (!g || g.endsAt == null || now < g.endsAt) return false;
  if (g.step === 'draw') endDraw(room, now);
  else if (g.step === 'guess') reveal(room);
  else return false;
  return true;
}

function standings(room) {
  const g = room.gubben;
  const rows = order(room).map((id) => ({ team: id, score: g.scores[id] }));
  rows.sort((x, y) => y.score - x.score);
  rows.forEach((r, i) => { r.place = i && rows[i - 1].score === r.score ? rows[i - 1].place : i + 1; });
  return rows;
}

// Det en enhet får se. Ett lags ord och teckning syns bara för laget självt medan det ritar.
// Orden syns för alla först när gubben avslöjas. Kvällens alla gubbar skickas bara till storbild och värd.
export function view(room, ctx) {
  const g = room.gubben;
  if (!g) return null;
  const own = ctx.device?.role === 'team' ? ctx.device.team : null;
  const out = {
    step: g.step,
    part: g.part,
    parts: PARTS.map((p) => ({ id: p.id, name: p.name })),
    done: g.done,
    endsAt: g.endsAt,
    scores: g.scores,
    size: { w: W, h: H, strip: STRIP },
  };
  if (g.step === 'draw' && own) {
    out.word = g.words[own][g.part];
    out.mine = g.drawings[own][g.part];
    out.above = g.part ? g.drawings[own][g.part - 1] : null;
  }
  if (g.step === 'guess' || g.step === 'reveal') {
    const shown = shownTeam(room);
    out.showing = shown;
    out.number = g.showing + 1;
    out.drawing = g.drawings[shown];
    out.options = g.options[shown];
    out.answered = Object.fromEntries(Object.entries(g.answers).map(([id, a]) => [id, a.filter(Boolean).length]));
    if (own && g.answers[own]) out.myAnswers = g.answers[own];
    if (g.step === 'reveal') {
      out.words = g.words[shown];
      out.answers = g.answers;
      out.points = g.points;
    }
  }
  if (g.step === 'end') {
    out.standings = standings(room);
    if (!own) out.all = order(room).map((id) => ({ team: id, words: g.words[id], parts: g.drawings[id] }));
  }
  return out;
}

export const logKey = (room) => (room.gubben ? `${room.gubben.step}|${room.gubben.part}|${room.gubben.showing}` : '');
export function logEntry(v) {
  return { step: v.step, part: v.part, showing: v.showing ?? null, words: v.words ?? null, answers: v.answers ?? null, points: v.points ?? null, scores: v.scores, standings: v.standings };
}
