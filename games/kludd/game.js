// Spelmotorn för Kludd: viskleken med bilder. Varje lag får en tokig bild. Den första i laget tittar i fem sekunder
// och ritar av den ur minnet, nästa tittar på teckningen och ritar av den, och så vidare. Till sist säger laget vad
// det ser, och surfplattan visar hela kedjan. Ren logik utan nätverk. Reglerna står i REGLER.md.
//
// En runda går genom stegen
//   card -> draw (en gång per tecknare, med blot -> splat efter den första) -> guess -> show -> score
// och efter sista rundan kommer end.
//
// En bild på väg genom laget heter paper. I steget draw har varje paper sin egen klocka:
//   wait (vem ritar?) -> look (fem sekunder) -> draw -> done

import { CATS, SAKER } from '../../public/kludd-bilder.js';
import { BLOTS, QUIPS, blotById, line } from '../../public/kludd-repliker.js';
import { draw as lottery, online, phones, pick, ranking, remember, seatedIn, shuffle, skipGone } from '../kit.js';
import { ljus } from '../ljus.js';

export const meta = {
  icon: '🎨', name: 'Kludd', tagline: 'Viskleken, fast med bilder.',
  about: 'Titta på en tokig bild i fem sekunder, rita av den ur minnet och skicka mobilen vidare. Vad finns kvar när alla har ritat? 10–20 minuter.', facts: ['Rita', '10–20 minuter', 'Från fyra personer'],
  teams: [2, 6],
};

export const ROUNDS = 3;
export const DRAWERS = { min: 2, max: 4, start: 3 }; // så många ritar varje bild
export const CARD_MS = 5_000;
export const OPEN_MS = 30_000; // så länge väntar en bild på nästa tecknare
export const LEND_MS = 12_000; // och så länge om laget inte har någon mobil ansluten. Värden hinner låna ut sin
export const LOOK_MS = 5_000;
export const DRAW_MS = 35_000;
export const BLOT_MS = 15_000;
export const SPLAT_MS = 5_000;
export const GUESS_MS = 45_000;
export const REGRET_MS = 3_000; // när allt är svarat finns det tid att ändra sig
export const FIRST_MS = 4_500; // bilden som kedjan började med
export const FRAME_MS = 7_000; // varje teckning: den ritas upp, och sedan säger konstkritikern sitt
export const ANSWER_MS = 25_000; // svaret står kvar så länge, om ingen trycker sig vidare
export const SCORE_MS = 14_000;
export const OPTIONS = 6; // svar att välja bland för varje del
export const SIZE = 1000; // ritytan är en kvadrat med den här sidan
export const STAMP = [330, 670]; // och så stor del av den är frimärket
export const MAX_STROKE = 280; // punkter per drag, så att ett meddelande håller sig under serverns gräns
export const MAX_STROKES = 150; // drag per teckning
export const MAX_POINTS = 1600; // punkter per teckning
export const INKS = 6; // pennans färger
export const GALLERY = 30; // så många tavlor sparas

const HOST = 'host'; // värdens mobil, när den lånas ut till ett lag utan mobil
const enter = (s, step, now, ms = null) => { s.step = step; s.at = now; s.endsAt = ms == null ? null : now + ms; };
const teamIds = (room) => room.teams.map((t) => t.id);
const cats = (s) => CATS.slice(0, 3 + s.round);
const ofTeam = (s, team) => s.papers.filter((p) => p.team === team);
const nameOf = (room, id) => (id ? room.people?.find((x) => x.id === id)?.name ?? null : null); // tecknaren ur sällskapet
const last = (p) => p.drawings.filter(Boolean).at(-1) ?? null; // teckningen som nästa får se
const drawn = (s) => s.papers.filter((p) => last(p)); // bilderna som någon hann rita av

