// Spelläget för en kväll: lag, enheter och fas.
// Ren logik utan nätverk, så att den går att testa för sig.

import { GAMES, GAME_LIST, DEFAULT_GAME } from './games.js';
import { PROGRAM } from '../games/slutstation/program.js';

export const TEAM_PRESETS = [
  { id: 'rod', name: 'Röd', color: '#E4572E' },
  { id: 'bla', name: 'Blå', color: '#2D7DD2' },
  { id: 'gron', name: 'Grön', color: '#3FA773' },
  { id: 'gul', name: 'Gul', color: '#EFA91F' },
  { id: 'lila', name: 'Lila', color: '#7A5BD1' },
  { id: 'rosa', name: 'Rosa', color: '#D14E9C' },
];
export const ROLES = ['team', 'audience'];
export const MIN_TEAMS = 2;
export const MAX_TEAMS = TEAM_PRESETS.length;
// Nyckeln till ett foto på servern: små bokstäver, siffror och bindestreck. Den blir en mapp på disken.
export const FOTO_KEY = /^[a-z0-9][a-z0-9-]{0,39}$/;
export const VOTE_MS = 10_000; // nedräkningen när värden stänger omröstningen
export const PROV_MS = 6000; // så länge provet av ljud och lampor varar
export const WHEEL_MS = 4500; // lottningen när flera spel fick lika många röster
export const MAX_PEOPLE = 40; // så många minns servern i sällskapet
export const FIGURES = 16; // figurerna ur Kludd som den utan foto kan välja bland
export const NIGHT_MS = 8 * 3600_000; // efter så lång tystnad är det en ny kväll, och alla väljer lag på nytt
export const OVER_MS = 3600_000; // ett spel som är slut och lämnat går tillbaka till foajén

// Omröstningen i lobbyn: en röst per mobil, på enhetens publika id. Värden stänger den.
const freshVote = () => ({ votes: {}, endsAt: null, result: null });

export function newRoom(teamCount = MIN_TEAMS) {
  const n = Math.min(MAX_TEAMS, Math.max(MIN_TEAMS, Math.trunc(Number(teamCount)) || MIN_TEAMS));
  return {
    v: 0,
    game: DEFAULT_GAME,
    phase: 'lobby',
    teams: TEAM_PRESETS.slice(0, n).map((t) => ({ ...t })),
    devices: {}, // hemlig token -> { id, role, team, name }
    settings: { resor: 4, hogtalare: '', lage: 'blandat', konduktor: true, ljus: false, ljusrum: [], mal: 8, turns: null, tempo: 'lugn', kort: 'latar', drawers: 3 },
    records: {}, // rekordboken: uppdrag -> { value, team, date }. Följer med mellan kvällarna.
    gallery: [], // galleriet: tavlorna från Kludd, och gubbarna från Gubben som fanns förut. Följer med mellan kvällarna.
    spelat: {}, // det som har varit framme i varje spel, så att inget upprepas i onödan (games/kit.js)
    travelled: [], // resedagboken: resmålen i Slutstation, så att samma resmål inte kommer för ofta
    speakers: [], // högtalarna som Home Assistant har, hämtade av servern
    rum: [], // rummen med lampor att styra, hämtade av servern
    paus: null, // { at } medan spelet är pausat
    ljudskarm: null, // surfplattan som låter. De andra är tysta, så att inget hörs dubbelt
    prov: null, // när värden provade ljud och lampor i lobbyn
    // online: enheterna som är anslutna just nu, på sina publika id. Servern håller den aktuell, och utan server saknas den.
    // heard: Låtlinjens låtbok, låtarna i den ordning de spelades. Servern fyller den ur loggen första gången.
    vote: freshVote(), // omröstningen om nästa spel
    // Sällskapet: de som brukar vara med, { id, name, fig, pic, team, dev, seen }. fig är en figur ur Kludd, pic är när
    // fotot togs (0 utan foto), team är laget ikväll och dev mobilen som satte dem där. Följer med mellan kvällarna.
    people: [],
    // Frågan efter varje spel: vill ni spela det igen? ratings är summan per spel, { starts, ends, yes, maybe, no }.
    fun: null, // svaren efter spelet som just är slut: { game, votes: { mobil: 'yes' | 'maybe' | 'no' } }
    ratings: {},
    foton: {}, // foton som värden har lagt upp på servern: nyckel -> { v, by, licens }. Följer med mellan kvällarna.
  };
}

