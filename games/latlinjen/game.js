// Låtlinjen: en låt spelas i högtalaren, och varje lag lägger den på rätt plats i sin egen tidslinje.
// Hamnar den rätt stannar den kvar. Först till målet vinner. Alla lag spelar samtidigt på samma låt.
// Rätt artist bland fyra ger en pollett, och tre polletter köper en låt utan att gissa.
//
// Två sätt att spela. Alla samtidigt: varje lag lägger låten i sin egen linje. En i taget, med stöld:
// ett lag står i tur och lägger låten så att alla ser det. Sedan får de andra lagen lägga en pollett
// där de tror att låten hör hemma. Har laget i tur fel går låten till den som lade polletten rätt.
// Med stöld är polletterna få: bara laget i tur gissar artisten, och lag som står helt utan pollett.
// Annars fylls polletterna på fortare än de går åt, och då kostar en utmaning ingenting.
//
// Med familjens foton är korten bilder i stället för låtar: bilden visas utan datum, lagen lägger den
// efter året den togs, och frågan om artisten blir frågan om var bilden togs. Fotona och deras år ligger
// på servern (DATA_DIR/fotolinjen, se deploy/fotolinjen-exportera-v1.sh) och kopieras in i spelet vid start.
import { LATAR } from './latar.js';
import { ljus } from '../ljus.js';

export const meta = {
  icon: '🎵',
  name: 'Låtlinjen',
  tagline: 'Vilket år kom låten?',
  about: 'En låt spelas i högtalaren. Lagen lägger den på rätt plats i sin tidslinje på mobilen. Rätt placerad låt stannar kvar, och först till målet vinner. 15–25 minuter.',
  facts: ['Lyssna', '15–25 minuter', 'Från två personer'],
  teams: [2, 6],
};

export const LISTEN_MS = 60_000; // tid att lyssna och placera
export const STEAL_MS = 20_000; // tid för de andra lagen att lägga en pollett
// Hur bråttom laget i tur har. place: tiden att placera, först för turens första låt och sedan för varje låt i rad.
// alla: tiden när alla lag lägger samtidigt. choose: tiden att välja mellan att fortsätta och låsa, null är utan klocka.
export const TEMPO = {
  lugn: { place: [LISTEN_MS], alla: LISTEN_MS, choose: null },
  snabb: { place: [30_000], alla: 30_000, choose: 10_000 },
  hets: { place: [30_000, 25_000, 20_000, 15_000], alla: 20_000, choose: 8_000 },
};
export const CARDS_MS = 2_300; // svaret visas så länge innan laget kan välja (samma som i public/latlinjen.js)
export const START_TOKENS = 2; // polletter från början när spelet har stöld
export const NEXT_AFTER_MS = 6_000; // storbildens knapp går vidare tidigast så här länge efter svaret
export const TARGETS = [6, 8, 10];
export const TOKEN_MAX = 5;
export const BUY = 3; // polletter för att köpa låten
export const MAX_SONGS = 40;
export const START_YEARS = { vuxen: [1975, 1995], blandat: [1975, 1995], barn: [1975, 2000] };
export const MIN_FOTON = 12; // så många foton behövs för att spela med familjens bilder

const shuffle = (list, rng) => {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};
const decade = (y) => Math.floor(y / 10);
// Korten är nummer i en lista: låtlistan, eller spelets egna foton.
const listOf = (g) => g?.cards ?? LATAR;
const yearIn = (list, i) => list[i].year;
const yearOf = (i) => LATAR[i].year;

// Låtboken: det som har spelats, i den ordning det spelades (room.heard). Den följer med mellan spelen, så
// att en låt inte kommer tillbaka förrän alla andra har spelats. Titeln och artisten är nyckeln, inte numret
// i listan, så att boken håller när listan växer. Boken bär låten som spelas nu och skickas aldrig till någon.
const keyOf = (list, i) => (list[i].file ? `foto|${list[i].file}` : `${list[i].artist}|${list[i].title}`);
const HEARD_MAX = 2000;
function remember(room, list, i) {
  const key = keyOf(list, i);
  room.heard = [...(Array.isArray(room.heard) ? room.heard : []).filter((k) => k !== key), key].slice(-HEARD_MAX);
}
// Det som inte har spelats först, blandat. Sedan det som har spelats, med det äldsta först.
function freshFirst(pool, list, heard, rng) {
  const at = new Map((Array.isArray(heard) ? heard : []).map((k, n) => [k, n]));
  const when = (i) => at.get(keyOf(list, i)) ?? -1;
  return shuffle(pool, rng).sort((a, b) => when(a) - when(b));
}

