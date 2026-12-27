// Spelmotorn för Rummet svarar: en fråga om dem som är i rummet, och alla svarar med kroppen på samma gång.
// Ren logik utan nätverk. Reglerna står i REGLER.md.
//
// En fråga går genom stegen
//   card -> guess -> (try) -> countdown -> count | who -> result
// och efter sista frågan kommer end. try finns bara när alla ska prova något. count är för frågorna där
// händer räknas, och who för Peka, där rummet pekar ut någon.

import { LAST, QUESTIONS, questionById } from './questions.js';
import { LAST_MS, draw, elected, holder, phones, ranking, remember, skipGone, voices } from '../kit.js';
import { ljus } from '../ljus.js';
import { line } from '../../public/rummet-repliker.js';

export const meta = {
  icon: '🙋', name: 'Rummet svarar', tagline: 'Hur många av oss …?',
  about: 'Händer upp, peka och blunda. Alla i rummet svarar på samma gång, och lagen gissar hur det blir. 10–15 minuter.', facts: ['Skratta', '10–15 minuter', 'Från fyra personer'],
  teams: [2, 6],
};

export const CARD_MS = 5_000; // så här svarar ni den här gången
export const GUESS_MS = 35_000;
export const LEAST_MS = 20_000; // så länge får alla på sig att gissa, också när det bara är en kvar
export const SURE_MS = 4_000; // i Peka räcker ett tryck. När alla har svarat går det ändå att ångra sig så här länge
export const TRY_MS = 12_000;
export const COUNTDOWN_MS = 3_600;
export const PEOPLE = { min: 2, max: 40, start: 10 };
export const POINTS = { near: 2, exact: 3, who: 2 }; // närmast, prick, och rätt lag i Peka
// Kvällens frågor. Blunda kommer när rummet har blivit varmt, och sist frågas det om de vill spela igen.
export const PROGRAM = ['hands', 'point', 'try', 'secret', 'point', 'hands', 'secret'];
const COUNTED = ['hands', 'try', 'secret'];

const enter = (s, step, now, ms = null) => { s.step = step; s.at = now; s.endsAt = ms == null ? null : now + ms; };
const teamIds = (room) => room.teams.map((t) => t.id);
const seated = (room, team) => Object.values(room.devices).some((d) => d.role === 'team' && d.team === team);
// Lagen de andra väntar på: de som har en mobil, och de som värden gissar åt.
const missing = (room) => teamIds(room).filter((id) => !room.rummet.guesses[id]?.locked && (seated(room, id) || room.rummet.proxied.includes(id)));
const question = (s) => questionById(s.questions[s.round]);
// Gissningarna i ett lag, en per mobil som sitter kvar i det. Det värden har gissat åt laget räknas som en till.
const hostOf = (team) => `host:${team}`;
const marksOf = (room, team) => Object.entries(room.rummet.marks).filter(([dev, m]) => m.team === team && (dev === hostOf(team) || Object.values(room.devices).some((d) => d.id === dev && d.role === 'team' && d.team === team)));
// Talet i mitten. Är de två i mitten olika blir det mitt emellan dem, avrundat uppåt.
export const middle = (list) => { const v = [...list].sort((a, b) => a - b); const k = v.length >> 1; return v.length % 2 ? v[k] : Math.round((v[k - 1] + v[k]) / 2); };
// De som resten av rummet väntar på: ett helt lag när det är det enda som är kvar, eller en eller två mobiler när minst
// hälften har låst. Det är då de nämns vid namn, och det är då klockan kortas. Ett lag utan mobil som värden gissar åt
// räknas som en mobil.
function waiting(room) {
  const { guesses, marks, proxied } = room.rummet;
  const seats = teamIds(room).flatMap((team) => { const devs = phones(room, team); return devs.length ? devs.map((dev) => ({ team, dev })) : proxied.includes(team) ? [{ team, dev: null }] : []; });
  const left = seats.filter(({ team, dev }) => !guesses[team]?.locked && !marks[dev?.id]?.locked);
  const few = left.length < 3 && left.length * 2 <= seats.length;
  const alone = new Set(left.map((x) => x.team)).size === 1 && seats.some((x) => x.team !== left[0].team);
  return few || alone ? left : [];
}
const isLast = (s) => s.round === s.questions.length - 1;
const weight = (s) => (isLast(s) ? 2 : 1);