// Fyller på fält som saknas i ett läge som sparats av en äldre version.
export function normalize(room) {
  room.settings ??= {};
  // Den första versionen av Syna hade en kontrollant och egna inställningar. Kontrollanten blir publik.
  for (const d of Object.values(room.devices)) if (d.role === 'judge') d.role = 'audience';
  for (const k of ['material', 'long', 'practice']) delete room.settings[k];
  room.records ??= {};
  room.gallery ??= []; // galleriet: tavlorna från Kludd och gubbarna från Gubben
  // Slutstation från före resväskan hade sex resor som förval, frågor som gick att stänga av och en hemresa.
  if (room.settings.plats !== undefined) room.settings.resor = 4;
  for (const k of ['plats', 'hemresa']) delete room.settings[k];
  delete room.hemresor;
  room.settings.resor ??= 4; // antal resor i Slutstation
  room.settings.hogtalare ??= ''; // högtalaren för musiken och husets röst, eller ingen
  room.settings.lage ??= 'blandat'; // Slutstation: blandat, bara vuxna eller bara barn
  room.settings.konduktor ??= true; // husets röst läser upp i högtalaren
  room.settings.ljus ??= false; // lamporna följer spelet
  room.settings.ljusrum ??= []; // rummen vars lampor är med. Tomt: högtalarens rum
  room.settings.mal ??= 8; // Låtlinjen: så många låtar i linjen vinner
  room.settings.tempo ??= 'lugn'; // Låtlinjen: hur bråttom laget i tur har
  // Låtlinjen: en i taget med stöld, eller alla samtidigt. null: det beror på hur många lagen är. Hette förut steal, och var
  // då på från början.
  if (room.settings.turns === undefined) room.settings.turns = room.settings.steal === false ? false : null;
  delete room.settings.steal;
  if (!['latar', 'foton'].includes(room.settings.kort)) room.settings.kort = 'latar'; // Låtlinjen: låtar eller familjens foton
  room.settings.drawers ??= 3; // Kludd: så många ritar varje bild
  room.foton ??= {}; // foton som värden har lagt upp på servern
  room.speakers ??= []; // högtalarna som Home Assistant har, hämtade av servern
  room.rum ??= []; // rummen med lampor, hämtade av servern
  room.paus ??= null; // { at } medan spelet är pausat
  room.ljudskarm = null; // surfplattan som låter anmäler sig på nytt när den ansluter
  room.prov = null;
  delete room.online; // ingen är ansluten än
  delete room.gubben; // Gubben är ersatt av Kludd
  room.travelled ??= []; // resedagboken i Slutstation
  room.spelat ??= {}; // det som har varit framme i Syna och de andra spelen, senast sist (games/kit.js)
  room.vote ??= freshVote(); // omröstningen om nästa spel
  room.people = (Array.isArray(room.people) ? room.people : []).filter((p) => p && typeof p.id === 'string' && typeof p.name === 'string'); // sällskapet
  room.ratings ??= {}; // hur många som vill spela igen, per spel
  room.fun ??= null;
  // Ett spel som inte finns längre, eller ett läge från före valet av spel, får förvalt spel.
  if (!Object.hasOwn(GAMES, room.game)) { room.phase = 'lobby'; room.game = DEFAULT_GAME; }
  if (room.syna && room.syna.v !== 4) room.syna = null; // ett spel som sparats i en äldre form går inte att spela vidare
  if (room.rummet && !GAMES.rummet.readable(room.rummet)) room.rummet = null; // och inte Rummet svarar från före seriestilen, eller med en fråga som är borttagen
  if (room.kludd && room.kludd.v !== 3) room.kludd = null; // Kludd från när den som var snabbast svarade för laget
  if (room.slutstation && room.slutstation.v !== 2) room.slutstation = null; // och Slutstation från före resväskan
  if (room.grottan && room.grottan.v !== 2) room.grottan = null; // och Grottan från när laget valde som ett
  if (room.latlinjen && room.latlinjen.v !== 2) room.latlinjen = null; // och Låtlinjen från när första trycket i laget gällde
  if (room.phase !== 'game' || !room[room.game]) room.phase = 'lobby';
  if (room.phase !== 'game') room.paus = null;
  return room;
}

export function addDevice(room, token, id) {
  room.devices[token] ??= { id, role: null, team: null, name: '' };
  return room.devices[token];
}

// Under ett spel kan spelet låsa platserna en stund, till exempel medan buden är hemliga.
const seatLocked = (room, dev, msg) => (room.phase === 'game' ? GAMES[room.game].seatLocked?.(room, dev, msg) ?? null : null);

const clean = (s, max) => String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, max);

