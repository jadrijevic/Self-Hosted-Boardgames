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
import { BLOTS, QUIPS, TEASES, blotById, line } from '../../public/kludd-repliker.js';
import { ballots, draw as lottery, elected, hurryLast, online, phones, pick, ranking, remember, seatedIn, shuffle, skipGone, voices, vote } from '../kit.js';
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
export const GUESS_MS = 54_000;
export const GUESS_MORE_MS = 12_000; // varje runda har en sak till att svara på, och en mobil till att lämna över
export const GUESS_LEAST_MS = 25_000; // så länge har det sista laget alltid på sig
export const HELP_MS = 15_000; // så länge före slutet får hela laget svara på det som är kvar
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
export const guessMs = (round) => GUESS_MS + round * GUESS_MORE_MS;

export function start(room, now = Date.now()) {
  const ids = teamIds(room);
  if (ids.length < meta.teams[0] || ids.length > meta.teams[1]) return 'Kludd spelas med 2–6 lag';
  room.kludd = {
    v: 3,
    round: 0,
    link: 0, // tecknaren i ordningen, från 0
    links: Math.min(DRAWERS.max, Math.max(DRAWERS.min, room.settings?.drawers ?? DRAWERS.start)),
    papers: [],
    blots: {}, // laget som ger -> { to, offer, pick }
    tease: null, // vad de som väntar utan mobil gör medan den här tecknaren ritar
    given: {}, // laget som har fått -> plumparna hittills, så att ingen kommer tillbaka
    show: { paper: 0, frame: 0 },
    points: {}, // rundans poäng
    favs: [], // rundans tavlor: { paper, i, team }
    scores: Object.fromEntries(ids.map((id) => [id, 0])),
    stats: Object.fromEntries(ids.map((id) => [id, { right: 0, lost: 0, hearts: 0 }])),
    wall: [], // kedjorna till galleriet, en per lag och runda
    love: {}, // hjärtana till var och en i sällskapet
    turns: {}, // hur många gånger var och en i sällskapet har ritat, så att alla får prova
    asked: {}, // och hur många frågor var och en har fått, eller mobilen om ingen har sagt vem den är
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
    return { ...x, picture, options, answers: {}, asks: null, by: {}, drawings: [], drawing: null, blot: null, seen: [], eyes: [], told: { people: [], phones: [] }, holder: null, state: 'wait', ends: null };
  });
  Object.assign(s, { link: 0, blots: {}, points: Object.fromEntries(ids.map((id) => [id, 0])), favs: [] });
  enter(s, 'card', now, CARD_MS);
}

function beginLink(room, link, now, rng) {
  const s = room.kludd;
  s.link = link;
  s.tease = lottery(room, 'kludd-tease', TEASES, 1, rng)[0].id;
  remember(room, 'kludd-tease', s.tease);
  for (const p of s.papers) {
    Object.assign(p, { state: 'wait', holder: null, drawing: null, ends: now + (phones(room, p.team).length ? OPEN_MS : LEND_MS) });
    if (link !== 1) p.blot = null;
  }
  enter(s, 'draw', now);
}

