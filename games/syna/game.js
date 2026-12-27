// Spelmotorn för Syna: en öppen auktion om vem som klarar mest. Ren logik utan nätverk.
// Reglerna står i REGLER.md.
//
// Ett nummer går genom stegen
//   choose -> lot -> auction -> sold -> (vote) -> ready -> countdown -> (look) -> play -> verdict
// och efter sista numret kommer end. vote finns bara med tre lag eller fler, och look bara i Kims lek.

import { TASKS, KIMS, taskById, phrase } from './tasks.js';
import { ballots, draw, elected, holder, phones, pick, ranking, remember, seatedIn, shuffle, voices, vote } from '../kit.js';
import { ljus } from '../ljus.js';
import { line } from '../../public/syna-repliker.js';

export const meta = {
  icon: '🔨', name: 'Syna', tagline: 'Höj eller syna!',
  about: 'En auktion på vad ni klarar: flest grodhopp, längst utan att skratta. De andra höjer, eller synar er. 10–15 minuter.', facts: ['Våga', '10–15 minuter', 'Från fyra personer'],
  teams: [2, 6],
};

export const INTRO_MS = 25_000; // går vidare av sig självt, eller med ett tryck
export const CHOOSE_MS = 15_000; // laget som står på tur väljer ett av tre kort
export const LOT_MS = 6_000; // ridån går upp och frågan läses
export const FIRST_MS = 16_000; // så länge väntar klubban på det första budet
export const BID_MS = 8_000; // och så länge på nästa: första, andra, tredje
export const SOLD_MS = 4_000;
export const VOTE_MS = 9_000;
export const COUNTDOWN_MS = 3_600;
export const LOOK_MS = 8_000;
export const VERDICT_MS = 12_000;
export const LATE_MS = 700; // ett tryck i sista sekunden hinner fram över nätet
export const STARS = 4; // så många ansikten får plats i strålkastaren
export const SKIPS = 3; // så många ord får den på scenen hoppa över
export const THROWS = 6; // så många rosor och tomater kastar varje mobil efter ett nummer
export const POINTS = { made: 3, caller: 3, right: 1 }; // klarat bud, den som synade ett missat bud, rätt svar i salongen
// Antal nummer, och hur många gånger mer det sista ger. Med två lag gör ett udda antal och tre gånger pengarna
// att kvällen nästan alltid är öppen inför sista numret och aldrig slutar lika. Se tools/storm/balance.js.
export const PROGRAM = { 2: [5, 3], 3: [6, 2], 4: [6, 2], 5: [7, 2], 6: [8, 2] };
const KINDS = ['body', 'voice', 'mind'];
const KIMS_N = 12;

const enter = (s, step, now, ms = null) => { s.step = step; s.at = now; s.endsAt = ms == null ? null : now + ms; };
const teamIds = (room) => room.teams.map((t) => t.id);
const seated = (room, team) => Object.values(room.devices).some((d) => d.role === 'team' && d.team === team);
// Mobilen som räknar åt laget som dömer. Fanns den kvar i laget, annars är jobbet ledigt igen.
const counting = (room) => {
  const s = room.syna;
  return (s.counter && Object.values(room.devices).find((d) => d.id === s.counter && d.role === 'team' && d.team === s.judge)) || null;
};
// Lagen som varken står på scenen eller synade. De får säga om det går vägen.
const crowd = (room) => teamIds(room).filter((id) => id !== room.syna.bid?.team && id !== room.syna.caller);

// Nästa bud som går att lägga, och hoppet förbi det. null när budet inte går att höja.
export function raises(s) {
  const [start, step, max] = taskById(s.task).bid;
  const next = s.bid ? s.bid.value + step : start;
  return [next, next + 2 * step].map((v) => (v <= max ? v : null));
}