// Kortleken. Blandat: var tredje låt är en som barnen känner. Bara barn: bara sådana.
// Varje lag får en egen startlåt, från mitten av listan så att det finns plats både före och efter.
// Inga två startlåtar är från samma år, och ingen av dem ligger i högen.
const drawStarts = (pool, year, teams) => {
  const out = [];
  for (const i of pool) if (out.length < teams && !out.some((x) => year(x) === year(i))) out.push(i);
  // Fler lag än årtal: då får två startkort vara från samma år, men aldrig vara samma kort.
  for (const i of pool) if (out.length < teams && !out.includes(i)) out.push(i);
  return out;
};
export function buildDeck(lage, rng, teams = 1, heard = []) {
  const all = LATAR.map((s, i) => i);
  const pool = lage === 'barn' ? all.filter((i) => LATAR[i].barn) : all;
  const [lo, hi] = START_YEARS[lage] ?? START_YEARS.blandat;
  const starts = drawStarts(freshFirst(pool.filter((i) => yearOf(i) >= lo && yearOf(i) <= hi), LATAR, heard, rng), yearOf, teams);
  const rest = pool.filter((i) => !starts.includes(i));
  let deck;
  if (lage === 'blandat') {
    const kids = freshFirst(rest.filter((i) => LATAR[i].barn), LATAR, heard, rng);
    const grown = freshFirst(rest.filter((i) => !LATAR[i].barn), LATAR, heard, rng);
    deck = [];
    while (kids.length || grown.length) {
      for (let k = 0; k < 2 && grown.length; k++) deck.push(grown.shift());
      if (kids.length) deck.push(kids.shift());
      else if (!grown.length) break;
    }
  } else deck = freshFirst(rest, LATAR, heard, rng);
  return { starts, deck: deck.slice(0, MAX_SONGS) };
}

// Familjens foton: startbilderna är från mitten av åren, så att det finns plats både före och efter.
export function buildPhotoDeck(cards, rng, teams = 1, heard = []) {
  const order = cards.map((c, i) => i).sort((a, b) => cards[a].year - cards[b].year);
  // Den mittersta tredjedelen, eller så många som lagen behöver.
  const n = Math.max(teams, Math.ceil(order.length / 3));
  const from = Math.floor((order.length - n) / 2);
  const starts = drawStarts(freshFirst(order.slice(from, from + n), cards, heard, rng), (i) => cards[i].year, teams);
  return { starts, deck: freshFirst(order.filter((i) => !starts.includes(i)), cards, heard, rng).slice(0, MAX_SONGS) };
}

// Fyra platser att välja bland, den rätta och tre andra ur fotona. Ett foto utan plats, eller för få
// platser, ger ingen fråga.
export function placeOptions(cards, i, rng) {
  const right = cards[i].artist;
  if (!right) return [];
  const others = shuffle([...new Set(cards.map((c) => c.artist).filter((p) => p && p !== right))], rng).slice(0, 3);
  return others.length < 3 ? [] : shuffle([right, ...others], rng);
}

// Fotona som servern har (room.fotokort) blir spelets kort. Ett foto har fil, år och kanske en plats.
// "artist" är svaret på frågan, så att resten av spelet inte behöver skilja på låtar och foton.
export function photoCards(list) {
  return (Array.isArray(list) ? list : [])
    .filter((c) => c && typeof c.f === 'string' && /^[a-z0-9]{8,40}$/.test(c.f) && Number.isInteger(c.y) && c.y > 1850 && c.y < 2100)
    .map((c) => ({ file: c.f, year: c.y, artist: typeof c.plats === 'string' && c.plats.trim() ? c.plats.trim().slice(0, 40) : null, title: 'Foto' }));
}

// Fyra artister att välja bland: den rätta, en till från samma årtionde och två från andra årtionden.
// Så säger alternativen inget om när låten kom.
export function artistOptions(i, rng) {
  const right = LATAR[i].artist;
  const names = new Set([right]);
  // En artist som sjunger på låten får inte vara ett felaktigt val: Elton John står inte bredvid Elton John & Dua Lipa.
  const parts = (a) => a.split(' & ');
  const shares = (a) => parts(a).some((p) => parts(right).includes(p));
  const others = (same) => shuffle(LATAR.filter((s) => !shares(s.artist) && (decade(s.year) === decade(LATAR[i].year)) === same), rng);
  for (const s of others(true)) { if (names.size >= 2) break; names.add(s.artist); }
  for (const s of others(false)) { if (names.size >= 4) break; names.add(s.artist); }
  return shuffle([...names], rng);
}

// Platsen är luckan före kort nummer slot i linjen (0 = först, linjens längd = sist).
// Samma år som grannen räknas som rätt på båda sidor.
export function rightSlot(line, i, slot, list = LATAR) {
  const y = yearIn(list, i);
  const before = slot > 0 ? yearIn(list, line[slot - 1]) : -Infinity;
  const after = slot < line.length ? yearIn(list, line[slot]) : Infinity;
  return before <= y && y <= after;
}
export function insertAt(line, i, list = LATAR) {
  const y = yearIn(list, i);
  let k = 0;
  while (k < line.length && yearIn(list, line[k]) <= y) k++;
  return k;
}

