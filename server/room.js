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
export const WHEEL_MS = 4500; // lyckohjulet när flera spel fick lika många röster

// Omröstningen i lobbyn: en röst per mobil, på enhetens publika id. Värden stänger den.
const freshVote = () => ({ votes: {}, endsAt: null, result: null });

export function newRoom(teamCount = 4) {
  const n = Math.min(MAX_TEAMS, Math.max(MIN_TEAMS, Math.trunc(Number(teamCount)) || 4));
  return {
    v: 0,
    game: DEFAULT_GAME,
    phase: 'lobby',
    teams: TEAM_PRESETS.slice(0, n).map((t) => ({ ...t })),
    devices: {}, // hemlig token -> { id, role, team, name }
    settings: { resor: 6, plats: true, hogtalare: '', lage: 'blandat', konduktor: true, ljus: false, ljusrum: [], hemresa: true, mal: 8, steal: true, tempo: 'lugn', kort: 'latar', drawers: 3 },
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
    hemresor: [], // familjens egna resmål till hemresan i Slutstation. Följer med mellan kvällarna.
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
  room.settings.resor ??= 6; // antal resor i Slutstation
  room.settings.plats ??= true; // frågan på plats efter varje resa i Slutstation
  room.settings.hogtalare ??= ''; // högtalaren för musiken och husets röst, eller ingen
  room.settings.lage ??= 'blandat'; // Slutstation: blandat, bara vuxna eller bara barn
  room.settings.konduktor ??= true; // husets röst läser upp i högtalaren
  room.settings.ljus ??= false; // lamporna följer spelet
  room.settings.ljusrum ??= []; // rummen vars lampor är med. Tomt: högtalarens rum
  room.settings.hemresa ??= true; // Slutstation: hemresan efter slutställningen
  room.settings.mal ??= 8; // Låtlinjen: så många låtar i linjen vinner
  room.settings.tempo ??= 'lugn'; // Låtlinjen: hur bråttom laget i tur har
  room.settings.steal ??= false; // Låtlinjen: en i taget, med stöld
  if (!['latar', 'foton'].includes(room.settings.kort)) room.settings.kort = 'latar'; // Låtlinjen: låtar eller familjens foton
  room.settings.drawers ??= 3; // Kludd: så många ritar varje bild
  room.hemresor ??= []; // familjens egna resmål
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
  // Ett spel som inte finns längre, eller ett läge från före valet av spel, får förvalt spel.
  if (!Object.hasOwn(GAMES, room.game)) { room.phase = 'lobby'; room.game = DEFAULT_GAME; }
  if (room.syna && room.syna.v !== 2) room.syna = null; // Syna från före auktionen går inte att spela vidare
  if (room.rummet && room.rummet.v !== 2) room.rummet = null; // och inte Rummet svarar från före seriestilen
  if (room.kludd && room.kludd.v !== 1) room.kludd = null;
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

function unseat(dev) {
  dev.role = null;
  dev.team = null;
}

// Tar emot en avsikt från en enhet. Returnerar null om den gick igenom, annars en feltext.
export function apply(room, token, msg, isAdmin = false, now = Date.now(), rng = Math.random) {
  if (!msg || typeof msg !== 'object') return 'okänt meddelande';
  const dev = token ? room.devices[token] : null;
  switch (msg?.t) {
    case 'choose': {
      if (!dev) return 'okänd enhet';
      if (!ROLES.includes(msg.role)) return 'okänd roll';
      if (msg.role === 'team' && !room.teams.some((t) => t.id === msg.team)) return 'okänt lag';
      const locked = seatLocked(room, dev, msg);
      if (locked) return locked;
      dev.role = msg.role;
      dev.team = msg.role === 'team' ? msg.team : null;
      if (msg.name !== undefined) dev.name = clean(msg.name, 20);
      return null;
    }
    case 'leave': {
      if (!dev) return 'okänd enhet';
      const locked = seatLocked(room, dev, msg);
      if (locked) return locked;
      unseat(dev);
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
        const gone = room.teams.pop();
        for (const d of Object.values(room.devices)) if (d.team === gone.id) unseat(d);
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
      unseat(target);
      return null;
    }
    case 'vote': {
      if (!dev) return 'okänd enhet';
      if (room.phase !== 'lobby') return 'man röstar i lobbyn';
      if (room.vote.result) return 'omröstningen är avgjord';
      if (typeof msg.game !== 'string' || !Object.hasOwn(GAMES, msg.game)) return 'okänt spel';
      room.vote.votes[dev.id] = msg.game;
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
      for (const d of Object.values(room.devices)) unseat(d);
      return null;
    }
    case 'setPlats':
    case 'setKonduktor':
    case 'setHemresa': {
      if (!isAdmin) return 'bara värden får göra det';
      if (room.phase !== 'lobby') return 'inställningen kan bara ändras i lobbyn';
      room.settings[{ setPlats: 'plats', setKonduktor: 'konduktor', setHemresa: 'hemresa' }[msg.t]] = Boolean(msg.on);
      return null;
    }
    case 'setSteal': {
      if (!isAdmin) return 'bara värden får göra det';
      if (room.phase !== 'lobby') return 'inställningen kan bara ändras i lobbyn';
      if (typeof msg.on !== 'boolean') return 'välj på eller av';
      room.settings.steal = msg.on;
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
      if (![4, 6].includes(msg.n)) return 'antal resor måste vara 4 eller 6';
      room.settings.resor = msg.n;
      return null;
    }
    // Familjens egna resmål till hemresan: ett namn, en plats och en till tre ledtrådar med egna ord.
    case 'hemresaAdd': {
      if (!isAdmin) return 'bara värden får göra det';
      if (room.phase !== 'lobby') return 'resmål läggs till i lobbyn';
      const name = clean(msg.name, 30);
      const clues = (Array.isArray(msg.clues) ? msg.clues : []).map((c) => clean(c, 70)).filter(Boolean).slice(0, 3);
      if (!name) return 'resmålet behöver ett namn';
      if (!clues.length) return 'skriv minst en ledtråd';
      if (!Number.isFinite(msg.lat) || !Number.isFinite(msg.lon) || Math.abs(msg.lat) > 85 || Math.abs(msg.lon) > 180) return 'tryck på kartan där resmålet ligger';
      if (room.hemresor.length >= 10) return 'det får plats tio egna resmål';
      room.hemresor.push({ id: `h${Date.now().toString(36)}${rng().toString(36).slice(2, 6)}`, name, lat: Math.round(msg.lat * 1e4) / 1e4, lon: Math.round(msg.lon * 1e4) / 1e4, clues });
      return null;
    }
    case 'hemresaDel': {
      if (!isAdmin) return 'bara värden får göra det';
      if (room.phase !== 'lobby') return 'resmål tas bort i lobbyn';
      const i = room.hemresor.findIndex((h) => h.id === msg.id);
      if (i < 0) return 'okänt resmål';
      room.hemresor.splice(i, 1);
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
      return null;
    }
    case 'start': {
      if (!isAdmin) return 'bara värden får starta';
      if (room.phase !== 'lobby') return 'spelet är redan igång';
      const [min, max] = GAMES[room.game].meta.teams;
      if (room.teams.length < min || room.teams.length > max) return `${GAMES[room.game].meta.name} spelas med ${min}–${max} lag`;
      const err = GAMES[room.game].start(room, now, rng);
      if (!err) {
        room.vote = freshVote(); // nästa omröstning börjar från noll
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
  };
  if (kind === 'stage') view.ljud = { jag: skarm != null && room.ljudskarm === skarm, finns: Boolean(room.ljudskarm) };
  if (room.phase === 'game') {
    view[room.game] = GAMES[room.game].view(room, { device: me, isAdmin: kind === 'admin', stage: kind === 'stage' });
  }
  if (room.phase === 'lobby') view.vote = voteView(room, me);
  if (kind === 'admin') {
    view.unseated = entries.filter(([tok, d]) => !d.role && online.has(tok)).length;
    view.speakers = room.speakers ?? [];
    view.rum = room.rum ?? [];
    view.prov = room.prov;
    view.hemresor = room.hemresor ?? []; // bara värden ser familjens resmål i förväg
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
  if (room.phase === 'lobby') {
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
    wheelMs: WHEEL_MS,
  };
}

export function isValidRoom(room) {
  return Boolean(room && Array.isArray(room.teams) && room.teams.length >= MIN_TEAMS
    && room.devices && typeof room.devices === 'object' && typeof room.v === 'number');
}
