// Grottan: alla i sällskapet kryper ner i samma grotta, var och en för sig, och bär hem ädelstenar till sitt lag.
// Efter varje fynd väljer var och en i hemlighet: djupare, eller hem med det man bär. Samma fara två gånger, och då
// rasar allt för dem som är kvar. Den som har gått hem såg något längre ner, och får ropa ner vad det var. Det behöver
// inte vara sant, och vid tälten syns det vem som ljög och vilka som gick på det. Förebilden är brädspelet Diamant. Ren logik utan nätverk. Reglerna står i REGLER.md.
//
// En grotta går genom stegen
//   enter -> walk (de två första fynden, utan val) -> choose -> turn -> choose -> turn ... -> bust eller tom grotta -> camp
// och efter fyra grottor kommer end.

import { CAVE_LIST, DOGS, FIGURE, speechLine } from '../../public/grottan-repliker.js';
import { online, seatedIn, shuffle } from '../kit.js';
import { ljus } from '../ljus.js';

export const meta = {
  icon: '💎',
  name: 'Grottan',
  tagline: 'Gå djupare, eller spring hem?',
  about: 'Alla kryper ner i samma grotta. Gå djupare efter ädelstenar, eller spring hem med det du bär. Den som är hemma såg vad som väntar, och får ropa ner det. Eller ljuga. Omkring 10 minuter.',
  facts: ['Chansa', 'Omkring 10 minuter', 'Från två personer'],
  teams: [2, 6],
};

export const CAVES = CAVE_LIST.length;
export const HAZARDS = ['rocks', 'snake', 'spider', 'fire', 'water'];
export const COPIES = 3; // av varje fara i leken
export const TREASURES = 13;
export const LOOT = [20, 26, 32, 40, 50, 62, 76, 90, 108, 128]; // vad en skatt är värd i snitt: mer ju djupare den ligger
export const STATUES = [0, 35, 50, 60]; // guldstatyns värde i varje grotta. Den första grottan har ingen
export const LAST = 2; // i den sista grottan är allt värt så många gånger mer
export const CREW = 6; // är fler än så med växer skatterna lika mycket, så att var och en får något att bära
const PILE = [30, 48, 72, 105]; // hur stor högen på bilden är, 0 till 4
export const WALK = [2, 3, 3, 3]; // så många fynd kommer innan det första valet: en skatt och en fara, och från andra grottan en fara till eller guldstatyn
export const POCKET = 5; // så mycket har var och en i fickan när det rasar. Det tappar ingen
export const PACK = 3; // så många går minst ner i varje lag
export const LEASH = 2; // så många hundar kan en person ha med sig

export const ENTER_MS = 5_500;
export const WALK_MS = 3_800;
export const SHOW_MS = 1_800; // så länge fyndet visas innan knapparna kommer
export const CHOOSE_MS = [18_000, 15_000, 12_000, 12_000]; // tiden att välja i varje grotta
export const FIRST_MS = 8_000; // och så mycket mer vid kvällens första val
export const LOCK_MS = 900; // när alla har valt finns det tid att ångra sig
export const TURN_MS = { none: 2_600, some: 5_200, gold: 7_000 };
export const BUST_MS = 8_500;
export const CAMP_MS = 18_000;
export const CALL_MS = 1_200; // och så mycket längre för var och en som har ropat, så att alla hinner se vem som ljög
export const CALLS = ['gems', 'hazard', 'statue']; // det som går att ropa ner: jag såg en skatt, en fara eller statyn
export const AHEAD = 3; // den som går hem ser ett av så många fynd efter nästa. När de har kommit är ropet gammalt
export const HEAR_MS = 4_000; // så lång tid har de där nere minst på sig efter ett rop, också om alla redan har valt
export const LAST_ONE_MS = 8_000; // och så lång tid har den sista mobilen när alla andra har valt
export const SCARES = ['ghost', 'bats', 'stones'];
export const SCARE_MS = 3_000; // så mycket tid tar en skrämsel från dem som väljer
export const SCARE_FLOOR_MS = 5_000; // men aldrig så att det blir mindre än så här kvar
export const SCARE_GAP_MS = 2_500;

const stepTo = (g, step, now, ms = null) => { g.step = step; g.at = now; g.endsAt = ms == null ? null : now + ms; };
const teamIds = (room) => room.teams.map((t) => t.id);
const last = (g) => g.cave === CAVES - 1;
const seen = (g) => [...new Set(g.path.filter((c) => c.kind === 'hazard').map((c) => c.hazard))];
const find = (g, id) => g.crew.find((e) => e.id === id) ?? null;
const insideOf = (g, team) => g.inside.filter((id) => find(g, id).team === team);