export function start(room, now = Date.now()) {
  const ids = teamIds(room);
  if (ids.length < meta.teams[0] || ids.length > meta.teams[1]) return 'Kludd spelas med 2–6 lag';
  room.kludd = {
    v: 2,
    round: 0,
    link: 0, // tecknaren i ordningen, från 0
    links: Math.min(DRAWERS.max, Math.max(DRAWERS.min, room.settings?.drawers ?? DRAWERS.start)),
    papers: [],
    blots: {}, // laget som ger -> { to, offer, pick }
    given: {}, // laget som har fått -> plumparna hittills, så att ingen kommer tillbaka
    show: { paper: 0, frame: 0 },
    points: {}, // rundans poäng
    favs: [], // rundans tavlor: { paper, i, team }
    scores: Object.fromEntries(ids.map((id) => [id, 0])),
    stats: Object.fromEntries(ids.map((id) => [id, { right: 0, lost: 0, hearts: 0 }])),
    wall: [], // kedjorna till galleriet, en per lag och runda
    love: {}, // hjärtana till var och en i sällskapet
    turns: {}, // hur många gånger var och en i sällskapet har ritat, så att alla får prova
    date: new Date(now).toISOString().slice(0, 10),
  };
  enter(room.kludd, 'intro', now);
  room.phase = 'game';
  return null;
}

// ---------------- rundan ----------------
// Med två lag är två bilder i gång samtidigt i varje lag, om båda lagen har minst två mobiler.
const perTeam = (room) => (room.teams.length > 2 ? 1 : Math.min(2, Math.max(1, Math.min(...teamIds(room).map((id) => phones(room, id).length)))));

function begin(room, now, rng) {
  const s = room.kludd;
  const ids = teamIds(room);
  const n = perTeam(room);
  const list = ids.flatMap((team) => Array.from({ length: n }, (_, k) => ({ id: `${team}-${k}`, team })));
  const hand = Object.fromEntries(cats(s).map((c) => [c, lottery(room, `kludd-${c}`, SAKER[c], list.length, rng).map((x) => x.id)]));
  for (const [c, all] of Object.entries(hand)) all.forEach((id) => remember(room, `kludd-${c}`, id));
  s.papers = list.map((x, i) => {
    const picture = Object.fromEntries(cats(s).map((c) => [c, hand[c][i % hand[c].length]]));
    const options = Object.fromEntries(cats(s).map((c) => {
      const wrong = shuffle(SAKER[c].map((o) => o.id).filter((o) => o !== picture[c]), rng).slice(0, OPTIONS - 1);
      return [c, shuffle([picture[c], ...wrong], rng)];
    }));
    return { ...x, picture, options, answers: {}, drawings: [], drawing: null, blot: null, seen: [], eyes: [], first: null, holder: null, state: 'wait', ends: null };
  });
  Object.assign(s, { link: 0, blots: {}, points: Object.fromEntries(ids.map((id) => [id, 0])), favs: [] });
  enter(s, 'card', now, CARD_MS);
}

function beginLink(room, link, now) {
  const s = room.kludd;
  s.link = link;
  for (const p of s.papers) {
    Object.assign(p, { state: 'wait', holder: null, drawing: null, ends: now + (phones(room, p.team).length ? OPEN_MS : LEND_MS) });
    if (link !== 1) p.blot = null;
  }
  enter(s, 'draw', now);
}

// Någon i laget tar bilden. Finns det flera väljs den som mobilen, eller den som ritar, inte redan har sett.
// artist är den i sällskapet som ritar, om laget har sagt vilka de är.
function open(room, team, who, artist, now) {
  const s = room.kludd;
  if (s.step !== 'draw') return 'det finns ingen bild att titta på nu';
  if (s.papers.some((p) => p.holder === who && ['look', 'draw'].includes(p.state))) return 'du har redan en bild';
  const by = artist == null ? null : seatedIn(room, team).find((x) => x.id === artist)?.id;
  if (by === undefined) return 'välj någon i laget';
  if (by && ofTeam(s, team).some((p) => p.drawing?.by === by)) return 'den personen ritar redan på en annan mobil';
  const free = ofTeam(s, team).filter((p) => p.state === 'wait');
  const p = free.find((x) => (by ? !x.eyes.includes(by) : !x.seen.includes(who))) ?? free[0];
  if (!p) return 'någon annan i laget har redan tagit bilden';
  Object.assign(p, { holder: who, state: 'look', ends: now + LOOK_MS, drawing: { strokes: [], blot: p.blot, hearts: [], by } });
  if (!last(p)) p.first = who;
  if (!p.seen.includes(who)) p.seen.push(who);
  if (by) { if (!p.eyes.includes(by)) p.eyes.push(by); s.turns[by] = (s.turns[by] ?? 0) + 1; }
  return null;
}