// Pausen: spelets klocka står still, och när spelet går vidare flyttas alla tider i spelet lika mycket framåt.
// Alla tider i spelen är millisekunder sedan 1970, och inget annat tal i dem är så stort.
const TIDER_FRAN = 1e12;
function shiftTimes(x, ms) {
  for (const k of Object.keys(x)) {
    if (typeof x[k] === 'number') { if (x[k] > TIDER_FRAN) x[k] += ms; } else if (x[k] && typeof x[k] === 'object') shiftTimes(x[k], ms);
  }
}
function resume(room, now) {
  if (!room.paus) return;
  shiftTimes(room[room.game], Math.max(0, now - room.paus.at));
  room.paus = null;
}

// Mobilen lämnar sin plats, och de som satte sig med den följer med. Väljer den ett nytt lag sitter de där.
function unseat(room, dev) {
  const folk = room.people.filter((p) => p.team && p.dev === dev.id);
  if (folk.length) dev.folk = folk.map((p) => p.id);
  for (const p of folk) p.team = null;
  dev.role = null;
  dev.team = null;
}

// Ett spel är slut när ställningen visas. Då går det att spela en gång till eller gå tillbaka till foajén
// direkt från surfplattan, och mobilerna får frågan om de vill spela igen.
export const atEnd = (room) => room.phase === 'game' && room[room.game]?.step === 'end' && !room.paus;
export const FUN = ['yes', 'maybe', 'no'];
const rating = (room, game) => (room.ratings[game] ??= { starts: 0, ends: 0, yes: 0, maybe: 0, no: 0 });
// Första gången spelet står på slutet öppnas frågan, och spelet räknas som spelat till slut.
function opened(room) {
  if (!atEnd(room) || room.fun) return false;
  const told = GAMES[room.game].told?.(room) ?? null; // spelet har redan ställt frågan
  room.fun = { game: room.game, votes: {}, told };
  const r = rating(room, room.game);
  r.ends += 1;
  for (const k of FUN) r[k] += told?.[k] ?? 0;
  return true;
}
export const funCount = (fun) => Object.fromEntries(FUN.map((k) => [k, (fun?.told?.[k] ?? 0) + Object.values(fun?.votes ?? {}).filter((v) => v === k).length]));

// En figur som ingen annan i sällskapet har, så länge de räcker.
function freeFigure(people, rng) {
  const used = Array.from({ length: FIGURES }, (_, i) => people.filter((p) => p.fig === i).length);
  const free = used.flatMap((n, i) => (n === Math.min(...used) ? [i] : []));
  return free[Math.floor(rng() * free.length)];
}

// Den i sällskapet som ett meddelande gäller, om mobilen får ändra på den: värden får alla, ett lag får sina egna
// och dem som inte sitter i något lag ikväll.
function person(room, dev, isAdmin, id) {
  const p = room.people.find((x) => x.id === id);
  if (!p) return { err: 'personen finns inte' };
  if (!isAdmin && !(dev?.role === 'team' && (!p.team || p.team === dev.team))) return { err: `${p.name} sitter i ett annat lag` };
  return { p };
}

// Alla väljer lag på nytt. Sällskapet finns kvar, men ingen sitter någonstans.
function everyoneUp(room) {
  for (const d of Object.values(room.devices)) { unseat(room, d); delete d.folk; }
  for (const p of room.people) p.team = null;
}

