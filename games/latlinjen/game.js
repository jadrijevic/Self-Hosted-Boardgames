// Låtlinjen: en låt spelas i högtalaren, och varje lag lägger den på rätt plats i sin egen tidslinje.
// Hamnar den rätt stannar den kvar. Först till målet vinner. Alla lag spelar samtidigt på samma låt.
// Rätt artist bland fyra ger en pollett, och tre polletter köper en låt utan att gissa.
import { LATAR } from './latar.js';

export const meta = {
  icon: '🎵',
  name: 'Låtlinjen',
  tagline: 'Vilket år kom låten?',
  about: 'En låt spelas i högtalaren. Lagen lägger den på rätt plats i sin tidslinje på mobilen. Rätt placerad låt stannar kvar, och först till målet vinner. 15–25 minuter.',
  teams: [2, 6],
};

export const LISTEN_MS = 60_000; // tid att lyssna och placera
export const NEXT_AFTER_MS = 6_000; // storbildens knapp går vidare tidigast så här länge efter svaret
export const TARGETS = [6, 8, 10];
export const TOKEN_MAX = 5;
export const BUY = 3; // polletter för att köpa låten
export const MAX_SONGS = 40;
export const START_YEARS = { vuxen: [1975, 1995], blandat: [1975, 1995], barn: [1975, 2000] };

const shuffle = (list, rng) => {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};
const decade = (y) => Math.floor(y / 10);
const song = (i) => LATAR[i];
const yearOf = (i) => LATAR[i].year;

// Kortleken. Blandat: var tredje låt är en som barnen känner. Bara barn: bara sådana.
// Startlåten är samma för alla lag, från mitten av listan, så att ingen börjar med en lättare linje.
export function buildDeck(lage, rng) {
  const all = LATAR.map((s, i) => i);
  const pool = lage === 'barn' ? all.filter((i) => LATAR[i].barn) : all;
  const [lo, hi] = START_YEARS[lage] ?? START_YEARS.blandat;
  const starts = pool.filter((i) => yearOf(i) >= lo && yearOf(i) <= hi);
  const start = starts[Math.floor(rng() * starts.length)];
  const rest = pool.filter((i) => i !== start);
  let deck;
  if (lage === 'blandat') {
    const kids = shuffle(rest.filter((i) => LATAR[i].barn), rng);
    const grown = shuffle(rest.filter((i) => !LATAR[i].barn), rng);
    deck = [];
    while (kids.length || grown.length) {
      for (let k = 0; k < 2 && grown.length; k++) deck.push(grown.shift());
      if (kids.length) deck.push(kids.shift());
      else if (!grown.length) break;
    }
  } else deck = shuffle(rest, rng);
  return { start, deck: deck.slice(0, MAX_SONGS) };
}

// Fyra artister att välja bland: den rätta, en till från samma årtionde och två från andra årtionden.
// Så säger alternativen inget om när låten kom.
export function artistOptions(i, rng) {
  const right = LATAR[i].artist;
  const names = new Set([right]);
  const others = (same) => shuffle(LATAR.filter((s) => s.artist !== right && (decade(s.year) === decade(LATAR[i].year)) === same), rng);
  for (const s of others(true)) { if (names.size >= 2) break; names.add(s.artist); }
  for (const s of others(false)) { if (names.size >= 4) break; names.add(s.artist); }
  return shuffle([...names], rng);
}

// Platsen är luckan före kort nummer slot i linjen (0 = först, linjens längd = sist).
// Samma år som grannen räknas som rätt på båda sidor.
export function rightSlot(line, i, slot) {
  const y = yearOf(i);
  const before = slot > 0 ? yearOf(line[slot - 1]) : -Infinity;
  const after = slot < line.length ? yearOf(line[slot]) : Infinity;
  return before <= y && y <= after;
}
export function insertAt(line, i) {
  const y = yearOf(i);
  let k = 0;
  while (k < line.length && yearOf(line[k]) <= y) k++;
  return k;
}