// En teckning är klar. En tom räknas inte, och nästa får då se samma bild en gång till.
function put(room, p, now, rng) {
  const s = room.kludd;
  p.drawings.push(p.drawing?.strokes.length ? p.drawing : null);
  Object.assign(p, { state: 'done', ends: null, drawing: null });
  if (s.papers.every((x) => x.state === 'done')) closeLink(room, now, rng);
}

function closeLink(room, now, rng) {
  const s = room.kludd;
  if (s.link === 0 && s.links > 1 && drawn(s).length) beginBlots(room, now, rng);
  else if (s.link < s.links - 1) beginLink(room, s.link + 1, now);
  else if (drawn(s).length) enter(s, 'guess', now, GUESS_MS);
  else score(room, now); // ingen ritade något
}

// Ett drag från mobilen: heltal, inom ytan, inte för många, och en färg som finns.
function validStroke(points, c) {
  if (!Number.isInteger(c) || c < 0 || c >= INKS) return false;
  if (!Array.isArray(points) || points.length < 4 || points.length > MAX_STROKE * 2 || points.length % 2) return false;
  return points.every((v) => Number.isInteger(v) && v >= 0 && v <= SIZE);
}

function pen(room, who, msg, now, rng) {
  const s = room.kludd;
  const p = s.step === 'draw' ? s.papers.find((x) => x.holder === who && x.state === 'draw') : null;
  // Ett drag som kommer efter tiden var på väg från fingret. Det ignoreras tyst.
  if (!p) return msg.t === 'stroke' ? null : 'det är inte din tur att rita';
  const { strokes, blot } = p.drawing;
  if (msg.t === 'undo') { if (blot !== 'line') strokes.pop(); return null; }
  if (msg.t === 'clear') { if (blot !== 'line') strokes.length = 0; return null; }
  if (msg.t === 'done') { put(room, p, now, rng); return null; }
  const c = msg.c ?? 0;
  if (!validStroke(msg.points, c)) return 'draget gick inte att läsa';
  if (strokes.length >= MAX_STROKES || strokes.reduce((n, x) => n + x.p.length / 2, 0) + msg.points.length / 2 > MAX_POINTS) return 'papperet är fullt. Tryck Klar';
  strokes.push({ c, p: blot === 'stamp' ? msg.points.map((v) => Math.min(STAMP[1], Math.max(STAMP[0], v))) : msg.points });
  // Ett enda streck: teckningen är klar när fingret lyfts. Ett långt streck kommer i bitar, och more säger att det fortsätter.
  if (blot === 'line' && msg.more !== true) put(room, p, now, rng);
  return null;
}

// ---------------- plumparna ----------------
// Varje lag väljer en av tre till ett annat lag. Vem som ger till vem flyttar sig för varje runda.
function beginBlots(room, now, rng) {
  const s = room.kludd;
  const ids = teamIds(room);
  const step = 1 + (s.round % (ids.length - 1));
  s.blots = Object.fromEntries(ids.map((id, i) => {
    const to = ids[(i + step) % ids.length];
    const left = shuffle(BLOTS.filter((b) => !(s.given[to] ?? []).includes(b.id)), rng);
    // Alltid minst en som görs med kroppen och en som mobilen sköter.
    const two = [left.find((b) => b.body), left.find((b) => !b.body)].filter(Boolean);
    const offer = shuffle([...two, ...left.filter((b) => !two.includes(b))].slice(0, 3), rng);
    return [id, { to, offer: offer.map((b) => b.id), pick: null }];
  }));
  enter(s, 'blot', now, BLOT_MS);
}
function closeBlots(room, now, rng) {
  const s = room.kludd;
  for (const b of Object.values(s.blots)) {
    b.pick ??= pick(b.offer, rng); // den som inte hann välja får en lottad
    (s.given[b.to] ??= []).push(b.pick);
    for (const p of ofTeam(s, b.to)) p.blot = b.pick;
  }
  enter(s, 'splat', now, SPLAT_MS + (room.teams.length > 3 ? 2_000 : 0));
}

// ---------------- svaret ----------------
const complete = (s, p) => cats(s).every((c) => p.answers[c]);
function answer(room, team, msg, now) {
  const s = room.kludd;
  if (s.step !== 'guess') return 'det är inte dags att svara';
  const p = s.papers.find((x) => x.id === msg.paper);
  if (!p || p.team !== team || !last(p)) return 'det är inte er bild';
  if (typeof msg.cat !== 'string' || !cats(s).includes(msg.cat)) return 'okänd fråga';
  if (!p.options[msg.cat].includes(msg.id)) return 'okänt svar';
  p.answers[msg.cat] = msg.id;
  if (drawn(s).every((x) => complete(s, x))) s.endsAt = Math.min(s.endsAt, now + REGRET_MS);
  return null;
}
const right = (s, p) => cats(s).filter((c) => p.answers[c] === p.picture[c]).length;