// ---------------- grottkryparna ----------------
// Alla som har satt sig i ett lag. En mobil som ingen har satt sitt namn på är en egen grottkrypare, och ett lag utan
// mobil får en som värden styr. Alla lag går ner lika många, och minst tre. Fattas det någon följer en hund med, och den
// styrs av någon i laget: en ny för varje grotta.
function gather(room, cave) {
  const teams = room.teams.map((t) => {
    const folk = seatedIn(room, t.id);
    const phones = Object.values(room.devices).filter((d) => d.role === 'team' && d.team === t.id && !folk.some((p) => p.dev === d.id));
    return { id: t.id, own: [
      ...folk.map((p) => ({ id: p.id, team: t.id, who: p.id, dev: null, dog: null })),
      ...phones.filter((d) => online(room, d) || !folk.length).map((d) => ({ id: `mobil:${d.id}`, team: t.id, who: null, dev: d.id, dog: null })),
    ] };
  });
  const size = Math.max(PACK, ...teams.map((t) => t.own.length));
  const dogs = DOGS.filter((name) => !room.people?.some((p) => p.name.toLowerCase() === name.toLowerCase()));
  return teams.flatMap(({ id, own }) => {
    if (!own.length) return [{ id: `lag:${id}`, team: id, who: null, dev: null, dog: null }];
    const missing = Math.min(size - own.length, own.length * LEASH);
    return [...own, ...Array.from({ length: missing }, (_, i) => { const by = own[(i + cave) % own.length]; const dog = dogs.shift(); return dog ? { ...by, id: `hund:${dog}`, dog } : null; }).filter(Boolean)];
  });
}

// Den som ingen har sagt namnet på får en figur, heter som den hela kvällen, och två får aldrig samma: Grisen, Roboten.
// Så länge figurerna räcker är det inte heller någon som en i sällskapet redan har.
function dress(room) {
  const g = room.grottan;
  const folk = (room.people ?? []).filter((p) => p.team).map((p) => p.fig);
  for (const e of g.crew) if (!e.who && !e.dog) {
    const taken = Object.values(g.figs);
    const unused = FIGURE.map((_, i) => i).filter((i) => !taken.includes(i));
    const own = unused.filter((i) => !folk.includes(i));
    const free = own.length ? own : unused;
    g.figs[e.id] ??= free.length ? free[[...e.id].reduce((a, c) => a + c.charCodeAt(0), 0) % free.length] : taken.length % FIGURE.length;
    e.fig = g.figs[e.id];
  }
}

// Mobilen som styr en grottkrypare just nu. Den som har bytt mobil styr från den nya.
function phoneOf(room, e) {
  if (e.who) { const p = room.people.find((x) => x.id === e.who); return p?.team === e.team ? p.dev : null; }
  const mine = (d) => d.role === 'team' && d.team === e.team && (e.dev ? d.id === e.dev : true);
  return Object.values(room.devices).find(mine)?.id ?? null;
}
// Någon som går att vänta på: mobilen är ansluten, eller så väljer värden åt laget.
const awake = (room, e) => { const dev = phoneOf(room, e); return !e.who && !e.dev ? true : Boolean(dev) && online(room, { id: dev }); };

export function start(room, now = Date.now()) {
  const ids = teamIds(room);
  const [min, max] = meta.teams;
  if (ids.length < min || ids.length > max) return `Grottan spelas med ${min}–${max} lag`;
  const zero = () => Object.fromEntries(ids.map((id) => [id, 0]));
  room.grottan = {
    v: 2,
    cave: 0,
    crew: gather(room, 0), // grottkryparna i den här grottan: { id, team, who, dev, dog, fig }
    figs: {}, // figuren för den som ingen har sagt namnet på
    inside: [], // de som är kvar där nere
    deck: [],
    path: [], // fynden hittills i den här grottan
    choices: {}, // grottkryparen -> 'deep' eller 'home'
    pack: zero(), // det lagets grottkrypare bär tillsammans
    tent: zero(), // det laget har burit hem. Kan aldrig minska
    best: zero(), // lagets största kap på en gång. Avgör vid lika
    hauls: {}, // vad var och en bar hem ur den här grottan
    left: null, // de som gick hem vid det senaste valet
    bust: null,
    saw: {}, // det den som gick hem såg längre ner: { card, n, from } där n är platsen på stigen, och from hur långt den själv kom
    calls: {}, // det de hemma har ropat ner: { say, n, at, fooled } där n är hur många fynd som var gjorda då
    call: null, // den som ropade senast, tills nästa fynd
    heard: null, // så länge är det minst kvar, så att alla hinner höra det senaste ropet
    scared: [], // de som redan har skrämts i den här grottan
    scare: null,
    removed: {}, // farorna som har rasat, och lika många färre ligger i leken
    stats: {},
    opens: null, // när knapparna kommer
    first: true, // kvällens första val
  };
  dress(room);
  stepTo(room.grottan, 'intro', now);
  room.phase = 'game';
  return null;
}