export function start(room, now = Date.now(), rng = Math.random) {
  const ids = room.teams.map((t) => t.id);
  const [min, max] = meta.teams;
  if (ids.length < min || ids.length > max) return `Låtlinjen spelas med ${min}–${max} lag`;
  const lage = room.settings?.lage ?? 'blandat';
  const { start: first, deck } = buildDeck(lage, rng);
  room.latlinjen = {
    step: 'intro',
    lage,
    target: TARGETS.includes(room.settings?.mal) ? room.settings.mal : 8,
    music: Boolean(room.settings?.hogtalare), // utan högtalare visas låten som text
    first,
    deck,
    round: -1, // låtens nummer i omgången
    song: null,
    options: [],
    textOnly: false, // låten hörs inte: titel och artist visas i stället
    replay: 0,
    lines: Object.fromEntries(ids.map((id) => [id, [first]])),
    tokens: Object.fromEntries(ids.map((id) => [id, 0])),
    picks: {},
    result: null,
    revealAt: null,
    endsAt: null,
    over: false,
    history: [], // { song, results } per låt, till utmärkelserna
  };
  room.phase = 'game';
  return null;
}

function beginSong(room, now, rng) {
  const g = room.latlinjen;
  g.song = g.deck.shift();
  g.round += 1;
  g.options = g.music ? artistOptions(g.song, rng) : [];
  g.textOnly = !g.music;
  g.replay = 0;
  g.picks = Object.fromEntries(room.teams.map((t) => [t.id, { slot: null, artist: null, buy: false, locked: false }]));
  g.result = null;
  g.revealAt = null;
  g.endsAt = now + LISTEN_MS;
  g.step = 'listen';
}

// Svaret: varje lag får veta om låten hamnade rätt. Korten läggs in i linjerna när värden går vidare,
// så att storbilden hinner visa dem glida in.
function reveal(room, now) {
  const g = room.latlinjen;
  const s = song(g.song);
  g.result = {};
  for (const t of room.teams) {
    const p = g.picks[t.id] ?? { slot: null, artist: null, buy: false };
    const line = g.lines[t.id] ?? [];
    const bought = p.buy && (g.tokens[t.id] ?? 0) >= BUY;
    const placed = Number.isInteger(p.slot);
    const right = bought || (placed && rightSlot(line, g.song, p.slot));
    const artist = !g.textOnly && p.artist != null && p.artist === s.artist;
    let tokens = g.tokens[t.id] ?? 0;
    if (bought) tokens -= BUY;
    const token = artist && tokens < TOKEN_MAX;
    if (token) tokens += 1;
    g.tokens[t.id] = tokens;
    g.result[t.id] = { right, bought, placed, slot: placed ? p.slot : null, at: insertAt(line, g.song), artist, token };
  }
  g.history.push({ song: g.song, results: Object.fromEntries(Object.entries(g.result).map(([id, r]) => [id, { right: r.right, bought: r.bought, artist: r.artist }])) });
  const counts = room.teams.map((t) => (g.lines[t.id]?.length ?? 0) + (g.result[t.id].right ? 1 : 0));
  g.over = counts.some((n) => n >= g.target) || !g.deck.length;
  g.endsAt = null;
  g.revealAt = now;
  g.step = 'reveal';
}

function commit(room) {
  const g = room.latlinjen;
  for (const [id, r] of Object.entries(g.result ?? {})) {
    if (!r.right) continue;
    const line = g.lines[id] ?? (g.lines[id] = []);
    line.splice(insertAt(line, g.song), 0, g.song);
  }
}

function next(room, now, rng) {
  const g = room.latlinjen;
  if (g.step === 'intro') beginSong(room, now, rng);
  else if (g.step === 'listen') reveal(room, now);
  else if (g.step === 'reveal') {
    commit(room);
    if (g.over) { g.step = 'end'; g.song = null; g.result = null; g.revealAt = null; } else beginSong(room, now, rng);
  } else return 'spelet är slut';
  return null;
}

export function seatLocked(room, dev) {
  return room.latlinjen?.step === 'listen' && dev?.role === 'team' ? 'medan låten spelas går det inte att byta lag' : null;
}