export function start(room, now = Date.now()) {
  const ids = teamIds(room);
  if (ids.length < 2 || ids.length > 6) return 'Syna spelas med 2–6 lag';
  const [lots, finale] = PROGRAM[ids.length];
  const lage = room.settings?.lage ?? 'blandat';
  room.syna = {
    v: 4, // ett nytt nummer när det sparade läget ändrar form. Se normalize i server/room.js
    lot: -1,
    lots,
    finale,
    lage,
    // De yngstas nummer: det andra, det fjärde och, när det är många nummer, det sjätte. Aldrig det sista, som ger mer.
    youngLots: lage === 'vuxen' ? [] : [1, 3, 5].filter((n) => n < lots - 1),
    scores: Object.fromEntries(ids.map((id) => [id, 0])),
    chosen: Object.fromEntries(ids.map((id) => [id, 0])), // hur många gånger laget har fått välja
    history: [],
    bids: [],
    stars: [],
  };
  enter(room.syna, 'intro', now, INTRO_MS);
  room.phase = 'game';
  return null;
}

// Nästa nummer: tre kort, ett av varje sort. Lagen turas om att välja: den som har fått välja minst står på tur, och vid
// lika den med minst poäng. Det sista numret är undantaget, för det väljer laget som ligger under. again är laget som
// redan har fått ordet, när värden byter nummer.
function deal(room, now, rng, again = null) {
  const s = room.syna;
  s.lot += 1;
  if (s.lot >= s.lots) return finish(room, now);
  const young = s.youngLots.includes(s.lot);
  const fits = (t) => (young ? t.young : s.lage === 'barn' ? t.young || t.kids : true);
  const cards = KINDS.flatMap((kind) => draw(room, 'syna', TASKS.filter((t) => t.kind === kind && fits(t)), 1, rng)).map((t) => t.id);
  const least = (ids, of) => { const low = Math.min(...ids.map((id) => of[id] ?? 0)); return ids.filter((id) => (of[id] ?? 0) === low); };
  const [first, then] = s.lot === s.lots - 1 ? [s.scores, s.chosen] : [s.chosen, s.scores];
  const chooser = again ?? pick(least(least(teamIds(room), first), then), rng);
  if (!again) s.chosen[chooser] = (s.chosen[chooser] ?? 0) + 1;
  Object.assign(s, {
    cards: shuffle(cards, rng), chooser, picks: {}, task: null, topic: null, // picks: hur lagets mobiler har röstat om kortet
    bid: null, bids: [], caller: null, votes: {},
    judge: null, counter: null, actor: null, // laget som räknar, mobilen i det som gör det, och mobilen som är med på scenen
    stars: [], // de i sällskapet som går upp på scenen
    count: 0, words: null, w: 0, guessed: [], skips: SKIPS, items: null, found: [],
    made: null, points: null, record: false, thrown: [], // det som har kastats på scenen: { dev, team, what }
  });
  enter(s, 'choose', now, CHOOSE_MS);
}

function choose(room, id, now, rng) {
  const s = room.syna;
  const task = taskById(id);
  s.task = id;
  remember(room, 'syna', id);
  if (task.topics) {
    s.topic = draw(room, `syna:${id}`, task.topics, 1, rng, String)[0];
    remember(room, `syna:${id}`, s.topic);
  }
  if (task.mode === 'words') s.words = draw(room, `syna:${id}`, task.words, Math.min(40, task.words.length), rng, String);
  if (task.mode === 'memory') s.items = shuffle(KIMS.map((_, i) => i), rng).slice(0, KIMS_N);
  enter(s, 'lot', now, LOT_MS);
}

// Budet står. Laget som synade räknar, annars nästa lag i ordningen som har en mobil.
function sell(room, now) {
  const s = room.syna;
  const ids = teamIds(room);
  const from = ids.indexOf(s.bid.team);
  const others = [...ids.slice(from + 1), ...ids.slice(0, from)];
  s.judge = [s.caller, ...others].find((id) => id && seated(room, id)) ?? null;
  enter(s, 'sold', now, SOLD_MS);
}

const perform = (s, now) => enter(s, 'play', now, (taskById(s.task).mode === 'hold' ? s.bid.value : taskById(s.task).seconds) * 1000);

export const recordKey = (s) => `syna:${s.task}${s.youngLots.includes(s.lot) ? ':young' : ''}`;

const weight = (s) => (s.lot === s.lots - 1 ? s.finale : 1);