// ---------------- grottan ----------------
// Leken: skatter och faror i lottad ordning. Det första fyndet är alltid en skatt och det andra alltid en fara, så att
// alla har något att bära och något att vara rädda för när de väljer första gången. Guldstatyn ligger bland de fynd som
// de flesta hinner fram till.
function deck(g, rng) {
  const hazards = shuffle(HAZARDS.flatMap((h) => Array.from({ length: COPIES - (g.removed[h] ?? 0) }, () => ({ kind: 'hazard', hazard: h }))), rng);
  const more = Math.max(1, g.crew.length / CREW);
  // Från andra grottan ligger två olika faror först, så att det första valet är ett riktigt val. Bara statyn kan komma emellan.
  const awake = [hazards.pop()];
  while (awake.length < WALK[g.cave] - 1) awake.push(...hazards.splice(hazards.findIndex((c) => !awake.some((x) => x.hazard === c.hazard)), 1));
  const cards = [{ kind: 'gems' }, ...awake, ...shuffle([...Array.from({ length: TREASURES - 1 }, () => ({ kind: 'gems' })), ...hazards], rng)];
  if (STATUES[g.cave]) cards.splice(WALK[g.cave] - 1 + Math.floor(rng() * 4), 0, { kind: 'statue', value: Math.round((STATUES[g.cave] * more) / 5) * 5 * (last(g) ? LAST : 1) });
  return cards.map((c, i) => {
    if (c.kind !== 'gems') return c;
    const base = LOOT[Math.min(i, LOOT.length - 1)] * (0.75 + rng() * 0.5);
    return { ...c, value: Math.round(base * more) * (last(g) ? LAST : 1), size: PILE.filter((x) => base > x).length };
  });
}

function enter(room, now, rng) {
  const g = room.grottan;
  g.crew = gather(room, g.cave);
  dress(room);
  for (const e of g.crew) g.stats[e.id] ??= { haul: 0, home: 0, deep: 0, statues: 0, close: 0, scares: 0, alone: 0, calm: 0, busts: 0, fooled: 0, honest: 0 };
  Object.assign(g, { inside: g.crew.map((e) => e.id), deck: deck(g, rng), path: [], choices: {}, hauls: {}, left: null, bust: null, saw: {}, calls: {}, call: null, heard: null, scared: [], scare: null, opens: null });
  for (const id of teamIds(room)) g.pack[id] = 0;
  stepTo(g, 'enter', now, ENTER_MS);
}

const risk = (g) => { const s = seen(g); return g.deck.length ? g.deck.filter((c) => c.kind === 'hazard' && s.includes(c.hazard)).length / g.deck.length : 0; };

// En skatt delas mellan dem som är kvar. Lagen kan vara olika stora, så varje lag räknas efter hur stor del av laget som
// är kvar där nere. Allt delas ut: det som inte går jämnt upp går till laget som har minst.
function share(room, value) {
  const g = room.grottan;
  const rows = teamIds(room).map((id) => ({ id, w: insideOf(g, id).length / Math.max(1, g.crew.filter((e) => e.team === id).length) })).filter((r) => r.w > 0);
  const sum = rows.reduce((a, r) => a + r.w, 0);
  for (const r of rows) r.got = Math.floor((value * r.w) / sum);
  let rest = value - rows.reduce((a, r) => a + r.got, 0);
  rows.sort((a, b) => (g.tent[a.id] + g.pack[a.id]) - (g.tent[b.id] + g.pack[b.id]));
  for (let k = 0; rest > 0; k = (k + 1) % rows.length, rest--) rows[k].got += 1;
  return Object.fromEntries(rows.map((r) => [r.id, r.got]));
}