// Kedjan på plattan: bilden, teckningarna en i taget, och sist det laget såg.
const framesOf = (p) => ['start', ...p.drawings.map((d, i) => (d ? i : null)).filter((i) => i != null), 'answer'];
const shown = (s) => drawn(s)[s.show.paper];
function beginFrame(room, paper, frame, now, rng) {
  const s = room.kludd;
  s.show = { paper, frame };
  const p = shown(s);
  const kind = framesOf(p)[frame];
  const d = p.drawings[kind];
  if (d) { // kritikern säger något som inte har sagts på länge
    [{ id: d.quip }] = lottery(room, 'kludd-kritik', QUIPS.filter((q) => (q.blot ?? null) === d.blot), 1, rng);
    remember(room, 'kludd-kritik', d.quip);
  }
  enter(s, 'show', now, kind === 'start' ? FIRST_MS : kind === 'answer' ? ANSWER_MS : FRAME_MS);
  if (kind !== 'answer') return;
  const n = right(s, p);
  s.points[p.team] += n;
  s.scores[p.team] += n;
  s.stats[p.team].right += n;
  s.stats[p.team].lost += cats(s).length - n;
}
function heart(room, dev, msg) {
  const s = room.kludd;
  if (s.step !== 'show') return 'det finns inget att ge hjärtan till nu';
  const p = shown(s);
  if (!dev?.role) return 'bara den som är med kan ge hjärtan';
  if (dev.team === p.team) return 'ni kan inte ge hjärtan till er själva';
  const seen = framesOf(p).slice(0, s.show.frame + 1);
  const d = Number.isInteger(msg.i) && seen.includes(msg.i) ? p.drawings[msg.i] : null;
  if (!d) return 'okänd teckning';
  if (!d.hearts.includes(dev.id)) { d.hearts.push(dev.id); s.stats[p.team].hearts += 1; if (d.by) s.love[d.by] = (s.love[d.by] ?? 0) + 1; }
  return null;
}

// Rundans tavla: teckningen som fick hjärtan av störst andel av dem som kunde ge. Delar två lag på platsen får båda poäng.
function score(room, now) {
  const s = room.kludd;
  const all = Object.values(room.devices).filter((d) => d.role && online(room, d));
  const rows = drawn(s).flatMap((p) => p.drawings.map((d, i) => (d ? { paper: p.id, i, team: p.team, hearts: d.hearts.length, share: d.hearts.length / Math.max(1, d.hearts.length, all.filter((x) => x.team !== p.team).length) } : null)).filter(Boolean));
  rows.sort((a, b) => b.share - a.share || b.hearts - a.hearts || b.i - a.i);
  const top = rows[0]?.share ?? 0;
  s.favs = [];
  for (const r of rows) if (r.hearts && r.share === top && !s.favs.some((f) => f.team === r.team)) s.favs.push({ paper: r.paper, i: r.i, team: r.team });
  for (const f of s.favs) { s.points[f.team] += 1; s.scores[f.team] += 1; }
  // Till väggen och galleriet: varje lags kedja med flest hjärtan i rundan.
  for (const id of teamIds(room)) {
    const love = (p) => p.drawings.reduce((n, d) => n + (d?.hearts.length ?? 0), 0);
    const p = drawn(s).filter((x) => x.team === id).sort((a, b) => love(b) - love(a))[0];
    if (!p) continue;
    const best = p.drawings.map((d, i) => ({ d, i })).filter((x) => x.d).sort((a, b) => b.d.hearts.length - a.d.hearts.length || b.i - a.i)[0].i;
    s.wall.push({ team: id, round: s.round, picture: p.picture, answers: { ...p.answers }, drawings: p.drawings.filter(Boolean).map((d) => ({ strokes: d.strokes, blot: d.blot, hearts: d.hearts.length, ...(nameOf(room, d.by) ? { by: nameOf(room, d.by) } : {}) })), best: p.drawings.slice(0, best).filter(Boolean).length });
  }
  enter(s, 'score', now, SCORE_MS);
}