// Domen. Poängen läggs till ställningen först när numret är slut, så att domen går att ändra.
function decide(room, now, made) {
  const s = room.syna;
  const x = weight(s);
  s.made = made;
  s.points = {};
  if (made) s.points[s.bid.team] = POINTS.made * x;
  else if (s.caller) s.points[s.caller] = POINTS.caller * x;
  for (const [id, yes] of Object.entries(s.votes)) if (yes === made) s.points[id] = (s.points[id] ?? 0) + POINTS.right * x;
  s.record = made && s.bid.value > (room.records[recordKey(s)]?.value ?? 0);
  if (s.step !== 'verdict') enter(s, 'verdict', now, VERDICT_MS);
}

function close(room, now, rng) {
  const s = room.syna;
  for (const [id, p] of Object.entries(s.points)) s.scores[id] = (s.scores[id] ?? 0) + p;
  if (s.record) room.records[recordKey(s)] = { value: s.bid.value, team: room.teams.find((t) => t.id === s.bid.team)?.name ?? '', date: new Date(now).toISOString().slice(0, 10) };
  // Orden som har varit framme kommer inte tillbaka förrän de andra har varit det.
  if (s.words) for (let i = 0; i <= Math.min(s.guessed.length, s.words.length - 1); i++) remember(room, `syna:${s.task}`, String(s.words[i]));
  s.history.push({ task: s.task, team: s.bid.team, value: s.bid.value, made: s.made, caller: s.caller, bids: s.bids.map((b) => b.team), votes: { ...s.votes }, stars: [...s.stars] });
  deal(room, now, rng);
}

// Alla lag får en utmärkelse för något de var bäst på. Ingen pekas ut som sämst.
const AWARDS = [
  ['Modigast på scenen', (h, id) => h.filter((x) => x.team === id && x.made).length],
  ['Skarpast i salongen', (h, id) => h.filter((x) => x.caller === id && !x.made).length],
  ['Kunde inte sluta bjuda', (h, id) => h.reduce((n, x) => n + x.bids.filter((b) => b === id).length, 0)],
  ['Störst scenvana', (h, id) => h.filter((x) => x.team === id).length],
  ['Känner de andra bäst', (h, id) => h.filter((x) => x.votes[id] === x.made).length],
];
function finish(room, now) {
  const s = room.syna;
  s.standings = ranking(room, s.scores);
  s.awards = {};
  const left = new Set(teamIds(room));
  for (const [title, stat] of AWARDS) {
    const best = [...left].map((id) => [stat(s.history, id), id]).sort((a, b) => b[0] - a[0])[0];
    if (best && best[0] > 0) { s.awards[best[1]] = title; left.delete(best[1]); }
  }
  for (const id of left) s.awards[id] = 'Publikens favoriter';
  // Kvällens stjärna: den som klarade flest nummer, och vid lika den som var uppe oftast.
  const up = (id) => s.history.filter((h) => h.stars?.includes(id));
  s.star = (room.people ?? []).map((x) => ({ id: x.id, made: up(x.id).filter((h) => h.made).length, up: up(x.id).length })).filter((x) => x.made).sort((a, b) => b.made - a.made || b.up - a.up)[0] ?? null;
  enter(s, 'end', now);
}

// Rösterna om kortet, från de mobiler som är kvar i laget.
const picks = (room) => Object.fromEntries(Object.entries(room.syna.picks).filter(([dev]) => phones(room, room.syna.chooser).some((d) => d.id === dev)));
// En ros eller en tomat från en mobil. De ger inga poäng. I de yngstas nummer finns det bara rosor.
function toss(room, dev, what, now) {
  const s = room.syna;
  if (s.step !== 'verdict') return 'det finns inget att kasta på nu';
  if (!dev?.role) return 'bara den som är med kan kasta';
  if (!['rose', 'tomato'].includes(what)) return 'det där går inte att kasta';
  if (what === 'tomato' && s.youngLots.includes(s.lot)) return 'de yngsta får bara rosor';
  if (s.thrown.filter((x) => x.dev === dev.id).length >= THROWS) return 'du har inget kvar att kasta';
  s.thrown.push({ dev: dev.id, team: dev.role === 'team' ? dev.team : null, what });
  s.endsAt = Math.max(s.endsAt, Math.min(now + 3_000, s.at + VERDICT_MS + 8_000)); // ridån väntar tills de har kastat klart
  return null;
}