// Nästa fynd: en skatt, en fara eller guldstatyn.
function draw(room, now) {
  const g = room.grottan;
  const danger = risk(g);
  const card = g.deck.shift();
  g.choices = {};
  g.scare = null;
  g.call = null;
  g.heard = null;
  if (!card) return camp(room, now); // leken är slut: alla går hem med det de bär
  const went = g.left?.ids ?? [];
  g.left = null;
  if (card.kind === 'hazard' && seen(g).includes(card.hazard)) {
    g.path.push({ ...card });
    g.removed[card.hazard] = (g.removed[card.hazard] ?? 0) + 1;
    const saved = POCKET * (last(g) ? LAST : 1);
    g.bust = { hazard: card.hazard, ids: g.inside, lost: { ...g.pack }, saved };
    for (const id of g.inside) {
      g.stats[id].busts += 1;
      g.stats[id].home += saved;
      g.hauls[id] = saved;
      g.tent[find(g, id).team] += saved;
    }
    for (const id of went) g.stats[id].close += 1; // de gick precis i tid
    for (const id of teamIds(room)) g.pack[id] = 0;
    g.inside = [];
    return stepTo(g, 'bust', now, BUST_MS);
  }
  const got = card.kind === 'gems' ? share(room, card.value) : {};
  for (const [id, n] of Object.entries(got)) g.pack[id] += n;
  g.path.push({ ...card, ...(card.kind === 'gems' ? { got } : {}), ...(card.kind === 'statue' ? { taken: false } : {}) });
  for (const id of g.inside) {
    const st = g.stats[id];
    st.deep = Math.max(st.deep, g.path.length);
    st.calm = Math.max(st.calm, danger);
    if (g.inside.length === 1) st.alone += 1;
  }
  if (g.path.length < WALK[g.cave]) return stepTo(g, 'walk', now, WALK_MS);
  g.opens = now + SHOW_MS;
  stepTo(g, 'choose', now, SHOW_MS + (CHOOSE_MS[g.cave] ?? CHOOSE_MS.at(-1)) + (g.first ? FIRST_MS : 0));
}

// Vad var och en gör. Den som inte har valt går djupare. Den vars mobil sover gör som de flesta i laget, och går hem när
// ingen annan i laget är kvar.
function decided(room) {
  const g = room.grottan;
  const out = {};
  const crew = g.inside.map((id) => find(g, id));
  for (const e of crew) if (g.choices[e.id] || awake(room, e)) out[e.id] = g.choices[e.id] ?? 'deep';
  for (const e of crew.filter((x) => !out[x.id])) {
    const mates = crew.filter((x) => x.team === e.team && x !== e && (g.choices[x.id] || awake(room, x)));
    out[e.id] = mates.length && mates.filter((x) => out[x.id] === 'home').length * 2 <= mates.length ? 'deep' : 'home';
  }
  return out;
}

// Valen visas. De som går hem tar med sig sin del av det laget bär. Går någon hem alldeles ensam, och guldstatyn har
// synts, är den hemgångarens. Går flera samtidigt fastnar de i tunneln, och statyn blir kvar.
function resolve(room, now, rng) {
  const g = room.grottan;
  const choice = decided(room);
  const ids = g.inside.filter((id) => choice[id] === 'home');
  const statue = g.path.find((c) => c.kind === 'statue' && !c.taken);
  g.first = false;
  g.scare = null;
  g.call = null;
  believed(g);
  g.left = { ids, teams: {}, gold: null, crowd: Boolean(statue && ids.length > 1), from: g.inside.length };
  for (const team of teamIds(room)) {
    const all = insideOf(g, team);
    const go = ids.filter((id) => all.includes(id));
    if (!go.length) continue;
    const take = go.length === all.length ? g.pack[team] : Math.round((g.pack[team] * go.length) / all.length);
    g.pack[team] -= take;
    go.forEach((id, k) => { g.hauls[id] = Math.floor(take / go.length) + (k < take % go.length ? 1 : 0); });
    g.left.teams[team] = { n: go.length, got: take };
  }
  if (statue && ids.length === 1) {
    const [id] = ids;
    const { team } = find(g, id);
    statue.taken = true;
    g.left.gold = { id, value: statue.value };
    g.left.teams[team].got += statue.value;
    g.hauls[id] += statue.value;
    g.stats[id].statues += 1;
  }
  for (const [team, x] of Object.entries(g.left.teams)) { g.tent[team] += x.got; g.best[team] = Math.max(g.best[team], x.got); }
  for (const id of ids) { const st = g.stats[id]; st.home += g.hauls[id]; st.haul = Math.max(st.haul, g.hauls[id]); }
  g.inside = g.inside.filter((id) => !ids.includes(id));
  // På vägen upp lyser lampan på något längre ner: ett av de tre fynden efter nästa. Går flera samtidigt ser de olika.
  // Är ingen kvar finns det ingen att berätta för.
  const ahead = g.inside.length ? shuffle(Array.from({ length: AHEAD }, (_, i) => i + 1).filter((i) => g.deck[i]), rng) : [];
  if (ahead.length) ids.forEach((id, k) => { const i = ahead[k % ahead.length]; g.saw[id] = { card: { ...g.deck[i] }, n: g.path.length + i, from: g.path.length }; });
  stepTo(g, 'turn', now, g.left.gold ? TURN_MS.gold : ids.length ? TURN_MS.some : TURN_MS.none);
}

// Vilka i de andra lagen som valde det en lögn lockade till, i valet när den ropades. En fara får folk att gå hem, och en
// skatt eller statyn får dem att gå djupare. Det syns vid tälten.
const honest = (g, id) => g.calls[id].say === g.saw[id].card.kind;
function believed(g) {
  for (const [id, c] of Object.entries(g.calls ?? {})) if (c.n === g.path.length && !honest(g, id)) {
    c.fooled = g.inside.filter((x) => find(g, x).team !== find(g, id).team && g.choices[x] === (c.say === 'hazard' ? 'home' : 'deep'));
    g.stats[id].fooled = (g.stats[id].fooled ?? 0) + c.fooled.length;
  }
}