// ---------------- slutet ----------------
const AWARDS = [
  ['Fotografiskt minne', (x) => x.right],
  ['Publikens älsklingar', (x) => x.hearts],
  ['Störst fantasi', (x) => x.lost],
];
function finish(room, now) {
  const s = room.kludd;
  s.standings = ranking(room, s.scores);
  s.awards = {};
  const left = new Set(teamIds(room));
  for (const [title, stat] of AWARDS) {
    const best = [...left].map((id) => [stat(s.stats[id]), id]).sort((a, b) => b[0] - a[0])[0];
    if (best && best[0] > 0) { s.awards[best[1]] = title; left.delete(best[1]); }
  }
  for (const id of left) s.awards[id] = 'Modigast med pennan';
  // Kvällens konstnär: den som fick flest hjärtan för sina teckningar.
  s.star = Object.entries(s.love).filter(([id]) => nameOf(room, id)).map(([id, hearts]) => ({ id, hearts })).sort((a, b) => b.hearts - a.hearts)[0] ?? null;
  room.gallery ??= [];
  const saved = [...s.wall].reverse().map((x) => {
    const t = room.teams.find((o) => o.id === x.team);
    return { game: 'kludd', date: s.date, team: t.name, color: t.color, picture: x.picture, answers: x.answers, drawings: x.drawings, best: x.best };
  });
  room.gallery = [...saved, ...room.gallery].slice(0, GALLERY);
  enter(s, 'end', now);
}

function advance(room, now, rng) {
  const s = room.kludd;
  switch (s.step) {
    case 'intro': begin(room, now, rng); return null;
    case 'card': beginLink(room, 0, now); return null;
    case 'draw': // värden bryter: det som är ritat gäller
      for (const p of s.papers.filter((x) => x.state !== 'done')) put(room, p, now, rng);
      return null;
    case 'blot': closeBlots(room, now, rng); return null;
    case 'splat': beginLink(room, 1, now); return null;
    case 'guess': beginFrame(room, 0, 0, now, rng); return null;
    case 'show': {
      const { paper, frame } = s.show;
      if (frame < framesOf(shown(s)).length - 1) beginFrame(room, paper, frame + 1, now, rng);
      else if (paper < drawn(s).length - 1) beginFrame(room, paper + 1, 0, now, rng);
      else score(room, now);
      return null;
    }
    case 'score': if (s.round < ROUNDS - 1) { s.round += 1; begin(room, now, rng); } else finish(room, now); return null;
    default: return 'spelet är slut';
  }
}

function drawers(room, n) {
  if (room.kludd.step !== 'intro') return 'det ställs in före första rundan';
  if (!Number.isInteger(n) || n < DRAWERS.min || n > DRAWERS.max) return `välj ${DRAWERS.min}–${DRAWERS.max} tecknare`;
  room.kludd.links = n;
  room.settings.drawers = n; // till nästa gång
  return null;
}

// Medan bilderna är hemliga kan en mobil inte byta till ett annat lag och se dess bild.
export function seatLocked(room, dev) {
  return ['draw', 'blot', 'guess'].includes(room.kludd?.step) && dev?.role === 'team' ? 'medan lagen ritar går det inte att byta lag' : null;
}

export function apply(room, ctx, msg, now = Date.now(), rng = Math.random) {
  const s = room.kludd;
  if (!s) return 'inget spel pågår';
  const host = ctx.isAdmin;
  const own = ctx.device?.role === 'team' ? ctx.device.team : null;
  const team = host && msg.team !== undefined ? (teamIds(room).includes(msg.team) ? msg.team : null) : own;
  const who = host ? HOST : ctx.device?.id;
  switch (msg.t) {
    case 'next': return host ? advance(room, now, rng) : 'bara värden får gå vidare';
    // Ett tryck på surfplattan. Det får bara det som vem som helst i rummet får göra.
    case 'lok': {
      if (!host) return 'bara storbilden har den knappen';
      const id = String(msg.id ?? '');
      if (/^drawers:\d$/.test(id)) return drawers(room, Number(id.slice(8)));
      if (id) return 'det går inte nu';
      return ['intro', 'show', 'score'].includes(s.step) ? advance(room, now, rng) : 'det går inte nu';
    }
    case 'drawers': return host ? drawers(room, msg.value) : 'bara värden ställer in det';
    case 'open': return team ? open(room, team, who, msg.person, now) : 'bara ett lag kan rita';
    case 'stroke': case 'undo': case 'clear': case 'done': return team || host ? pen(room, who, msg, now, rng) : 'bara ett lag kan rita';
    case 'blot': {
      if (s.step !== 'blot') return 'det är inte dags för en plump';
      if (!team) return 'bara ett lag kan ge en plump';
      const b = s.blots[team];
      if (b.pick) return 'ni har redan valt';
      if (!b.offer.includes(msg.id)) return 'okänd plump';
      b.pick = msg.id;
      if (Object.values(s.blots).every((x) => x.pick)) closeBlots(room, now, rng);
      return null;
    }
    case 'answer': return team ? answer(room, team, msg, now) : 'bara ett lag kan svara';
    case 'heart': return heart(room, ctx.device, msg);
    default: return 'okänt meddelande';
  }
}