// Tar emot en avsikt från en enhet. Returnerar null om den gick igenom, annars en feltext.
export function apply(room, token, msg, isAdmin = false, now = Date.now(), rng = Math.random) {
  const err = handle(room, token, msg, isAdmin, now, rng);
  if (!err) room.touched = now; // när någon senast gjorde något
  return err;
}
function handle(room, token, msg, isAdmin, now, rng) {
  if (!msg || typeof msg !== 'object') return 'okänt meddelande';
  const dev = token ? room.devices[token] : null;
  switch (msg?.t) {
    case 'choose': {
      if (!dev) return 'okänd enhet';
      if (!ROLES.includes(msg.role)) return 'okänd roll';
      if (msg.role === 'team' && !room.teams.some((t) => t.id === msg.team)) return 'okänt lag';
      const locked = seatLocked(room, dev, msg);
      if (locked) return locked;
      unseat(room, dev);
      dev.role = msg.role;
      dev.team = msg.role === 'team' ? msg.team : null;
      if (dev.team) {
        for (const p of room.people) if (!p.team && dev.folk?.includes(p.id)) Object.assign(p, { team: dev.team, seen: now });
        delete dev.folk;
      }
      if (msg.name !== undefined) dev.name = clean(msg.name, 20);
      return null;
    }
    case 'leave': {
      if (!dev) return 'okänd enhet';
      const locked = seatLocked(room, dev, msg);
      if (locked) return locked;
      unseat(room, dev);
      return null;
    }
    case 'setTeamCount': {
      if (!isAdmin) return 'bara värden får göra det';
      if (room.phase !== 'lobby') return 'antalet lag kan bara ändras i lobbyn';
      const n = Number(msg.count);
      if (!Number.isInteger(n) || n < MIN_TEAMS || n > MAX_TEAMS) return `antal lag måste vara ${MIN_TEAMS}–${MAX_TEAMS}`;
      while (room.teams.length < n) {
        const next = TEAM_PRESETS.find((p) => !room.teams.some((t) => t.id === p.id));
        room.teams.push({ ...next });
      }
      while (room.teams.length > n) {
        const next = fewer(room);
        if (next.used && !msg.sure) return `det sitter folk i lag ${room.teams.find((t) => t.id === next.id).name}`;
        const [gone] = room.teams.splice(room.teams.findIndex((t) => t.id === next.id), 1);
        for (const d of Object.values(room.devices)) if (d.team === gone.id) unseat(room, d);
        for (const p of room.people) if (p.team === gone.id) p.team = null;
      }
      return null;
    }
    // Laget väljer sitt namn själv i lobbyn. Värden kan rätta ett namn, också under spelet.
    case 'renameTeam': {
      const team = room.teams.find((t) => t.id === msg.team);
      if (!team) return 'okänt lag';
      if (!isAdmin) {
        if (!dev || dev.role !== 'team' || dev.team !== team.id) return 'bara laget självt får byta sitt namn';
        if (room.phase !== 'lobby') return 'namnet byts i lobbyn';
      }
      const name = clean(msg.name, 14);
      if (!name) return 'namnet får inte vara tomt';
      if (room.teams.some((t) => t !== team && t.name.toLowerCase() === name.toLowerCase())) return 'ett annat lag heter redan så';
      team.name = name;
      return null;
    }
    case 'kick': {
      if (!isAdmin) return 'bara värden får göra det';
      const target = Object.values(room.devices).find((d) => d.id === msg.device);
      if (!target) return 'okänd enhet';
      unseat(room, target);
      return null;
    }
    case 'vote': {
      if (!dev) return 'okänd enhet';
      if (room.phase !== 'lobby') return 'man röstar i lobbyn';
      if (room.vote.result) return 'omröstningen är avgjord';
      if (typeof msg.game !== 'string' || !Object.hasOwn(GAMES, msg.game)) return 'okänt spel';
      room.vote.votes[dev.id] = msg.game;
      delete room.vote.picked;
      return null;
    }
    case 'voteClose': {
      if (!isAdmin) return 'bara värden får göra det';
      if (room.phase !== 'lobby') return 'man röstar i lobbyn';
      if (room.vote.endsAt || room.vote.result) return 'omröstningen stänger redan';
      if (!Object.values(voteCounts(room)).some(Boolean)) return 'ingen har röstat än';
      room.vote.endsAt = now + VOTE_MS;
      return null;
    }
    case 'voteReset': {
      if (!isAdmin) return 'bara värden får göra det';
      room.vote = freshVote();
      return null;
    }
    case 'reset': {
      if (!isAdmin) return 'bara värden får göra det';
      room.vote = freshVote();
      room.phase = 'lobby';
      room.paus = null;
      room[room.game] = null;
      room.fun = null;
      everyoneUp(room);
      return null;
    }
    // Sällskapet. En ny person får namn och figur och hamnar i mobilens lag. Med id ändras den som redan finns.
    case 'person': {
      if (!isAdmin && dev?.role !== 'team') return 'välj lag först';
      const name = clean(msg.name, 12);
      if (!name) return 'skriv ett namn';
      const fig = Number.isInteger(msg.fig) && msg.fig >= 0 && msg.fig < FIGURES ? msg.fig : null;
      if (msg.id !== undefined) {
        const { p, err } = person(room, dev, isAdmin, msg.id);
        if (err) return err;
        if (room.people.some((x) => x !== p && x.name.toLowerCase() === name.toLowerCase())) return `${name} finns redan`;
        p.name = name;
        if (fig != null) p.fig = fig;
        return null;
      }
      if (isAdmin && !dev) return 'nya läggs till från lagets mobil';
      const old = room.people.find((x) => x.name.toLowerCase() === name.toLowerCase());
      // Samma namn en gång till är samma person, som sätter sig igen.
      if (old && old.team && old.team !== dev.team) return `${old.name} sitter i ett annat lag`;
      if (old) { Object.assign(old, { team: dev.team, dev: dev.id, seen: now }); return null; }
      if (room.people.length >= MAX_PEOPLE) {
        // Den som har varit borta längst får ge plats.
        const away = room.people.filter((x) => !x.team).sort((a, b) => (a.seen ?? 0) - (b.seen ?? 0))[0];
        if (!away) return 'sällskapet är fullt';
        room.people.splice(room.people.indexOf(away), 1);
      }
      room.people.push({ id: `p${Math.floor(rng() * 36 ** 4).toString(36)}${now.toString(36)}`.slice(0, 14), name, fig: fig ?? freeFigure(room.people, rng), pic: 0, team: dev.team, dev: dev.id, seen: now });
      return null;
    }
    case 'seat': {
      if (!isAdmin && dev?.role !== 'team') return 'välj lag först';
      const { p, err } = person(room, dev, isAdmin, msg.id);
      if (err) return err;
      if (msg.on && !dev) return 'laget sätter sig från sin egen mobil';
      Object.assign(p, msg.on ? { team: dev.team, dev: dev.id, seen: now } : { team: null });
      return null;
    }
    case 'personDel': {
      if (!isAdmin) return 'bara värden får ta bort någon';
      const i = room.people.findIndex((x) => x.id === msg.id);
      if (i < 0) return 'personen finns inte';
      room.people.splice(i, 1);
      return null;
    }
    // Ett foto är sparat (server.js). Det säger servern själv.
    case 'facePic': {
      if (!isAdmin) return 'bara servern säger det';
      const p = room.people.find((x) => x.id === msg.id);
      if (!p) return 'personen finns inte';
      p.pic = now;
      return null;
    }
    // Efter spelet: vill ni spela det igen? Ett svar per mobil, och det går att ändra sig.
    case 'fun': {
      if (!dev?.role) return 'välj lag först';
      if (!room.fun) return 'frågan är stängd';
      if (room.fun.told) return 'rummet har redan svarat';
      if (!FUN.includes(msg.a)) return 'okänt svar';
      const r = rating(room, room.fun.game);
      const old = room.fun.votes[dev.id];
      if (old) r[old] -= 1;
      room.fun.votes[dev.id] = msg.a;
      r[msg.a] += 1;
      return null;
    }
    // När spelet är slut: samma spel en gång till, med samma lag, eller tillbaka till foajén.
    case 'again':
    case 'toLobby': {
      if (!isAdmin) return 'tryck på surfplattan';
      if (!atEnd(room)) return 'spelet är inte slut än';
      room.phase = 'lobby';
      room[room.game] = null;
      room.fun = null;
      return msg.t === 'again' ? handle(room, null, { t: 'start' }, true, now, rng) : null;
    }
    case 'setKonduktor': {
      if (!isAdmin) return 'bara värden får göra det';
      if (room.phase !== 'lobby') return 'inställningen kan bara ändras i lobbyn';
      room.settings.konduktor = Boolean(msg.on);
      return null;
    }
    case 'setSteal': {
      if (!isAdmin) return 'bara värden får göra det';
      if (room.phase !== 'lobby') return 'inställningen kan bara ändras i lobbyn';
      if (typeof msg.on !== 'boolean') return 'välj på eller av';
      room.settings.turns = msg.on;
      return null;
    }
    case 'setTempo': {
      if (!isAdmin) return 'bara värden får göra det';
      if (room.phase !== 'lobby') return 'inställningen kan bara ändras i lobbyn';
      if (!['lugn', 'snabb', 'hets'].includes(msg.tempo)) return 'välj lugnt, snabbt eller hets';
      room.settings.tempo = msg.tempo;
      return null;
    }
    case 'setKort': {
      if (!isAdmin) return 'bara värden får göra det';
      if (room.phase !== 'lobby') return 'inställningen kan bara ändras i lobbyn';
      if (!['latar', 'foton'].includes(msg.kort)) return 'välj låtar eller foton';
      room.settings.kort = msg.kort;
      return null;
    }
    case 'setMal': {
      if (!isAdmin) return 'bara värden får göra det';
      if (room.phase !== 'lobby') return 'inställningen kan bara ändras i lobbyn';
      if (![6, 8, 10].includes(msg.n)) return 'målet måste vara 6, 8 eller 10 låtar';
      room.settings.mal = msg.n;
      return null;
    }
    case 'setResor': {
      if (!isAdmin) return 'bara värden får göra det';
      if (room.phase !== 'lobby') return 'inställningen kan bara ändras i lobbyn';
      if (![2, 4, 6].includes(msg.n)) return 'antal resor måste vara 2, 4 eller 6';
      room.settings.resor = msg.n;
      return null;
    }
    // Ett foto har lagts upp på servern, i alla sina sex versioner. Servern säger det själv när den
    // sista versionen är sparad, och spelen får då visa fotot. by och licens visas med den skarpa bilden.
    case 'foto': {
      if (!isAdmin) return 'bara servern säger det';
      if (typeof msg.key !== 'string' || !FOTO_KEY.test(msg.key)) return 'ogiltig nyckel';
      const text = (x) => (typeof x === 'string' ? x.replace(/[\u0000-\u001f<>]/g, ' ').trim().slice(0, 80) : '');
      room.foton[msg.key] = { v: now, by: text(msg.by), licens: text(msg.licens) };
      return null;
    }
    case 'fotoBort': {
      if (!isAdmin) return 'bara värden får göra det';
      if (typeof msg.key !== 'string' || !Object.hasOwn(room.foton, msg.key)) return 'fotot finns inte';
      delete room.foton[msg.key];
      return null;
    }
    // Kvällens program i Slutstation: bestämda resor i stället för lottade. Tomt betyder lottade.
    case 'setProgram': {
      if (!isAdmin) return 'bara värden får göra det';
      if (room.phase !== 'lobby') return 'inställningen kan bara ändras i lobbyn';
      if (msg.id !== '' && !(typeof msg.id === 'string' && Object.hasOwn(PROGRAM, msg.id))) return 'okänt program';
      room.settings.program = msg.id;
      return null;
    }
    case 'setLage': {
      if (!isAdmin) return 'bara värden får göra det';
      if (room.phase !== 'lobby') return 'inställningen kan bara ändras i lobbyn';
      if (!['blandat', 'vuxen', 'barn'].includes(msg.lage)) return 'okänt läge';
      room.settings.lage = msg.lage;
      return null;
    }
    // Lamporna får slås av och på också mitt i ett spel, om det blir för mörkt eller stör någon.
    case 'setLjus': {
      if (!isAdmin) return 'bara värden får göra det';
      room.settings.ljus = Boolean(msg.on);
      return null;
    }
    case 'setLjusrum': {
      if (!isAdmin) return 'bara värden får göra det';
      if (room.phase !== 'lobby') return 'rummen väljs i lobbyn';
      if (typeof msg.id !== 'string' || !(room.rum ?? []).some((r) => r.id === msg.id)) return 'okänt rum';
      const rest = room.settings.ljusrum.filter((id) => id !== msg.id);
      room.settings.ljusrum = msg.on ? [...rest, msg.id] : rest;
      if (msg.on) room.settings.ljus = true;
      return null;
    }
    // Värden provar högtalaren och lamporna före kvällen. Servern gör det och släpper dem igen (tick).
    case 'provaHus': {
      if (!isAdmin) return 'bara värden får göra det';
      if (room.phase !== 'lobby') return 'prova i lobbyn';
      room.prov = now;
      return null;
    }
    case 'paus': {
      if (!isAdmin) return 'bara värden och storbilden kan pausa';
      if (room.phase !== 'game') return 'inget spel pågår';
      if (msg.on) room.paus ??= { at: now };
      else resume(room, now);
      return null;
    }
    case 'setHogtalare': {
      if (!isAdmin) return 'bara värden får göra det';
      if (room.phase !== 'lobby') return 'inställningen kan bara ändras i lobbyn';
      if (msg.id !== '' && !(room.speakers ?? []).some((s) => s.id === msg.id)) return 'okänd högtalare';
      room.settings.hogtalare = msg.id;
      return null;
    }
    case 'setGame': {
      if (!isAdmin) return 'bara värden får välja spel';
      if (room.phase !== 'lobby') return 'spelet kan bara väljas i lobbyn';
      if (typeof msg.game !== 'string' || !Object.hasOwn(GAMES, msg.game)) return 'okänt spel';
      room.game = msg.game;
      if (Object.keys(room.vote.votes).length) room.vote.picked = true;
      return null;
    }
    case 'start': {
      if (!isAdmin) return 'bara värden får starta';
      if (room.phase !== 'lobby') return 'spelet är redan igång';
      if (votesFirst(room)) return room.vote.endsAt ? 'rösterna räknas just nu' : 'räkna rösterna först, eller välj ett spel';
      const [min, max] = GAMES[room.game].meta.teams;
      if (room.teams.length < min || room.teams.length > max) return `${GAMES[room.game].meta.name} spelas med ${min}–${max} lag`;
      const err = GAMES[room.game].start(room, now, rng);
      if (!err) {
        room.vote = freshVote(); // nästa omröstning börjar från noll
        room.fun = null;
        rating(room, room.game).starts += 1;
        room.prov = null; // provet av ljud och lampor är slut när spelet tar över dem
      }
      return err;
    }
    case 'endGame': {
      if (!isAdmin) return 'bara värden får avsluta';
      if (room.phase !== 'game') return 'inget spel pågår';
      room.phase = 'lobby';
      room[room.game] = null;
      room.paus = null;
      room.fun = null;
      return null;
    }
    default:
      // Allt annat hör till spelet som pågår.
      if (room.phase === 'game' && room.paus) return 'spelet är pausat';
      if (room.phase === 'game') return GAMES[room.game].apply(room, { device: dev, isAdmin }, msg, now, rng);
      return 'okänt meddelande';
  }
}

