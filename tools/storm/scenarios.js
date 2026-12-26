// Masstest av spellogiken: tusentals kvällar i alla spel där allt som kan gå snett går snett.
//
// Slumpprovet i test/fuzz.test.js kräver bara att inget kastar. Här kontrolleras också att spelet fortfarande
// är rätt efter varje meddelande. Varje kväll har 2–6 lag och en egen blandning av folk som krånglar: lag som
// inte svarar, mobiler som lämnar och byter lag, nya mobiler, obehöriga som trycker på värdens knappar, en värd
// som trycker fel, omstarter av servern mitt i ett steg, pauser och klockor som hoppar.
//
// Varje spel har en förare i drivers/: hur kvällen förs framåt, hur någon krånglar, och spelets egna regler.
// Gemensamt för alla spel är att
//   - spellogiken, vyerna, sidorna, rösten, lamporna och händelseloggen aldrig kastar
//   - ett namn på ett lag eller en person aldrig blir HTML, och ingen sida visar undefined, NaN eller ett objekt
//   - en mobils hemliga nyckel aldrig syns för någon annan
//   - läget är detsamma för alla efter att ha sparats och lästs
//   - bara värden får göra det bara värden får
//   - värden ensam kan ta kvällen i mål med Nästa, från vilket läge som helst
//
//   node tools/storm/scenarios.js [kvällar per spel] [frö] [spel ...]      (standard 100 kvällar, frö 1, alla spel)
//
// Skriver en sammanställning och avslutar med 1 om någon kontroll föll.

import { pathToFileURL } from 'node:url';
import { newRoom, addDevice, apply, viewFor, normalize, tick, logKey, logEntry, funCount, FUN, MAX_PEOPLE } from '../../server/room.js';
import { GAMES } from '../../server/games.js';
import { summary } from '../../server/log.js';

export const DRIVERS = {};
const VIEWS = {};
for (const id of Object.keys(GAMES)) {
  DRIVERS[id] = (await import(`./drivers/${id}.js`)).default;
  VIEWS[id] = await import(`../../public/${id}.js`);
}

// Slump som går att upprepa.
export function rng32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Det bara värden (och storbilden, som har värdens nyckel) får göra. En mobil ska alltid få nej.
const HOST_ONLY = [{ t: 'again' }, { t: 'toLobby' }, { t: 'personDel', id: 'p1' }, { t: 'facePic', id: 'p1' }, { t: 'next' }, { t: 'endGame' }, { t: 'start' }, { t: 'reset' }, { t: 'lok' }, { t: 'setGame', game: 'syna' }, { t: 'setTeamCount', count: 3 }, { t: 'paus', on: true }, { t: 'provaHus' }, { t: 'setLjus', on: true }, { t: 'setLjusrum', id: 'kok', on: true }, { t: 'setHogtalare', id: '' }, { t: 'setLage', lage: 'barn' }, { t: 'setKort', kort: 'latar' }, { t: 'voteClose' }, { t: 'voteReset' }];
// Lobbyns inställningar. Mitt i ett spel ska de varken störa det eller ändra något som spelet står på.
const LOBBY = [{ t: 'setTeamCount', count: 2 }, { t: 'setGame', game: 'grottan' }, { t: 'setGame', game: '__proto__' }, { t: 'setLage', lage: 'barn' }, { t: 'setHogtalare', id: '__proto__' }, { t: 'setKort', kort: 'foton' }, { t: 'provaHus' }, { t: 'voteClose' }, { t: 'voteReset' }, { t: 'start' }];
const NAMES = ['Mormors gäng', 'X', '  ', 'A'.repeat(40), '<b>Fet</b>', '<b>Fett</b>'];
const PEOPLE = ['Siri', 'Bo', 'Farmor Inger', '<b>Fet</b>', 'A'.repeat(30), 'Tage', 'Tyra'];
const TAG = /<b>Fett?<\/b>/;

export function runMany(evenings = 100, seed = 1, only = Object.keys(DRIVERS)) {
  const report = { evenings: 0, sent: 0, finished: 0, rescued: 0, hostAlone: 0, restarts: 0, refused: 0, logged: 0, steps: {}, violations: {} };
  for (const id of only) for (let e = 0; e < evenings; e++) evening(id, DRIVERS[id], seed * 100_003 + e, report);
  return report;
}