// Går vidare från steget som står, som om tiden var ute.
function advance(room, now, rng) {
  const s = room.syna;
  switch (s.step) {
    case 'intro': deal(room, now, rng); return null;
    case 'choose': choose(room, elected(picks(room), voices(room)) ?? pick(s.cards, rng), now, rng); return null;
    case 'lot': enter(s, 'auction', now, FIRST_MS); return null;
    case 'auction':
      if (s.bid) sell(room, now);
      else {
        // Ingen vågade börja: klubban pekar på ett lag, och det får det lägsta budet.
        s.bid = { team: pick(teamIds(room), rng), value: raises(s)[0], at: now, forced: true };
        s.bids.push({ team: s.bid.team, value: s.bid.value });
        s.endsAt = now + BID_MS;
      }
      return null;
    case 'sold':
      if (crowd(room).some((id) => seated(room, id)) && room.teams.length > 2) enter(s, 'vote', now, VOTE_MS); else enter(s, 'ready', now);
      return null;
    case 'vote': enter(s, 'ready', now); return null;
    case 'ready': enter(s, 'countdown', now, COUNTDOWN_MS); return null;
    case 'countdown': if (s.items) enter(s, 'look', now, LOOK_MS); else perform(s, now); return null;
    case 'look': perform(s, now); return null;
    case 'play': decide(room, now, taskById(s.task).mode === 'hold' ? true : s.count >= s.bid.value); return null;
    case 'verdict': close(room, now, rng); return null;
    default: return 'spelet är slut';
  }
}