export function apply(room, ctx, msg, now = Date.now(), rng = Math.random) {
  const g = room.latlinjen;
  if (!g) return 'inget spel pågår';
  const host = ctx.isAdmin;
  switch (msg.t) {
    case 'place':
    case 'artist':
    case 'buy':
    case 'lock': {
      if (g.step !== 'listen') return 'det är inte dags att placera';
      const team = host && typeof msg.team === 'string' ? msg.team : ctx.device?.role === 'team' ? ctx.device.team : null;
      const p = team && Object.hasOwn(g.picks, team) ? g.picks[team] : null;
      if (!p) return 'bara ett lag kan placera';
      if (p.locked) return 'laget har redan låst';
      if (msg.t === 'place') {
        const n = msg.slot;
        if (!Number.isInteger(n) || n < 0 || n > (g.lines[team]?.length ?? 0)) return 'okänd plats i linjen';
        p.slot = n;
        p.buy = false;
      } else if (msg.t === 'artist') {
        if (g.textOnly) return 'låten står redan på skärmen';
        if (!g.options.includes(msg.name)) return 'okänd artist';
        p.artist = msg.name;
      } else if (msg.t === 'buy') {
        if (msg.on && (g.tokens[team] ?? 0) < BUY) return `det kostar ${BUY} polletter`;
        p.buy = Boolean(msg.on);
        if (p.buy) p.slot = null;
      } else {
        if (!Number.isInteger(p.slot) && !p.buy) return 'välj en plats i linjen först';
        p.locked = true;
        p.at = now;
        if (Object.values(g.picks).every((x) => x.locked)) reveal(room, now);
      }
      return null;
    }
    case 'next':
      if (!host) return 'bara värden går vidare';
      return next(room, now, rng);
    // Storbildens knapp (samma meddelande som lokföraren i Slutstation): startar och går vidare efter svaret.
    case 'lok':
      if (g.step === 'intro') return next(room, now, rng);
      if (g.step === 'reveal' && now - (g.revealAt ?? 0) >= NEXT_AFTER_MS) return next(room, now, rng);
      return 'inte än';
    case 'replay':
      if (!host) return 'bara värden spelar om låten';
      if (!['listen', 'reveal'].includes(g.step)) return 'ingen låt spelas';
      g.replay += 1;
      return null;
    case 'skip': {
      if (!host) return 'bara värden byter låt';
      if (g.step !== 'listen') return 'låten byts medan lagen lyssnar';
      if (!g.deck.length) return 'inga fler låtar';
      g.round -= 1;
      beginSong(room, now, rng);
      return null;
    }
    // Servern säger till när låten inte gick att spela. Då står titel och artist på skärmen i stället.
    case 'ljud':
      if (!host) return 'bara servern';
      if (msg.ok === false && ['listen', 'reveal'].includes(g.step)) g.textOnly = true;
      return null;
    default:
      return 'okänt meddelande';
  }
}

// Tiden ute: ett lag som har valt plats men inte låst behåller sin plats. Utan plats är laget utan gissning.
export function tick(room, now = Date.now()) {
  const g = room.latlinjen;
  if (!g || g.step !== 'listen' || g.endsAt == null || now < g.endsAt) return false;
  reveal(room, now);
  return true;
}

export function standings(room) {
  const g = room.latlinjen;
  const rows = room.teams.map((t) => ({ team: t.id, score: g.lines[t.id]?.length ?? 0, tokens: g.tokens[t.id] ?? 0 }));
  rows.sort((x, y) => y.score - x.score || y.tokens - x.tokens);
  rows.forEach((r, i) => { r.place = i && rows[i - 1].score === r.score && rows[i - 1].tokens === r.tokens ? rows[i - 1].place : i + 1; });
  return rows;
}