// Finns det någon i ett lag som inte har något att titta på medan de andra ritar? Då har laget bara en mobil, eller så
// delar flera på en.
const idle = (room) => teamIds(room).some((id) => {
  const devs = phones(room, id);
  return devs.length < 2 || devs.some((d) => seatedIn(room, id).filter((p) => p.dev === d.id).length > 1);
});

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
  if (!last(p)) (by ? p.told.people : p.told.phones).push(by ?? who); // den såg den riktiga bilden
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
  else if (s.link < s.links - 1) beginLink(room, s.link + 1, now, rng);
  else if (drawn(s).length) beginGuess(room, now, rng);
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
// Bara prata kräver två för varje bild som är i gång: en som berättar och en som ritar. Räcker laget inte till det får
// det aldrig den plumpen. Vet spelet inte hur många de är räknar det med två, som är det minsta ett lag kan vara.
const pairs = (room, team) => Math.floor(Math.max(2, seatedIn(room, team).length, phones(room, team).length) / 2);
function beginBlots(room, now, rng) {
  const s = room.kludd;
  const ids = teamIds(room);
  const step = 1 + (s.round % (ids.length - 1));
  s.blots = Object.fromEntries(ids.map((id, i) => {
    const to = ids[(i + step) % ids.length];
    const left = shuffle(BLOTS.filter((b) => !(s.given[to] ?? []).includes(b.id) && (b.id !== 'voice' || pairs(room, to) >= ofTeam(s, to).length)), rng);
    // Alltid minst en som görs med kroppen och en som mobilen sköter.
    const two = [left.find((b) => b.body), left.find((b) => !b.body)].filter(Boolean);
    const offer = shuffle([...two, ...left.filter((b) => !two.includes(b))].slice(0, 3), rng);
    return [id, { to, offer: offer.map((b) => b.id), votes: {}, pick: null }];
  }));
  enter(s, 'blot', now, BLOT_MS);
}
function closeBlots(room, now, rng) {
  const s = room.kludd;
  for (const b of Object.values(s.blots)) {
    b.pick ??= elected(b.votes ?? {}, voices(room)) ?? pick(b.offer, rng); // den som inte hann välja får en lottad
    (s.given[b.to] ??= []).push(b.pick);
    for (const p of ofTeam(s, b.to)) p.blot = b.pick;
  }
  enter(s, 'splat', now, SPLAT_MS + (room.teams.length > 3 ? 2_000 : 0));
}

// ---------------- svaret ----------------
// Varje fråga går till en person i laget, så att alla får svara och ingen hinner före. Den som har fått minst frågor i
// kväll står på tur, och före den som ritade i rundan kommer den som inte gjorde det. Den som såg den riktiga bilden
// står över. En mobil där ingen har sagt vem den är räknas som en person.
function beginGuess(room, now, rng) {
  const s = room.kludd;
  for (const team of teamIds(room)) {
    const own = drawn(s).filter((p) => p.team === team);
    const folk = seatedIn(room, team);
    const all = shuffle([
      ...folk.map((x) => ({ person: x.id, dev: null })),
      ...phones(room, team).filter((d) => !folk.some((x) => x.dev === d.id)).map((d) => ({ person: null, dev: d.id })),
    ], rng);
    const id = (x) => x.person ?? x.dev;
    const drew = (x) => own.some((p) => p.eyes.includes(x.person) || p.seen.includes(x.dev));
    for (const p of own) {
      const free = all.filter((x) => !p.told.people.includes(x.person) && !p.told.phones.includes(x.dev));
      p.asks = {};
      for (const c of cats(s)) {
        const next = (free.length ? free : all).toSorted((a, b) => (s.asked[id(a)] ?? 0) - (s.asked[id(b)] ?? 0) || drew(a) - drew(b))[0];
        if (!next) continue; // ingen är där. Värden svarar åt laget
        p.asks[c] = next;
        s.asked[id(next)] = (s.asked[id(next)] ?? 0) + 1;
      }
    }
  }
  s.open = false;
  enter(s, 'guess', now, guessMs(s.round));
}
// Den som såg bilden håller tyst, så länge det finns en annan mobil i laget som kan svara.
const knows = (room, p, dev) => {
  const here = seatedIn(room, p.team).filter((x) => x.dev === dev);
  return here.length ? here.every((x) => p.told.people.includes(x.id)) : p.told.phones.includes(dev);
};
const quiet = (room, p, dev) => knows(room, p, dev) && phones(room, p.team).some((d) => d.id !== dev && !knows(room, p, d.id));
// Mobilen som frågan hör till: den där personen sitter just nu. Ingen, om den inte är med eller om den ska hålla tyst.
function askedDev(room, p, c) {
  const a = p.asks?.[c];
  const dev = a?.person ? room.people?.find((x) => x.id === a.person && x.team === p.team)?.dev : a?.dev;
  return dev && phones(room, p.team).some((d) => d.id === dev) && !quiet(room, p, dev) ? dev : null;
}
// Vem får svara? Den som fick frågan. Finns den inte svarar vem som helst i laget, och på slutet får alla hjälpa till med
// det som ingen har svarat på. En ensam mobil går runt i laget och svarar på allt.
function mayAnswer(room, p, c, who) {
  if (who === HOST || phones(room, p.team).length < 2) return true;
  if (quiet(room, p, who)) return false;
  const dev = askedDev(room, p, c);
  return !dev || dev === who || Boolean(room.kludd.open && !p.answers[c]);
}
const complete = (s, p) => cats(s).every((c) => p.answers[c]);
function answer(room, team, who, msg, now) {
  const s = room.kludd;
  if (s.step !== 'guess') return 'det är inte dags att svara';
  const p = s.papers.find((x) => x.id === msg.paper);
  if (!p || p.team !== team || !last(p)) return 'det är inte er bild';
  if (typeof msg.cat !== 'string' || !cats(s).includes(msg.cat)) return 'okänd fråga';
  if (!p.options[msg.cat].includes(msg.id)) return 'okänt svar';
  if (!mayAnswer(room, p, msg.cat, who)) return 'den frågan har någon annan i laget';
  p.answers[msg.cat] = msg.id;
  // Vem som svarade: den som fick frågan, eller den som sitter vid mobilen om det var någon som hjälpte till.
  const here = phones(room, team).length > 1 && askedDev(room, p, msg.cat) !== who ? seatedIn(room, team).filter((x) => x.dev === who) : null;
  p.by[msg.cat] = here ? (here.length === 1 ? here[0].id : null) : p.asks?.[msg.cat]?.person ?? null;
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
    case 'card': beginLink(room, 0, now, rng); return null;
    case 'draw': // värden bryter: det som är ritat gäller
      for (const p of s.papers.filter((x) => x.state !== 'done')) put(room, p, now, rng);
      return null;
    case 'blot': closeBlots(room, now, rng); return null;
    case 'splat': beginLink(room, 1, now, rng); return null;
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

// Medan bilderna är hemliga kan en mobil inte byta till ett annat lag och se dess bild. Publiken har sett dem växa fram
// och får inte heller sätta sig i ett lag. En mobil som är ny har inte sett något.
export function seatLocked(room, dev) {
  return ['draw', 'blot', 'guess'].includes(room.kludd?.step) && dev?.role ? 'medan lagen ritar går det inte att byta lag' : null;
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
      b.pick = who === HOST ? msg.id : vote(room, team, b.votes, who, msg.id, now);
      if (Object.values(s.blots).every((x) => x.pick)) closeBlots(room, now, rng);
      return null;
    }
    case 'answer': return team ? answer(room, team, who, msg, now) : 'bara ett lag kan svara';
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
  if (s.step === 'guess') {
    // Är bara ett lag kvar går klockan fortare. På slutet får alla i laget svara på det som ingen har svarat på.
    const hurried = hurryLast(room, s, ready, now, { least: s.at + GUESS_LEAST_MS });
    const opens = !s.open && s.endsAt - now <= HELP_MS;
    if (opens) s.open = true;
    if (hurried || (opens && now < s.endsAt)) return true;
  }
  if (s.endsAt == null || now < s.endsAt) return false;
  advance(room, now, rng);
  return true;
}