// Frågorna som passar sällskapet. Med barn i rummet är högst en av tre något som bara vuxna har hunnit med.
function deck(room, kind, n, rng) {
  const lage = room.settings?.lage ?? 'blandat';
  const all = QUESTIONS.filter((q) => q.kind === kind && !(lage === 'vuxen' && q.who === 'b') && !(lage === 'barn' && q.who === 'v'));
  const drawn = draw(room, 'rummet', all, all.length, rng);
  if (lage !== 'blandat') return drawn.slice(0, n).map((q) => q.id);
  const some = Math.floor(n / 3);
  const grown = drawn.filter((q) => q.who === 'v').slice(0, some);
  return drawn.filter((q) => q.who !== 'v' || grown.includes(q)).slice(0, n).map((q) => q.id);
}

// Så många som har satt sig i ett lag. Färre än två i snitt är knappast alla, och då gäller antalet från förra gången.
function here(room) {
  const n = (room.people ?? []).filter((p) => p.team).length;
  return n >= 2 * room.teams.length ? n : 0;
}

export function start(room, now = Date.now(), rng = Math.random) {
  const ids = teamIds(room);
  if (ids.length < meta.teams[0] || ids.length > meta.teams[1]) return 'Rummet svarar spelas med 2–6 lag';
  const kinds = [...new Set(PROGRAM)];
  // Några extra av varje sort, till den som byter fråga.
  const decks = Object.fromEntries(kinds.map((k) => [k, deck(room, k, 9, rng)]));
  room.rummet = {
    v: 3, // ett nytt nummer när det sparade läget ändrar form. Se readable
    round: 0,
    questions: PROGRAM.map((k, i) => (i === PROGRAM.length - 1 ? LAST.id : decks[k].shift())),
    spare: decks,
    people: Math.min(PEOPLE.max, Math.max(PEOPLE.min, here(room) || (room.settings?.people ?? PEOPLE.start))),
    marks: {}, // mobil -> { team, value, locked, at }. value är ett antal, eller ett lag i Peka
    guesses: {}, // lag -> { value, locked }, räknat ur lagets mobiler
    proxied: [], // lag utan mobil som värden har gissat åt
    count: 0,
    who: null, // laget som den utpekade hör till, 'lika' eller 'utan' (någon som inte är med i något lag)
    points: {},
    scores: Object.fromEntries(ids.map((id) => [id, 0])),
    history: [],
  };
  enter(room.rummet, 'intro', now);
  room.phase = 'game';
  return null;
}

// Går ett sparat spel att spela vidare? Inte om det är i en äldre form, eller frågar något som inte finns kvar.
export const readable = (s) => s.v === 3 && [...s.questions, ...Object.values(s.spare).flat(), ...s.history.map((h) => h.id)].every((id) => questionById(id));

function begin(room, now) {
  const s = room.rummet;
  Object.assign(s, { marks: {}, guesses: {}, count: 0, who: null, points: {} });
  enter(s, 'card', now, CARD_MS);
}

// Lagets gissning ur mobilernas: talet i mitten, och i Peka det lag som flest har tryckt på (vid lika det senaste).
// Laget är klart när alla dess mobiler har låst.
function settle(room, team) {
  const s = room.rummet;
  const list = marksOf(room, team);
  if (!list.length) { delete s.guesses[team]; return; }
  const all = phones(room, team);
  s.guesses[team] = {
    value: question(s).kind === 'point' ? elected(Object.fromEntries(list.map(([dev, m]) => [dev, { id: m.value, at: m.at }])), voices(room)) : middle(list.map(([, m]) => m.value)),
    locked: all.length ? all.every((d) => s.marks[d.id]?.locked) || Boolean(s.marks[hostOf(team)]?.locked) : list.every(([, m]) => m.locked),
  };
}
// Är alla klara behöver ingen vänta på klockan. I Peka går det att ångra sig en stund till.
function allIn(room, now) {
  const s = room.rummet;
  if (missing(room).length) return;
  if (question(s).kind === 'point') s.endsAt = Math.min(s.endsAt, now + SURE_MS); else closeGuess(room, now);
}
// När det bara är ett lag kvar, eller bara enstaka mobiler, ska inte hela rummet vänta ut klockan.
function hurry(room, now) {
  const s = room.rummet;
  const ends = Math.max(now + LAST_MS, s.at + LEAST_MS);
  if (!waiting(room).length || s.endsAt <= ends) return false;
  s.endsAt = ends;
  return true;
}