export function tick(room, now = Date.now(), rng = Math.random) {
  const s = room.kludd;
  if (!s) return false;
  if (s.step === 'draw') {
    let hit = false;
    for (const p of s.papers) {
      if (s.step !== 'draw' || p.ends == null || now < p.ends) continue;
      hit = true;
      if (p.state === 'look') { p.state = 'draw'; p.ends = now + DRAW_MS; } else put(room, p, now, rng);
    }
    return hit;
  }
  // Har alla lag med mobil valt eller svarat väntar de inte ut klockan på ett lag utan.
  const ready = { blot: (id) => Boolean(s.blots[id].pick), guess: (id) => drawn(s).every((p) => p.team !== id || complete(s, p)) }[s.step];
  if (ready && skipGone(room, s, ready, now)) return true;
  if (s.endsAt == null || now < s.endsAt) return false;
  advance(room, now, rng);
  return true;
}

// ---------------- vyn ----------------
// Bilden och teckningarna är hemliga för alla utom den som håller i dem, tills laget ska säga vad det ser. Då syns den
// sista teckningen för alla, och resten av kedjan visas steg för steg. Lagets svar syns för laget självt tills dess.
const sheet = (d) => (d ? { strokes: d.strokes, blot: d.blot } : null);
export function view(room, ctx) {
  const s = room.kludd;
  if (!s) return null;
  const own = ctx.device?.role === 'team' ? ctx.device.team : null;
  const who = ctx.isAdmin ? HOST : ctx.device?.id ?? null;
  const out = { step: s.step, at: s.at, endsAt: s.endsAt, round: s.round, rounds: ROUNDS, link: s.link, links: s.links, scores: { ...s.scores } };
  if (s.step === 'intro') return out;
  if (s.step === 'end') return { ...out, standings: s.standings, awards: s.awards, wall: s.wall, star: s.star };
  out.cats = cats(s);
  if (s.step === 'card') out.each = s.papers.length / room.teams.length; // så många i varje lag ritar samtidigt
  if (s.step === 'draw') {
    out.papers = s.papers.map((p) => ({ id: p.id, team: p.team, state: p.state, ends: p.ends, blot: p.blot, strokes: p.drawing?.strokes.length ?? 0, by: p.drawing?.by ?? null }));
    const mine = who ? s.papers.find((p) => p.holder === who && ['look', 'draw'].includes(p.state)) : null;
    if (mine) {
      out.mine = { id: mine.id, team: mine.team, state: mine.state, ends: mine.ends, blot: mine.blot, strokes: mine.drawing.strokes };
      if (mine.state === 'look') out.mine.look = sheet(last(mine)) ?? { picture: mine.picture };
    }
    const free = own ? ofTeam(s, own).filter((p) => p.state === 'wait') : [];
    out.free = free.length ? { ends: Math.min(...free.map((p) => p.ends)), blot: free[0].blot, seen: free.every((p) => p.seen.includes(who)), eyes: seatedIn(room, own).filter((x) => free.every((p) => p.eyes.includes(x.id))).map((x) => x.id), turns: Object.fromEntries(seatedIn(room, own).map((x) => [x.id, s.turns[x.id] ?? 0])), busy: ofTeam(s, own).map((p) => p.drawing?.by).filter(Boolean) } : null;
  }
  if (s.step === 'blot') out.blots = Object.fromEntries(Object.entries(s.blots).map(([id, b]) => [id, { to: b.to, done: Boolean(b.pick), ...(id === own || (ctx.isAdmin && !ctx.stage) ? { offer: b.offer, pick: b.pick } : {}) }]));
  if (s.step === 'splat') out.splat = Object.fromEntries(Object.entries(s.blots).map(([id, b]) => [b.to, { from: id, blot: b.pick }]));
  if (s.step === 'guess') {
    out.papers = drawn(s).map((p) => ({
      id: p.id, team: p.team, sheet: sheet(last(p)), done: cats(s).filter((c) => p.answers[c]).length,
      ...(p.team === own || (ctx.isAdmin && !ctx.stage) ? { options: p.options, answers: p.answers, knows: p.first === who } : {}),
    }));
  }
  if (s.step === 'show') {
    const p = shown(s);
    const frames = framesOf(p);
    const kind = frames[s.show.frame];
    const seen = frames.slice(1, s.show.frame + 1).filter((i) => i !== 'answer');
    out.show = {
      paper: s.show.paper, papers: drawn(s).length, round: s.round, frame: s.show.frame, frames: frames.length, kind: kind === 'answer' || kind === 'start' ? kind : 'sheet',
      team: p.team, picture: p.picture, cats: cats(s),
      sheets: seen.map((i) => ({ i, ...sheet(p.drawings[i]), quip: p.drawings[i].quip, by: p.drawings[i].by ?? null, hearts: p.drawings[i].hearts.length, mine: ctx.device ? p.drawings[i].hearts.includes(ctx.device.id) : false })),
      ...(kind === 'answer' ? { answers: p.answers, right: right(s, p) } : {}),
    };
  }
  if (s.step === 'score') {
    out.points = s.points;
    out.favs = s.favs.map((f) => { const p = s.papers.find((x) => x.id === f.paper); const d = p.drawings[f.i]; return { ...f, picture: p.picture, sheet: sheet(d), by: d.by ?? null, hearts: d.hearts.length }; });
  }
  return out;
}

