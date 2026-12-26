// Grottan: alla lag går in i grottan samtidigt. Efter varje kort väljer varje lag i hemlighet
// att stanna kvar eller gå hem. Skatter delas lika mellan lagen som är kvar. Kommer samma fara
// en andra gång förlorar lagen som är kvar det de bär på. Det som har burits hem kan aldrig försvinna.
// Förebilden är brädspelet Diamant. Från andra expeditionen ligger en guldstaty i leken, och den går
// bara till ett lag som går hem ensamt.
import { speechLine } from '../../public/grottan-repliker.js';
import { ljus } from '../ljus.js';

export const meta = {
  icon: '💎',
  name: 'Grottan',
  tagline: 'Gå djupare, eller spring hem?',
  about: 'Alla lag samtidigt. Gå djupare efter ädelstenar, eller spring hem med det ni bär. Två knappar, och Hasse berättar vad som händer. 10–15 minuter.',
  facts: ['Chansa', '10–15 minuter', 'Från två personer'],
  teams: [2, 6],
};

export const EXPEDITIONS = 4;
export const TREASURES = [1, 2, 3, 4, 5, 5, 7, 7, 9, 11, 11, 13, 14, 15, 17];
export const HAZARDS = [
  { id: 'ras', name: 'Ras' },
  { id: 'orm', name: 'Orm' },
  { id: 'spindel', name: 'Spindel' },
  { id: 'eld', name: 'Eld' },
  { id: 'vatten', name: 'Vatten' },
];
export const COPIES = 3; // av varje fara
export const STATUES = [0, 5, 7, 10]; // guldstatyns värde per expedition. Den första expeditionen har ingen
export const CHOOSE_MS = 20_000; // så länge lagen får välja. Den som inte har valt stannar kvar
export const TURN_MS = 5_500; // så länge storbilden visar vilka som gick hem
export const BUST_MS = 7_000;