// Utmärkelser i slutet, en per lag och bara positiva: längsta sviten, flest rätt artister och
// äldsta låten som hamnade rätt. Ett lag utan någon av dem är bästa lyssnarna.
export function awards(room) {
  const g = room.latlinjen;
  const ids = room.teams.map((t) => t.id);
  const stat = Object.fromEntries(ids.map((id) => [id, { streak: 0, run: 0, artists: 0, oldest: null }]));
  for (const h of g.history) {
    for (const id of ids) {
      const r = h.results[id];
      const st = stat[id];
      if (!r) continue;
      st.run = r.right && !r.bought ? st.run + 1 : 0;
      st.streak = Math.max(st.streak, st.run);
      if (r.artist) st.artists += 1;
      if (r.right && !r.bought && (st.oldest == null || yearOf(h.song) < yearOf(st.oldest))) st.oldest = h.song;
    }
  }
  const out = {};
  const give = (kind, score, text) => {
    const free = ids.filter((id) => !out[id] && score(id) > 0);
    if (!free.length) return;
    const best = Math.max(...free.map(score));
    for (const id of free.filter((x) => score(x) === best)) out[id] = { kind, text: text(id) };
  };
  give('svit', (id) => (stat[id].streak >= 2 ? stat[id].streak : 0), (id) => `Längsta sviten: ${stat[id].streak} rätt i rad`);
  give('artist', (id) => stat[id].artists, (id) => `Artistkännarna: ${stat[id].artists} rätt artister`);
  give('aldst', (id) => (stat[id].oldest == null ? 0 : 3000 - yearOf(stat[id].oldest)), (id) => `Tidsresenärerna: ${yearOf(stat[id].oldest)} hamnade rätt`);
  for (const id of ids) out[id] ??= { kind: 'lyssnare', text: 'Bästa lyssnarna' };
  return out;
}

const card = (i) => ({ i, artist: LATAR[i].artist, title: LATAR[i].title, year: LATAR[i].year });

// Låten är hemlig tills svaret visas. Lagen ser sin egen placering, värden ser alla och kan se låten bakom ett tryck.
export function view(room, ctx) {
  const g = room.latlinjen;
  if (!g) return null;
  const own = ctx.device?.role === 'team' ? ctx.device.team : null;
  const open = g.step === 'reveal';
  const picks = {};
  for (const [id, p] of Object.entries(g.picks)) {
    picks[id] = open || ctx.isAdmin || own === id ? { ...p } : { locked: p.locked, at: p.at };
  }
  const now = g.song == null ? null : open || g.textOnly ? card(g.song) : null;
  const out = {
    step: g.step,
    round: g.round,
    left: g.deck.length,
    target: g.target,
    lage: g.lage,
    music: g.music,
    buy: BUY,
    tokenMax: TOKEN_MAX,
    lines: Object.fromEntries(Object.entries(g.lines).map(([id, l]) => [id, l.map(card)])),
    tokens: { ...g.tokens },
    song: now, // låten, när den får visas
    options: g.step === 'listen' || open ? [...g.options] : [],
    right: open ? song(g.song).artist : null,
    textOnly: g.textOnly,
    replay: g.replay,
    picks,
    result: g.result ? JSON.parse(JSON.stringify(g.result)) : null,
    revealAt: g.revealAt,
    endsAt: g.endsAt,
    over: g.over,
    secret: ctx.isAdmin && g.step === 'listen' ? card(g.song) : undefined,
  };
  if (g.step === 'end') {
    out.standings = standings(room);
    out.awards = awards(room);
  }
  return out;
}

// Det spelet vill ha i huset: låten i högtalaren medan lagen lyssnar och när svaret visas.
export function effect(room) {
  const g = room.latlinjen;
  const player = room.settings?.hogtalare;
  if (!g || !g.music || !player || g.song == null || !['listen', 'reveal'].includes(g.step)) return null;
  const s = song(g.song);
  return { play: { player, artist: s.artist, title: s.title, uri: s.uri, n: `${g.round}:${g.replay}` } };
}

export const logKey = (room) => (room.latlinjen ? `${room.latlinjen.round}|${room.latlinjen.step}` : '');
export function logEntry(v) {
  return { round: v.round, step: v.step, song: v.song, result: v.result, counts: Object.fromEntries(Object.entries(v.lines).map(([id, l]) => [id, l.length])), tokens: v.tokens, standings: v.standings };
}
