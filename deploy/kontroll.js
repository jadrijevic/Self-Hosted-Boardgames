// Kontroll av en körande server: svarar sidorna, går WebSocket fram och hamnar läget på disk?
// Körs i containern av installationsskriptet (docker exec boardgames node deploy/kontroll.js)
// och i CI mot den byggda avbilden. En container som är uppe behöver inte fungera, så varje del provas.
// Skriver en rad per prov och avslutar med 1 om något föll.

import { access, readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import WebSocket from 'ws';
import { createHemma } from '../server/hemma.js';
import { RESMAL } from '../games/slutstation/resmal.js';
import { BARNMAL } from '../games/slutstation/barn.js';
import { PROGRAM } from '../games/slutstation/program.js';

const port = Number(process.env.PORT) || 8080;
const dataDir = process.env.DATA_DIR || './data';
const base = `http://127.0.0.1:${port}`;
let failed = 0;
const ok = (text) => console.log(`  OK      ${text}`);
const fel = (text) => { failed += 1; console.log(`  FEL     ${text}`); };
const varn = (text) => console.log(`  VARNING ${text}`);

async function get(pathname) {
  const res = await fetch(base + pathname, { signal: AbortSignal.timeout(3000) });
  return { status: res.status, body: await res.text() };
}

async function page(pathname, needle, label) {
  try {
    const { status, body } = await get(pathname);
    if (status === 200 && body.includes(needle)) ok(label);
    else fel(`${label}: ${pathname} svarade ${status}${status === 200 ? ' utan väntat innehåll' : ''}`);
  } catch (e) {
    fel(`${label}: ${pathname} svarar inte (${e.cause?.code ?? e.name})`);
  }
}

// Ansluter som storbild, som inte lämnar någon enhet efter sig i spelet.
function socket() {
  return new Promise((resolve) => {
    const seen = { welcome: false, state: null, pong: false };
    const ws = new WebSocket(`ws://127.0.0.1:${port}/ws`);
    const done = (error) => { clearTimeout(timer); ws.terminate(); resolve({ ...seen, error }); };
    const timer = setTimeout(() => done('inget svar inom 3 sekunder'), 3000);
    ws.on('open', () => {
      ws.send(JSON.stringify({ t: 'hello', kind: 'stage' }));
      ws.send(JSON.stringify({ t: 'ping', c: Date.now() }));
    });
    ws.on('message', (raw) => {
      const m = JSON.parse(raw.toString());
      if (m.t === 'welcome') seen.welcome = true;
      if (m.t === 'pong') seen.pong = true;
      if (m.t === 'state') seen.state = m.state;
      if (seen.welcome && seen.pong && seen.state) done(null);
    });
    ws.on('error', (e) => done(e.code ?? e.message));
  });
}

await page('/halsa', 'ok', 'servern svarar');
await page('/', 'id="app"', 'mobilsidan');
await page('/scen', 'id="game"', 'storbilden');
await page('/admin', 'id="app"', 'värdsidan');
await page('/start', 'kom igång', 'startsidan');
await page('/syna.js', 'export function player', 'spelets vyer');
await page('/qr.svg', '<svg', 'QR-koden');

const started = Date.now();
const s = await socket();
if (s.error) fel(`WebSocket: ${s.error}`);
else if (!Array.isArray(s.state?.teams) || s.state.teams.length < 2) fel('WebSocket: läget saknar lag');
else ok(`WebSocket: läget kom fram (${s.state.teams.length} lag, ${s.state.phase === 'game' ? 'spel pågår' : 'lobby'})`);

// Anslutningen ovan ändrar läget, och servern sparar strax efter varje ändring.
await new Promise((resolve) => setTimeout(resolve, 600));
const file = path.join(dataDir, 'room.json');
let foton = null; // fotona som läget säger finns på servern, eller null när läget inte går att läsa
try {
  const room = JSON.parse(await readFile(file, 'utf8'));
  const { mtimeMs } = await stat(file);
  if (!Array.isArray(room.teams)) fel(`${file} går inte att läsa som ett spelläge`);
  else if (s.error || mtimeMs < started - 1000) fel(`${file} skrevs inte efter en ändring`);
  else ok(`läget sparas i ${dataDir}`);
  foton = room.foton ?? {};
} catch (e) {
  fel(`läget sparas inte i ${dataDir} (${e.code ?? e.message})`);
}

// Fotona som klarnar under resorna i Slutstations program. Värden hämtar dem från lobbyn. De är
// frivilliga: utan dem går resorna med foton ur Kiwix. Ett foto räknas när alla sex versionerna finns.
for (const [id, program] of Object.entries(PROGRAM)) {
  const keys = program.resor.map((r, i) => (r.foto ? `${id}-${i + 1}` : null)).filter(Boolean);
  if (!keys.length || !foton) continue;
  let have = 0;
  for (const key of keys) {
    const whole = Object.hasOwn(foton, key) && (await Promise.all([0, 1, 2, 3, 4, 5].map((n) => access(path.join(dataDir, 'foton', key, `${n}.jpg`)).then(() => true, () => false)))).every(Boolean);
    if (whole) have += 1;
  }
  const how = 'De hämtas med knappen Hämta fotona i Slutstations lobby på värdsidan';
  if (have === keys.length) ok(`Slutstation: alla ${keys.length} foton till ${program.name} finns på servern`);
  else if (have) varn(`Slutstation: ${have} av ${keys.length} foton till ${program.name} finns på servern. ${how}`);
  else console.log(`  ..      Slutstation: inga foton till ${program.name} finns på servern. ${how}`);
}

// Händelseloggen ligger bredvid läget, och servern skriver en rad i den när den startar.
await page('/logg.jsonl', '"by":"serverStart"', 'händelseloggen skrivs');
await page('/logg', 'Händelselogg', 'händelseloggen går att läsa som text');

try {
  const lage = JSON.parse((await get('/lage')).body);
  ok(`läge: ${lage.phase === 'game' ? 'spel pågår' : 'lobby'}, ${lage.online} anslutna`);
} catch {
  fel('/lage svarar inte med läget');
}

if (process.env.WIFI_SSID) await page('/wifi.svg', '<svg', `wifi-koden till nätet ${process.env.WIFI_SSID}`);
else console.log('  ..      ingen wifi-kod är inställd (WIFI_SSID)');

// Musiken och fotona i Slutstation, sedda inifrån containern. De är frivilliga, så ett fel blir en varning.
const hemma = createHemma({ haUrl: process.env.HA_URL || '', haToken: process.env.HA_TOKEN || '', kiwixUrl: process.env.KIWIX_URL || '' });
if (hemma.music) {
  try {
    const list = await hemma.speakers();
    if (list.length) ok(`Home Assistant: ${list.length} högtalare att välja i lobbyn (${list.map((s) => `${s.name}${s.lights?.length ? `: ${s.lights.length} lampor i ${s.area}` : ''}`).join(', ')})`);
    else varn('Home Assistant svarar, men har inga högtalare från Music Assistant');
  } catch (e) {
    varn(`Home Assistant går inte att nå (${e.cause?.code ?? e.message}). Frågan med musik får de inbyggda melodierna`);
  }
} else {
  console.log('  ..      ingen musik via Home Assistant (HA_URL och HA_TOKEN)');
}
if (hemma.pictures) {
  // Varje resmål prövas, så att ett resmål utan foto syns här och inte först på julafton.
  // Går det första inte att hämta alls går det inte att nå Kiwix, och då prövas inte resten.
  const all = [...new Set([...RESMAL, ...BARNMAL].map((d) => d.wiki))];
  const missing = [];
  let reached = true;
  for (const article of all) {
    try {
      if (!(await hemma.photo(article))) missing.push(article);
    } catch (e) {
      missing.push(article);
      if (article === all[0]) {
        reached = false;
        varn(`Kiwix går inte att nå på ${process.env.KIWIX_URL} (${e.cause?.code ?? e.message}). Resorna visas utan foton`);
        break;
      }
    }
  }
  if (reached && missing.length) varn(`Kiwix: foton till ${all.length - missing.length} av ${all.length} resmål. Utan foto: ${missing.join(', ')}`);
  else if (reached) ok(`Kiwix: foton till alla ${all.length} resmål`);
} else {
  console.log('  ..      inga foton ur Kiwix (KIWIX_URL)');
}

if (process.env.ADMIN_PIN) ok('värdens pinkod är fast (ADMIN_PIN)');
else varn('ADMIN_PIN saknas: värdens pinkod slumpas vid varje start och står i loggen');

process.exit(failed ? 1 : 0);