const hazardName = (id) => HAZARDS.find((h) => h.id === id)?.name ?? id;
const shuffle = (list, rng) => {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

// Kortleken för en expedition: alla skatter och de faror som inte har tagits bort.
function deck(g, rng) {
  const cards = TREASURES.map((v) => ({ kind: 'skatt', value: v }));
  for (const h of HAZARDS) {
    const n = COPIES - (g.removed[h.id] ?? 0);
    for (let k = 0; k < n; k++) cards.push({ kind: 'fara', hazard: h.id });
  }
  const statue = STATUES[g.expedition] ?? 0;
  if (statue) cards.push({ kind: 'staty', value: statue });
  return shuffle(cards, rng);
}

export function start(room, now = Date.now(), rng = Math.random) {
  const ids = room.teams.map((t) => t.id);
  const [min, max] = meta.teams;
  if (ids.length < min || ids.length > max) return `Grottan spelas med ${min}–${max} lag`;
  room.grottan = {
    expedition: 0,
    step: 'intro',
    startedAt: now,
    cardAt: null, // när senaste kortet vändes, valen visades och raset kom: storbilden räknar sina rörelser från dem
    turnAt: null,
    chosenAt: {},
    stats: Object.fromEntries(ids.map((id) => [id, { cards: 0, exits: 0, statues: 0 }])), // till utmärkelserna
    removed: {}, // faror som har tagits bort ur leken: id -> antal
    tent: Object.fromEntries(ids.map((id) => [id, 0])), // burit hem, kan aldrig minska
    pack: Object.fromEntries(ids.map((id) => [id, 0])), // bär på i grottan under expeditionen
    best: Object.fromEntries(ids.map((id) => [id, 0])), // största fyndet som burits hem på en gång. Avgör vid lika
    inside: [],
    deck: [],
    path: [], // korten som har vänts i expeditionen. Skatter har kvar det som inte gick jämnt ut
    choices: {},
    left: [], // lagen som gick hem vid senaste valet, och vad de fick
    endsAt: null,
    bust: null,
  };
  room.phase = 'game';
  return null;
}

// Börjar en expedition: alla lag går in, och första kortet vänds.
function enter(room, now, rng) {
  const g = room.grottan;
  g.inside = room.teams.map((t) => t.id);
  for (const id of g.inside) g.pack[id] = 0;
  g.deck = deck(g, rng);
  g.path = [];
  g.bust = null;
  draw(room, now);
}

// Vänder nästa kort. En skatt delas lika mellan lagen i grottan. En fara som redan har synts tömmer ryggsäckarna.
function draw(room, now) {
  const g = room.grottan;
  g.choices = {};
  g.chosenAt = {};
  g.left = [];
  const card = g.deck.shift();
  if (!card) return endExpedition(room, null); // leken är slut: alla går hem med det de bär
  g.cardAt = now;
  if (card.kind === 'staty') {
    g.path.push({ ...card, taken: false }); // ligger kvar på stigen tills ett lag går hem ensamt
  } else if (card.kind === 'skatt') {
    const each = Math.floor(card.value / g.inside.length);
    for (const id of g.inside) g.pack[id] += each;
    g.path.push({ ...card, left: card.value - each * g.inside.length });
  } else {
    const twice = g.path.some((c) => c.kind === 'fara' && c.hazard === card.hazard);
    g.path.push({ ...card });
    if (twice) {
      g.removed[card.hazard] = (g.removed[card.hazard] ?? 0) + 1;
      g.bust = { hazard: card.hazard, lost: Object.fromEntries(g.inside.map((id) => [id, g.pack[id]])) };
      for (const id of g.inside) g.pack[id] = 0;
      g.inside = [];
      g.step = 'bust';
      g.endsAt = now + BUST_MS;
      return;
    }
  }
  for (const id of g.inside) if (g.stats?.[id]) g.stats[id].cards += 1;
  g.step = 'choose';
  g.endsAt = now + CHOOSE_MS;
}

// Alla har valt, eller tiden är ute. De som inte valde stannar.
function resolve(room, now) {
  const g = room.grottan;
  const leaving = g.inside.filter((id) => g.choices[id] === 'hem');
  g.left = [];
  if (leaving.length) {
    // Det som ligger kvar på stigen delas lika mellan dem som går hem. Resten blir kvar.
    const pool = g.path.reduce((sum, c) => sum + (c.left ?? 0), 0);
    const each = Math.floor(pool / leaving.length);
    let take = each * leaving.length;
    for (const c of g.path) {
      const used = Math.min(c.left ?? 0, take);
      if (c.left !== undefined) c.left -= used;
      take -= used;
    }
    // Guldstatyn går bara till ett lag som går hem ensamt. Går flera samtidigt ligger den kvar.
    const statues = leaving.length === 1 ? g.path.filter((c) => c.kind === 'staty' && !c.taken) : [];
    const gold = statues.reduce((sum, c) => sum + c.value, 0);
    for (const c of statues) c.taken = true;
    for (const id of leaving) {
      const got = g.pack[id] + each + gold;
      g.tent[id] += got;
      g.best[id] = Math.max(g.best[id], got);
      g.left.push({ team: id, got, gold });
      g.pack[id] = 0;
      if (g.stats?.[id]) { g.stats[id].exits += got > 0 ? 1 : 0; g.stats[id].statues += statues.length; }
    }
    g.inside = g.inside.filter((id) => !leaving.includes(id));
  }
  g.lastChoices = { ...g.choices };
  g.choices = {};
  g.turnAt = now;
  g.step = 'turn';
  g.endsAt = now + TURN_MS;
}

function endExpedition(room, now) {
  const g = room.grottan;
  // Tog leken slut går de som är kvar hem med det de bär.
  for (const id of g.inside) { g.tent[id] += g.pack[id]; g.best[id] = Math.max(g.best[id], g.pack[id]); g.pack[id] = 0; }
  g.inside = [];
  g.endsAt = null;
  g.step = g.expedition + 1 >= EXPEDITIONS ? 'end' : 'camp';
}

// Efter visningen: nästa kort, eller slut på expeditionen om ingen är kvar.
function afterTurn(room, now) {
  const g = room.grottan;
  if (g.inside.length === 0) endExpedition(room, now);
  else draw(room, now);
}

export function seatLocked(room, dev, msg) {
  const g = room.grottan;
  if (!g || dev?.role !== 'team') return null;
  if (g.step === 'choose' && g.inside.includes(dev.team)) return 'medan ni väljer går det inte att byta lag';
  return null;
}

export function apply(room, ctx, msg, now = Date.now(), rng = Math.random) {
  const g = room.grottan;
  if (!g) return 'inget spel pågår';
  switch (msg.t) {
    // Stanna eller gå hem. Laget kan ändra sig tills alla har valt.
    case 'stay':
    case 'home': {
      if (g.step !== 'choose') return 'det är inte dags att välja';
      const team = ctx.isAdmin && typeof msg.team === 'string' ? msg.team : ctx.device?.role === 'team' ? ctx.device.team : null;
      if (!team) return 'bara ett lag kan välja';
      if (!g.inside.includes(team)) return 'laget är inte kvar i grottan';
      g.choices[team] = msg.t === 'home' ? 'hem' : 'stanna';
      g.chosenAt ??= {};
      g.chosenAt[team] ??= now;
      if (g.inside.every((id) => g.choices[id])) resolve(room, now);
      return null;
    }
    // Storbildens knapp och mellanslag: in i grottan, och vidare till nästa expedition.
    case 'lok': {
      if (!ctx.isAdmin) return 'bara storbilden har den knappen';
      if (g.step !== 'intro' && g.step !== 'camp') return 'inte än';
      g.expedition += g.step === 'camp' ? 1 : 0;
      enter(room, now, rng);
      return null;
    }
    case 'next': {
      if (!ctx.isAdmin) return 'bara värden går vidare';
      if (g.step === 'intro' || g.step === 'camp') {
        g.expedition += g.step === 'camp' ? 1 : 0;
        enter(room, now, rng);
      } else if (g.step === 'choose') resolve(room, now); // värden avgör nu: den som inte har valt stannar
      else if (g.step === 'turn') afterTurn(room, now);
      else if (g.step === 'bust') endExpedition(room, now);
      else return 'spelet är slut';
      return null;
    }
    default:
      return 'okänt meddelande';
  }
}

export function tick(room, now = Date.now()) {
  const g = room.grottan;
  if (!g || g.endsAt == null || now < g.endsAt) return false;
  if (g.step === 'choose') resolve(room, now);
  else if (g.step === 'turn') afterTurn(room, now);
  else if (g.step === 'bust') endExpedition(room, now);
  else return false;
  return true;
}

function standings(room) {
  const g = room.grottan;
  const rows = room.teams.map((t) => ({ team: t.id, score: g.tent[t.id] ?? 0, best: g.best[t.id] ?? 0 }));
  rows.sort((x, y) => y.score - x.score || y.best - x.best);
  rows.forEach((r, i) => { r.place = i && rows[i - 1].score === r.score && rows[i - 1].best === r.best ? rows[i - 1].place : i + 1; });
  return rows;
}

// En utmärkelse per lag i slutet, och bara positiva: djupast in, största kapet, flest guldstatyer
// och flest gånger hem med något i säcken. Ett lag utan någon av dem är bästa grottsällskapet.
export function awards(room) {
  const g = room.grottan;
  const ids = room.teams.map((t) => t.id);
  const st = (id) => g.stats?.[id] ?? { cards: 0, exits: 0, statues: 0 };
  const out = {};
  const give = (kind, score, text) => {
    const free = ids.filter((id) => !out[id] && score(id) > 0);
    if (!free.length) return;
    const best = Math.max(...free.map(score));
    for (const id of free.filter((x) => score(x) === best)) out[id] = { kind, text: text(id) };
  };
  give('staty', (id) => st(id).statues, (id) => `Statyjägarna: ${st(id).statues} ${st(id).statues === 1 ? 'guldstaty' : 'guldstatyer'}`);
  give('djup', (id) => st(id).cards, (id) => `Djupast in: ${st(id).cards} kort i berget`);
  give('kap', (id) => g.best[id] ?? 0, (id) => `Största kapet: ${g.best[id]} på en gång`);
  give('klok', (id) => st(id).exits, (id) => `Hem i tid: ${st(id).exits} gånger`);
  for (const id of ids) out[id] ??= { kind: 'sallskap', text: 'Bästa grottsällskapet' };
  return out;
}

// Det en enhet får se. Lagens val är hemliga tills alla har valt: andra ser bara att laget har valt.
export function view(room, ctx) {
  const g = room.grottan;
  if (!g) return null;
  const own = ctx.device?.role === 'team' ? ctx.device.team : null;
  const choices = {};
  for (const id of g.inside) {
    const c = g.choices[id];
    choices[id] = c && (ctx.isAdmin || own === id) ? c : c ? 'valt' : null;
  }
  // Risken att nästa kort är en fara som redan har synts. Den går att räkna ut ur det alla har sett.
  const seen = new Set(g.path.filter((c) => c.kind === 'fara').map((c) => c.hazard));
  const danger = g.deck.filter((c) => c.kind === 'fara' && seen.has(c.hazard)).length;
  const speaker = room.settings?.hogtalare;
  const out = {
    expedition: g.expedition,
    expeditions: EXPEDITIONS,
    step: g.step,
    endsAt: g.endsAt,
    cardAt: g.cardAt ?? null,
    turnAt: g.turnAt ?? null,
    chosenAt: { ...(g.chosenAt ?? {}) },
    risk: g.deck.length ? danger / g.deck.length : 0,
    hasse: Boolean(speaker && room.settings?.konduktor !== false), // rösten kommer ur högtalaren, så storbilden tiger
    path: g.path.map((c) => (c.kind === 'skatt' ? { kind: 'skatt', value: c.value, left: c.left } : c.kind === 'staty' ? { kind: 'staty', value: c.value, taken: Boolean(c.taken) } : { kind: 'fara', hazard: c.hazard, name: hazardName(c.hazard) })),
    onPath: g.path.reduce((sum, c) => sum + (c.left ?? 0), 0),
    seen: [...new Set(g.path.filter((c) => c.kind === 'fara').map((c) => c.hazard))],
    removed: g.removed,
    inside: g.inside,
    choices,
    left: g.left,
    lastChoices: g.step === 'turn' ? g.lastChoices ?? {} : {},
    bust: g.bust ? { hazard: g.bust.hazard, name: hazardName(g.bust.hazard), lost: g.bust.lost } : null,
    pack: { ...g.pack },
    tent: { ...g.tent },
    best: { ...g.best },
    cardsLeft: g.deck.length,
  };
  if (g.step === 'end') {
    out.standings = standings(room);
    out.awards = awards(room);
  }
  return out;
}

// Det spelet vill ha i huset: Hasse som berättar i högtalaren, och lamporna. Mörkare för varje kort,
// en blink i farans färg första gången den syns, och en blixt och svart när den kommer igen.
const HAZ_COLOR = { ras: '#B08A5A', orm: '#3FBF6A', spindel: '#8A5BD1', eld: '#FF7A1A', vatten: '#2D8CFF' };
export function effect(room) {
  const g = room.grottan;
  const player = room.settings?.hogtalare;
  if (!g) return null;
  const out = {};
  if (player && room.settings?.konduktor !== false) {
    const line = speechLine(view(room, { device: null, isAdmin: false }), room.teams);
    if (line?.text) out.say = { player, key: `${g.startedAt ?? ''}:${line.key}`, text: line.text, delay: line.delay ?? 0 };
  }
  const deep = g.path.length ? `djup${Math.min(5, Math.ceil(g.path.length / 2))}` : 'grotta';
  const lights = ljus(room, { choose: deep, turn: deep, bust: 'ras', end: 'end' }[g.step] ?? 'intro');
  if (lights) {
    out.lights = lights;
    const last = g.path.at(-1);
    const key = `${g.startedAt ?? ''}:${g.expedition}:${g.path.length}`;
    if (g.step === 'bust') out.cue = { key, name: 'ras' };
    else if (g.step === 'choose' && last?.kind === 'fara') out.flash = { key, color: HAZ_COLOR[last.hazard] ?? '#FFFFFF' };
    else if (g.step === 'choose' && last) out.cue = { key, name: 'skatt' };
  }
  return Object.keys(out).length ? out : null;
}

// Händelseloggen: en rad per kort och val.
export const logKey = (room) => {
  const g = room.grottan;
  return g ? `${g.expedition}|${g.step}|${g.path.length}` : '';
};
export function logEntry(v) {
  const last = v.path.at(-1) ?? null;
  return { expedition: v.expedition, step: v.step, card: last, inside: v.inside, left: v.left, bust: v.bust, tent: v.tent, standings: v.standings };
}