// Det en viss enhet får se av läget. Token lämnar aldrig servern till någon annan än ägaren,
// och här ska också hemliga bud filtreras bort när ronderna byggs.
// skarm är surfplattans eget nummer, så att den får veta om det är den som ska låta.
export function viewFor(room, token, kind, online = new Set(), skarm = null) {
  const entries = Object.entries(room.devices);
  const pub = ([tok, d]) => ({ id: d.id, name: d.name, online: online.has(tok) });
  const me = token ? room.devices[token] : null;
  const view = {
    v: room.v,
    game: room.game,
    phase: room.phase,
    teams: room.teams.map((t) => ({
      ...t,
      devices: entries.filter(([, d]) => d.role === 'team' && d.team === t.id).map(pub),
    })),
    audience: entries.filter(([, d]) => d.role === 'audience').map(pub),
    me: me ? { id: me.id, role: me.role, team: me.team, name: me.name } : null,
    settings: room.settings,
    games: GAME_LIST,
    paus: room.paus ? { at: room.paus.at } : null,
    people: room.people.filter((p) => p.team || room.phase === 'lobby').map((p) => ({ id: p.id, name: p.name, fig: p.fig, pic: p.pic, team: p.team, ...(me && p.team && p.dev === me.id ? { mine: true } : {}) })),
  };
  if (atEnd(room) && room.fun) view.fun = { ...funCount(room.fun), told: Boolean(room.fun.told), mine: me ? room.fun.votes[me.id] ?? null : null, of: entries.filter(([tok, d]) => d.role && online.has(tok)).length };
  if (room.phase === 'lobby') view.ratings = room.ratings;
  if (kind === 'stage') view.ljud = { jag: skarm != null && room.ljudskarm === skarm, finns: Boolean(room.ljudskarm) };
  if (room.phase === 'game') {
    view[room.game] = GAMES[room.game].view(room, { device: me, isAdmin: kind === 'admin', stage: kind === 'stage' });
  }
  if (room.phase === 'lobby') view.vote = voteView(room, me);
  if (room.phase === 'lobby' && ['stage', 'admin'].includes(kind)) view.fewer = fewer(room);
  if (kind === 'admin') {
    view.unseated = entries.filter(([tok, d]) => !d.role && online.has(tok)).length;
    view.speakers = room.speakers ?? [];
    view.rum = room.rum ?? [];
    view.prov = room.prov;
    view.fotokort = Array.isArray(room.fotokort) ? room.fotokort.length : 0; // Låtlinjen: hur många foton servern har, inte vilka
    // Vilka foton som finns på servern, och vilka kvällens program vill ha. Värdens webbläsare hämtar dem
    // och gör versionerna. Titlarna säger vart resorna går, och ritas därför aldrig på sidan.
    view.foton = Object.keys(room.foton ?? {});
    const program = PROGRAM[room.settings.program];
    view.fotoJobb = program ? program.resor.map((r, i) => (r.foto ? { key: `${room.settings.program}-${i + 1}`, ...r.foto } : null)).filter(Boolean) : [];
  }
  return view;
}