// ---------------- huset och loggen ----------------
export function effect(room) {
  const s = room.kludd;
  if (!s) return null;
  const out = {};
  const answerNow = s.step === 'show' && framesOf(shown(s))[s.show.frame] === 'answer';
  const mode = { intro: 'intro', blot: 'plump', splat: 'plump', guess: 'visning', show: 'visning', score: 'tavla', end: 'end' }[s.step] ?? 'atelje';
  const lights = ljus(room, mode);
  if (lights) {
    out.lights = lights;
    if (s.step === 'splat') out.cue = { key: `plask:${s.round}`, name: 'plask' };
    if (answerNow) out.flash = { key: `svar:${s.round}:${s.show.paper}`, color: room.teams.find((t) => t.id === shown(s).team).color };
    if (s.step === 'end') out.cue = { key: 'end', name: 'vinst' };
  }
  const speaker = room.settings?.hogtalare;
  if (speaker && room.settings.konduktor !== false) {
    const l = line(view(room, { device: null, isAdmin: false, stage: true }), room.teams);
    if (l?.text) out.say = { player: speaker, key: l.key, text: l.text };
  }
  return Object.keys(out).length ? out : null;
}

export const logKey = (room) => { const s = room.kludd; return s ? [s.round, s.step, s.step === 'draw' ? s.link : '', s.step === 'show' ? `${s.show.paper}:${framesOf(shown(s))[s.show.frame] === 'answer'}` : ''].join('|') : ''; };
// En rad till loggen, byggd ur storbildens vy: det som har visats för alla, och inget annat.
export function logEntry(g) {
  return {
    step: g.step, round: g.round + 1, rounds: g.rounds, drawers: g.links, scores: g.scores,
    ...(g.step === 'draw' ? { drawer: g.link + 1, papers: g.papers.length } : {}),
    ...(g.splat ? { blots: Object.fromEntries(Object.entries(g.splat).map(([id, x]) => [id, blotById(x.blot)?.name])) } : {}),
    ...(g.show?.kind === 'answer' ? { team: g.show.team, picture: g.show.picture, answers: g.show.answers, right: g.show.right, hearts: g.show.sheets.map((x) => x.hearts) } : {}),
    ...(g.step === 'score' ? { points: g.points, favs: g.favs.map((f) => f.team) } : {}),
    ...(g.step === 'end' ? { standings: g.standings } : {}),
  };
}