export function start(room, now = Date.now(), rng = Math.random) {
  const ids = room.teams.map((t) => t.id);
  const [min, max] = meta.teams;
  if (ids.length < min || ids.length > max) return `Låtlinjen spelas med ${min}–${max} lag`;
  const lage = room.settings?.lage ?? 'blandat';
  const foto = room.settings?.kort === 'foton';
  const cards = foto ? photoCards(room.fotokort) : null;
  if (foto && cards.length < MIN_FOTON) return `Det finns ${cards.length} foton på servern. Det behövs minst ${MIN_FOTON}.`;
  const offset = room.settings?.steal ? Math.floor(rng() * ids.length) : 0; // vilket lag som börjar lottas
  const { starts, deck } = foto ? buildPhotoDeck(cards, rng, ids.length, room.heard) : buildDeck(lage, rng, ids.length, room.heard);
  for (const i of starts) remember(room, cards ?? LATAR, i); // startkorten har alla sett
  room.latlinjen = {
    step: 'intro',
    lage,
    foto, // familjens foton i stället för låtar
    cards, // fotona, kopierade vid start så att en ny export inte ändrar ett pågående spel

    target: TARGETS.includes(room.settings?.mal) ? room.settings.mal : 8,
    music: !foto && Boolean(room.settings?.hogtalare), // utan högtalare visas låten som text
    steal: Boolean(room.settings?.steal), // en i taget, med stöld
    tempo: Object.hasOwn(TEMPO, room.settings?.tempo ?? '') ? room.settings.tempo : 'lugn',
    spot: null, // laget som står i tur
    offset,
    stealAt: null,
    deck,
    round: -1, // låtens nummer i omgången
    song: null,
    options: [],
    textOnly: false, // låten hörs inte: titel och artist visas i stället
    replay: 0,
    lines: Object.fromEntries(ids.map((id, k) => [id, [starts[k]]])),
    tokens: Object.fromEntries(ids.map((id) => [id, room.settings?.steal ? START_TOKENS : 0])),
    picks: {},
    result: null,
    revealAt: null,
    endsAt: null,
    over: false,
    turn: 0, // en i taget: turens nummer
    nextTurn: 0,
    loose: [], // olåsta låtar i linjen hos laget i tur: de försvinner om laget gissar fel
    choice: null, // efter rätt svar: 'pick' när laget väljer mellan att fortsätta och låsa, 'must' när det måste fortsätta
    final: null, // ett lag har nått målet men det är inte avgjort: { chans: laget som kan komma ikapp } eller { lika: true }
    history: [], // { song, results } per låt, till utmärkelserna
  };
  room.phase = 'game';
  return null;
}

// Laget som står i tur i tur nummer turn. En tur kan vara flera låtar. Lagen turas om, i samma ordning varje varv. Att börja är ändå
// ingen fördel: varje lag får lika många turer på sig att komma ikapp, se settleTurn.
export function spotFor(room, turn, offset = 0) {
  const n = room.teams.length;
  if (!n) return null;
  return room.teams[(turn + offset) % n].id;
}

// Tiden att placera nästa låt, när laget i tur redan har så här många olåsta. Ett sparat spel utan tempo är lugnt.
function placeMs(g, loose) {
  const t = TEMPO[g.tempo] ?? TEMPO.lugn;
  return g.steal ? t.place[Math.min(loose, t.place.length - 1)] : t.alla;
}

function beginSong(room, now, rng) {
  const g = room.latlinjen;
  g.song = g.deck.shift();
  remember(room, listOf(g), g.song);
  g.round += 1;
  g.options = g.foto ? placeOptions(g.cards, g.song, rng) : g.music ? artistOptions(g.song, rng) : [];
  g.textOnly = !g.music && !g.foto;
  g.replay = 0;
  g.picks = Object.fromEntries(room.teams.map((t) => [t.id, { slot: null, artist: null, buy: false, locked: false }]));
  g.spot = g.steal ? spotFor(room, g.turn, g.offset ?? 0) : null;
  // Med stöld gissar laget i tur artisten, och lag utan pollett, så att inget lag blir sittande utan något att göra.
  if (g.steal) for (const t of room.teams) g.picks[t.id].quiz = t.id === g.spot || (g.tokens[t.id] ?? 0) === 0;
  g.stealAt = null;
  g.result = null;
  g.revealAt = null;
  g.endsAt = now + placeMs(g, g.loose?.length ?? 0);
  g.step = 'listen';
}