function camp(room, now) {
  const g = room.grottan;
  for (const team of teamIds(room)) { // tog leken slut går de som är kvar hem med det de bär
    const all = insideOf(g, team);
    all.forEach((id, k) => { g.hauls[id] = Math.floor(g.pack[team] / all.length) + (k < g.pack[team] % all.length ? 1 : 0); const st = g.stats[id]; st.home += g.hauls[id]; st.haul = Math.max(st.haul, g.hauls[id]); });
    g.tent[team] += g.pack[team];
    g.best[team] = Math.max(g.best[team], g.pack[team]);
    g.pack[team] = 0;
  }
  g.inside = [];
  g.scare = null;
  g.call = null;
  stepTo(g, 'camp', now, CAMP_MS + CALL_MS * Object.keys(g.calls ?? {}).length);
}

function advance(room, now, rng) {
  const g = room.grottan;
  switch (g.step) {
    case 'intro': enter(room, now, rng); return null;
    case 'enter': case 'walk': draw(room, now); return null;
    case 'choose': resolve(room, now, rng); return null; // värden avgör nu: den som inte har valt går djupare
    case 'turn': if (g.inside.length) draw(room, now); else camp(room, now); return null;
    case 'bust': camp(room, now); return null;
    case 'camp': if (last(g)) stepTo(g, 'end', now); else { g.cave += 1; enter(room, now, rng); } return null;
    default: return 'spelet är slut';
  }
}

// ---------------- mobilerna ----------------
// Den som är nere i grottan kan inte byta lag.
export function seatLocked(room, dev) {
  const g = room.grottan;
  if (dev?.role !== 'team' || !['enter', 'walk', 'choose', 'turn'].includes(g?.step)) return null;
  return g.inside.some((id) => phoneOf(room, find(g, id)) === dev.id) ? 'du är nere i grottan. Byt lag när du är uppe igen' : null;
}

// Vem ett tryck gäller. En mobil kan ha flera grottkrypare, och säger då vilken. Värden får välja åt vem som helst.
function chosen(room, ctx, who) {
  const g = room.grottan;
  const mine = (e) => ctx.isAdmin || (ctx.device?.role === 'team' && phoneOf(room, e) === ctx.device.id);
  if (who === undefined) return ctx.isAdmin ? [] : g.crew.filter(mine);
  const e = typeof who === 'string' ? find(g, who) : null;
  return e && mine(e) ? [e] : [];
}

function choose(room, ctx, msg, now) {
  const g = room.grottan;
  if (g.step !== 'choose') return 'det är inte dags att välja';
  const list = chosen(room, ctx, msg.who);
  if (!list.length) return 'du har ingen i grottan';
  const inside = list.filter((e) => g.inside.includes(e.id));
  if (!inside.length) return 'du är redan hemma';
  for (const e of inside) g.choices[e.id] = msg.t;
  settle(room, now);
  return null;
}
// Mobilerna som någon där nere fortfarande väntas välja på, och de som är klara.
function waiting(room) {
  const g = room.grottan;
  const crew = g.inside.map((id) => find(g, id)).filter((e) => awake(room, e));
  const phone = (e) => phoneOf(room, e) ?? e.id;
  const late = new Set(crew.filter((e) => !g.choices[e.id]).map(phone));
  return { late, done: new Set(crew.map(phone).filter((id) => !late.has(id))) };
}
// Alla som går att vänta på har valt: valen visas strax. Är bara en mobil kvar får den en stund till, men de andra ska
// inte behöva vänta ut hela klockan.
function settle(room, now) {
  const g = room.grottan;
  if (!Object.keys(g.choices).length) return false;
  const { late, done } = waiting(room);
  // Ett lag utan mobil väljer genom värden, och får hela tiden på sig.
  if (late.size > 1 || (late.size && (done.size < 2 || [...late][0].startsWith('lag:')))) return false;
  const soon = Math.max(now, g.opens ?? 0, (late.size ? 0 : g.heard) ?? 0) + (late.size ? LAST_ONE_MS : LOCK_MS);
  if (g.endsAt <= soon) return false;
  g.endsAt = soon;
  return true;
}

