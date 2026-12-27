// Webbserver och WebSocket-synk. Servern äger hela spelläget; klienterna skickar avsikter
// och får tillbaka en ögonblicksbild av läget, filtrerad efter sin roll.

import http from 'node:http';
import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync } from 'node:fs';
import { readFile, mkdir, rm } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash, randomBytes, randomInt } from 'node:crypto';
import { WebSocketServer } from 'ws';
import QRCode from 'qrcode';
import { newRoom, addDevice, apply, viewFor, prune, isValidRoom, normalize, tick, FOTO_KEY } from './room.js';
import { wifiPayload } from './wifi.js';

const FOTO_FIL = /^[a-z0-9]{8,40}$/; // filnamnen i fotolinjen: slumpade, så att de inte säger något om bilden
import { createLog, summary, parse, heardSongs } from './log.js';
import { GAMES } from './games.js';
import { ljus } from '../games/ljus.js';
import { voice } from './rost.js';
import { saver, writeWhole } from './save.js';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const PUBLIC = path.join(ROOT, 'public');
// Vilken version av sidorna servern lämnar ut. En sida som var öppen när servern uppdaterades ser att
// versionen är en annan och laddar om sig, i stället för att köra vidare utan de nya knapparna.
const BUILD = readdirSync(PUBLIC, { withFileTypes: true }).filter((f) => f.isFile()).map((f) => f.name).sort()
  .reduce((h, name) => h.update(name).update(readFileSync(path.join(PUBLIC, name))), createHash('sha256')).digest('hex').slice(0, 12);
const PAGES = { '/': 'index.html', '/scen': 'scen.html', '/admin': 'admin.html', '/start': 'start.html', '/galleri': 'galleri.html' };
// Sidor som en QR-kod får peka på, utöver mobilsidan.
const QR_TARGETS = { admin: '/admin', scen: '/scen', start: '/start' };
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
};
const KINDS = ['stage', 'player', 'admin'];
// Det surfplattan på bordet får göra utan pinkod.
const STAGE_MAY = new Set(['endGame', 'setGame', 'setTeamCount', 'start', 'again', 'toLobby', 'voteClose', 'voteReset']);
const MAX_DEVICES = 300;
const ONWARD = new Set(['next', 'lok', 'go', 'ready', 'hurry']); // de här trycken för spelet vidare
const OUTSIDE = new Set(['choose', 'leave', 'person', 'seat', 'personDel', 'facePic', 'fun', 'vote']); // de här hör inte till spelets steg
const CAST_MS = 20; // ändringar som kommer tätare än så går ut som en enda uppdatering
const CALM_MS = 250; // ett drag med pennan får vänta så länge. Den som ritar ser det direkt, och de som smygtittar får flera på en gång
const CALM = ['stroke', 'throw']; // rosorna och tomaterna i Syna gör likadant
const SLOW_BYTES = 1_000_000; // en mobil som inte läser får vänta på nästa uppdatering
const PIN_QUEUE = 5; // fler samtidiga försök på pinkoden än så nekas direkt
const PIN_MAX_MS = 30_000; // längsta pausen efter många fel försök i rad

function load(file) {
  let raw;
  try { raw = readFileSync(file, 'utf8'); } catch { return newRoom(); } // ingen sparad kväll: börja om
  try {
    const room = JSON.parse(raw);
    if (isValidRoom(room)) return normalize(room);
  } catch { /* går inte att tolka: hanteras nedan */ }
  // En fil som inte går att använda skrivs aldrig över tyst. Rekordboken kan ligga i den.
  const aside = `${file}.olasbar-${new Date().toISOString().replace(/[:.]/g, '-')}`;
  try {
    renameSync(file, aside);
    console.error(`Det sparade läget gick inte att läsa. Det ligger kvar som ${aside}, och spelet börjar om.`);
  } catch (e) {
    console.error('Det sparade läget gick inte att läsa och inte att flytta undan:', e.message);
  }
  return newRoom();
}

// Sätter en omvänd proxy sådana här rubriker kommer anropet inte direkt från nätet hemma.
const PROXY_HEADERS = ['forwarded', 'x-forwarded-for', 'x-forwarded-host', 'x-forwarded-proto', 'x-real-ip'];
// Ett foto som värden lägger upp får vara högst så här stort, i byte. Den skarpa versionen är ungefär en tiondel.
const FOTO_MAX = 4_000_000;
// Ett ansikte i sällskapet är litet: mobilen krymper det till 256 × 256 punkter innan det skickas.
const FACE_MAX = 200_000;
// Läser kroppen i ett anrop, eller ger null om den är större än gränsen.
function readBody(req, max) {
  return new Promise((resolve, reject) => {
    const parts = [];
    let size = 0;
    req.on('data', (part) => {
      size += part.length;
      if (size <= max) parts.push(part); // det som kommer över gränsen läses förbi, så att svaret går fram
      else parts.length = 0;
    });
    req.on('end', () => resolve(size > max ? null : Buffer.concat(parts)));
    req.on('error', reject);
  });
}