function closeGuess(room, now) {
  const s = room.rummet;
  // Den som har ställt in ett tal men inte låst får det talet.
  for (const id of teamIds(room)) settle(room, id);
  for (const g of Object.values(s.guesses)) g.locked = true;
  const kind = question(s).kind;
  if (kind === 'try') enter(s, 'try', now, TRY_MS); else enter(s, 'countdown', now, COUNTDOWN_MS);
}

// Poängen läggs till ställningen först när frågan är slut, så att antalet går att rätta.
export function score(s) {
  const q = question(s);
  const x = weight(s);
  const given = Object.entries(s.guesses).filter(([, g]) => g.locked);
  if (q.kind === 'point') return Object.fromEntries(given.filter(([, g]) => g.value === s.who).map(([id]) => [id, POINTS.who * x]));
  const best = Math.min(...given.map(([, g]) => Math.abs(g.value - s.count)));
  return Object.fromEntries(given.filter(([, g]) => Math.abs(g.value - s.count) === best).map(([id]) => [id, (best ? POINTS.near : POINTS.exact) * x]));
}

// Den i rummet som gissade närmast: { off, value, by, devs }. Det sägs bara när mobilerna är fler än lagen, för annars
// är det lagens gissningar en gång till. En mobil som ett helt lag delar på säger inget om vem det var.
function nearest(room) {
  const s = room.rummet;
  const list = teamIds(room).flatMap((id) => marksOf(room, id).map(([dev, m]) => ({ dev, value: m.value, by: holder(room, { id: dev, team: id }).ids })));
  if (question(s).kind === 'point' || list.length <= Object.keys(s.guesses).length) return null;
  const best = Math.min(...list.map((x) => Math.abs(x.value - s.count)));
  const near = list.filter((x) => Math.abs(x.value - s.count) === best);
  return { off: best, value: near[0].value, by: near.flatMap((x) => (x.by.length < 3 ? x.by : [])), devs: near.map((x) => x.dev) };
}

function result(room, now) {
  const s = room.rummet;
  s.points = score(s);
  s.near = nearest(room);
  enter(s, 'result', now);
}

function close(room, now) {
  const s = room.rummet;
  const q = question(s);
  for (const [id, p] of Object.entries(s.points)) s.scores[id] += p;
  remember(room, 'rummet', q.id);
  s.history.push({ id: q.id, kind: q.kind, count: q.kind === 'point' ? null : s.count, people: s.people, who: s.who, guesses: Object.fromEntries(Object.entries(s.guesses).map(([id, g]) => [id, g.value])), points: { ...s.points }, near: s.near?.by ?? [] });
  if (isLast(s)) finish(room, now); else { s.round += 1; begin(room, now); }
}

// Slutet: placeringarna, en utmärkelse till varje lag och det kvällen har visat om rummet.
const counted = (h) => h.filter((r) => r.kind !== 'point');
const off = (h, id) => counted(h).filter((r) => typeof r.guesses[id] === 'number').map((r) => r.guesses[id] - r.count);
const AWARDS = [
  ['Tankeläsarna', (h, id) => off(h, id).filter((d) => d === 0).length],
  ['Vet vem rummet pekar på', (h, id) => h.filter((r) => r.kind === 'point' && r.points[id]).length - 1],
  ['Tror att alla har gjort allt', (h, id) => off(h, id).reduce((a, b) => a + b, 0)],
  ['Tror gott om alla', (h, id) => -off(h, id).reduce((a, b) => a + b, 0)],
  ['Längst från sanningen', (h, id) => Math.max(0, ...off(h, id).map(Math.abs)) - 2],
];
// Hur fel lagen hade, 0–1. Det som överraskade mest står först när kvällen sammanfattas.
function surprise(h) {
  const given = Object.values(h.guesses);
  if (!given.length) return 0;
  const miss = given.map((v) => (h.kind === 'point' ? (v === h.who ? 0 : 0.25) : Math.abs(v - h.count) / h.people));
  return miss.reduce((a, b) => a + b, 0) / given.length;
}
function finish(room, now) {
  const s = room.rummet;
  s.standings = ranking(room, s.scores);
  s.awards = {};
  const left = new Set(teamIds(room));
  for (const [title, stat] of AWARDS) {
    const best = [...left].map((id) => [stat(s.history, id), id]).sort((a, b) => b[0] - a[0])[0];
    if (best && best[0] > 0) { s.awards[best[1]] = title; left.delete(best[1]); }
  }
  for (const id of left) s.awards[id] = 'Rummets favoriter';
  // Den som har gissat närmast flest gånger, om det är minst två.
  const times = {};
  for (const h of s.history) for (const id of h.near) times[id] = (times[id] ?? 0) + 1;
  const n = Math.max(0, ...Object.values(times));
  const by = Object.keys(times).filter((id) => times[id] === n);
  s.sharp = n > 1 && by.length < 3 ? { by, n } : null;
  enter(s, 'end', now);
}