// ---------------- vyn ----------------
// Bilden är hemlig för alla utom den som håller i den. Teckningarna är hemliga för laget som ritar dem och för
// surfplattan, tills laget ska säga vad det ser. Motståndarna och publiken får smygtitta under tiden. Sedan visas resten
// av kedjan steg för steg. Lagets svar syns för laget självt tills dess.
const sheet = (d) => (d ? { strokes: d.strokes, blot: d.blot } : null);
// Teckningen för den som smygtittar: samma drag med glesare punkter, eftersom den ritas liten och skickas ofta.
const PEEK_STEP = 24;
const thinned = new WeakMap(); // ett drag ändras aldrig när det är ritat
function thin(x) {
  if (!thinned.has(x)) {
    const p = x.p.slice(0, 2);
    for (let i = 2; i < x.p.length; i += 2) if (i === x.p.length - 2 || Math.hypot(x.p[i] - p.at(-2), x.p[i + 1] - p.at(-1)) >= PEEK_STEP) p.push(x.p[i], x.p[i + 1]);
    thinned.set(x, { c: x.c, p });
  }
  return thinned.get(x);
}
const peek = (p) => { const d = p.state === 'draw' ? p.drawing : last(p); return d ? { strokes: d.strokes.map(thin), blot: d.blot } : null; };
export function view(room, ctx) {
  const s = room.kludd;
  if (!s) return null;
  const own = ctx.device?.role === 'team' ? ctx.device.team : null;
  const who = ctx.isAdmin ? HOST : ctx.device?.id ?? null;
  const out = { step: s.step, at: s.at, endsAt: s.endsAt, round: s.round, rounds: ROUNDS, link: s.link, links: s.links, scores: { ...s.scores } };
  if (s.step === 'intro') return out;
  if (s.step === 'end') return { ...out, standings: s.standings, awards: s.awards, wall: s.wall, star: s.star };
  out.cats = cats(s);
  if (own) out.many = phones(room, own).length > 1; // laget har flera mobiler och röstar
  if (s.step === 'card') out.each = s.papers.length / room.teams.length; // så många i varje lag ritar samtidigt
  if (s.step === 'draw') {
    if (s.tease && idle(room)) out.tease = s.tease;
    const mine = who ? s.papers.find((p) => p.holder === who && ['look', 'draw'].includes(p.state)) : null;
    // Den som inte ritar smygtittar på de andra lagens teckningar. Det egna lagets syns aldrig.
    const peeks = !mine && !ctx.isAdmin && !ctx.stage && ['team', 'audience'].includes(ctx.device?.role);
    out.papers = s.papers.map((p) => ({
      id: p.id, team: p.team, state: p.state, ends: p.ends, blot: p.blot, strokes: p.drawing?.strokes.length ?? 0, by: p.drawing?.by ?? null,
      ...(peeks && p.team !== own ? { sheet: peek(p) } : {}),
    }));
    if (mine) {
      out.mine = { id: mine.id, team: mine.team, state: mine.state, ends: mine.ends, blot: mine.blot, strokes: mine.drawing.strokes };
      if (mine.state === 'look') out.mine.look = sheet(last(mine)) ?? { picture: mine.picture };
    }
    const free = own ? ofTeam(s, own).filter((p) => p.state === 'wait') : [];
    out.free = free.length ? { ends: Math.min(...free.map((p) => p.ends)), blot: free[0].blot, seen: free.every((p) => p.seen.includes(who)), eyes: seatedIn(room, own).filter((x) => free.every((p) => p.eyes.includes(x.id))).map((x) => x.id), turns: Object.fromEntries(seatedIn(room, own).map((x) => [x.id, s.turns[x.id] ?? 0])), busy: ofTeam(s, own).map((p) => p.drawing?.by).filter(Boolean) } : null;
  }
  if (s.step === 'blot') {
    out.blots = Object.fromEntries(Object.entries(s.blots).map(([id, b]) => [id, { to: b.to, done: Boolean(b.pick), ...(id === own || (ctx.isAdmin && !ctx.stage) ? { offer: b.offer, pick: b.pick, votes: ballots(room, id, b.votes, who) } : {}) }]));
  }
  if (s.step === 'splat') out.splat = Object.fromEntries(Object.entries(s.blots).map(([id, b]) => [b.to, { from: id, blot: b.pick }]));
  if (s.step === 'guess') {
    out.open = Boolean(s.open);
    const ask = (p, c) => { const a = p.asks?.[c]; const dev = askedDev(room, p, c); return { person: a?.person ?? null, may: mayAnswer(room, p, c, who), help: phones(room, p.team).length > 1 && Boolean(dev) && dev !== who }; };
    out.papers = drawn(s).map((p) => ({
      id: p.id, team: p.team, sheet: sheet(last(p)), done: cats(s).filter((c) => p.answers[c]).length,
      left: [...new Set(cats(s).filter((c) => !p.answers[c]).map((c) => p.asks?.[c]?.person).filter(Boolean))], // de som inte har svarat än
      ...(p.team === own || (ctx.isAdmin && !ctx.stage) ? { options: p.options, answers: { ...p.answers }, asks: Object.fromEntries(cats(s).map((c) => [c, ask(p, c)])), told: p.told.people, quiet: Boolean(own) && quiet(room, p, who) } : {}),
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
      // Den som svarade rätt får sitt ansikte vid svaret. Vem som svarade fel sägs inte.
      ...(kind === 'answer' ? { answers: { ...p.answers }, right: right(s, p), by: Object.fromEntries(cats(s).filter((c) => p.by?.[c] && p.answers[c] === p.picture[c]).map((c) => [c, p.by[c]])) } : {}),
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
