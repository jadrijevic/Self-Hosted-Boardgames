// Låtlinjen: en låt spelas i högtalaren, och varje lag lägger den på rätt plats i sin egen tidslinje.
// Hamnar den rätt stannar den kvar. Först till målet vinner. Alla lag spelar samtidigt på samma låt.
// Rätt artist bland fyra ger en pollett, och tre polletter köper en låt utan att gissa. De flesta barnlåtar har
// en bild i stället: då är frågan vilken av fyra bilder som hör till låten, så att den yngsta kan svara.
//
// Två sätt att spela. Alla samtidigt: varje lag lägger låten i sin egen linje. En i taget, med stöld:
// ett lag står i tur och lägger låten så att alla ser det. Sedan får de andra lagen lägga en pollett
// där de tror att låten hör hemma. Har laget i tur fel går låten till den som lade polletten rätt.
// Med stöld är polletterna få: bara laget i tur gissar artisten, och lag som står helt utan pollett.
// Annars fylls polletterna på fortare än de går åt, och då kostar en utmaning ingenting.
//
// Varje mobil i ett lag har en röst, och det flest tror på gäller. Lagen som väntar gissar i smyg på samma
// låt, så att de vet om de vill sno den, och får hetsa laget i tur en gång per tur: då halveras tiden.
//
// Med familjens foton är korten bilder i stället för låtar: bilden visas utan datum, lagen lägger den
// efter året den togs, och frågan om artisten blir frågan om var bilden togs. Fotona och deras år ligger
// på servern (DATA_DIR/fotolinjen, se deploy/fotolinjen-exportera-v1.sh) och kopieras in i spelet vid start.
import { LATAR, LIKA, PASSAR_ALLT } from './latar.js';
import { GONE_MS, elected, holder, hurryLast, phones as online, skipGone, voices } from '../kit.js';
import { ljus } from '../ljus.js';
import { CHOICE_MS, NEXT_AFTER_MS, RUSH_AFTER_MS, RUSH_AGAIN_MS, RUSH_LEAST_MS, RUSH_MAX, TOGETHER_FROM } from '../../public/latlinjen-tider.js';

export const meta = {
  icon: '🎵',
  name: 'Låtlinjen',
  tagline: 'Vilket år kom låten?',
  about: 'En låt spelas i högtalaren. Laget röstar på mobilerna om var i tidslinjen den hör hemma, och de som väntar gissar i smyg och får hetsa. Rätt placerad låt stannar kvar, och först till målet vinner. 15–25 minuter.',
  facts: ['Lyssna', '15–25 minuter', 'Från två personer'],
  teams: [2, 6],
};

export const LISTEN_MS = 60_000; // tid att lyssna och placera
export const STEAL_MS = 15_000; // tid för de andra lagen att lägga en pollett. De har redan gissat medan låten spelades
// Hur bråttom laget i tur har. place: tiden att placera, först för turens första låt och sedan för varje låt i rad.
// alla: tiden när alla lag lägger samtidigt. choose: tiden att välja mellan att fortsätta och låsa.
export const TEMPO = {
  lugn: { place: [LISTEN_MS], alla: LISTEN_MS, choose: 30_000 },
  snabb: { place: [30_000], alla: 30_000, choose: 10_000 },
  hets: { place: [30_000, 25_000, 20_000, 15_000], alla: 20_000, choose: 8_000 },
};
export const HOLD_MS = 3_000; // när en i laget låser utan att alla tror lika har de andra så här lång tid att säga vänta
export const RUSH = { after: RUSH_AFTER_MS, listen: RUSH_LEAST_MS, again: RUSH_AGAIN_MS, max: RUSH_MAX, choice: 10_000, least: 4_000 }; // hetsa: tidigast efter, minst kvar att placera första och andra gången, högst så många gånger per låt, och att välja utan och med klocka
export const LAST_LEAST_MS = 30_000; // så länge får det sista laget minst höra låten, när alla lägger samtidigt
export const SPLIT_MS = 8_000; // står laget lika om att fortsätta har det så här lång tid på sig att ena sig
export const WISH_MS = 10_000; // har någon i laget röstat om att fortsätta har de andra så här lång tid på sig
export const WANT_MS = 6_000; // och så lång tid när de andra lagen har börjat rösta om sin pollett
export const START_TOKENS = 2; // polletter från början när spelet har stöld
export { NEXT_AFTER_MS }; // storbildens knapp går vidare tidigast så här länge efter svaret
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