function advance(room, now) {
  const s = room.rummet;
  switch (s.step) {
    case 'intro': begin(room, now); return null;
    case 'card': enter(s, 'guess', now, GUESS_MS); return null;
    case 'guess': closeGuess(room, now); return null;
    case 'try': enter(s, 'countdown', now, COUNTDOWN_MS); return null;
    case 'countdown': enter(s, question(s).kind === 'point' ? 'who' : 'count', now); return null;
    case 'count': case 'who': result(room, now); return null;
    case 'result': close(room, now); return null;
    default: return 'spelet är slut';
  }
}

const people = (room, n) => {
  if (room.rummet.step !== 'intro') return 'antalet ställs in före första frågan';
  if (!Number.isInteger(n) || n < PEOPLE.min || n > PEOPLE.max) return `antalet ska vara ${PEOPLE.min}–${PEOPLE.max}`;
  room.rummet.people = n;
  room.settings.people = n; // till nästa gång
  return null;
};
const count = (s, d) => {
  if (s.step !== 'count') return 'det finns inget att räkna nu';
  if (d !== 1 && d !== -1) return 'ogiltigt steg';
  s.count = Math.min(PEOPLE.max, Math.max(0, s.count + d));
  s.people = Math.max(s.people, s.count); // någon hade kommit utan att räknas med
  return null;
};
function pointed(room, id, now) {
  const s = room.rummet;
  if (s.step !== 'who') return 'ingen är utpekad nu';
  if (!['lika', 'utan'].includes(id) && !teamIds(room).includes(id)) return 'okänt lag';
  s.who = id;
  result(room, now);
  return null;
}
function redo(s, now) {
  if (s.step !== 'result') return 'det finns inget att rätta';
  s.points = {};
  s.who = null;
  enter(s, question(s).kind === 'point' ? 'who' : 'count', now);
  return null;
}
function swap(s, now) {
  if (s.step !== 'guess' || Object.values(s.marks).some((m) => m.locked)) return 'frågan byts innan någon har låst';
  if (isLast(s)) return 'sista frågan går inte att byta';
  const next = s.spare[question(s).kind].shift();
  if (!next) return 'det finns inga fler frågor av den sorten';
  s.questions[s.round] = next;
  s.marks = {};
  s.guesses = {};
  enter(s, 'guess', now, GUESS_MS);
  return null;
}

// Medan gissningarna är hemliga kan ett lags mobil inte byta till ett annat lag och se dess gissning.
export function seatLocked(room, dev) {
  return room.rummet?.step === 'guess' && dev?.role === 'team' ? 'medan lagen gissar går det inte att byta lag' : null;
}