// Rätt artist ger en pollett, och ett köp kostar tre. Ger tillbaka om laget fick en pollett.
function settleTokens(g, id, bought, artist) {
  let tokens = g.tokens[id] ?? 0;
  if (bought) tokens -= BUY;
  const token = artist && tokens < TOKEN_MAX;
  if (token) tokens += 1;
  g.tokens[id] = tokens;
  return token;
}
function showAnswer(room, now) {
  const g = room.latlinjen;
  g.history.push({ song: g.song, results: Object.fromEntries(Object.entries(g.result).map(([id, r]) => [id, { right: r.right, bought: r.bought, artist: r.artist, stole: Boolean(r.stole) }])) });
  const counts = room.teams.map((t) => (g.lines[t.id]?.length ?? 0) + (g.result[t.id].right ? 1 : 0));
  if (g.steal) judgeTurn(room, counts);
  else g.over = counts.some((n) => n >= g.target) || !g.deck.length;
  const choose = g.choice === 'pick' ? (TEMPO[g.tempo] ?? TEMPO.lugn).choose : null;
  g.endsAt = choose ? now + CARDS_MS + choose : null; // klockan för valet går från att knapparna syns
  g.revealAt = now;
  g.step = 'reveal';
}

// En i taget: vad svaret betyder för turen. Rätt: låten är olåst, och laget väljer om det fortsätter eller låser.
// Fel: laget förlorar det olåsta och turen går vidare. Når laget målet låses allt av sig självt.
function judgeTurn(room, counts) {
  const g = room.latlinjen;
  const r = g.result[g.spot];
  const at = room.teams.findIndex((t) => t.id === g.spot);
  g.choice = null;
  if (!r.right) {
    r.lost = g.loose.length;
    counts[at] -= r.lost;
  } else if (counts[at] < g.target && g.deck.length) {
    // Den som jagar i sista chansen har inget att vinna på att låsa, så där går det bara att fortsätta.
    g.choice = g.final?.chans === g.spot ? 'must' : 'pick';
    return;
  }
  settleTurn(room, counts);
}

// Turen är slut. Har ett lag nått målet får varje lag som inte har haft sin tur i varvet en sista chans, så att
// alla får lika många turer. Leder ett lag ensamt sedan vinner det. Står det lika höjs målet och ett nytt varv börjar.
function settleTurn(room, counts) {
  const g = room.latlinjen;
  const n = room.teams.length;
  const top = Math.max(...counts);
  g.nextTurn = g.turn + 1;
  g.over = !g.deck.length;
  g.final = null;
  if (top < g.target || g.over) return;
  for (let r = g.turn + 1; r % n !== 0; r++) {
    const id = spotFor(room, r, g.offset ?? 0);
    if (counts[room.teams.findIndex((t) => t.id === id)] >= g.target) continue;
    g.nextTurn = r;
    g.target = top;
    g.final = { chans: id };
    return;
  }
  if (counts.filter((x) => x === top).length === 1) { g.over = true; return; }
  g.nextTurn = (Math.floor(g.turn / n) + 1) * n;
  g.target = top + 1;
  g.final = { lika: true };
}

// En i taget: när laget i tur har lagt låten får de andra lagen lägga en pollett på en annan plats.
// Har ingen en pollett, eller har laget köpt låten, visas svaret direkt.
function openSteal(room, now) {
  const g = room.latlinjen;
  const sp = g.picks[g.spot];
  const bought = sp?.buy && (g.tokens[g.spot] ?? 0) >= BUY;
  const rivals = room.teams.map((t) => t.id).filter((id) => id !== g.spot);
  for (const id of rivals) {
    const p = g.picks[id];
    p.slot = null;
    p.locked = (g.tokens[id] ?? 0) < 1; // utan pollett står laget över
    p.pass = p.locked;
  }
  if (sp) sp.locked = true;
  if (bought || rivals.every((id) => g.picks[id].locked)) return revealTurn(room, now);
  g.step = 'steal';
  g.stealAt = now;
  g.endsAt = now + STEAL_MS;
}