export function apply(room, ctx, msg, now = Date.now(), rng = Math.random) {
  const s = room.syna;
  if (!s) return 'inget spel pågår';
  const own = ctx.device?.role === 'team' ? ctx.device.team : null;
  // Värden får göra allt åt ett lag utan mobil, och säger då vilket.
  const team = ctx.isAdmin && msg.team !== undefined ? (teamIds(room).includes(msg.team) ? msg.team : null) : own;
  const task = s.task ? taskById(s.task) : null;
  const judges = ctx.isAdmin || (own && own === s.judge);
  switch (msg.t) {
    case 'next':
      return ctx.isAdmin ? advance(room, now, rng) : 'bara värden får gå vidare';
    // Ett tryck på surfplattan. Det får bara det som vem som helst i rummet får göra.
    case 'lok':
      if (!ctx.isAdmin) return 'bara storbilden har den knappen';
      // Har laget en mobil väljer det där. Annars kan vem som helst runt bordet välja åt det.
      if (s.step === 'choose' && s.cards.includes(msg.id)) { if (phones(room, s.chooser).length) return 'laget väljer i sin mobil'; choose(room, msg.id, now, rng); return null; }
      if (s.step === 'verdict' && msg.id === 'flip') { decide(room, now, !s.made); return null; }
      if (msg.id != null) return 'det går inte nu';
      if (s.step === 'ready' && task.mode === 'words' && seated(room, s.bid.team)) return 'den som ska upp på scenen startar i sin mobil';
      return ['intro', 'ready', 'verdict'].includes(s.step) ? advance(room, now, rng) : 'det går inte nu';
    case 'card': {
      if (s.step !== 'choose') return 'det går inte att välja nu';
      if (team !== s.chooser && !ctx.isAdmin) return 'ett annat lag väljer';
      if (!s.cards.includes(msg.id)) return 'okänt kort';
      const id = ctx.isAdmin ? msg.id : vote(room, team, s.picks, ctx.device.id, msg.id, now);
      if (id) choose(room, id, now, rng);
      return null;
    }
    case 'throw': return toss(room, ctx.device, msg.what, now);
    case 'raise': {
      if (s.step !== 'auction') return 'auktionen är inte öppen';
      if (!team) return 'okänt lag';
      if (s.bid?.team === team) return 'ni har redan budet';
      const open = raises(s);
      if (!open[0]) return 'budet går inte att höja';
      if (!Number.isInteger(msg.value) || msg.value < open[0]) return 'någon hann före';
      if (!open.includes(msg.value)) return 'ogiltigt bud';
      s.bid = { team, value: msg.value, at: now };
      s.bids.push({ team, value: msg.value });
      s.endsAt = now + BID_MS;
      return null;
    }
    case 'call':
      if (s.step !== 'auction' || !s.bid) return 'det finns inget bud att syna';
      if (!team) return 'okänt lag';
      if (s.bid.team === team) return 'ni kan inte syna er själva';
      if (msg.value !== s.bid.value) return 'budet hann höjas';
      s.caller = team;
      sell(room, now);
      return null;
    case 'believe':
      if (s.step !== 'vote') return 'det går inte att svara nu';
      if (!team || !crowd(room).includes(team)) return 'ert lag svarar inte den här gången';
      if (typeof msg.yes !== 'boolean') return 'svara ja eller nej';
      s.votes[team] = msg.yes;
      if (crowd(room).every((id) => typeof s.votes[id] === 'boolean' || !seated(room, id))) enter(s, 'ready', now);
      return null;
    case 'go':
      if (s.step !== 'ready') return 'det går inte att börja nu';
      if (team !== s.bid.team && !ctx.isAdmin) return 'laget på scenen börjar';
      s.actor = own === s.bid.team ? ctx.device.id : null;
      return advance(room, now, rng);
    // Laget säger vilka som går upp på scenen, så att surfplattan kan visa dem. Ett tryck till tar bort dem igen.
    case 'star': {
      if (s.step !== 'ready') return 'det går inte att välja nu';
      if (team !== s.bid.team) return 'laget på scenen väljer själv';
      if (!seatedIn(room, team).some((p) => p.id === msg.id)) return 'välj någon i laget';
      if (s.stars.includes(msg.id)) s.stars = s.stars.filter((id) => id !== msg.id);
      else if (s.stars.length >= STARS) return `högst ${STARS} kan stå i strålkastaren`;
      else s.stars = [...s.stars, msg.id];
      return null;
    }
    // En i laget som dömer räknar, så att två mobiler inte räknar samma hopp. Vem som helst i laget kan ta över.
    case 'judge':
      if (!['ready', 'countdown', 'play'].includes(s.step) || task.mode !== 'count') return 'det finns inget att räkna';
      if (!own || own !== s.judge) return 'ett annat lag räknar';
      s.counter = ctx.device.id;
      return null;
    // Den som räknar trycker en gång för varje. Har ingen tagit jobbet får den det som trycker först.
    case 'count':
      if (s.step !== 'play' || task.mode !== 'count') return 'det finns inget att räkna';
      if (!judges) return 'ett annat lag räknar';
      if (msg.d !== 1 && msg.d !== -1) return 'ogiltigt steg';
      if (!ctx.isAdmin) {
        const by = counting(room);
        if (by && by.id !== ctx.device.id) return 'någon annan i laget räknar';
        s.counter = ctx.device.id;
      }
      s.count = Math.max(0, s.count + msg.d);
      if (s.count >= s.bid.value) decide(room, now, true);
      return null;
    // Sakerna i Kims lek bockas av en för en. Mobilen säger om saken ska vara med eller inte: då blir det rätt också
    // när två i laget trycker på samma sak.
    case 'check':
      if (s.step !== 'play' || task.mode !== 'memory') return 'det finns inget att bocka av';
      if (!judges) return 'ett annat lag bockar av';
      if (!Number.isInteger(msg.i) || msg.i < 0 || msg.i >= s.items.length) return 'okänd sak';
      if (typeof msg.on !== 'boolean') return 'med eller inte?';
      s.found = [...s.found.filter((i) => i !== msg.i), ...(msg.on ? [msg.i] : [])];
      s.count = s.found.length;
      if (s.count >= s.bid.value) decide(room, now, true);
      return null;
    case 'broke':
      if (s.step !== 'play' || task.mode !== 'hold') return 'det finns inget att bryta';
      if (!judges) return 'ett annat lag dömer';
      decide(room, now, false);
      return null;
    // Orden: den på scenen trycker när laget har gissat rätt, eller hoppar över.
    case 'correct': case 'skip':
      if (s.step !== 'play' || task.mode !== 'words') return 'det finns inga ord nu';
      if (!ctx.isAdmin && !acting(s, ctx.device)) return 'bara den på scenen trycker';
      if (msg.w !== s.w) return 'ordet är redan bytt';
      if (msg.t === 'skip') {
        if (!s.skips) return 'ni har inga hopp kvar';
        s.skips -= 1;
      } else s.count += 1;
      s.guessed.push([s.w, msg.t === 'correct']);
      s.w = (s.w + 1) % s.words.length;
      if (s.count >= s.bid.value) decide(room, now, true);
      return null;
    // Värden sätter eller ändrar domen när rummet är oense med mobilen.
    case 'verdict':
      if (!ctx.isAdmin) return 'bara värden får ändra domen';
      if (!['play', 'verdict'].includes(s.step)) return 'det finns ingen dom att ändra';
      if (typeof msg.made !== 'boolean') return 'klarade de det eller inte?';
      decide(room, now, msg.made);
      return null;
    case 'redeal':
      if (!ctx.isAdmin) return 'bara värden får byta nummer';
      if (!['lot', 'auction'].includes(s.step) || s.bid) return 'numret går bara att byta före första budet';
      s.lot -= 1;
      deal(room, now, rng, s.chooser);
      return null;
    default:
      return 'okänt meddelande';
  }
}