// Kortleken. Blandat: var tredje låt är en som barnen känner. Bara barn: bara sådana, och med högtalare bara de som har
// en bild, så att den som inte kan läsa alltid har något att svara på.
// Varje lag får en egen startlåt, från mitten av listan så att det finns plats både före och efter.
// Inga två startlåtar är från samma år, och ingen av dem ligger i högen.
const drawStarts = (pool, year, teams) => {
  const out = [];
  for (const i of pool) if (out.length < teams && !out.some((x) => year(x) === year(i))) out.push(i);
  // Fler lag än årtal: då får två startkort vara från samma år, men aldrig vara samma kort.
  for (const i of pool) if (out.length < teams && !out.includes(i)) out.push(i);
  return out;
};
export function buildDeck(lage, rng, teams = 1, heard = [], music = false) {
  const all = LATAR.map((s, i) => i);
  const pool = lage === 'barn' ? all.filter((i) => LATAR[i].barn && (!music || LATAR[i].bild)) : all;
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

// Fyra bilder att välja bland. En bild som också passar till låten får inte vara ett felaktigt val: granen står inte
// bredvid tomten, och ett glatt ansikte passar till vad som helst.
export function pictureOptions(i, rng) {
  const right = LATAR[i].bild;
  const near = new Set(LIKA.filter((x) => x.includes(right)).flat());
  const others = [...new Set(LATAR.map((s) => s.bild))].filter((b) => b && b !== right && !near.has(b) && !PASSAR_ALLT.includes(b));
  return shuffle([right, ...shuffle(others, rng).slice(0, 3)], rng);
}
// Svaret på frågan om låten: bilden, artisten eller platsen där fotot togs.
const answerTo = (g) => (g.pics ? LATAR[g.song].bild : listOf(g)[g.song].artist);

// Lagen turas om, tills de är så många att väntan blir för lång. Värden kan välja själv i lobbyn.
export const takesTurns = (room) => room.settings?.turns ?? room.teams.length < TOGETHER_FROM;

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
  const steal = takesTurns(room);
  const music = !foto && Boolean(room.settings?.hogtalare); // utan högtalare visas låten som text
  const offset = steal ? Math.floor(rng() * ids.length) : 0; // vilket lag som börjar lottas
  const { starts, deck } = foto ? buildPhotoDeck(cards, rng, ids.length, room.heard) : buildDeck(lage, rng, ids.length, room.heard, music);
  for (const i of starts) remember(room, cards ?? LATAR, i); // startkorten har alla sett
  room.latlinjen = {
    v: 2,
    step: 'intro',
    at: now, // när steget började
    lage,
    foto, // familjens foton i stället för låtar
    cards, // fotona, kopierade vid start så att en ny export inte ändrar ett pågående spel
    target: TARGETS.includes(room.settings?.mal) ? room.settings.mal : 8,
    music,
    steal, // en i taget, med stöld
    tempo: Object.hasOwn(TEMPO, room.settings?.tempo ?? '') ? room.settings.tempo : 'lugn',
    spot: null, // laget som står i tur
    offset,
    stealAt: null,
    deck,
    round: -1, // låtens nummer i omgången
    song: null,
    options: [],
    pics: false, // frågan är vilken bild som hör till låten, inte vem artisten är
    textOnly: false, // låten hörs inte: titel och artist visas i stället
    replay: 0,
    lines: Object.fromEntries(ids.map((id, k) => [id, [starts[k]]])),
    tokens: Object.fromEntries(ids.map((id) => [id, steal ? START_TOKENS : 0])),
    picks: {},
    result: null,
    revealAt: null,
    endsAt: null,
    total: null, // hela tiden som klockan räknar ner, så att den som hetsas ser hur mycket som försvann
    over: false,
    turn: 0, // en i taget: turens nummer
    nextTurn: 0,
    loose: [], // olåsta låtar i linjen hos laget i tur: de försvinner om laget gissar fel
    choice: null, // efter rätt svar: 'pick' när laget väljer mellan att fortsätta och låsa, 'must' när det måste fortsätta
    final: null, // ett lag har nått målet men det är inte avgjort: { chans: laget som kan komma ikapp } eller { lika: true }
    history: [], // { song, results } per låt, till utmärkelserna
    crowd: {}, // publikens gissningar: { mobil: { id: plats, at } }
    wish: {}, // fortsätta eller låsa: { mobil: { id: 'more' eller 'bank', at } }
    split: null, // när laget stod lika om det
    asked: null, // när den första i laget röstade om det
    rushed: [], // vilka som har hetsat under turen: lag, eller 'publik'
    rushTurn: 0,
    rushes: 0, // hur många gånger det har hetsats på den här låten
    rush: null, // den senaste hetsen under låten: { team, by, at, n }
    knew: null, // vilka som hade rätt, när svaret har kommit
    folk: {}, // person: vad hen har hört rätt på under kvällen, till utmärkelserna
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

// Tiden att placera nästa låt, när laget i tur redan har så här många olåsta.
function placeMs(g, loose) {
  const t = TEMPO[g.tempo];
  return g.steal ? t.place[Math.min(loose, t.place.length - 1)] : t.alla;
}

// ---- rösterna i laget ----

// Mobilerna i ett lag som är vakna. Utan besked om vilka som är anslutna räknas alla.
const phones = (room, team) => online(room, team).map((d) => d.id);
const freshPick = () => ({ slot: null, artist: null, buy: false, locked: false, votes: {}, names: {}, guess: null, wants: {}, locking: null, held: null });
// Vad laget har bestämt mellan två saker: det som fler än hälften av laget vill. 'lika' när alla har röstat och det står lika.
function decided(room, list, wishes) {
  const voice = voices(room);
  const sum = (devs) => devs.reduce((n, id) => n + voice(id), 0);
  for (const id of new Set(list.map((dev) => wishes[dev]?.id).filter(Boolean))) if (sum(list.filter((dev) => wishes[dev]?.id === id)) * 2 > sum(list)) return id;
  return list.length && list.every((id) => wishes[id]) ? 'lika' : null;
}
// Det flest har valt av dem som har röstat, 'lika' när det står lika och null när ingen har röstat.
function leading(room, wishes, a, b) {
  const voice = voices(room);
  const n = (x) => Object.entries(wishes).filter(([, w]) => w.id === x).reduce((sum, [dev]) => sum + voice(dev), 0);
  return n(a) > n(b) ? a : n(b) > n(a) ? b : n(a) ? 'lika' : null;
}
const withMe = (list, from) => (from === 'host' || list.includes(from) ? list : [...list, from]);

function beginSong(room, now, rng) {
  const g = room.latlinjen;
  g.song = g.deck.shift();
  remember(room, listOf(g), g.song);
  g.round += 1;
  g.pics = g.music && !g.foto && g.lage !== 'vuxen' && Boolean(LATAR[g.song].bild);
  g.options = g.foto ? placeOptions(g.cards, g.song, rng) : !g.music ? [] : g.pics ? pictureOptions(g.song, rng) : artistOptions(g.song, rng);
  g.textOnly = !g.music && !g.foto;
  g.replay = 0;
  g.picks = Object.fromEntries(room.teams.map((t) => [t.id, freshPick()]));
  g.crowd = {};
  g.wish = {};
  g.split = null;
  g.asked = null;
  g.rush = null;
  g.rushes = 0;
  g.knew = null;
  if (g.rushTurn !== g.turn) { g.rushed = []; g.rushTurn = g.turn; } // en ny tur: alla får hetsa igen
  g.spot = g.steal ? spotFor(room, g.turn, g.offset) : null;
  // Med stöld gissar laget i tur artisten, och lag utan pollett, så att inget lag blir sittande utan något att göra.
  // Bilden får alla lag svara på, men polletten är bara för dem som har quiz.
  if (g.steal) for (const t of room.teams) g.picks[t.id].quiz = t.id === g.spot || (g.tokens[t.id] ?? 0) === 0;
  g.stealAt = null;
  g.result = null;
  g.revealAt = null;
  g.total = placeMs(g, g.loose.length);
  g.endsAt = now + g.total;
  g.step = 'listen';
  g.at = now;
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
  hear(room);
  g.history.push({ song: g.song, pics: Boolean(g.pics), results: Object.fromEntries(Object.entries(g.result).map(([id, r]) => [id, { right: r.right, bought: r.bought, artist: r.artist, stole: Boolean(r.stole) }])) });
  const counts = room.teams.map((t) => (g.lines[t.id]?.length ?? 0) + (g.result[t.id].right ? 1 : 0));
  if (g.steal) judgeTurn(room, counts);
  else g.over = counts.some((n) => n >= g.target) || !g.deck.length;
  const choose = g.choice === 'pick' ? TEMPO[g.tempo].choose : null;
  g.total = choose;
  g.endsAt = choose ? now + CHOICE_MS + choose : null; // klockan för valet går från att knapparna syns
  g.revealAt = now;
  g.at = now;
  g.step = 'reveal';
}

// Vilka som hade hört rätt, med eller mot sitt lag. Det är det som gör kvällens öra och de andra utmärkelserna.
const person = (g, id) => (g.folk[id] ??= { n: 0, right: 0, dec: {}, lone: 0, artist: 0, pics: 0, stole: 0, rush: 0, more: 0 });
function hear(room) {
  const g = room.latlinjen;
  const list = listOf(g);
  const devs = Object.fromEntries(Object.values(room.devices).map((d) => [d.id, d]));
  const right = (line, v) => rightSlot(line ?? [], g.song, v.id, list);
  g.knew = { teams: {}, crowd: { n: 0, of: 0 }, pics: [] }; // pics: vilka som kände igen bilden
  for (const t of room.teams) {
    const p = g.picks[t.id];
    const line = g.lines[g.steal ? g.spot : t.id];
    const hit = { ids: [], n: 0, of: 0 };
    for (const [dev, v] of Object.entries(p.votes)) {
      const ok = right(line, v);
      hit.of += 1;
      if (ok) hit.n += 1;
      for (const id of devs[dev]?.team === t.id ? holder(room, devs[dev]).ids : []) {
        const f = person(g, id);
        f.n += 1;
        if (!ok) continue;
        f.right += 1;
        const d = decade(yearIn(list, g.song));
        f.dec[d] = (f.dec[d] ?? 0) + 1;
        hit.ids.push(id);
        // Ensam och rätt: laget lade låten någon annanstans.
        if ((!g.steal || t.id === g.spot) && !g.result[t.id].right) f.lone += 1;
        if (g.result[t.id].stole && p.wants[dev]?.id === 'steal' && v.id === p.slot) f.stole += 1;
      }
    }
    if (!g.textOnly) for (const [dev, v] of Object.entries(p.names)) if (v.id === answerTo(g)) for (const id of devs[dev]?.team === t.id ? holder(room, devs[dev]).ids : []) {
      const f = person(g, id);
      if (g.pics) { f.pics = (f.pics ?? 0) + 1; g.knew.pics.push(id); } else f.artist += 1;
    }
    g.knew.teams[t.id] = hit;
  }
  for (const v of Object.values(g.crowd)) { g.knew.crowd.of += 1; if (right(g.lines[g.spot], v)) g.knew.crowd.n += 1; }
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
    const id = spotFor(room, r, g.offset);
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
    p.wants = {};
    p.locked = (g.tokens[id] ?? 0) < 1; // utan pollett står laget över
    p.pass = p.locked;
  }
  if (sp) Object.assign(sp, { locked: true, locking: null });
  for (const id of rivals) g.picks[id].guess = aim(room, g.picks[id]);
  if (bought || rivals.every((id) => g.picks[id].locked)) return revealTurn(room, now);
  g.step = 'steal';
  g.at = now;
  g.stealAt = now;
  g.total = STEAL_MS;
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
    const artist = !g.textOnly && p.artist != null && p.artist === answerTo(g);
    const token = settleTokens(g, id, spot && bought, artist && Boolean(p.quiz));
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
    const artist = !g.textOnly && p.artist != null && p.artist === answerTo(g);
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
  if (more) for (const [dev, w] of Object.entries(g.wish)) if (w.id === 'more') for (const id of owners(room, dev)) person(g, id).more += 1;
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

// Laget som spelar nästa låt, när det är klart vilket det är. Före första låten är det laget som börjar.
function nextSpot(room) {
  const g = room.latlinjen;
  if (!g.steal || g.over || g.step === 'end' || g.choice === 'pick') return null;
  return spotFor(room, g.step === 'intro' || g.choice ? g.turn : g.step === 'reveal' ? g.nextTurn : g.turn + 1, g.offset);
}

export function seatLocked(room, dev) {
  return ['listen', 'steal'].includes(room.latlinjen?.step) && dev?.role === 'team' ? 'medan låten spelas går det inte att byta lag' : null;
}

// De som sitter vid en mobil i ett lag.
function owners(room, dev) {
  const d = Object.values(room.devices).find((x) => x.id === dev && x.role === 'team');
  return d ? holder(room, d).ids : [];
}

// En mobil röstar på en plats. Det flest tror på är lagets plats, och en ny röst avbryter en låsning som är på väg.
function votePlace(room, p, from, slot, now) {
  p.votes[from] = { id: slot, at: now };
  p.guess = elected(p.votes, voices(room));
  p.locking = null;
}
function placeFor(room, p, from, slot, now) {
  votePlace(room, p, from, slot, now);
  p.slot = p.guess;
  p.buy = false;
}
// Köpet gäller laget, inte en röst: den som ångrar sig trycker igen eller väljer en plats.
function buyFor(room, p, on, from) {
  p.buy = on;
  p.buyer = on ? from : null;
  p.locking = null;
  p.slot = on ? null : elected(p.votes, voices(room));
}
function lockIn(room, team, now) {
  const g = room.latlinjen;
  Object.assign(g.picks[team], { locked: true, at: now, locking: null });
  if (g.steal) openSteal(room, now);
  else if (Object.values(g.picks).every((x) => x.locked)) reveal(room, now);
}
// Lås. Tror alla mobiler i laget lika låses det genast. Annars har de andra tre sekunder på sig att säga vänta.
function lock(room, team, from, now) {
  const p = room.latlinjen.picks[team];
  if (!Number.isInteger(p.slot) && !p.buy) return 'välj en plats i linjen först';
  const list = withMe(phones(room, team), from);
  const agreed = from === 'host' || list.length < 2 || (!p.buy && list.every((id) => p.votes[id]?.id === p.slot));
  if (agreed) lockIn(room, team, now);
  else p.locking = { by: from, at: now, until: now + HOLD_MS };
  return null;
}
function hold(p, from, now) {
  if (!p.locking) return 'ingen låser just nu';
  p.held = { by: from, at: now };
  p.locking = null;
  return null;
}

// En i taget: laget i tur lägger och låser, och de andra lagen gissar i smyg på samma linje. Artisten gissar de lag
// som får, tills svaret visas.
function turnAction(room, team, p, msg, now, from) {
  const g = room.latlinjen;
  if (msg.t === 'artist') {
    if (!['listen', 'steal'].includes(g.step)) return 'det är inte dags att gissa';
    if (g.textOnly) return 'låten står redan på skärmen';
    if (!p.quiz && !g.pics) return 'artisten gissar laget i tur och lag utan pollett';
    if (typeof msg.name !== 'string' || !g.options.includes(msg.name)) return unknown(g);
    nameFor(room, p, from, msg.name, now);
    return null;
  }
  if (msg.t === 'place') {
    if (!['listen', 'steal'].includes(g.step)) return 'det är inte dags att placera';
    if (!inLine(g, g.spot, msg.slot)) return 'okänd plats i linjen';
    if (team === g.spot) {
      if (g.step !== 'listen' || p.locked) return 'laget har redan låst';
      placeFor(room, p, from, msg.slot, now);
    } else {
      if (g.step === 'steal' && p.locked) return 'laget har redan valt';
      if (g.step === 'steal' && !freeGaps(room).includes(msg.slot)) return msg.slot === g.picks[g.spot]?.slot ? 'där ligger låten redan' : 'där ligger redan en pollett';
      votePlace(room, p, from, msg.slot, now);
      if (g.step === 'steal') p.guess = aim(room, p);
    }
    return null;
  }
  if (g.step !== 'listen') return 'det är inte dags att placera';
  if (team !== g.spot) return 'det är inte er tur';
  if (p.locked) return 'laget har redan låst';
  if (msg.t === 'hold') return hold(p, from, now);
  if (msg.t === 'buy') {
    if (msg.on && (g.tokens[team] ?? 0) < BUY) return `det kostar ${BUY} polletter`;
    buyFor(room, p, Boolean(msg.on), from);
    return null;
  }
  return lock(room, team, from, now);
}
const unknown = (g) => (g.foto ? 'okänd plats' : g.pics ? 'okänd bild' : 'okänd artist');
const inLine = (g, team, n) => Number.isInteger(n) && n >= 0 && n <= (g.lines[team]?.length ?? 0);
function nameFor(room, p, from, name, now) {
  p.names[from] = { id: name, at: now };
  p.artist = elected(p.names, voices(room));
}
// Platserna i linjen hos laget i tur där ingen pollett ligger och där låten inte redan ligger.
function freeGaps(room) {
  const g = room.latlinjen;
  const taken = new Set(room.teams.map((t) => g.picks[t.id]?.slot).filter(Number.isInteger));
  const out = [];
  for (let k = 0; k <= (g.lines[g.spot]?.length ?? 0); k++) if (!taken.has(k)) out.push(k);
  return out;
}

// Var ett lag som väntar kan lägga sin pollett: den lediga plats som flest i laget tror på. Tror de flesta som laget i
// tur kan den som tror något annat ändå få med sig de andra.
function aim(room, p) {
  const free = freeGaps(room);
  return elected(Object.fromEntries(Object.entries(p.votes).filter(([, v]) => free.includes(v.id))), voices(room));
}

// De andra lagen har bestämt sig: polletten läggs där de tror att låten hör hemma, eller så står de över.
function settleRival(room, team, what, now) {
  const g = room.latlinjen;
  const p = g.picks[team];
  if (what === 'steal' && (g.tokens[team] ?? 0) > 0 && freeGaps(room).includes(p.guess)) {
    g.tokens[team] -= 1;
    p.slot = p.guess;
  } else p.pass = true;
  p.locked = true;
  p.at = now;
  // En plats som är tagen går inte att välja längre, och finns ingen ledig plats kvar står resten över.
  const free = freeGaps(room);
  for (const t of room.teams) {
    const q = g.picks[t.id];
    if (t.id === g.spot || q.locked) continue;
    if (!free.length) Object.assign(q, { locked: true, pass: true });
    else q.guess = aim(room, q);
  }
  if (room.teams.every((t) => t.id === g.spot || g.picks[t.id].locked)) revealTurn(room, now);
}

// Hetsa: laget i tur får hälften så lång tid på sig. Varje lag som väntar får göra det en gång per tur, och publiken
// tillsammans en gång. På en låt går det högst två gånger, och efter den andra finns det mer tid kvar.
function rush(room, who, from, now) {
  const g = room.latlinjen;
  if (!g.steal) return 'det går bara att hetsa när lagen spelar en i taget';
  if (who === g.spot) return 'ni kan inte hetsa er själva';
  if (g.rushed.includes(who)) return who === 'publik' ? 'publiken har redan hetsat i den här turen' : 'ni har redan hetsat i den här turen';
  const times = g.rushes ?? 0;
  if (times >= RUSH.max) return `de har redan hetsats ${RUSH.max} gånger på den här låten`;
  const left = g.endsAt == null ? null : g.endsAt - now;
  if (g.step === 'listen') {
    const least = times ? RUSH.again : RUSH.listen;
    if (g.picks[g.spot]?.locked) return 'de har redan låst';
    if (now - g.at < RUSH.after) return 'låt dem höra låten först';
    if (left <= least) return 'de har redan bråttom';
    g.endsAt = now + Math.max(least, Math.round(left / 2));
  } else if (g.step === 'reveal' && g.choice === 'pick') {
    if (now - g.revealAt < CHOICE_MS) return 'inte än';
    if (left != null && left <= RUSH.least) return 'de har redan bråttom';
    g.total ??= RUSH.choice;
    g.endsAt = now + (left == null ? RUSH.choice : Math.max(RUSH.least, Math.round(left / 2)));
  } else return 'det finns inget att hetsa nu';
  g.rushed.push(who);
  g.rushes = times + 1;
  g.rush = { team: who, by: from, at: now, n: g.rushed.length };
  for (const id of owners(room, from)) person(g, id).rush += 1;
  return null;
}

// Fortsätta eller låsa: laget röstar, och mer än hälften av laget avgör. Står det lika får laget några sekunder på
// sig att ena sig. Har bara några röstat får de andra lite längre tid, och sedan gäller det som är sagt: utan klocka
// höll annars en tyst mobil kvar hela rummet.
function wish(room, from, more, now, rng) {
  const g = room.latlinjen;
  if (from === 'host') return choose(room, more, now, rng);
  g.wish[from] = { id: more ? 'more' : 'bank', at: now };
  return weigh(room, now, rng, from);
}
function weigh(room, now, rng, from = 'host') {
  const g = room.latlinjen;
  const what = decided(room, withMe(phones(room, g.spot), from), g.wish);
  if (what === 'more' || what === 'bank') return choose(room, what === 'more', now, rng);
  const [key, ms] = what === 'lika' ? ['split', SPLIT_MS] : ['asked', WISH_MS];
  if (!g[key]) { g[key] = now; g.total ??= ms; g.endsAt = Math.min(g.endsAt ?? Infinity, now + ms); }
  return null;
}

export function apply(room, ctx, msg, now = Date.now(), rng = Math.random) {
  const g = room.latlinjen;
  if (!g) return 'inget spel pågår';
  const host = ctx.isAdmin;
  const proxy = host && typeof msg.team === 'string'; // värden svarar åt ett lag, och då gäller det direkt
  const team = proxy ? msg.team : ctx.device?.role === 'team' ? ctx.device.team : null;
  const from = proxy || !ctx.device ? 'host' : ctx.device.id;
  switch (msg.t) {
    case 'place':
    case 'artist':
    case 'buy':
    case 'hold':
    case 'lock': {
      const p = team && Object.hasOwn(g.picks, team) ? g.picks[team] : null;
      // Publiken gissar med, i smyg, när ett lag står i tur.
      if (msg.t === 'place' && g.steal && !p && ctx.device?.role === 'audience') {
        if (!['listen', 'steal'].includes(g.step)) return 'det är inte dags att gissa';
        if (!inLine(g, g.spot, msg.slot)) return 'okänd plats i linjen';
        g.crowd[from] = { id: msg.slot, at: now };
        return null;
      }
      if (g.steal) return p ? turnAction(room, team, p, msg, now, from) : ['listen', 'steal'].includes(g.step) ? 'bara ett lag kan placera' : 'det är inte dags att placera';
      if (g.step !== 'listen') return 'det är inte dags att placera';
      if (!p) return 'bara ett lag kan placera';
      if (p.locked && msg.t !== 'artist') return 'laget har redan låst'; // artisten och bilden går att svara på tills svaret kommer
      if (msg.t === 'hold') return hold(p, from, now);
      if (msg.t === 'lock') return lock(room, team, from, now);
      if (msg.t === 'place') {
        if (!inLine(g, team, msg.slot)) return 'okänd plats i linjen';
        placeFor(room, p, from, msg.slot, now);
      } else if (msg.t === 'artist') {
        if (g.textOnly) return 'låten står redan på skärmen';
        if (typeof msg.name !== 'string' || !g.options.includes(msg.name)) return unknown(g);
        nameFor(room, p, from, msg.name, now);
      } else {
        if (msg.on && (g.tokens[team] ?? 0) < BUY) return `det kostar ${BUY} polletter`;
        buyFor(room, p, Boolean(msg.on), from);
      }
      return null;
    }
    // En i taget: de andra lagen lägger en pollett där de tror att låten hör hemma, eller står över.
    case 'steal':
    case 'pass': {
      if (!g.steal || g.step !== 'steal') return 'det är inte dags att utmana';
      const p = team && Object.hasOwn(g.picks, team) ? g.picks[team] : null;
      if (!p) return 'bara ett lag kan utmana';
      if (team === g.spot) return 'laget i tur kan inte utmana sig självt';
      if (p.locked) return 'laget har redan valt';
      if (msg.t === 'steal') {
        if ((g.tokens[team] ?? 0) < 1) return 'ni har ingen pollett';
        // Platsen kan följa med i samma tryck. Annars gäller den laget redan har gissat på.
        if (msg.slot !== undefined) {
          if (!inLine(g, g.spot, msg.slot)) return 'okänd plats i linjen';
          if (!freeGaps(room).includes(msg.slot)) return msg.slot === g.picks[g.spot]?.slot ? 'där ligger låten redan' : 'där ligger redan en pollett';
          votePlace(room, p, from, msg.slot, now);
          p.guess = aim(room, p);
        }
        if (p.guess == null) return 'välj var låten ska ligga först';
      }
      if (proxy) { settleRival(room, team, msg.t, now); return null; }
      p.wants[from] = { id: msg.t, at: now };
      const what = decided(room, withMe(phones(room, team), from), p.wants);
      if (what) settleRival(room, team, what === 'lika' ? 'steal' : what, now); // står det lika vinner den som vågar
      return null;
    }
    case 'rush':
      if (host && !proxy) return 'bara de som väntar kan hetsa';
      if (proxy ? !room.teams.some((t) => t.id === team) : !team && ctx.device?.role !== 'audience') return 'bara de som väntar kan hetsa';
      return rush(room, team ?? 'publik', from, now);
    case 'more':
    case 'bank': {
      if (!g.steal || g.step !== 'reveal' || g.choice !== 'pick') return 'det finns inget att välja nu';
      if (!host && (ctx.device?.role !== 'team' || ctx.device.team !== g.spot)) return 'bara laget i tur väljer';
      return wish(room, host ? 'host' : from, msg.t === 'more', now, rng);
    }
    // Laget som spelar nästa låt säger till när det är redo, så att ingen måste sträcka sig efter surfplattan.
    case 'ready':
      if (g.step !== 'reveal' || !nextSpot(room)) return 'det går inte nu';
      if (team !== nextSpot(room)) return 'bara laget som spelar härnäst säger till';
      return now - (g.revealAt ?? 0) >= NEXT_AFTER_MS ? next(room, now, rng) : 'inte än';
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
        if (g.step === 'listen' && !g.textOnly && g.tempo !== 'lugn') g.endsAt = now + placeMs(g, g.loose.length);
        g.textOnly = true;
      }
      return null;
    default:
      return 'okänt meddelande';
  }
}

// En tyst mobil håller inte kvar de andra. Har alla lag som kan lägga en pollett börjat rösta räcker WANT_MS till för
// resten av mobilerna. Ett lag utan ansluten mobil väntar de andra på i GONE_MS, så att värden hinner svara åt det.
function hurry(room, now) {
  const g = room.latlinjen;
  if (g.step === 'listen' && !g.steal) { const ready = (id) => g.picks[id].locked; return skipGone(room, g, ready, now) || hurryLast(room, g, ready, now, { least: g.at + LAST_LEAST_MS }); }
  if (g.step !== 'steal') return false;
  const late = room.teams.filter((t) => t.id !== g.spot && !g.picks[t.id].locked);
  const here = late.filter((t) => phones(room, t.id).length);
  if (!late.length || !here.every((t) => Object.keys(g.picks[t.id].wants).length)) return false;
  const ends = now + (here.length ? WANT_MS : GONE_MS);
  if (g.endsAt <= ends) return false;
  g.endsAt = ends;
  return true;
}

// Tiden ute: ett lag som har valt plats men inte låst behåller sin plats. Utan plats är laget utan gissning.
// Har laget i tur inte enats i tid låses låtarna, så att ingen förlorar något på att tveka.
export function tick(room, now = Date.now(), rng = Math.random) {
  const g = room.latlinjen;
  if (!g) return false;
  const pick = g.step === 'reveal' && g.choice === 'pick';
  // En låsning som ingen stoppade.
  if (g.step === 'listen') {
    const team = room.teams.find((t) => g.picks[t.id]?.locking && now >= g.picks[t.id].locking.until);
    if (team) { lockIn(room, team.id, now); return true; }
  }
  // En mobil som har somnat räknas inte längre, och då kan resten av laget redan vara överens.
  if (g.step === 'steal') for (const t of room.teams) {
    const p = g.picks[t.id];
    const what = t.id === g.spot || p.locked ? null : decided(room, phones(room, t.id), p.wants);
    if (what) { settleRival(room, t.id, what === 'lika' ? 'steal' : what, now); return true; }
  }
  if (pick && Object.keys(g.wish).length) { const { round, endsAt } = g; weigh(room, now, rng); if (g.round !== round || g.endsAt !== endsAt) return true; }
  if (hurry(room, now)) return true;
  if (g.endsAt == null || now < g.endsAt) return false;
  if (pick) { choose(room, leading(room, g.wish, 'more', 'bank') === 'more', now, rng); return true; }
  if (!['listen', 'steal'].includes(g.step)) return false;
  // Det flest har tryckt gäller, också när några i laget är tysta. Står det lika vinner den som vågar.
  if (g.step === 'steal') for (const t of room.teams) {
    if (g.step !== 'steal') return true;
    const p = g.picks[t.id];
    if (t.id !== g.spot && !p.locked) settleRival(room, t.id, ['steal', 'lika'].includes(leading(room, p.wants, 'steal', 'pass')) ? 'steal' : 'pass', now);
  }
  if (g.step !== 'reveal') reveal(room, now);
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
  const stat = Object.fromEntries(ids.map((id) => [id, { streak: 0, run: 0, artists: 0, pics: 0, oldest: null, steals: 0 }]));
  for (const h of g.history) {
    for (const id of ids) {
      const r = h.results[id];
      const st = stat[id];
      if (!r) continue;
      st.run = r.right && !r.bought ? st.run + 1 : 0;
      st.streak = Math.max(st.streak, st.run);
      if (r.artist) st[h.pics ? 'pics' : 'artists'] += 1;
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
  give('bild', (id) => (stat[id].pics >= 2 ? stat[id].pics : 0), (id) => `Barnlåtskännarna: ${stat[id].pics} rätt bilder`);
  give('aldst', (id) => (stat[id].oldest == null ? 0 : 3000 - yearOf(stat[id].oldest)), (id) => `Tidsresenärerna: ${yearOf(stat[id].oldest)} hamnade rätt`);
  for (const id of ids) out[id] ??= { kind: 'lyssnare', text: g.foto ? 'Bästa minnet' : 'Bästa lyssnarna' };
  return out;
}

// Var och en som hörde rätt på något får veta vad: årtiondet hen kan bäst, och kanske en egen utmärkelse. Kvällens öra
// är den som hörde rätt flest gånger. Vid lika vinner den som gissade färre gånger, sedan den som oftast hade rätt mot
// sitt lag och sedan den som kände igen flest artister. De som delar på en mobil har svarat tillsammans och får samma.
export function ears(room) {
  const g = room.latlinjen;
  const seated = new Set((room.people ?? []).filter((p) => p.team).map((p) => p.id));
  const all = Object.entries(g.folk).filter(([id]) => seated.has(id)).map(([id, f]) => ({ id, ...f }));
  const order = (a, b) => b.right - a.right || a.n - b.n || b.lone - a.lone || b.artist - a.artist;
  const heard = all.filter((f) => f.right > 0).sort(order);
  const first = heard[0];
  const best = first && first.right > 1 ? heard.filter((f) => !order(f, first)).map((f) => f.id) : [];
  const special = {};
  const give = (kind, score, least = 1) => {
    const free = all.filter((f) => !special[f.id] && !best.includes(f.id) && score(f) >= least);
    const top = Math.max(0, ...free.map(score));
    for (const f of free.filter((x) => score(x) === top)) special[f.id] = { kind, n: top };
  };
  give('ensam', (f) => f.lone);
  give('tjuv', (f) => f.stole);
  give('bild', (f) => f.pics ?? 0, 2);
  give('artist', (f) => f.artist, 2);
  give('hets', (f) => f.rush, 2);
  give('mod', (f) => f.more, 3);
  // Årtiondet: flest rätt, och vid lika det äldsta, som är svårast.
  const dec = (f) => Object.entries(f.dec).sort((a, b) => b[1] - a[1] || a[0] - b[0])[0];
  return {
    best: best.length ? { ids: best, right: first.right, n: first.n } : null,
    folk: heard.map((f) => ({ id: f.id, right: f.right, n: f.n, dec: Number(dec(f)[0]) * 10, in: dec(f)[1] })),
    special: Object.entries(special).map(([id, x]) => ({ id, ...x })),
  };
}

// Ett kort som det visas. Ett foto har sin fil med, så att bilden kan ritas i linjen.
const cardIn = (list, i) => ({ i, artist: list[i].artist, title: list[i].title, year: list[i].year, ...(list[i].file ? { file: list[i].file } : {}) });

// Låten är hemlig tills svaret visas. En i taget ligger platserna hos laget i tur öppet, som korten på ett bord, med vem
// som tror vad. Vad de andra lagen gissar i smyg ser bara de själva och värden, tills svaret kommer.
export function view(room, ctx) {
  const g = room.latlinjen;
  if (!g) return null;
  const me = ctx.device?.id ?? null;
  const own = ctx.device?.role === 'team' ? ctx.device.team : null;
  const open = g.step === 'reveal';
  const devs = Object.fromEntries(Object.values(room.devices).map((d) => [d.id, d]));
  const who = (dev) => { const d = devs[dev]; return d?.role === 'team' ? holder(room, d) : { ids: [], name: dev === 'host' ? 'Värden' : d?.name ?? '' }; };
  // Rösterna samlade per val: [{ id, by: [{ ids, name }] }].
  const gather = (votes) => {
    const m = new Map();
    for (const [dev, v] of Object.entries(votes ?? {})) m.set(v.id, [...(m.get(v.id) ?? []), who(dev)]);
    return [...m].map(([id, by]) => ({ id, by }));
  };
  const picks = {};
  for (const [id, p] of Object.entries(g.picks)) {
    const full = open || ctx.isAdmin || own === id;
    const base = { locked: p.locked, at: p.at, quiz: p.quiz, phones: phones(room, id).length, guesses: Object.keys(p.votes).length };
    const turn = g.steal ? { slot: p.slot, buy: p.buy, pass: p.pass } : {};
    const seen = full || (g.steal && id === g.spot);
    picks[id] = {
      ...base, ...turn,
      ...(seen ? { votes: gather(p.votes), locking: p.locking ? { by: who(p.locking.by), until: p.locking.until } : null, held: p.held ? { by: who(p.held.by), at: p.held.at } : null } : {}),
      ...(full ? { slot: p.slot, artist: p.artist, buy: p.buy, guess: p.guess, names: gather(p.names), wants: gather(p.wants), mine: me ? { slot: p.votes[me]?.id ?? null, artist: p.names[me]?.id ?? null, want: p.wants[me]?.id ?? null } : null } : {}),
    };
  }
  const list = listOf(g);
  const card = (i) => cardIn(list, i);
  const now = g.song == null ? null : open || g.textOnly ? card(g.song) : null;
  const out = {
    step: g.step,
    at: g.at,
    round: g.round,
    left: g.deck.length,
    target: g.target,
    steal: Boolean(g.steal),
    spot: g.spot ?? null,
    nextSpot: nextSpot(room),
    stealAt: g.stealAt,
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
    pics: Boolean(g.pics),
    right: open ? answerTo(g) : null,
    textOnly: g.textOnly,
    replay: g.replay,
    picks,
    crowd: { guesses: Object.keys(g.crowd).length, mine: g.crowd[me]?.id ?? null, right: open && g.crowd[me] ? rightSlot(g.lines[g.spot] ?? [], g.song, g.crowd[me].id, list) : null },
    knew: open ? g.knew : null,
    wish: open && g.choice === 'pick' ? { votes: gather(g.wish), mine: me ? g.wish[me]?.id ?? null : null, split: Boolean(g.split), waits: Object.keys(g.wish).length ? phones(room, g.spot).filter((dev) => !g.wish[dev]).map(who) : [] } : null,
    rushed: [...g.rushed],
    rushes: g.rushes ?? 0,
    rush: g.rush ? { team: g.rush.team, by: who(g.rush.by), at: g.rush.at, n: g.rush.n } : null,
    result: g.result ? JSON.parse(JSON.stringify(g.result)) : null,
    revealAt: g.revealAt,
    endsAt: g.endsAt,
    total: g.total,
    over: g.over,
    final: g.final ?? null,
    loose: [...g.loose],
    choice: g.choice ?? null,
    tempo: g.tempo,
    moreMs: g.choice === 'pick' ? placeMs(g, g.loose.length + 1) : null, // tiden för nästa låt om laget fortsätter
    secret: ctx.isAdmin && (g.step === 'listen' || g.step === 'steal') ? card(g.song) : undefined,
  };
  if (g.step === 'end') {
    out.standings = standings(room);
    out.awards = awards(room);
    out.ears = ears(room);
    out.played = g.history.map((h) => card(h.song)); // kvällens låtar, i den ordning de spelades
  }
  return out;
}

// Det spelet vill ha i huset: låten i högtalaren medan lagen lyssnar och när svaret visas, och lamporna.
// Rummet lyser i färgen hos laget som står i tur, blir mörkare när låten kan stjälas och slocknar när årets siffror
// snurrar. När årtiondet är klart får rummet dess färger (CUES och MOODS i server/hemma.js).
export function effect(room) {
  const g = room.latlinjen;
  if (!g) return null;
  const out = {};
  const player = room.settings?.hogtalare;
  if (g.music && player && g.song != null && ['listen', 'steal', 'reveal'].includes(g.step)) {
    const s = LATAR[g.song];
    out.play = { player, artist: s.artist, title: s.title, uri: s.uri, n: `${g.round}:${g.replay}` };
  }
  const dec = g.step === 'reveal' ? String(decade(yearIn(listOf(g), g.song)) * 10).slice(2) : '';
  const lights = ljus(room, { listen: g.steal ? `tur-${g.spot}` : 'dansgolv', reveal: `ar${dec}`, steal: 'stold', end: 'end' }[g.step] ?? 'intro');
  if (lights) {
    out.lights = lights;
    const key = `${g.round}:${g.step}`;
    const won = !g.steal || Object.values(g.result ?? {}).some((r) => r.right);
    if (g.step === 'reveal') out.cue = { key, name: `${won ? 'ar' : 'fel'}${dec}` };
    if (g.step === 'end') out.cue = { key, name: 'vinst' };
    if (g.rush) out.flash = { key: `hets:${g.round}:${g.rush.n}`, color: '#FF1E0A' };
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