export function apply(room, ctx, msg, now = Date.now()) {
  const s = room.rummet;
  if (!s) return 'inget spel pågår';
  const host = ctx.isAdmin;
  const own = ctx.device?.role === 'team' ? ctx.device.team : null;
  const team = host && msg.team !== undefined ? (teamIds(room).includes(msg.team) ? msg.team : null) : own;
  switch (msg.t) {
    case 'next': return host ? advance(room, now) : 'bara värden får gå vidare';
    // Ett tryck på surfplattan. Det får bara det som vem som helst i rummet får göra.
    case 'lok': {
      if (!host) return 'bara storbilden har den knappen';
      const id = String(msg.id ?? '');
      if (id === 'more' || id === 'less') return people(room, s.people + (id === 'more' ? 1 : -1));
      if (id === 'hand' || id === 'unhand') return count(s, id === 'hand' ? 1 : -1);
      if (id.startsWith('who:')) return pointed(room, id.slice(4), now);
      if (id === 'redo') return redo(s, now);
      if (id === 'swap') return swap(s, now);
      if (id) return 'det går inte nu';
      return ['intro', 'count', 'result'].includes(s.step) ? advance(room, now) : 'det går inte nu';
    }
    case 'people': return host ? people(room, msg.value) : 'bara värden får ändra antalet';
    case 'guess': case 'lock': {
      if (s.step !== 'guess') return 'det är inte dags att gissa';
      if (!team) return 'bara ett lag kan gissa';
      // Värden gissar åt laget. Annars är det mobilens egen gissning, och laget får mitten av dem.
      const dev = host && msg.team !== undefined ? hostOf(team) : ctx.device.id;
      const m = s.marks[dev];
      const point = question(s).kind === 'point';
      if (s.guesses[team]?.locked && !point) return 'gissningen är låst';
      if (msg.t === 'guess') {
        if (point ? !teamIds(room).includes(msg.value) : !Number.isInteger(msg.value) || msg.value < 0 || msg.value > s.people) return point ? 'okänt lag' : `gissa 0–${s.people}`;
        // I Peka räcker ett tryck. Den som har låst ett tal kan ändra det så länge någon i laget inte har låst.
        s.marks[dev] = { team, value: msg.value, locked: point, at: now };
      } else if (!m || m.team !== team) return 'gissa först';
      else m.locked = true;
      if (host && !phones(room, team).length && !s.proxied.includes(team)) s.proxied.push(team);
      settle(room, team);
      allIn(room, now);
      return null;
    }
    case 'count': return host ? count(s, msg.d) : 'bara värden räknar';
    case 'who': return host ? pointed(room, msg.id, now) : 'bara värden svarar';
    case 'redo': return host ? redo(s, now) : 'bara värden rättar';
    case 'swap': return host ? swap(s, now) : 'bara värden byter fråga';
    default: return 'okänt meddelande';
  }
}

export function tick(room, now = Date.now()) {
  const s = room.rummet;
  if (!s?.endsAt) return false;
  if (s.step === 'guess') {
    // En mobil som somnar eller går ur laget ska inte hålla det.
    const was = JSON.stringify(s.guesses);
    for (const id of teamIds(room)) settle(room, id);
    if (JSON.stringify(s.guesses) !== was) { allIn(room, now); return true; }
    const late = missing(room);
    if (skipGone(room, s, (id) => !late.includes(id), now) || hurry(room, now)) return true;
  }
  if (now < s.endsAt) return false;
  advance(room, now);
  return true;
}