// Den som är hemma, och den som bara tittar på, kan skrämma dem som är kvar en gång i varje grotta. Då får de bråttom.
function scare(room, ctx, msg, now) {
  const g = room.grottan;
  if (!SCARES.includes(msg.kind)) return 'okänd skrämsel';
  if (g.step !== 'choose') return 'vänta tills de väljer';
  let by = null;
  if (!ctx.isAdmin && ctx.device?.role === 'audience') by = `publik:${ctx.device.id}`;
  else by = chosen(room, ctx, msg.who).find((e) => !g.inside.includes(e.id) && !g.scared.includes(e.id))?.id ?? null;
  if (!by) return 'bara den som är hemma kan skrämmas, en gång i varje grotta';
  if (g.scared.includes(by)) return 'du har redan skrämts i den här grottan';
  if (g.scare && now - g.scare.at < SCARE_GAP_MS) return 'någon annan skräms just nu';
  g.scared.push(by);
  g.scare = { by, kind: msg.kind, at: now, n: g.scared.length };
  if (g.stats[by]) g.stats[by].scares += 1;
  if (g.endsAt - now > SCARE_FLOOR_MS) g.endsAt = Math.max(now + SCARE_FLOOR_MS, g.endsAt - SCARE_MS);
  return null;
}

// Den som är hemma såg något på vägen upp, och får ropa ner vad det var så länge det inte har kommit. Sant eller lögn, ett
// rop i varje grotta. Alla hör ropet, men ingen får veta om det var sant förrän vid tälten.
function call(room, ctx, msg, now) {
  const g = room.grottan;
  if (!CALLS.includes(msg.say)) return 'okänt rop';
  if (g.step !== 'choose') return 'vänta tills de väljer';
  if (msg.say === 'statue' && (!STATUES[g.cave] || g.path.some((c) => c.kind === 'statue'))) return 'statyn är inte längre ner';
  const home = chosen(room, ctx, msg.who).filter((e) => !g.inside.includes(e.id));
  if (!home.length) return 'bara den som är hemma kan ropa';
  g.calls ??= {}; // en grotta från före ropen
  const left = home.filter((e) => !g.calls[e.id]);
  if (!left.length) return 'du har redan ropat i den här grottan';
  const e = left.find((x) => g.saw[x.id]?.n >= g.path.length);
  if (!e) return 'det du såg har redan kommit';
  g.calls[e.id] = { say: msg.say, n: g.path.length, at: now, fooled: [] };
  g.call = e.id;
  g.heard = now + HEAR_MS;
  g.endsAt = Math.max(g.endsAt, g.heard);
  if (honest(g, e.id)) g.stats[e.id].honest = (g.stats[e.id].honest ?? 0) + 1;
  return null;
}

export function apply(room, ctx, msg, now = Date.now(), rng = Math.random) {
  const g = room.grottan;
  if (!g) return 'inget spel pågår';
  switch (msg.t) {
    case 'deep': case 'home': return choose(room, ctx, msg, now);
    case 'scare': return scare(room, ctx, msg, now);
    case 'call': return call(room, ctx, msg, now);
    // Knappen på surfplattan. Den får bara göra det som vem som helst i rummet får göra.
    case 'lok': return !ctx.isAdmin ? 'bara storbilden har den knappen' : ['intro', 'camp'].includes(g.step) ? advance(room, now, rng) : 'inte än';
    case 'next': return ctx.isAdmin ? advance(room, now, rng) : 'bara värden går vidare';
    default: return 'okänt meddelande';
  }
}

export function tick(room, now = Date.now(), rng = Math.random) {
  const g = room.grottan;
  if (!g || g.endsAt == null) return false;
  if (now >= g.endsAt) { advance(room, now, rng); return true; }
  return g.step === 'choose' && settle(room, now); // en mobil som alla väntade på har somnat
}

// ---------------- slutet ----------------
function standings(room) {
  const g = room.grottan;
  const rows = teamIds(room).map((id) => ({ team: id, score: g.tent[id] ?? 0, best: g.best[id] ?? 0 }));
  rows.sort((x, y) => y.score - x.score || y.best - x.best);
  rows.forEach((r, i) => { r.place = i && rows[i - 1].score === r.score && rows[i - 1].best === r.best ? rows[i - 1].place : i + 1; });
  return rows;
}