// logic går att byta ut i tester. I drift är det alltid spellogiken i room.js.
// wifi är gästnätets namn och lösenord ({ ssid, password }), eller null. Med wifi visar storbilden en wifi-kod före spelets kod.
// pinDelay är pausen efter ett fel försök på pinkoden, i millisekunder.
// hemma är kontakten med husets tjänster (server/hemma.js): musik via Home Assistant och bilder ur Kiwix, eller null.
export async function startServer({ port = 8080, dataDir = './data', adminPin, publicUrl = '', wifi = null, pinDelay = 300, logic = { apply, tick }, hemma = null } = {}) {
  mkdirSync(dataDir, { recursive: true });
  const file = path.join(dataDir, 'room.json');
  const pin = adminPin ? String(adminPin) : String(randomInt(1000, 10000));
  const room = load(file);
  // Ett foto som står i läget men saknar filer på disken, till exempel efter en återställd säkerhetskopia,
  // stryks. Resan får då sitt foto ur Kiwix, och lobbyn visar att fotot behöver hämtas igen.
  for (const key of Object.keys(room.foton ?? {})) {
    if (FOTO_KEY.test(key) && [0, 1, 2, 3, 4, 5].every((n) => existsSync(path.join(dataDir, 'foton', key, `${n}.jpg`)))) continue;
    delete room.foton[key];
    console.error(`Fotot ${key} saknar filer i ${path.join(dataDir, 'foton')}. Det hämtas igen från lobbyn.`);
  }
  // Låtlinjen med familjens foton: listan som deploy/fotolinjen-exportera-v1.sh skriver. Den läses vid
  // start och varje gång värden väljer foton eller startar ett spel, så att en ny export syns utan omstart.
  const fotoDir = path.join(dataDir, 'fotolinjen');
  const loadFotokort = () => {
    let list = [];
    try { list = JSON.parse(readFileSync(path.join(fotoDir, 'kort.json'), 'utf8')); } catch { /* inga foton exporterade */ }
    room.fotokort = Array.isArray(list) ? list.filter((c) => c && typeof c.f === 'string' && FOTO_FIL.test(c.f) && existsSync(path.join(fotoDir, `${c.f}.jpg`))) : [];
  };
  loadFotokort();
  // Den som har tagits bort ur sällskapet ska inte ha något foto kvar på disken.
  const faceDir = path.join(dataDir, 'ansikten');
  const cleanFaces = () => {
    const known = new Set(room.people.map((p) => `${p.id}.jpg`));
    let files = [];
    try { files = readdirSync(faceDir); } catch { return; } // inga foton än
    for (const f of files) if (/^p[a-z0-9]{3,20}\.jpg$/.test(f) && !known.has(f)) rm(path.join(faceDir, f), { force: true }).catch((e) => console.error('Ett ansikte gick inte att ta bort:', e.message));
  };
  cleanFaces();
  for (const p of room.people) if (p.pic && !existsSync(path.join(faceDir, `${p.id}.jpg`))) p.pic = 0; // då visas figuren
  const log = createLog(dataDir);
  if (!Array.isArray(room.heard)) room.heard = heardSongs(parse(await log.raw())); // Låtlinjens låtbok, första gången ur loggen
  await log.boot(room);
  const conns = new Map(); // ws -> { token, kind, isAdmin, skarm }
  let saveTimer = null;
  let castTimer = null;
  let castAt = 0; // när nästa uppdatering går ut
  let lastChange = Date.now();
  const store = saver(file); // en sparning i taget, också när servern stängs medan en pågår

  const online = () => new Set([...conns.values()].map((c) => c.token).filter(Boolean));
  // Spelen får veta vilka enheter som är anslutna, på deras publika id.
  const present = () => { room.online = [...online()].map((t) => room.devices[t]?.id).filter(Boolean); };
  const send = (ws, msg) => { if (ws.readyState === 1) ws.send(JSON.stringify(msg)); };

  async function save() {
    saveTimer = null;
    try {
      await store(() => {
        prune(room, online());
        return JSON.stringify(room);
      });
    } catch (e) {
      console.error('Kunde inte spara läget:', e.message);
    }
  }

  // Hela läget går ut till alla. En mobil som inte läser det den får hoppas över: nästa uppdatering är ändå hela läget.
  function cast() {
    castTimer = null;
    const on = online();
    for (const [ws, c] of conns) {
      if (ws.bufferedAmount < SLOW_BYTES) send(ws, { t: 'state', state: viewFor(room, c.token, c.kind, on, c.skarm) });
    }
  }

  // Versionen då spelet senast bytte steg. Med den går det att se om ett tryck gällde ett steg som redan är över.
  const stepNow = () => { const g = room[room.game]; return `${room.phase}:${room.game}:${g?.step}:${g?.at ?? g?.since}`; };
  let turned = { step: stepNow(), v: 0 };

  // Varje ändring höjer versionen, går ut till alla och sparas strax efteråt. Ändringar som kommer tätt slås ihop,
  // så att en mobil som skickar hundratals meddelanden i sekunden inte får servern att skicka lika många svar till alla.
  // by är meddelandet som ledde till ändringen. Händelseloggen skriver en rad när spelet har bytt steg.
  function changed(by = '') {
    room.v += 1;
    lastChange = Date.now();
    const step = stepNow();
    if (step !== turned.step) turned = { step, v: room.v };
    present();
    try {
      log.note(room, by, lastChange);
    } catch (e) {
      console.error('Fel i händelseloggen:', e); // loggen får aldrig stoppa spelet
    }
    const wait = CALM.includes(by) ? CALM_MS : CAST_MS;
    if (!castTimer || lastChange + wait < castAt) {
      clearTimeout(castTimer);
      castAt = lastChange + wait;
      castTimer = setTimeout(cast, wait);
    }
    if (!saveTimer) saveTimer = setTimeout(save, 150);
    effects();
  }

  // Det spelet vill ska hända i huset: musik, konduktörens röst och lamporna. Spelet säger vad (effect),
  // och här görs det, en gång per ny önskan. Går musiken inte att spela får spelet veta det och väljer
  // något annat. Inget här får stoppa spelet: varje anrop har en tidsgräns och ett fel skrivs bara i loggen.
  const done = { play: 'null', lights: '', flash: '', cue: '' };
  let playing = null; // högtalaren som spelar för spelets räkning
  let lightJob = Promise.resolve(); // lampornas anrop görs i tur och ordning
  const warn = (what) => (e) => console.error(`${what}:`, e.message);
  // Låten hörs inte: frågan byts mot en av melodierna som storbilden spelar själv.
  function silent(key, why) {
    console.error(`Musiken gick inte att spela: ${why}`);
    if (done.play !== key) return; // frågan är redan över
    try {
      if (!logic.apply(room, null, { t: 'ljud', ok: false }, true, Date.now())) changed('ljud');
    } catch (err) {
      console.error('Fel i spellogiken (ljud):', err);
    }
  }
  function music(play) {
    const key = JSON.stringify(play ?? null);
    if (key === done.play) return;
    done.play = key;
    if (play) {
      const { player, artist, title, uri } = play;
      if (!hemma?.music) return queueMicrotask(() => silent(key, 'Home Assistant är inte inställt'));
      playing = player;
      hemma.play(player, { artist, title, uri }, () => done.play === key).catch((e) => {
        // Svarar Home Assistant inte i tid kan låten ändå komma igång. Då byts inget; värden har en knapp för det.
        if (e.name === 'TimeoutError') return console.error(`Home Assistant svarade inte i tid om ${artist} – ${title}.`);
        silent(key, `${artist} – ${title}: ${e.message}`);
      });
    } else if (playing) {
      const player = playing;
      playing = null;
      hemma?.stop(player).catch(warn('Musiken gick inte att stoppa'));
    }
  }
  // Konduktören: varje replik en gång, och ibland en till en stund senare (se rost.js).
  const talk = voice((player, text) => {
    try {
      Promise.resolve(hemma.say(player, text)).catch(warn('Konduktören kom inte fram'));
    } catch (e) {
      console.error('Konduktören kom inte fram:', e.message);
    }
  });
  function speak(say) {
    if (hemma?.music) talk(say);
  }
  // Lamporna: ögonblicksbild före första ändringen, och tillbaka till den när spelet är slut.
  // Att bilden är tagen sparas i läget, så att en omstart mitt i spelet inte tar en ny bild av de dimmade lamporna.
  // En cue är ljus som händer i ett ögonblick (CUES i hemma.js). Den körs före stämningen, som gäller efteråt.
  const lampJob = (run) => { lightJob = lightJob.then(run).catch(warn('Lamporna svarade inte')); };
  function lamps(lights, flash, cue) {
    if (!hemma?.music) return;
    const mode = lights ? lights.mode : '';
    const now = lights && cue && cue.key !== done.cue ? cue : null;
    if (now) done.cue = now.key;
    if (mode !== done.lights || now) {
      done.lights = mode;
      lightJob = lightJob.then(async () => {
        if (lights) {
          if (!room.lampor) {
            await hemma.snapshot(lights.lights.map((l) => l.id));
            room.lampor = true;
          }
          if (now && done.cue === now.key) await hemma.cue(lights.lights, now.name);
          if (done.lights === mode) await hemma.mood(lights.lights, lights.mode);
        } else if (room.lampor) {
          await hemma.restore();
          room.lampor = false;
        }
      }).catch(warn('Lamporna svarade inte'));
    }
    if (flash && flash.key !== done.flash && lights) {
      done.flash = flash.key;
      lampJob(() => hemma.flash(lights.lights, flash.color));
      setTimeout(() => {
        if (done.lights === mode) lampJob(() => hemma.mood(lights.lights, mode));
      }, 2500).unref?.();
    }
  }
  // Värdens prov i lobbyn: rösten säger hej i högtalaren och lamporna blinkar till. Efter några sekunder blir de som förut.
  const prova = (r) => ({
    say: r.settings.hogtalare ? { player: r.settings.hogtalare, key: `prov:${r.prov}`, text: 'Hej! Jag är husets röst. Nu kan spelet börja.' } : null,
    lights: ljus(r, 'intro'),
    cue: { key: `prov:${r.prov}`, name: 'prov' },
  });
  function effects() {
    let want = null;
    try {
      if (room.phase === 'game' && room.paus) want = { lights: ljus(room, 'paus') }; // tyst och ljust medan spelet väntar
      else if (room.phase === 'game') want = GAMES[room.game].effect?.(room) ?? null;
      else if (room.prov) want = prova(room);
    } catch (e) {
      console.error('Fel i spelets effekt:', e);
    }
    // Ett fel här, till exempel en tjänst som saknar en funktion, får aldrig stoppa ett meddelande.
    for (const [what, run] of [['musiken', () => music(want?.play)], ['konduktören', () => speak(want?.say)], ['lamporna', () => lamps(want?.lights, want?.flash, want?.cue)]]) {
      try { run(); } catch (e) { console.error(`Fel i ${what}:`, e); }
    }
  }

  // Högtalarna och rummen med lampor, som värden kan välja i lobbyn, hämtas från Home Assistant och hålls aktuella.
  async function refresh(key, what, get) {
    try {
      const list = await get();
      if (JSON.stringify(list) !== JSON.stringify(room[key] ?? [])) {
        room[key] = list;
        changed(what);
      }
    } catch (e) {
      console.error(`Kunde inte hämta ${what} från Home Assistant:`, e.message);
    }
  }
  function refreshSpeakers() {
    refresh('speakers', 'högtalarna', () => hemma.speakers());
    if (hemma.rooms) refresh('rum', 'rummen', () => hemma.rooms());
  }
  const speakerTimer = hemma?.music ? setInterval(refreshSpeakers, 5 * 60_000) : null;
  if (hemma?.music) refreshSpeakers();

  // Pinkoden prövas ett försök i taget, och ett fel försök håller grinden stängd en stund för nästa.
  // Pausen fördubblas för varje fel i rad, upp till en halv minut, och nollställs av ett rätt försök.
  // Då tar det dygn i stället för sekunder att gissa sig fram. Den som redan har loggat in får en nyckel
  // och släpps in igen utan att köa, så att värden inte stängs ute medan någon annan gissar.
  const adminKeys = new Set();
  let pinGate = Promise.resolve();
  let pinWaiting = 0;
  let pinMisses = 0;
  function tryPin(given) {
    if (pinWaiting >= PIN_QUEUE) return Promise.resolve(false);
    pinWaiting += 1;
    const result = pinGate.then(() => String(given ?? '') === pin);
    pinGate = result
      .then((ok) => {
        if (ok) { pinMisses = 0; return null; }
        pinMisses += 1;
        if (pinMisses === 10) console.error('Tio felaktiga pinkoder i rad. Någon gissar, eller så har värden glömt koden.');
        const pause = Math.min(PIN_MAX_MS, pinDelay * 2 ** Math.min(pinMisses - 1, 20));
        return new Promise((resolve) => { setTimeout(resolve, pause).unref(); });
      })
      .finally(() => { pinWaiting -= 1; });
    return result;
  }

  const joinUrl = (req) => publicUrl || `${req.headers['x-forwarded-proto'] ?? 'http'}://${req.headers.host}`;
  // Wifi-koden är nätets lösenord i klartext. Den lämnas ut till den som når servern direkt, och som alltså redan
  // är på nätet hemma, men aldrig genom en omvänd proxy. Görs spelet nåbart utifrån den vägen följer lösenordet inte med.
  const wifiFor = (req) => (wifi && !PROXY_HEADERS.some((h) => req.headers[h]) ? wifi : null);
  // Sidorna hämtas alltid på nytt, så att en uppdatering syns direkt. Typsnitten och bilderna ändras inte och får ligga kvar en vecka.
  const reply = (res, code, type, body) => {
    res.writeHead(code, { 'Content-Type': type, 'Cache-Control': [TYPES['.woff2'], TYPES['.webp']].includes(type) ? 'public, max-age=604800' : 'no-cache' });
    res.end(body);
  };

  const server = http.createServer(async (req, res) => {
    try {
      const { pathname, searchParams } = new URL(req.url, 'http://localhost');
      if (pathname === '/halsa') return reply(res, 200, 'text/plain; charset=utf-8', 'ok');
      // Läget i korthet, utan hemligheter. Uppdateringsskriptet läser det för att inte starta om mitt i ett spel.
      if (pathname === '/lage') {
        const body = { phase: room.phase, online: conns.size, idleSec: Math.floor((Date.now() - lastChange) / 1000), v: room.v };
        return reply(res, 200, 'application/json; charset=utf-8', JSON.stringify(body));
      }
      // Händelseloggen som text att läsa eller klistra in, och raderna som de är. Båda innehåller bara det storbilden har visat.
      if (pathname === '/logg' || pathname === '/logg.jsonl') {
        const text = await log.raw();
        res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
        return res.end(pathname === '/logg' ? summary(text) : text);
      }
      // Bilden till det som visas just nu (Slutstation): ett foto ur Wikipedia i Kiwix. Spelet avgör vilken
      // artikel och när den får visas, så att adressen inte avslöjar något i förväg.
      if (pathname === '/bild/nu') {
        const article = hemma?.pictures && room.phase === 'game' ? GAMES[room.game].picture?.(room) ?? null : null;
        const img = article ? await hemma.photo(article).catch((e) => { console.error(`Ingen bild till ${article}:`, e.message); return null; }) : null;
        if (!img) return reply(res, 404, 'text/plain; charset=utf-8', 'Ingen bild');
        // Adressen har en ny nyckel varje resa (?k=), så mobilen får spara bilden och slipper hämta den vid varje uppdatering.
        res.writeHead(200, { 'Content-Type': img.type, 'Cache-Control': 'private, max-age=3600', 'X-Content-Type-Options': 'nosniff' });
        return res.end(img.body);
      }
      // Egna foton, som klarnar under resan. Värdens webbläsare gör sex versioner av varje foto, från
      // färgfläckar (0) till skarp bild (5), och lägger upp dem här. Bara värden får det.
      const up = req.method === 'POST' ? /^\/foto\/([^/]+)\/([0-5])$/.exec(pathname) : null;
      if (up) {
        if (!adminKeys.has(String(req.headers['x-admin-key'] ?? ''))) return reply(res, 403, 'text/plain; charset=utf-8', 'Bara värden får lägga upp foton');
        const [, key, level] = up;
        if (!FOTO_KEY.test(key)) return reply(res, 400, 'text/plain; charset=utf-8', 'Ogiltig nyckel');
        const body = await readBody(req, FOTO_MAX);
        if (!body) return reply(res, 413, 'text/plain; charset=utf-8', 'Fotot är för stort');
        if (!(body[0] === 0xff && body[1] === 0xd8 && body[2] === 0xff)) return reply(res, 400, 'text/plain; charset=utf-8', 'Fotot ska vara en JPEG');
        const dir = path.join(dataDir, 'foton', key);
        await mkdir(dir, { recursive: true });
        await writeWhole(path.join(dir, `${level}.jpg`), body);
        // Den skarpa bilden kommer sist. Då finns alla versioner, och spelet får veta att fotot går att visa.
        if (level === '5') {
          let info = {};
          try { info = JSON.parse(decodeURIComponent(String(req.headers['x-foto-info'] ?? '%7B%7D'))); } catch { /* utan uppgifter visas fotot utan namn */ }
          if (!logic.apply(room, null, { t: 'foto', key, by: info?.by, licens: info?.licens }, true, Date.now())) changed('foto');
        }
        return reply(res, 204, 'text/plain; charset=utf-8', '');
      }
      // Fotot till det som visas just nu, i en av sina versioner. Spelet avgör vilket foto det är och hur
      // skarp version som får lämnas ut, så att ingen mobil kan hämta den skarpa bilden i förväg.
      const nu = /^\/foto\/nu\/([0-5])$/.exec(pathname);
      if (nu) {
        const allowed = room.phase === 'game' ? GAMES[room.game].fotoNow?.(room) ?? null : null;
        const level = Number(nu[1]);
        if (!allowed || level > allowed.level || !FOTO_KEY.test(allowed.key)) return reply(res, 404, 'text/plain; charset=utf-8', 'Ingen bild');
        const img = await readFile(path.join(dataDir, 'foton', allowed.key, `${level}.jpg`)).catch(() => null);
        if (!img) return reply(res, 404, 'text/plain; charset=utf-8', 'Ingen bild');
        res.writeHead(200, { 'Content-Type': 'image/jpeg', 'Cache-Control': 'private, max-age=3600', 'X-Content-Type-Options': 'nosniff' });
        return res.end(img);
      }
      // Ansiktena i sällskapet. Mobilen beskär och krymper fotot själv, och laget får bara lägga upp foton på sina egna.
      const face = /^\/ansikte\/(p[a-z0-9]{3,20})(?:\.jpg)?$/.exec(pathname);
      if (face && req.method === 'POST') {
        const token = String(req.headers['x-token'] ?? '');
        const dev = Object.hasOwn(room.devices, token) ? room.devices[token] : null;
        const p = room.people.find((x) => x.id === face[1]);
        if (!p || !dev || dev.role !== 'team' || p.team !== dev.team) return reply(res, 403, 'text/plain; charset=utf-8', 'Bara laget får lägga upp sina foton');
        const body = await readBody(req, FACE_MAX);
        if (!body) return reply(res, 413, 'text/plain; charset=utf-8', 'Fotot är för stort');
        if (!(body[0] === 0xff && body[1] === 0xd8 && body[2] === 0xff)) return reply(res, 400, 'text/plain; charset=utf-8', 'Fotot ska vara en JPEG');
        await mkdir(faceDir, { recursive: true });
        await writeWhole(path.join(faceDir, `${p.id}.jpg`), body);
        if (!logic.apply(room, null, { t: 'facePic', id: p.id }, true, Date.now())) changed('facePic');
        return reply(res, 204, 'text/plain; charset=utf-8', '');
      }
      if (face) {
        const p = room.people.find((x) => x.id === face[1]);
        const img = p?.pic ? await readFile(path.join(faceDir, `${p.id}.jpg`)).catch(() => null) : null;
        if (!img) return reply(res, 404, 'text/plain; charset=utf-8', 'Ingen bild');
        // Adressen har en ny nyckel för varje nytt foto (?v=), så bilden får ligga kvar i mobilen.
        res.writeHead(200, { 'Content-Type': 'image/jpeg', 'Cache-Control': 'private, max-age=604800', 'X-Content-Type-Options': 'nosniff' });
        return res.end(img);
      }
      // Låtlinjen med foton: bara fotot som spelas och foton som redan ligger i en linje (spelet avgör).
      const fl = /^\/fotolinjen\/([a-z0-9]{8,40})\.jpg$/.exec(pathname);
      if (fl) {
        if (!GAMES.latlinjen.fotoAllowed(room, fl[1])) return reply(res, 404, 'text/plain; charset=utf-8', 'Ingen bild');
        const img = await readFile(path.join(fotoDir, `${fl[1]}.jpg`)).catch(() => null);
        if (!img) return reply(res, 404, 'text/plain; charset=utf-8', 'Ingen bild');
        res.writeHead(200, { 'Content-Type': 'image/jpeg', 'Cache-Control': 'private, max-age=3600', 'X-Content-Type-Options': 'nosniff' });
        return res.end(img);
      }
      // Galleriet: tavlorna från Kludd, de senaste först, och gubbarna från Gubben som fanns förut. Sidan /galleri.html ritar dem.
      if (pathname === '/galleri.json') return reply(res, 200, 'application/json; charset=utf-8', JSON.stringify(room.gallery ?? []));
      if (pathname === '/adress') return reply(res, 200, 'text/plain; charset=utf-8', joinUrl(req));
      if (pathname === '/qr.svg') {
        const target = joinUrl(req) + (QR_TARGETS[searchParams.get('till')] ?? '');
        const svg = await QRCode.toString(target, { type: 'svg', margin: 1, errorCorrectionLevel: 'M' });
        return reply(res, 200, TYPES['.svg'], svg);
      }
      if (pathname === '/wifi') return reply(res, 200, 'application/json; charset=utf-8', JSON.stringify({ ssid: wifiFor(req)?.ssid ?? null }));
      if (pathname === '/wifi.svg') {
        const net = wifiFor(req);
        if (!net) return reply(res, 404, 'text/plain; charset=utf-8', 'Finns inte');
        const svg = await QRCode.toString(wifiPayload(net), { type: 'svg', margin: 1, errorCorrectionLevel: 'M' });
        res.writeHead(200, { 'Content-Type': TYPES['.svg'], 'Cache-Control': 'no-store' }); // lösenordet ska inte ligga kvar i webbläsarens cache
        return res.end(svg);
      }
      const name = PAGES[pathname] ?? pathname.slice(1);
      if (!/^(saker\/)?[a-z0-9-]+\.[a-z0-9]+$/i.test(name)) return reply(res, 404, 'text/plain; charset=utf-8', 'Finns inte');
      const body = await readFile(path.join(PUBLIC, name));
      return reply(res, 200, TYPES[path.extname(name)] ?? 'application/octet-stream', body);
    } catch (e) {
      const missing = e.code === 'ENOENT';
      return reply(res, missing ? 404 : 500, 'text/plain; charset=utf-8', missing ? 'Finns inte' : 'Serverfel');
    }
  });

  const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 4096 });
  let closing = false;
  wss.on('connection', (ws) => {
    if (closing) return ws.terminate();
    ws.isAlive = true;
    ws.on('pong', () => { ws.isAlive = true; });
    ws.on('error', () => {});
    ws.on('close', () => {
      const gone = conns.get(ws);
      if (!conns.delete(ws)) return;
      // Surfplattan som lät är borta. Nästa som någon trycker på får ljudet.
      if (gone.skarm && gone.skarm === room.ljudskarm && ![...conns.values()].some((c) => c.skarm === gone.skarm)) room.ljudskarm = null;
      changed();
    });
    // Medan värdens pinkod prövas väntar förbindelsens övriga meddelanden på sin tur, i den ordning de kom.
    let waiting = null;
    const queue = (job) => {
      const turn = (waiting ?? Promise.resolve()).then(job).catch((e) => console.error('Fel i ett köat meddelande:', e)).finally(() => { if (waiting === turn) waiting = null; });
      waiting = turn;
    };
    ws.on('message', (raw) => {
      let m;
      try { m = JSON.parse(raw.toString()); } catch { return; }
      if (!m || typeof m !== 'object') return;
      if (waiting) queue(() => handle(m));
      else handle(m);
    });
    function handle(m) {

      // Klockjämförelse: klienten räknar ut skillnaden mot serverns tid.
      if (m.t === 'ping') return send(ws, { t: 'pong', c: m.c, s: Date.now() });

      if (m.t === 'hello') {
        // En förbindelse säger hej en gång. Annars kan en enda klient skapa hur många mobiler som helst.
        if (conns.has(ws)) return;
        const kind = KINDS.includes(m.kind) ? m.kind : 'player';
        if (kind === 'admin') {
          const known = typeof m.key === 'string' && adminKeys.has(m.key);
          return queue(() => (known ? Promise.resolve(true) : tryPin(m.pin)).then((ok) => {
            if (ws.readyState !== 1 || conns.has(ws)) return;
            if (!ok) return send(ws, { t: 'denied' });
            const key = known ? m.key : randomBytes(16).toString('hex');
            adminKeys.add(key);
            conns.set(ws, { token: null, kind, isAdmin: true });
            send(ws, { t: 'welcome', token: null, key, build: BUILD, now: Date.now() });
            changed();
          }));
        }
        let token = null;
        if (kind === 'player') {
          const known = typeof m.token === 'string' && Object.hasOwn(room.devices, m.token);
          if (!known && Object.keys(room.devices).length >= MAX_DEVICES) prune(room, online());
          if (!known && Object.keys(room.devices).length >= MAX_DEVICES) return send(ws, { t: 'error', error: 'för många enheter' });
          token = known ? m.token : randomBytes(16).toString('hex');
          addDevice(room, token, randomBytes(3).toString('hex'));
        }
        // Varje surfplatta har ett eget nummer. En i taget låter, och den som lät före en omladdning får tillbaka ljudet.
        const skarm = kind === 'stage' && typeof m.skarm === 'string' && /^[a-z0-9]{4,20}$/.test(m.skarm) ? m.skarm : null;
        if (skarm && m.ljud === true && !room.ljudskarm) room.ljudskarm = skarm;
        conns.set(ws, { token, kind, isAdmin: false, skarm });
        send(ws, { t: 'welcome', token, build: BUILD, now: Date.now() });
        return changed();
      }

      const c = conns.get(ws);
      if (!c) return;
      // Varje tryck bär versionen som skärmen visade (seen). Är den äldre än serverns hann någon annan före, eller så gick
      // tiden ut medan trycket var på väg. Två plattor kan trycka på Nästa på samma gång: då ska det andra trycket inte
      // hoppa över ett steg till.
      const late = room.phase === 'game' && Number.isInteger(m.seen) && m.seen < room.v;
      if (late && ONWARD.has(m.t) && m.id == null && m.seen < turned.v) return;
      // Ett fel i spellogiken får inte fälla servern mitt i en kväll. Felet loggas och spelet går vidare.
      let err;
      try {
        // Surfplattan på bordet får göra det som vem som helst i rummet får göra: välja spel och antal lag i foajén,
        // starta, spela en gång till, pausa, och trycka på spelets egna knappar (lok), som spelet avgör vad de
        // betyder. Allt annat, till exempel att ta bort någon eller nollställa, kräver värdens pinkod.
        if (m.t === 'ljudskarm' && c.kind === 'stage') {
          if (!c.skarm) err = 'okänd skärm';
          else if (m.on) room.ljudskarm = c.skarm;
          else if (room.ljudskarm === c.skarm) room.ljudskarm = null;
        } else if (m.t === 'paus' && c.kind === 'stage') err = logic.apply(room, null, { t: 'paus', on: m.on }, true, Date.now());
        else if (m.t === 'lok') {
          // Spelets egna knappar. De gäller från plattan och värden, och från en mobil bara när spelet säger det:
          // i Slutstation har lokföraren knappen i sin egen mobil.
          const trusted = c.kind === 'stage' || c.isAdmin;
          err = logic.apply(room, trusted ? null : c.token, { t: 'lok', ...(typeof m.id === 'string' ? { id: m.id.slice(0, 40) } : {}) }, trusted, Date.now());
        }
        else {
          const may = c.isAdmin || (c.kind === 'stage' && STAGE_MAY.has(m.t));
          if (may && (['start', 'again', 'setKort'].includes(m.t))) loadFotokort();
          err = logic.apply(room, c.token, m, may, Date.now());
        }
      } catch (e) {
        console.error(`Fel i spellogiken (${String(m.t).slice(0, 30)}):`, e);
        return send(ws, { t: 'error', error: 'serverfel, försök igen' });
      }
      // Hann någon annan före visar skärmen redan det nya, och ett rött felmeddelande förklarar ingenting.
      if (err) return late && !OUTSIDE.has(m.t) ? undefined : send(ws, { t: 'error', error: err });
      if (m.t === 'personDel' || m.t === 'person') cleanFaces();
      changed(String(m.t).slice(0, 30));
    }
  });

  // En mobil som somnar stänger inte alltid förbindelsen själv. Pinga och rensa de som inte svarar.
  const beat = setInterval(() => {
    for (const ws of wss.clients) {
      if (!ws.isAlive) { ws.terminate(); continue; }
      ws.isAlive = false;
      ws.ping();
    }
  }, 15000);

  // Spelets klocka: när tiden för ett uppdrag har gått ut går servern själv vidare.
  const clock = setInterval(() => {
    try {
      if (logic.tick(room, Date.now())) changed('tick');
    } catch (e) {
      console.error('Fel i spelets klocka:', e);
    }
  }, 250);

  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, resolve);
  });

  return {
    port: server.address().port,
    pin,
    async close() {
      clearInterval(beat);
      clearInterval(clock);
      clearInterval(speakerTimer);
      clearTimeout(saveTimer);
      clearTimeout(castTimer);
      // Först tas inga nya emot. Annars hinner en mobil som är på väg in ansluta medan läget sparas, och då
      // väntar servern på den tills någon dödar den.
      closing = true;
      const closed = new Promise((resolve) => server.close(resolve));
      for (const ws of wss.clients) ws.terminate();
      conns.clear();
      await save();
      await log.flush();
      wss.close();
      for (const ws of wss.clients) ws.terminate();
      server.closeAllConnections();
      await closed;
    },
  };
}