// Mobilen som är med på scenen. Startade värden numret är det alla mobiler i laget.
const acting = (s, device) => device?.role === 'team' && device.team === s.bid?.team && (s.actor == null || device.id === s.actor);

// Klockan. I sista sekunden får ett tryck som är på väg hinna fram.
export function tick(room, now = Date.now(), rng = Math.random) {
  const s = room.syna;
  if (!s?.endsAt) return false;
  const late = s.step === 'play' && taskById(s.task).mode !== 'hold' ? LATE_MS : 0;
  if (now < s.endsAt + late) return false;
  advance(room, now, rng);
  return true;
}

export function view(room, ctx) {
  const s = room.syna;
  if (!s) return null;
  const own = ctx.device?.role === 'team' ? ctx.device.team : null;
  const out = {
    step: s.step, at: s.at, endsAt: s.endsAt, lot: s.lot, lots: s.lots, scores: { ...s.scores },
    young: s.youngLots.includes(s.lot), last: s.lot === s.lots - 1, stake: POINTS.made * weight(s),
  };
  if (s.step === 'intro') return out;
  if (s.step === 'end') return { ...out, standings: s.standings, awards: s.awards, star: s.star };
  Object.assign(out, {
    chooser: s.chooser, bid: s.bid, bids: s.bids, caller: s.caller, judge: s.judge, count: s.count, made: s.made, points: s.points, record: s.record, stars: s.stars,
  });
  if (s.step === 'choose') {
    out.cards = s.cards.map((id) => { const t = taskById(id); return { id, icon: t.icon, name: t.name, short: t.short }; });
    out.picks = ballots(room, s.chooser, s.picks, ctx.device?.id);
    if (own === s.chooser) out.many = phones(room, own).length > 1; // laget har flera mobiler och röstar
    return out;
  }
  const task = taskById(s.task);
  const fill = { young: out.young, topic: s.topic ?? '' };
  out.task = {
    id: task.id, icon: task.icon, name: task.name, kind: task.kind, mode: task.mode, seconds: task.seconds ?? null, unit: task.unit, bid: task.bid,
    ask: phrase(task.ask, fill), how: phrase(task.how, fill), broke: task.broke ?? null, props: task.props ?? null, sound: task.sound ?? null,
    topic: s.topic, topicLabel: task.topicLabel ?? null,
  };
  if (task.mode === 'count') {
    const by = counting(room);
    out.counter = by && { ...holder(room, by), mine: by.id === ctx.device?.id };
  }
  // Hur många gånger var och en har varit uppe, så att laget ser vems tur det är.
  if (s.step === 'ready') for (const h of s.history) for (const id of h.stars ?? []) (out.up ??= {})[id] = (out.up[id] ?? 0) + 1;
  const best = room.records[recordKey(s)];
  if (best) out.best = { value: best.value, team: best.team };
  if (s.step === 'auction') out.next = raises(s);
  if (s.step === 'verdict') {
    out.thrown = s.thrown.map((x) => [x.what, x.team]);
    if (ctx.device?.role) out.throws = THROWS - s.thrown.filter((x) => x.dev === ctx.device.id).length;
  }
  // Vad lagen tror är hemligt tills domen har fallit. Till dess syns bara vilka som har svarat.
  if (s.step === 'vote' || Object.keys(s.votes).length) {
    out.crowd = crowd(room);
    out.votes = Object.fromEntries(Object.entries(s.votes).map(([id, yes]) => [id, s.step === 'verdict' || id === own || ctx.isAdmin ? yes : 'hidden']));
  }
  if (task.mode === 'words') {
    // Orden ser bara den som är på scenen, och värden. Efter domen får alla se dem som var framme.
    out.skips = s.skips;
    out.w = s.w;
    out.acting = acting(s, ctx.device);
    if (s.step === 'play' && (ctx.isAdmin || out.acting)) out.word = wordOf(task, s.words[s.w]);
    if (s.step === 'verdict') out.guessed = s.guessed.map(([i, ok]) => ({ ...wordOf(task, s.words[i]), ok }));
  }
  if (s.items) {
    // Medan laget minns syns bara det som är avbockat, utom för den som dömer.
    const all = ['look', 'verdict'].includes(s.step) || (s.step === 'play' && (ctx.isAdmin || (own && own === s.judge)));
    out.found = s.found;
    if (all || s.step === 'play') out.items = s.items.map((k, i) => (all || s.found.includes(i) ? KIMS[k] : null));
  }
  return out;
}
function wordOf(task, w) {
  if (Array.isArray(w)) return { pic: w[0], text: w[1] };
  return task.id === 'baklanges' ? { text: [...w].reverse().join(''), hint: w } : { text: w };
}