// En utmärkelse till var och en, och bara goda: de som är ovanliga först. Delar flera på den går den till den vars lag har
// fått minst. Räcker de inte till alla får resten något vänligt.
const times = (n, one, many) => (n === 1 ? one : many.replace('#', n));
const AWARDS = [
  ['statue', 'Statytjuven', (x) => x.statues, (n) => times(n, 'smet med guldstatyn', 'smet med # guldstatyer')],
  ['liar', 'Lurigast i lägret', (x) => x.fooled ?? 0, (n) => times(n, 'lurade en med ett rop', 'lurade # med sina rop')],
  ['close', 'Näsa för fara', (x) => x.close, (n) => times(n, 'gick hem i grevens tid', 'gick hem i grevens tid # gånger')],
  ['haul', 'Största kapet', (x) => x.haul, (n) => `bar hem ${n} på en gång`],
  ['alone', 'Ensam i mörkret', (x) => x.alone, (n) => times(n, 'gjorde ett fynd helt ensam', 'gjorde # fynd helt ensam')],
  ['ghost', 'Bästa spöket', (x) => x.scares, (n) => times(n, 'skrämdes en gång', 'skrämdes # gånger')],
  ['honest', 'Ärligast i lägret', (x) => x.honest ?? 0, (n) => times(n, 'ropade ner sanningen', 'ropade ner sanningen # gånger')],
  ['deep', 'Djupast ner', (x) => x.deep, (n) => `var ${n * 10} meter ner i berget`],
  ['calm', 'Is i magen', (x) => (x.calm > 0.12 ? x.calm : 0), (n) => `gick vidare när risken var 1 på ${Math.round(1 / n)}`],
  ['home', 'Tyngsta ryggsäcken', (x) => x.home, (n) => `bar hem ${n} under kvällen`],
  ['brave', 'Modigast i berget', (x) => x.busts, (n) => times(n, 'stod kvar när det rasade', 'stod kvar när det rasade, # gånger')],
];
const KIND = [['rope', 'Stadigast på repet', 'släppte aldrig taget'], ['lamp', 'Ljusast lampa', 'lyste vägen för de andra'], ['mate', 'Bästa sällskapet i mörkret', 'höll humöret uppe'], ['map', 'Bästa lokalsinnet', 'hittade alltid hem']];
export const AWARD_KINDS = [...AWARDS, ...KIND].map(([kind]) => kind);
export function awards(room) {
  const g = room.grottan;
  const free = new Map(g.crew.filter((e) => g.stats[e.id]).map((e) => [e.id, e.team]));
  const got = Object.fromEntries(teamIds(room).map((id) => [id, 0]));
  const out = [];
  const give = (id, kind, title, line) => { out.push({ id, kind, title, line }); got[free.get(id)] += 1; free.delete(id); };
  for (const [kind, title, score, line] of AWARDS) {
    const top = Math.max(0, ...[...free.keys()].map((id) => score(g.stats[id])));
    if (!top) continue;
    const id = [...free.keys()].filter((x) => score(g.stats[x]) === top).sort((a, b) => got[free.get(a)] - got[free.get(b)])[0];
    give(id, kind, title, line(top));
  }
  [...free.keys()].forEach((id, k) => give(id, ...KIND[k % KIND.length]));
  return out;
}

// ---------------- vyn ----------------
// Värden hjälper ett lag utan mobil, och den vars mobil sover. De andras val ser inte värden heller.
const helped = (room, e) => (!e.who && !e.dev) || !awake(room, e);
// Valen är hemliga för de andra lagen tills alla har valt, och syns med namn i det egna laget. Det den som gick hem såg
// syns bara på den mobilen, tills grottan är tom.
const publicCard = (c) => ({ kind: c.kind, ...(c.kind === 'hazard' ? { hazard: c.hazard } : { value: c.value }), ...(c.kind === 'gems' ? { size: c.size ?? 1 } : {}), ...(c.got ? { got: { ...c.got } } : {}), ...(c.kind === 'statue' ? { taken: Boolean(c.taken) } : {}) });
export function view(room, ctx) {
  const g = room.grottan;
  if (!g) return null;
  const dev = ctx.device ?? null;
  const own = dev?.role === 'team' ? dev.team : null;
  const open = g.step === 'camp';
  const names = new Map(Object.values(room.devices).map((d) => [d.id, d.name]));
  const crew = g.crew.map((e) => {
    const mine = Boolean(own && phoneOf(room, e) === dev.id);
    const c = g.choices[e.id];
    const saw = g.saw[e.id];
    const said = g.calls?.[e.id];
    return {
      id: e.id, team: e.team, who: e.who, dog: e.dog, name: e.dev ? names.get(e.dev) ?? '' : '', ...(e.fig != null ? { fig: e.fig } : {}),
      in: g.inside.includes(e.id), done: Boolean(c), ...(mine ? { mine: true } : {}), ...(awake(room, e) ? {} : { asleep: true }),
      ...(c && (own === e.team || (ctx.isAdmin && helped(room, e))) ? { choice: c } : {}),
      ...(saw && (mine || open) ? { saw: { ...publicCard(saw.card), gone: g.path.length > saw.n } } : {}),
      ...(said ? { call: { say: said.say, at: said.at, ...(g.path.length <= (saw.from ?? said.n) + AHEAD ? { fresh: true } : {}), ...(open ? { honest: honest(g, e.id), fooled: [...said.fooled] } : {}) } } : {}),
      ...(g.scared.includes(e.id) ? { scared: true } : {}), ...(g.hauls[e.id] != null ? { haul: g.hauls[e.id] } : {}),
    };
  });
  const scareName = g.scare?.by.startsWith('publik:') ? names.get(g.scare.by.slice(7)) ?? '' : '';
  const out = {
    step: g.step, at: g.at, endsAt: g.endsAt, opens: g.step === 'choose' ? g.opens : null,
    cave: g.cave, caves: CAVES, double: last(g), first: g.first,
    crew, inside: [...g.inside],
    path: g.path.map(publicCard), awake: seen(g), risk: risk(g),
    pack: { ...g.pack }, tent: { ...g.tent },
    left: g.step === 'turn' ? g.left : null,
    bust: g.bust, statue: g.path.some((c) => c.kind === 'statue' && !c.taken) && g.inside.length > 0,
    scare: g.scare ? { ...g.scare, name: scareName } : null,
    call: g.call ?? null, // den som ropade nyss
    ...(dev?.role === 'audience' ? { scared: g.scared.includes(`publik:${dev.id}`) } : {}),
    hasse: Boolean(room.settings?.hogtalare && room.settings?.konduktor !== false), // rösten kommer ur högtalaren, så surfplattan tiger
  };
  if (g.step === 'end') Object.assign(out, { standings: standings(room), awards: awards(room), star: Object.entries(g.stats).filter(([id, x]) => x.home > 0 && find(g, id)).map(([id, x]) => ({ id, home: x.home })).sort((a, b) => b.home - a.home)[0] ?? null });
  return out;
}