// Svaret när lagen spelar en i taget. Har laget i tur rätt får det låten. Annars går den till det lag
// som lade sin pollett rätt, och till det som var först om två platser båda är rätt.
function revealTurn(room, now) {
  const g = room.latlinjen;
  const list = listOf(g);
  const s = list[g.song];
  const line = g.lines[g.spot] ?? [];
  const sp = g.picks[g.spot] ?? { slot: null, buy: false };
  const bought = Boolean(sp.buy && (g.tokens[g.spot] ?? 0) >= BUY);
  const placed = Number.isInteger(sp.slot);
  const spotRight = bought || (placed && rightSlot(line, g.song, sp.slot, list));
  let winner = spotRight ? g.spot : null;
  if (!winner) {
    const hits = room.teams.map((t) => t.id).filter((id) => id !== g.spot && Number.isInteger(g.picks[id]?.slot) && rightSlot(line, g.song, g.picks[id].slot, list));
    hits.sort((a, b) => (g.picks[a].at ?? 0) - (g.picks[b].at ?? 0));
    winner = hits[0] ?? null;
  }
  g.result = {};
  for (const t of room.teams) {
    const id = t.id;
    const p = g.picks[id] ?? {};
    const spot = id === g.spot;
    const artist = !g.textOnly && p.artist != null && p.artist === s.artist;
    const token = settleTokens(g, id, spot && bought, artist);
    const challenged = !spot && Number.isInteger(p.slot);
    g.result[id] = { right: id === winner, bought: spot && bought, placed: spot ? placed : challenged, slot: Number.isInteger(p.slot) ? p.slot : null, at: insertAt(g.lines[id] ?? [], g.song, list), artist, token, quiz: Boolean(p.quiz), spot, challenged, stole: !spot && id === winner };
  }
  showAnswer(room, now);
}

// Svaret: varje lag får veta om låten hamnade rätt. Korten läggs in i linjerna när värden går vidare,
// så att storbilden hinner visa dem glida in.
function reveal(room, now) {
  const g = room.latlinjen;
  if (g.steal) return g.step === 'listen' ? openSteal(room, now) : revealTurn(room, now);
  const list = listOf(g);
  const s = list[g.song];
  g.result = {};
  for (const t of room.teams) {
    const p = g.picks[t.id] ?? { slot: null, artist: null, buy: false };
    const line = g.lines[t.id] ?? [];
    const bought = p.buy && (g.tokens[t.id] ?? 0) >= BUY;
    const placed = Number.isInteger(p.slot);
    const right = bought || (placed && rightSlot(line, g.song, p.slot, list));
    const artist = !g.textOnly && p.artist != null && p.artist === s.artist;
    const token = settleTokens(g, t.id, bought, artist);
    g.result[t.id] = { right, bought, placed, slot: placed ? p.slot : null, at: insertAt(line, g.song, list), artist, token };
  }
  showAnswer(room, now);
}

function commit(room) {
  const g = room.latlinjen;
  if (g.steal && !g.result?.[g.spot]?.right) {
    g.lines[g.spot] = (g.lines[g.spot] ?? []).filter((i) => !g.loose.includes(i));
    g.loose = [];
  }
  for (const [id, r] of Object.entries(g.result ?? {})) {
    if (!r.right) continue;
    if (g.steal && id === g.spot) g.loose.push(g.song);
    const line = g.lines[id] ?? (g.lines[id] = []);
    line.splice(insertAt(line, g.song, listOf(g)), 0, g.song);
  }
}

// Laget i tur fortsätter med en låt till, eller låser det olåsta och lämnar över turen.
function choose(room, more, now, rng) {
  const g = room.latlinjen;
  commit(room);
  if (!more) { g.loose = []; g.turn += 1; }
  g.choice = null;
  beginSong(room, now, rng);
  return null;
}

function next(room, now, rng) {
  const g = room.latlinjen;
  if (g.step === 'intro') beginSong(room, now, rng);
  else if (g.step === 'listen' || g.step === 'steal') reveal(room, now);
  else if (g.step === 'reveal') {
    if (g.steal && g.choice) return choose(room, g.choice === 'must', now, rng); // värden går vidare åt laget: då låses låtarna
    commit(room);
    if (g.steal) { g.loose = []; g.turn = g.nextTurn; }
    if (g.over) { g.step = 'end'; g.song = null; g.result = null; g.revealAt = null; } else beginSong(room, now, rng);
  } else return 'spelet är slut';
  return null;
}

export function seatLocked(room, dev) {
  return ['listen', 'steal'].includes(room.latlinjen?.step) && dev?.role === 'team' ? 'medan låten spelas går det inte att byta lag' : null;
}