// Gissningarna är hemliga tills alla kan se svaret växa fram. När rummet blundar är de hemliga till resultatet,
// och antalet syns bara på plattan, hos den som räknar.
export function view(room, ctx) {
  const s = room.rummet;
  if (!s) return null;
  const own = ctx.device?.role === 'team' ? ctx.device.team : null;
  const out = { step: s.step, at: s.at, endsAt: s.endsAt, round: s.round, rounds: s.questions.length, people: s.people, scores: { ...s.scores }, tale: s.questions[0].length };
  if (s.step === 'intro') return out;
  if (s.step === 'end') {
    const facts = s.history.filter((h) => h.id !== LAST.id).sort((a, b) => surprise(b) - surprise(a)).map((h) => { const q = questionById(h.id); return { icon: q.icon, kind: h.kind, fact: q.fact, count: h.count, people: h.people, who: h.who }; });
    const again = s.history.find((h) => h.id === LAST.id);
    return { ...out, standings: s.standings, awards: s.awards, sharp: s.sharp, facts, again: again ? { count: again.count, people: again.people } : null };
  }
  const q = question(s);
  const last = isLast(s);
  Object.assign(out, { kind: q.kind, last, stake: weight(s), swaps: !last && s.spare[q.kind].length > 0 });
  if (s.step === 'card') return out;
  out.question = { id: q.id, icon: q.icon, text: q.text };
  const open = s.step === 'result' || (s.step === 'count' && q.kind !== 'secret');
  out.guesses = Object.fromEntries(Object.entries(s.guesses).map(([id, g]) => [id, { locked: g.locked, value: open || id === own || ctx.isAdmin ? g.value : null }]));
  // Vad var och en i det egna laget har gissat.
  if (own && ['guess', 'result'].includes(s.step)) out.marks = marksOf(room, own).map(([dev, m]) => ({ value: m.value, locked: m.locked, by: holder(room, { id: dev, team: own }).ids, mine: dev === ctx.device.id }));
  if (s.step === 'guess') {
    // Hur många av lagets mobiler som har låst, och vilka alla väntar på när klockan är kort.
    for (const id of teamIds(room)) { const all = phones(room, id); if (all.length > 1) (out.phones ??= {})[id] = [all.filter((d) => s.marks[d.id]?.locked).length, all.length]; }
    const waits = waiting(room);
    if (waits.length) out.waits = waits.map(({ team, dev }) => ({ team, by: dev ? holder(room, dev).ids : [], mine: Boolean(dev) && dev.id === ctx.device?.id }));
  }
  if (s.step === 'count') out.count = q.kind === 'secret' && !(ctx.isAdmin || ctx.stage) ? null : s.count;
  if (s.step === 'result') Object.assign(out, COUNTED.includes(q.kind) ? { count: s.count } : { who: s.who }, { points: s.points, tell: q.tell, near: s.near && { off: s.near.off, value: s.near.value, by: s.near.by, mine: s.near.devs.includes(ctx.device?.id) } });
  return out;
}

// Lamporna, ljusögonblicken och rösten i husets högtalare.
const MOOD = { hands: 'rumgul', try: 'rumbla', point: 'rumrosa', secret: 'rumlila' };
export function effect(room) {
  const s = room.rummet;
  if (!s) return null;
  const out = {};
  const kind = ['intro', 'end'].includes(s.step) ? null : question(s).kind;
  const dark = kind === 'secret' && s.step === 'count';
  const lights = ljus(room, s.step === 'end' ? 'end' : dark ? 'blunda' : kind ? MOOD[kind] : 'intro');
  if (lights) {
    out.lights = lights;
    if (['count', 'who'].includes(s.step) && !dark) out.cue = { key: `upp:${s.round}`, name: kind === 'point' ? 'peka' : 'upp' };
    if (s.step === 'result' && kind === 'secret') out.cue = { key: `oppna:${s.round}`, name: 'oppna' };
    if (s.step === 'end') out.cue = { key: 'end', name: 'vinst' };
  }
  const speaker = room.settings?.hogtalare;
  if (speaker && room.settings.konduktor !== false) {
    const l = line(view(room, { device: null, isAdmin: false, stage: true }), room.teams);
    if (l?.text) out.say = { player: speaker, key: l.key, text: l.text };
  }
  return Object.keys(out).length ? out : null;
}

// Sista frågan är om de vill spela igen. Då har hela rummet redan svarat, och mobilerna behöver inte fråga en gång till.
export function told(room) {
  const h = room.rummet?.history.find((x) => x.id === LAST.id);
  return h ? { yes: h.count, maybe: 0, no: Math.max(0, h.people - h.count) } : null;
}

export const logKey = (room) => (room.rummet ? [room.rummet.round, room.rummet.step, room.rummet.questions[room.rummet.round]].join('|') : '');
// En rad till loggen, byggd ur storbildens vy: det som har visats för alla, och inget annat.
export function logEntry(g) {
  return {
    step: g.step, round: g.round + 1, rounds: g.rounds, people: g.people, scores: g.scores,
    ...(g.question ? { question: g.question.id } : {}),
    ...(g.step === 'result' ? { guesses: Object.fromEntries(Object.entries(g.guesses).map(([id, x]) => [id, x.value])), count: g.count ?? null, who: g.who ?? null, points: g.points } : {}),
    ...(g.step === 'end' ? { standings: g.standings, again: g.again } : {}),
  };
}