// ---------------- huset och loggen ----------------
// Lamporna i rummet är grottkryparnas lampor: det blir mörkare för var och en som går hem. En fara blinkar till i sin
// färg när den vaknar, en skrämsel får lamporna att fladdra, och när det rasar slocknar allt.
const HAZARD_COLOR = { rocks: '#FF9A3C', snake: '#4BE36A', spider: '#B05CFF', fire: '#FF5A1A', water: '#2D9CFF' };
const level = (g) => 5 - Math.round((4 * g.inside.length) / Math.max(1, g.crew.length));
export function effect(room) {
  const g = room.grottan;
  if (!g) return null;
  const out = {};
  const player = room.settings?.hogtalare;
  if (player && room.settings.konduktor !== false) {
    const line = speechLine(view(room, { device: null, isAdmin: false }), { teams: room.teams, people: room.people });
    if (line?.text) out.say = { player, key: line.key, text: line.text, delay: line.delay ?? 0 };
  }
  const deep = `${CAVE_LIST[g.cave].id}${Math.max(1, level(g))}`;
  const lights = ljus(room, { intro: 'grotta', enter: `${CAVE_LIST[g.cave].id}1`, walk: deep, choose: deep, turn: deep, bust: 'ras', camp: 'grotta', end: 'end' }[g.step]);
  if (lights) {
    out.lights = lights;
    const card = g.path.at(-1);
    const key = `${g.cave}:${g.path.length}`;
    if (g.step === 'bust') out.cue = { key: `ras:${key}`, name: 'ras' };
    else if (g.scare) out.cue = { key: `skram:${g.cave}:${g.scare.n}`, name: 'skram' };
    else if (g.step === 'turn' && g.left.gold) out.cue = { key: `staty:${key}`, name: 'staty' };
    else if (g.step === 'end') out.cue = { key: 'end', name: 'vinst' };
    else if (['walk', 'choose'].includes(g.step) && card.kind === 'hazard') out.flash = { key: `fara:${key}`, color: HAZARD_COLOR[card.hazard] };
    else if (['walk', 'choose'].includes(g.step)) out.cue = { key: `skatt:${key}`, name: 'skatt' };
  }
  return Object.keys(out).length ? out : null;
}

// En rad till loggen per fynd och val, byggd ur storbildens vy.
export const logKey = (room) => { const g = room.grottan; return g ? `${g.cave}|${g.step}|${g.path.length}` : ''; };
export function logEntry(v) {
  const count = (ids) => Object.fromEntries(Object.entries(v.tent).map(([team]) => [team, v.crew.filter((e) => e.team === team && ids.includes(e.id)).length]));
  return {
    cave: v.cave + 1, step: v.step, card: v.path.at(-1) ?? null, inside: count(v.inside), tent: v.tent,
    ...(v.left ? { left: v.left.teams, gold: v.left.gold?.value ?? 0 } : {}),
    ...(v.step === 'bust' ? { bust: { hazard: v.bust.hazard, lost: v.bust.lost } } : {}),
    ...(v.step === 'camp' ? { calls: v.crew.filter((e) => e.call).map((e) => ({ say: e.call.say, honest: e.call.honest, fooled: e.call.fooled.length })) } : {}),
    ...(v.standings ? { standings: v.standings } : {}),
  };
}