// Händelseloggen (server/log.js). Nyckeln säger när det finns något nytt att skriva.
export function logKey(room) {
  return `${room.phase}|${room.phase === 'game' ? GAMES[room.game].logKey?.(room) ?? '' : ''}`;
}

// En rad till loggen: storbildens vy i korthet. Den går genom viewFor som allt annat en klient får se,
// så att ett hemligt bud aldrig hamnar i loggen. Mobilernas namn och token följer inte med.
export function logEntry(room) {
  const view = viewFor(room, null, 'stage');
  const game = view[room.game] && GAMES[room.game].logEntry ? GAMES[room.game].logEntry(view[room.game]) : {};
  return { game: room.game, phase: room.phase, teams: Object.fromEntries(view.teams.map((t) => [t.id, t.name])), ...game };
}

// Enheter som varken har en roll eller är anslutna behöver inte sparas.
export function prune(room, online = new Set()) {
  for (const [tok, d] of Object.entries(room.devices)) {
    if (!d.role && !online.has(tok)) delete room.devices[tok];
  }
}

// Låter spelet som pågår sköta sin klocka. Returnerar true om läget ändrades.
export function tick(room, now = Date.now(), rng = Math.random) {
  if (opened(room)) return true;
  const still = room.touched ? now - room.touched : 0;
  if (still > OVER_MS && atEnd(room)) { handle(room, null, { t: 'toLobby' }, true, now, rng); return true; }
  if (room.phase === 'lobby') {
    if (still > NIGHT_MS) { everyoneUp(room); room.vote = freshVote(); room.touched = null; return true; }
    const klar = room.prov != null && now - room.prov > PROV_MS;
    if (klar) room.prov = null;
    return decideVote(room, now, rng) || klar;
  }
  return room.phase === 'game' && !room.paus ? GAMES[room.game].tick(room, now, rng) : false;
}