// En i taget: laget i tur lägger och låser. Artisten gissar de lag som får, tills svaret visas.
function turnAction(room, team, p, msg, now) {
  const g = room.latlinjen;
  if (msg.t === 'artist') {
    if (!['listen', 'steal'].includes(g.step)) return 'det är inte dags att gissa';
    if (g.textOnly) return 'låten står redan på skärmen';
    if (!p.quiz) return 'artisten gissar laget i tur och lag utan pollett';
    if (typeof msg.name !== 'string' || !g.options.includes(msg.name)) return g.foto ? 'okänd plats' : 'okänd artist';
    p.artist = msg.name;
    return null;
  }
  if (g.step !== 'listen') return 'det är inte dags att placera';
  if (team !== g.spot) return 'det är inte er tur';
  if (p.locked) return 'laget har redan låst';
  if (msg.t === 'place') {
    const n = msg.slot;
    if (!Number.isInteger(n) || n < 0 || n > (g.lines[team]?.length ?? 0)) return 'okänd plats i linjen';
    p.slot = n;
    p.buy = false;
  } else if (msg.t === 'buy') {
    if (msg.on && (g.tokens[team] ?? 0) < BUY) return `det kostar ${BUY} polletter`;
    p.buy = Boolean(msg.on);
    if (p.buy) p.slot = null;
  } else {
    if (!Number.isInteger(p.slot) && !p.buy) return 'välj en plats i linjen först';
    p.at = now;
    openSteal(room, now);
  }
  return null;
}
// Platserna i linjen hos laget i tur där ingen pollett ligger och där låten inte redan ligger.
function freeGaps(room) {
  const g = room.latlinjen;
  const taken = new Set(room.teams.map((t) => g.picks[t.id]?.slot).filter(Number.isInteger));
  const out = [];
  for (let k = 0; k <= (g.lines[g.spot]?.length ?? 0); k++) if (!taken.has(k)) out.push(k);
  return out;
}

// Ett spel som sparades innan turen kunde vara flera låtar.
function upgrade(g) {
  if (g.loose) return;
  g.loose = [];
  g.choice = null;
  g.final = null;
  g.turn = Math.max(0, g.round);
  g.nextTurn = g.turn + 1;
}