// Lampor, ljusögonblick och rösten i husets högtalare.
const MOOD = { sold: 'mork', vote: 'mork', countdown: 'mork', look: 'scen', play: 'scen', end: 'end' };
export function effect(room) {
  const s = room.syna;
  if (!s) return null;
  const out = {};
  // Salongen blir mörkare för varje bud. På scenen är det ljust.
  const mode = s.step === 'auction' ? `bud${Math.min(5, s.bids.length)}` : s.step === 'verdict' && s.made ? 'end' : MOOD[s.step] ?? 'salong';
  const lights = ljus(room, mode);
  if (lights) {
    out.lights = lights;
    if (s.step === 'sold') out.cue = { key: `sold:${s.lot}`, name: s.caller ? 'syna' : 'klubba' };
    if (s.step === 'verdict') out.cue = { key: `verdict:${s.lot}:${s.made}`, name: s.made ? 'vinst' : 'miss' };
    if (s.step === 'end') out.cue = { key: 'end', name: 'vinst' };
  }
  const speaker = room.settings?.hogtalare;
  if (speaker && room.settings.konduktor !== false && s.step !== 'auction') {
    // Under själva auktionen tiger klubban i högtalaren: den har någon sekunds fördröjning, och buden går fortare än så.
    const l = line(view(room, { device: null, isAdmin: false }), room.teams);
    if (l?.text) out.say = { player: speaker, key: l.key, text: l.text };
  }
  return Object.keys(out).length ? out : null;
}

export const logKey = (room) => (room.syna ? [room.syna.lot, room.syna.step, room.syna.bids.length, room.syna.made].join('|') : '');
// En rad till loggen, byggd ur storbildens vy: det som har visats för alla, och inget annat.
export function logEntry(g) {
  return {
    step: g.step, lot: g.lot + 1, lots: g.lots, young: g.young, last: g.last, scores: g.scores,
    ...(g.task ? { task: g.task.id, taskName: g.task.name, topic: g.task.topic, mode: g.task.mode, unit: g.task.unit[1] } : {}),
    ...(g.bid ? { bid: { team: g.bid.team, value: g.bid.value }, bids: g.bids.length, caller: g.caller } : {}),
    ...(['play', 'verdict'].includes(g.step) ? { count: g.count, made: g.made, points: g.points, record: g.record } : {}),
    ...(g.step === 'end' ? { standings: g.standings } : {}),
  };
}
export { logSummary } from './log.js';