// Rösterna som räknas: bara från mobiler som finns kvar. Spelen i samma ordning som i listan.
function voteCounts(room) {
  const ids = new Set(Object.values(room.devices).map((d) => d.id));
  const counts = Object.fromEntries(GAME_LIST.map((g) => [g.id, 0]));
  for (const [id, game] of Object.entries(room.vote.votes)) if (ids.has(id) && Object.hasOwn(counts, game)) counts[game] += 1;
  return counts;
}

// Rösterna pekar på något annat än det valda spelet, och ingen har räknat dem. Då räknas de innan spelet startar, så att
// ingen har röstat i onödan. Väljer någon ett spel för hand efter det gäller det valet, tills nästa röst.
function votesFirst(room) {
  const { result, picked } = room.vote;
  const counts = voteCounts(room);
  const max = Math.max(...Object.values(counts));
  return !result && !picked && max > 0 && (counts[room.game] < max || Object.values(counts).filter((n) => n === max).length > 1);
}

// Laget som försvinner när det blir ett färre: det sista som ingen har satt sig i, annars det sista. used säger att det
// sitter folk där, och då frågar skärmarna först.
function fewer(room) {
  if (room.teams.length <= MIN_TEAMS) return null;
  const used = (t) => Object.values(room.devices).some((d) => d.team === t.id) || room.people.some((p) => p.team === t.id);
  const team = room.teams.findLast((t) => !used(t)) ?? room.teams.at(-1);
  return { id: team.id, used: used(team) };
}