export function apply(room, ctx, msg, now = Date.now(), rng = Math.random) {
  const g = room.latlinjen;
  if (!g) return 'inget spel pågår';
  upgrade(g);
  const host = ctx.isAdmin;
  switch (msg.t) {
    case 'place':
    case 'artist':
    case 'buy':
    case 'lock': {
      const team = host && typeof msg.team === 'string' ? msg.team : ctx.device?.role === 'team' ? ctx.device.team : null;
      const p = team && Object.hasOwn(g.picks, team) ? g.picks[team] : null;
      if (g.steal) return p ? turnAction(room, team, p, msg, now) : ['listen', 'steal'].includes(g.step) ? 'bara ett lag kan placera' : 'det är inte dags att placera';
      if (g.step !== 'listen') return 'det är inte dags att placera';
      if (!p) return 'bara ett lag kan placera';
      if (p.locked) return 'laget har redan låst';
      if (msg.t === 'place') {
        const n = msg.slot;
        if (!Number.isInteger(n) || n < 0 || n > (g.lines[team]?.length ?? 0)) return 'okänd plats i linjen';
        p.slot = n;
        p.buy = false;
      } else if (msg.t === 'artist') {
        if (g.textOnly) return 'låten står redan på skärmen';
        if (typeof msg.name !== 'string' || !g.options.includes(msg.name)) return g.foto ? 'okänd plats' : 'okänd artist';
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
    // En i taget: de andra lagen lägger en pollett där de tror att låten hör hemma, eller står över.
    case 'steal':
    case 'pass': {
      if (!g.steal || g.step !== 'steal') return 'det är inte dags att utmana';
      const team = host && typeof msg.team === 'string' ? msg.team : ctx.device?.role === 'team' ? ctx.device.team : null;
      const p = team && Object.hasOwn(g.picks, team) ? g.picks[team] : null;
      if (!p) return 'bara ett lag kan utmana';
      if (team === g.spot) return 'laget i tur kan inte utmana sig självt';
      if (p.locked) return 'laget har redan valt';
      if (msg.t === 'steal') {
        if ((g.tokens[team] ?? 0) < 1) return 'ni har ingen pollett';
        if (!Number.isInteger(msg.slot) || msg.slot < 0 || msg.slot > (g.lines[g.spot]?.length ?? 0)) return 'okänd plats i linjen';
        if (!freeGaps(room).includes(msg.slot)) return msg.slot === g.picks[g.spot]?.slot ? 'där ligger låten redan' : 'där ligger redan en pollett';
        g.tokens[team] -= 1;
        p.slot = msg.slot;
      } else p.pass = true;
      p.locked = true;
      p.at = now;
      // Finns ingen ledig plats kvar står resten över.
      if (!freeGaps(room).length) for (const t of room.teams) { const q = g.picks[t.id]; if (t.id !== g.spot && !q.locked) { q.locked = true; q.pass = true; } }
      if (room.teams.every((t) => t.id === g.spot || g.picks[t.id].locked)) revealTurn(room, now);
      return null;
    }
    case 'more':
    case 'bank': {
      if (!g.steal || g.step !== 'reveal' || g.choice !== 'pick') return 'det finns inget att välja nu';
      if (!host && (ctx.device?.role !== 'team' || ctx.device.team !== g.spot)) return 'bara laget i tur väljer';
      return choose(room, msg.t === 'more', now, rng);
    }
    case 'next':
      if (!host) return 'bara värden går vidare';
      return next(room, now, rng);
    // Storbildens knapp (samma meddelande som lokföraren i Slutstation): startar och går vidare efter svaret.
    case 'lok':
      if (!host) return 'bara storbilden har den knappen';
      if (g.step === 'intro') return next(room, now, rng);
      if (g.step === 'reveal' && g.choice === 'pick') return 'laget väljer först';
      if (g.step === 'reveal' && now - (g.revealAt ?? 0) >= NEXT_AFTER_MS) return next(room, now, rng);
      return 'inte än';
    case 'replay':
      if (!host) return 'bara värden spelar om låten';
      if (!['listen', 'steal', 'reveal'].includes(g.step)) return 'ingen låt spelas';
      g.replay += 1;
      return null;
    case 'skip': {
      if (!host) return 'bara värden byter låt';
      if (g.step !== 'listen') return 'låten byts medan lagen lyssnar';
      if (!g.deck.length) return g.foto ? 'inga fler foton' : 'inga fler låtar';
      g.round -= 1;
      beginSong(room, now, rng);
      return null;
    }
    // Servern säger till när låten inte gick att spela. Då står titel och artist på skärmen i stället.
    case 'ljud':
      if (!host) return 'bara servern';
      if (msg.ok === false && ['listen', 'steal', 'reveal'].includes(g.step)) {
        // Laget har väntat på en låt som aldrig hördes. Med kort tid får det hela tiden från början.
        if (g.step === 'listen' && !g.textOnly && (g.tempo ?? 'lugn') !== 'lugn') g.endsAt = now + placeMs(g, g.loose?.length ?? 0);
        g.textOnly = true;
      }
      return null;
    default:
      return 'okänt meddelande';
  }
}

// Tiden ute: ett lag som har valt plats men inte låst behåller sin plats. Utan plats är laget utan gissning.
// Har laget i tur inte valt i tid låses låtarna, så att ingen förlorar något på att tveka.
export function tick(room, now = Date.now(), rng = Math.random) {
  const g = room.latlinjen;
  if (!g || g.endsAt == null || now < g.endsAt) return false;
  if (g.step === 'reveal' && g.choice === 'pick') { choose(room, false, now, rng); return true; }
  if (!['listen', 'steal'].includes(g.step)) return false;
  upgrade(g);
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
  const yearOf = (i) => yearIn(listOf(g), i);
  const ids = room.teams.map((t) => t.id);
  const stat = Object.fromEntries(ids.map((id) => [id, { streak: 0, run: 0, artists: 0, oldest: null, steals: 0 }]));
  for (const h of g.history) {
    for (const id of ids) {
      const r = h.results[id];
      const st = stat[id];
      if (!r) continue;
      st.run = r.right && !r.bought ? st.run + 1 : 0;
      st.streak = Math.max(st.streak, st.run);
      if (r.artist) st.artists += 1;
      if (r.stole) st.steals += 1;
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
  const ord = (n) => (g.foto ? (n === 1 ? 'foto' : 'foton') : n === 1 ? 'låt' : 'låtar');
  give('tjuv', (id) => stat[id].steals, (id) => `Snodde flest: ${stat[id].steals} ${ord(stat[id].steals)}`);
  give('svit', (id) => (stat[id].streak >= 2 ? stat[id].streak : 0), (id) => `Längsta sviten: ${stat[id].streak} rätt i rad`);
  give('artist', (id) => stat[id].artists, (id) => (g.foto ? `Kartkännarna: ${stat[id].artists} rätt platser` : `Artistkännarna: ${stat[id].artists} rätt artister`));
  give('aldst', (id) => (stat[id].oldest == null ? 0 : 3000 - yearOf(stat[id].oldest)), (id) => `Tidsresenärerna: ${yearOf(stat[id].oldest)} hamnade rätt`);
  for (const id of ids) out[id] ??= { kind: 'lyssnare', text: g.foto ? 'Bästa minnet' : 'Bästa lyssnarna' };
  return out;
}

// Ett kort som det visas. Ett foto har sin fil med, så att bilden kan ritas i linjen.
const cardIn = (list, i) => ({ i, artist: list[i].artist, title: list[i].title, year: list[i].year, ...(list[i].file ? { file: list[i].file } : {}) });

// Låten är hemlig tills svaret visas. Lagen ser sin egen placering, värden ser alla och kan se låten bakom ett tryck.
export function view(room, ctx) {
  const g = room.latlinjen;
  if (!g) return null;
  upgrade(g);
  const own = ctx.device?.role === 'team' ? ctx.device.team : null;
  const open = g.step === 'reveal';
  const picks = {};
  for (const [id, p] of Object.entries(g.picks)) {
    // En i taget: platserna ligger öppet, som korten på ett bord. Bara artisten är hemlig.
    picks[id] = open || ctx.isAdmin || own === id ? { ...p } : g.steal ? { slot: p.slot, buy: p.buy, locked: p.locked, pass: p.pass, at: p.at } : { locked: p.locked, at: p.at };
  }
  const list = listOf(g);
  const card = (i) => cardIn(list, i);
  const now = g.song == null ? null : open || g.textOnly ? card(g.song) : null;
  const out = {
    step: g.step,
    round: g.round,
    left: g.deck.length,
    target: g.target,
    steal: Boolean(g.steal),
    spot: g.spot ?? null,
    nextSpot: g.steal && !g.over && g.step !== 'end' && g.choice !== 'pick' ? spotFor(room, g.step === 'intro' || g.choice ? g.turn : g.step === 'reveal' ? g.nextTurn : g.turn + 1, g.offset ?? 0) : null, // före första låten: laget som börjar
    stealAt: g.stealAt ?? null,
    lage: g.lage,
    foto: Boolean(g.foto),
    // Fotot som lagen ska placera: bara filen, aldrig året. Filnamnet säger inget om när bilden togs.
    photo: g.foto && g.song != null && ['listen', 'steal', 'reveal'].includes(g.step) ? list[g.song].file : null,
    music: g.music,
    buy: BUY,
    tokenMax: TOKEN_MAX,
    lines: Object.fromEntries(Object.entries(g.lines).map(([id, l]) => [id, l.map(card)])),
    tokens: { ...g.tokens },
    song: now, // låten, när den får visas
    options: g.step === 'listen' || g.step === 'steal' || open ? [...g.options] : [],
    right: open ? list[g.song].artist : null,
    textOnly: g.textOnly,
    replay: g.replay,
    picks,
    result: g.result ? JSON.parse(JSON.stringify(g.result)) : null,
    revealAt: g.revealAt,
    endsAt: g.endsAt,
    over: g.over,
    final: g.final ?? null,
    loose: [...(g.loose ?? [])],
    choice: g.choice ?? null,
    tempo: g.tempo ?? 'lugn',
    moreMs: g.choice === 'pick' ? placeMs(g, g.loose.length + 1) : null, // tiden för nästa låt om laget fortsätter
    secret: ctx.isAdmin && (g.step === 'listen' || g.step === 'steal') ? card(g.song) : undefined,
  };
  if (g.step === 'end') {
    out.standings = standings(room);
    out.awards = awards(room);
  }
  return out;
}

// Det spelet vill ha i huset: låten i högtalaren medan lagen lyssnar och när svaret visas, och lamporna.
// Dansgolv under låten, mörkare när den kan stjälas, mörkt under trumvirveln och ljust när året syns.
export function effect(room) {
  const g = room.latlinjen;
  if (!g) return null;
  const out = {};
  const player = room.settings?.hogtalare;
  if (g.music && player && g.song != null && ['listen', 'steal', 'reveal'].includes(g.step)) {
    const s = LATAR[g.song];
    out.play = { player, artist: s.artist, title: s.title, uri: s.uri, n: `${g.round}:${g.replay}` };
  }
  const lights = ljus(room, { listen: 'dansgolv', reveal: 'dansgolv', steal: 'stold', end: 'end' }[g.step] ?? 'intro');
  if (lights) {
    out.lights = lights;
    const key = `${g.startedAt ?? ''}:${g.round}:${g.step}`;
    const won = !g.steal || Object.values(g.result ?? {}).some((r) => r.right);
    if (g.step === 'reveal') out.cue = { key, name: won ? 'virvel' : 'miss' };
    if (g.step === 'end') out.cue = { key, name: 'vinst' };
  }
  return Object.keys(out).length ? out : null;
}

// Får det här fotot lämnas ut? Bara fotot som spelas nu och foton som ligger i någon linje. Kommande foton
// stannar på servern, så att ingen kan bläddra i förväg.
export function fotoAllowed(room, file) {
  const g = room.latlinjen;
  if (room.game !== 'latlinjen' || room.phase !== 'game' || !g?.foto || !g.cards) return false;
  const shown = new Set(Object.values(g.lines).flat());
  if (g.song != null && ['listen', 'steal', 'reveal'].includes(g.step)) shown.add(g.song);
  return [...shown].some((i) => g.cards[i]?.file === file);
}

export const logKey = (room) => (room.latlinjen ? `${room.latlinjen.round}|${room.latlinjen.step}` : '');
export function logEntry(v) {
  return { round: v.round, step: v.step, song: v.song, result: v.result, counts: Object.fromEntries(Object.entries(v.lines).map(([id, l]) => [id, l.length])), tokens: v.tokens, standings: v.standings };
}