function evening(id, drv, seed, report) {
  const rnd = rng32(seed);
  const chance = (p) => rnd() < p;
  const pick = (list) => list[Math.floor(rnd() * list.length)];
  report.evenings += 1;
  const fail = (type, detail) => {
    const v = report.violations[`${id}: ${type}`] ??= { count: 0, examples: [] };
    v.count += 1;
    if (v.examples.length < 3) v.examples.push({ seed, detail: String(detail).slice(0, 220) });
  };
  let room = newRoom(2 + Math.floor(rnd() * 5));
  room.teams[0].name = '<b>Fet</b>'; // ska alltid visas som text
  let now = Date.UTC(2026, 11, 24, 17); // ett riktigt klockslag: en paus flyttar spelets klockor
  const devices = [];
  const join = (role, team) => {
    const token = `tok-${devices.length}-${seed}`;
    addDevice(room, token, `d${devices.length}`);
    apply(room, token, { t: 'choose', role, team });
    devices.push({ token, home: team });
    // Hälften av lagen skriver in vilka de är. Namnen krockar ibland, och då är det samma person.
    if (role === 'team' && chance(0.5)) for (let k = 0; k < 4; k++) if (chance(0.7)) apply(room, token, { t: 'person', name: chance(0.3) ? pick(PEOPLE) : `Nr ${devices.length}.${k}` }, false, now, rnd);
  };
  for (const t of room.teams) {
    if (chance(0.88)) join('team', t.id); // ett lag av åtta har ingen mobil
    if (chance(0.3)) join('team', t.id);
  }
  join('audience');
  const teamDev = (team) => devices.find((d) => room.devices[d.token]?.role === 'team' && room.devices[d.token]?.team === team);

  // Händelseloggen förs som i servern: en rad när spelet har bytt steg.
  const lines = [];
  let lastKey = null;
  const note = (by) => {
    const key = logKey(room);
    if (key === lastKey) return;
    lastKey = key;
    lines.push(JSON.stringify({ at: new Date(now).toISOString(), by, ...logEntry(room) }));
  };

  // Alla kontroller, efter varje meddelande. Sidorna ritas när steget har bytts och var femte gång däremellan.
  let before = null;
  let drawn = '';
  const check = (by) => {
    const g = room[id];
    if (room.phase !== 'game' || !g) { before = null; return; }
    report.steps[`${id}:${g.step}`] = (report.steps[`${id}:${g.step}`] ?? 0) + 1;
    try {
      const phones = devices.map((d) => ({ token: d.token, dev: room.devices[d.token], view: viewFor(room, d.token, 'player') }));
      const stage = viewFor(room, null, 'stage');
      const hosted = viewFor(room, null, 'admin');
      const own = {};
      for (const p of phones) {
        if (p.dev?.role === 'team') own[p.dev.team] = p.view;
        if (JSON.stringify(p.view).includes('tok-')) fail('en mobils hemliga nyckel syns för en mobil', p.token);
      }
      if (JSON.stringify(stage).includes('tok-') || JSON.stringify(hosted).includes('tok-')) fail('en mobils hemliga nyckel syns på en skärm', '');
      for (const v of drv.check(room, before, own, stage, phones)) fail(v.split(':')[0], v);
      if (room.people.length > MAX_PEOPLE || new Set(room.people.map((p) => p.id)).size !== room.people.length) fail('sällskapet är för stort eller har dubbletter', room.people.length);
      for (const p of room.people) if (p.team && !room.teams.some((t) => t.id === p.team)) fail('någon sitter i ett lag som inte finns', `${p.name}: ${p.team}`);
      if (room.fun && !['end', 'hem', 'hemma'].includes(g.step)) fail('frågan om att spela igen är öppen mitt i ett spel', g.step);
      for (const r of Object.values(room.ratings)) if (FUN.some((k) => !(r[k] >= 0))) fail('ett antal svar är fel', JSON.stringify(r));
      before = drv.snap(room);
      note(by);
      if (drawn !== g.step || report.sent % 5 === 0) {
        drawn = g.step;
        const V = VIEWS[id];
        const pages = [['storbilden', V.stage(stage, now)], ['värdsidan', V.admin(hosted, now, '')], ...phones.map((p) => ['mobilen', V.player(p.view, now)])];
        const said = V.speech?.(stage[id], stage);
        for (const line of [said, ...[].concat(said?.then ?? [])]) if (line?.text) pages.push(['rösten', line.text]);
        const effect = GAMES[id].effect?.(room);
        if (effect?.say) pages.push(['husets röst', effect.say.text]);
        if (effect?.lights && !room.settings.ljus) fail('lamporna styrs fast de är avslagna', g.step);
        GAMES[id].picture?.(room);
        for (const [where, html] of pages) {
          if (!where.includes('röst') && TAG.test(html)) fail('ett namn blev HTML', where);
          const odd = html.replace(/<[^>]*>/g, ' ').match(/.{0,40}(\bundefined\b|\bNaN\b|\[object).{0,40}/)?.[0];
          if (odd) fail(`${where} visar undefined, NaN eller ett objekt`, `${g.step}: ${odd}`);
        }
      }
    } catch (err) {
      fail('en vy eller kontroll kastade', err.stack?.split('\n').slice(0, 2).join(' '));
    }
  };
  const send = (token, msg, isAdmin = false) => {
    report.sent += 1;
    let error;
    try {
      error = apply(room, token, msg, isAdmin, now, rnd);
    } catch (err) {
      fail('spellogiken kastade', `${JSON.stringify(msg)}: ${err.message}`);
    }
    check(msg?.t);
    return error;
  };
  const admin = (msg) => send(null, msg, true);
  const wait = (ms) => {
    now += ms;
    try { if (tick(room, now, rnd)) check('tick'); } catch (err) { fail('klockan kastade', err.message); }
  };

  admin({ t: 'setGame', game: id });
  drv.lobby?.({ room, admin, chance, pick });
  // Lamporna: inga, ett rum, flera eller ett som inte finns.
  room.rum = [{ id: 'kok', name: 'Kök', lights: [{ id: 'light.kok', color: true }] }, { id: 'vardagsrum', name: 'Vardagsrum', lights: [{ id: 'light.vardagsrum', color: false }] }];
  for (const rum of ['kok', 'vardagsrum', 'finns-inte']) if (chance(0.5)) admin({ t: 'setLjusrum', id: rum, on: chance(0.8) });
  if (chance(0.3)) admin({ t: 'provaHus' });
  admin({ t: 'start' });
  const ctx = { room: null, send, admin, teamDev, chance, pick, rnd, now: () => now };
  // Kvällen är slut när spelet säger det (Slutstation har hemresan efter slutställningen), annars vid end.
  const over = (r) => r[id] && (drv.done ? drv.done(r[id]) : r[id].step === 'end');

  // Så mycket krånglar i kväll. Resten av tiden spelar alla som de ska.
  const chaos = pick([0.05, 0.15, 0.3]);
  const trouble = {
    junk() { send(pick(devices).token, drv.junk(pick)); },
    move() { send(pick(devices).token, pick([{ t: 'leave' }, { t: 'choose', role: 'team', team: pick(room.teams).id }, { t: 'choose', role: 'audience' }, { t: 'choose', role: 'judge' }, { t: 'choose', role: 'team', team: '__proto__' }])); },
    newPhone() { if (devices.length < 40) join(pick(['team', 'audience']), pick(room.teams).id); },
    // Någon sätter sig, reser sig, byter namn eller tas bort, också mitt i ett spel.
    people() {
      const p = pick([...room.people, { id: 'finns-inte', name: 'X' }]);
      const msg = pick([{ t: 'person', name: pick(PEOPLE) }, { t: 'person', id: p.id, name: pick(PEOPLE), fig: Math.floor(rnd() * 20) }, { t: 'seat', id: p.id, on: true }, { t: 'seat', id: p.id, on: false }, { t: 'fun', a: pick(FUN) }]);
      if (chance(0.1)) admin({ t: 'personDel', id: p.id }); else send(pick(devices).token, msg);
    },
    kick() { admin({ t: 'kick', device: room.devices[pick(devices).token]?.id }); },
    mistap() { admin({ t: 'next' }); if (chance(0.5)) admin({ t: 'next' }); },
    lobby() { admin(pick(LOBBY)); },
    rename() {
      const [team, name] = [pick(room.teams).id, pick(NAMES)];
      if (chance(0.5)) admin({ t: 'renameTeam', team, name });
      else if (send(pick(devices).token, { t: 'renameTeam', team, name }) === null) fail('ett lag bytte namn mitt i spelet', team);
    },
    rogue() {
      const msg = pick(HOST_ONLY);
      if (send(pick(devices).token, msg) === null) fail('en mobil fick göra det bara värden får', JSON.stringify(msg));
      report.refused += 1;
    },
    // Omstart: läget sparas och läses. Alla ska se samma sak efteråt.
    restart() {
      const see = () => [...devices.map((d) => viewFor(room, d.token, 'player')), viewFor(room, null, 'stage'), viewFor(room, null, 'admin')].map((v) => JSON.stringify(v));
      const views = see();
      room = normalize(JSON.parse(JSON.stringify(room)));
      if (see().some((v, k) => v !== views[k])) fail('läget ändras av att sparas och läsas', room[id]?.step);
      report.restarts += 1;
    },
    // Paus: inget drag går igenom, klockan står, och läget är detsamma när spelet går vidare.
    pause() {
      admin({ t: 'paus', on: true });
      if (!room.paus) return; // spelet tog slut på samma drag
      const [clock, still] = [now, JSON.stringify(room[id])];
      for (let k = 0; k < 4; k++) { drv.play(ctx); now += pick([1000, 90_000]); if (tick(room, now, rnd) && room.paus) fail('klockan gick under pausen', room[id].step); }
      if (JSON.stringify(room[id]) !== still) fail('spelet ändrades under pausen', room[id].step);
      admin({ t: 'paus', on: false });
      if (room.paus) fail('pausen gick inte att avsluta', room[id].step);
      const moved = JSON.stringify(room[id]).replace(/(?<![\d.])1[78]\d{11}/g, (n) => String(Number(n) - (now - clock)));
      if (moved !== still) fail('klockorna flyttades fel efter pausen', room[id].step);
    },
  };

  for (let i = 0; i < 900 && room.phase === 'game' && !over(room); i++) {
    ctx.room = room;
    if (chance(chaos)) trouble[pick(Object.keys(trouble))]();
    else if (chance(0.15)) wait(pick([1000, 6000, 30_000, 120_000]));
    else drv.play(ctx);
    // Då och då: kan värden ensam ta kvällen i mål härifrån, med Nästa och inget annat?
    if (i % 60 === 31 && room.phase === 'game') {
      const copy = normalize(JSON.parse(JSON.stringify(room)));
      let t = now;
      for (let k = 0; k < 600 && copy.phase === 'game' && !over(copy); k++) { t += 1000; apply(copy, null, { t: 'next' }, true, t, rnd); }
      if (!over(copy)) fail('värden kan inte ta spelet i mål med Nästa', copy[id]?.step);
      report.hostAlone += 1;
    }
  }
  if (room.phase === 'game' && over(room)) report.finished += 1;
  else if (room.phase === 'game') {
    for (let k = 0; k < 2000 && !over(room); k++) {
      ctx.room = room;
      if (k % 3 === 2) wait(60_000); else drv.play(ctx);
    }
    if (over(room)) report.rescued += 1;
    else fail('kvällen kom aldrig i mål', room[id].step);
  }
  // Spelet är slut: mobilerna svarar på om de vill spela igen, och ibland blir det en gång till.
  if (room.phase === 'game' && over(room)) {
    wait(0);
    if (room[id].step === 'end' && !room.fun) fail('frågan om att spela igen öppnades inte', id);
    if (room.fun && room[id].step === 'end') {
      for (let k = 0; k < 6; k++) send(pick(devices).token, { t: 'fun', a: pick(FUN) });
      const [asked, sum] = [funCount(room.fun), room.ratings[id]];
      if (FUN.some((k) => sum[k] !== asked[k])) fail('svaren på frågan stämmer inte med summan', JSON.stringify([asked, sum]));
      const last = chance(0.5) ? 'again' : 'toLobby';
      before = null; // ställningen börjar om
      if (admin({ t: last }) !== null) fail(`${last} gick inte när spelet var slut`, '');
      if (room.fun || (last === 'again' ? room.phase !== 'game' || room[id].step === 'end' : room.phase !== 'lobby')) fail(`${last} lämnade spelet i fel läge`, room.phase);
      note(last);
    }
  }
  // Värden avslutar, och kvällens logg ska gå att sammanfatta hur den än gick.
  admin({ t: 'endGame' });
  try {
    note('endGame');
    const text = summary(lines.join('\n'), now);
    if (/\bundefined\b|\bNaN\b|\[object/.test(text)) fail('loggens sammanfattning visar undefined, NaN eller ett objekt', text.match(/.{0,40}(undefined|NaN|\[object).{0,40}/)?.[0]);
    if (GAMES[id].logSummary && !text.includes('Kvällen')) fail('loggens sammanfattning saknar kvällen', text.slice(0, 200));
    if (lines.some((l) => l.includes('tok-'))) fail('en mobils hemliga nyckel står i händelseloggen', '');
    report.logged += lines.length;
  } catch (err) {
    fail('loggens sammanfattning kastade', err.message);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const started = Date.now();
  const only = process.argv.slice(4).filter((id) => DRIVERS[id]);
  const r = runMany(Number(process.argv[2]) || 100, Number(process.argv[3]) || 1, only.length ? only : undefined);
  console.log(`${r.evenings} kvällar i ${(only.length ? only : Object.keys(DRIVERS)).join(', ')}, ${r.sent} meddelanden, ${((Date.now() - started) / 1000).toFixed(1)} s`);
  console.log(`i mål av sig själva: ${r.finished} · i mål med värdens hjälp: ${r.rescued} · prov av att värden ensam kan ta det i mål: ${r.hostAlone}`);
  console.log(`omstarter: ${r.restarts} · obehöriga tryck som nekades: ${r.refused} · rader i händelseloggen: ${r.logged}`);
  console.log(`steg: ${Object.entries(r.steps).map(([k, v]) => `${k} ${v}`).join(', ')}`);
  const kinds = Object.entries(r.violations).sort((a, b) => b[1].count - a[1].count);
  if (!kinds.length) console.log('Inga fel.');
  for (const [type, v] of kinds) {
    console.log(`\nFEL ${v.count} gånger: ${type}`);
    for (const e of v.examples) console.log(`    frö ${e.seed}: ${e.detail}`);
  }
  process.exit(kinds.length ? 1 : 0);
}