// När nedräkningen är slut vinner spelet med flest röster. Vid lika lottar servern, och storbilden
// låter ett lyckohjul landa på det lottade spelet. Det valda spelet blir kvällens nästa spel.
function decideVote(room, now, rng) {
  const v = room.vote;
  if (!v.endsAt || now < v.endsAt || v.result) return false;
  v.endsAt = null;
  const counts = voteCounts(room);
  const max = Math.max(...Object.values(counts));
  if (max === 0) return true; // alla som röstade har gått
  const tied = Object.keys(counts).filter((g) => counts[g] === max);
  const game = tied[Math.floor(rng() * tied.length)];
  v.result = { game, tied, at: now };
  room.game = game;
  return true;
}

// Det mobilerna och storbilden ser: antal röster och en prick per röst i röstarens lagfärg, och den egna rösten.
// Vem som röstade på vad syns inte.
function voteView(room, me) {
  const color = new Map(room.teams.map((t) => [t.id, t.color]));
  const byId = new Map(Object.values(room.devices).map((d) => [d.id, d]));
  const dots = Object.fromEntries(GAME_LIST.map((g) => [g.id, []]));
  for (const [id, game] of Object.entries(room.vote.votes)) {
    const d = byId.get(id);
    if (d && dots[game]) dots[game].push(d.role === 'team' ? color.get(d.team) ?? '#9AA3AE' : '#9AA3AE');
  }
  for (const list of Object.values(dots)) list.sort();
  return {
    counts: voteCounts(room),
    dots,
    mine: me ? room.vote.votes[me.id] ?? null : null,
    endsAt: room.vote.endsAt,
    result: room.vote.result,
    first: votesFirst(room), // rösterna ska räknas innan spelet kan starta
    wheelMs: WHEEL_MS,
  };
}

export function isValidRoom(room) {
  return Boolean(room && Array.isArray(room.teams) && room.teams.length >= MIN_TEAMS
    && room.devices && typeof room.devices === 'object' && typeof room.v === 'number');
}
