// Installations- och uppdateringsskripten körs här på riktigt, mot en låtsas-docker (test/stubs).
// "docker compose up -d" startar den riktiga servern, så kontrollerna i skripten går mot en riktig server.
// Frågorna i terminalen provas i en låtsasterminal (script från util-linux), där testet svarar som en människa.
// Det som inte provas här är Docker och Unraid själva: avbilden, rättigheterna 99:100 och Compose Manager.

import test from 'node:test';
import assert from 'node:assert/strict';
import { execFile, spawn, spawnSync } from 'node:child_process';
import { once } from 'node:events';
import { promisify } from 'node:util';
import { mkdtemp, mkdir, readFile, writeFile, stat, rm } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import http from 'node:http';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import WebSocket from 'ws';
import QRCode from 'qrcode';
import { startServer } from '../server/server.js';
import { wifiPayload } from '../server/wifi.js';

const run = promisify(execFile);
const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const INSTALL = path.join(REPO, 'deploy/boardgames-installera-v3.sh');
const UPDATE = path.join(REPO, 'deploy/boardgames-uppdatera-v1.sh');
const OLD = `sha256:${'a'.repeat(64)}`;
const NEW = `sha256:${'b'.repeat(64)}`;

const freePort = () => new Promise((resolve) => {
  const s = net.createServer().listen(0, '127.0.0.1', () => {
    const { port } = s.address();
    s.close(() => resolve(port));
  });
});
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const read = (file) => readFile(file, 'utf8');
const readOr = (file) => read(file).catch(() => '');

// En låtsas-Unraid i en tillfällig katalog: projektmapp, pool, skriptmapp och cron.
async function unraid() {
  const root = await mkdtemp(path.join(os.tmpdir(), 'boardgames-'));
  const port = await freePort();
  const dirs = { STUB: `${root}/stub`, PROJ: `${root}/projects/boardgames`, POOL_APPDATA: `${root}/pool/appdata`, SKRIPTKATALOG: `${root}/scripts` };
  await mkdir(dirs.STUB, { recursive: true });
  await mkdir(dirs.POOL_APPDATA, { recursive: true });
  await writeFile(`${dirs.STUB}/avbild-id`, OLD);
  const env = {
    ...process.env,
    ...dirs,
    REPO,
    PATH: `${REPO}/test/stubs:${process.env.PATH}`,
    CRONFIL: `${root}/boardgames.cron`,
    CRONROT: `${root}/cron.d-root`,
    MOONRAKER: 'http://127.0.0.1:9', // ingen skrivare svarar
    PORT: String(port),
  };
  const sh = async (script, extra = {}) => {
    try {
      const { stdout } = await run('bash', [script], { env: { ...env, ...extra } });
      return { code: 0, out: stdout };
    } catch (e) {
      return { code: e.code, out: `${e.stdout}${e.stderr}` };
    }
  };
  // En avslutad process kan ligga kvar som zombie tills någon hämtar dess slutkod. Den räknas som stoppad.
  const running = (pid) => run('ps', ['-o', 'stat=', '-p', String(pid)]).then(({ stdout }) => !stdout.trim().startsWith('Z'), () => false);
  // Servern sparar läget när den stängs. Städas katalogen under tiden kommer det en fil till i den, städningen faller,
  // och de servrar som skulle ha stängts efter den här håller testkörningen vid liv tills tiden är ute.
  const stop = async () => {
    const pid = Number(await readOr(`${dirs.STUB}/pid`));
    if (!pid) return;
    try { process.kill(pid); } catch { return; /* redan stoppad */ }
    for (let i = 0; i < 400 && await running(pid); i++) await sleep(25);
  };
  return {
    root, port, env, sh, stop, ...dirs,
    calls: () => readOr(`${dirs.STUB}/anrop.log`),
    syslog: () => readOr(`${dirs.STUB}/syslog`),
    lage: async () => (await fetch(`http://127.0.0.1:${port}/lage`)).json(),
    cleanup: async () => { await stop(); await rm(root, { recursive: true, force: true }); },
  };
}

const count = (text, needle) => text.split(needle).length - 1;

// Ett låtsas-Home Assistant: /api/ svarar 200 med rätt token och 401 annars, och har en högtalare.
async function fakeHa() {
  const token = 'eyJ0eXAi.hemlig-token_123';
  const seen = [];
  const server = http.createServer((req, res) => {
    seen.push({ url: req.url, auth: req.headers.authorization });
    if (req.headers.authorization !== `Bearer ${token}`) { res.writeHead(401); return res.end(); }
    res.writeHead(200, { 'Content-Type': 'application/json' });
    if (req.url === '/api/states') return res.end(JSON.stringify([{ entity_id: 'media_player.koket', state: 'idle', attributes: { app_id: 'music_assistant', friendly_name: 'Köket' } }]));
    return res.end('{"message":"API running."}');
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  return { token, seen, url: `http://127.0.0.1:${server.address().port}`, close: () => new Promise((resolve) => server.close(resolve)) };
}

// Kör installationen i en terminal och svarar på frågorna i tur och ordning, var och en först när den har ställts.
const hasTerminal = String(spawnSync('script', ['--version']).stdout).includes('util-linux');
function inTerminal(u, answers, extra = {}) {
  return new Promise((resolve) => {
    const child = spawn('script', ['-qec', `bash ${INSTALL}`, '/dev/null'], { env: { ...u.env, ...extra } });
    let out = '';
    let from = 0;
    let next = 0;
    child.stdout.on('data', (data) => {
      out += data;
      if (next < answers.length && out.slice(from).includes(answers[next][0])) {
        const reply = answers[next][1];
        from = out.length;
        next += 1;
        setTimeout(() => child.stdin.write(`${reply}\n`), 150);
      }
    });
    const timer = setTimeout(() => child.kill(), 60_000);
    child.on('close', (code) => { clearTimeout(timer); resolve({ code, out: out.replace(/\r/g, ''), asked: next }); });
  });
}

test('torrkörning och körning utan terminal ändrar ingenting', async (t) => {
  const u = await unraid();
  t.after(u.cleanup);
  const dry = await u.sh(INSTALL, { DRYRUN: 'true' });
  assert.equal(dry.code, 0);
  assert.match(dry.out, /=== 4\. DET HÄR GÖRS ===/);
  assert.match(dry.out, new RegExp(`port: ${u.port} mot LAN`));
  assert.match(dry.out, /frågan om gästnätet ställs vid en riktig körning/);
  assert.match(dry.out, /frågan om Home Assistant ställs vid en riktig körning/);
  assert.match(dry.out, /Torrkörning: inget är ändrat\./);
  const dryWifi = await u.sh(INSTALL, { DRYRUN: 'true', WIFI_NAMN: 'Syna-gast', PIN: '2468' });
  assert.equal(dryWifi.code, 0);
  assert.match(dryWifi.out, /lösenordet frågas efter vid en riktig körning/);
  assert.match(dryWifi.out, /wifi-kod: nätet Syna-gast, med lösenordet i \.env/);
  assert.match(dryWifi.out, /värdens pinkod: den du har valt/);
  const noTty = await u.sh(INSTALL);
  assert.equal(noTty.code, 0);
  assert.match(noTty.out, /ingen terminal: frågan om gästnätet ställs nästa gång/);
  assert.match(noTty.out, /ingen terminal: frågan om Home Assistant ställs nästa gång, eller ange HA_ADRESS och HA_TOKEN/);
  assert.match(noTty.out, /Ingen terminal: kör med DRYRUN=false för att utföra\./);
  assert.equal(existsSync(u.PROJ), false);
  assert.equal(existsSync(`${u.POOL_APPDATA}/boardgames`), false);
  assert.doesNotMatch(await u.calls(), /pull|up -d/);
});

test('upptagen port och trasig adress avbryter innan något ändras', async (t) => {
  const u = await unraid();
  const blocker = net.createServer().listen(u.port, '127.0.0.1');
  await once(blocker, 'listening'); // annars kan skriptet hinna före när datorn har mycket att göra
  t.after(async () => { blocker.close(); await u.cleanup(); });
  const busy = await u.sh(INSTALL, { DRYRUN: 'false' });
  assert.equal(busy.code, 1);
  assert.match(busy.out, new RegExp(`FEL     port ${u.port} är upptagen`));
  assert.match(busy.out, /Inget är ändrat\./);
  const bad = await u.sh(INSTALL, { DRYRUN: 'false', PORT: String(await freePort()), ADRESS: 'syna.example.org' });
  assert.equal(bad.code, 1);
  assert.match(bad.out, /ADRESS ska börja med http/);
  assert.equal(existsSync(u.PROJ), false);
});

test('i en terminal frågar installationen efter gästnätet en gång, och lösenordet syns inte', { skip: !hasTerminal && 'kräver script från util-linux' }, async (t) => {
  const NAME = 'Gästnätets namn till wifi-koden';
  const PASSWORD = 'Lösenordet till Syna-gast (syns inte när du skriver)';
  const HA = 'Home Assistants adress för musiken';
  const GO = 'Kör? [j/N]';

  await t.test('namn och lösenord skrivs in, och svaret nej på Kör? lämnar allt orört', async () => {
    const u = await unraid();
    t.after(u.cleanup);
    const no = await inTerminal(u, [[NAME, 'Syna-gast'], [PASSWORD, 'julafton2026'], [HA, ''], [GO, 'n']]);
    assert.equal(no.asked, 4, no.out);
    assert.match(no.out, /Inget är ändrat\./);
    assert.equal(existsSync(u.PROJ), false);

    const yes = await inTerminal(u, [[NAME, 'Syna-gast'], [PASSWORD, 'julafton2026'], [HA, ''], [GO, 'j']]);
    assert.equal(yes.code, 0, yes.out);
    assert.equal(yes.asked, 4);
    assert.ok(!yes.out.includes('julafton2026'), 'lösenordet syns varken när det skrivs eller efteråt');
    assert.match(yes.out, /  OK      wifi-koden kommer att visa nätet Syna-gast/);
    assert.match(yes.out, /Klart: 0 fel, 0 varningar\./);
    const envFile = await read(`${u.PROJ}/.env`);
    assert.match(envFile, /^WIFI_SSID=Syna-gast$/m);
    assert.match(envFile, /^WIFI_PASSWORD=julafton2026$/m);
    assert.deepEqual(await (await fetch(`http://127.0.0.1:${u.port}/wifi`)).json(), { ssid: 'Syna-gast' });

    // Nästa körning frågar bara om den ska köra.
    const again = await inTerminal(u, [[GO, 'n']]);
    assert.equal(count(again.out, NAME), 0, again.out);
    assert.equal(count(again.out, HA), 0, again.out);
    assert.match(again.out, /  OK      wifi-koden visar nätet Syna-gast \(ur \.env\)/);
    assert.match(again.out, /ingen musik via Home Assistant\. Slå på den med HA_ADRESS=<adress> framför bash/);
  });

  await t.test('Home Assistant: adressen och en token som inte syns, prövad mot Home Assistant', async () => {
    const u = await unraid();
    t.after(u.cleanup);
    const ha = await fakeHa();
    t.after(ha.close);
    const TOKEN = 'Token från Home Assistant';
    const wrong = await inTerminal(u, [[NAME, ''], [HA, ha.url], [TOKEN, 'fel.token-123']]);
    assert.equal(wrong.code, 1, wrong.out);
    assert.match(wrong.out, /godtar inte token/);
    assert.match(wrong.out, /Inget är ändrat\./);
    assert.ok(!wrong.out.includes('fel.token-123'), 'token syns inte');
    const right = await inTerminal(u, [[NAME, ''], [HA, `${ha.url}/`], [TOKEN, ha.token], [GO, 'j']]);
    assert.equal(right.code, 0, right.out);
    assert.match(right.out, /  OK      Home Assistant svarar på http:\/\/127\.0\.0\.1:\d+ och godtar token/);
    assert.match(right.out, /  OK      HA_TOKEN=<dold>$/m);
    assert.ok(!right.out.includes(ha.token), 'token syns varken när den skrivs eller efteråt');
    assert.match(right.out, /Home Assistant: 1 högtalare att välja i lobbyn \(Köket\)/);
    const envFile = await read(`${u.PROJ}/.env`);
    assert.match(envFile, new RegExp(`^HA_URL=${ha.url}$`, 'm'));
    assert.match(envFile, new RegExp(`^HA_TOKEN=${ha.token}$`, 'm'));
    // Servern hämtar högtalarna med samma token.
    assert.ok(ha.seen.some((s) => s.url === '/api/states' && s.auth === `Bearer ${ha.token}`));
    const again = await inTerminal(u, [[GO, 'n']]);
    assert.equal(count(again.out, HA), 0, again.out);
    assert.match(again.out, /musiken spelas via Home Assistant på http:\/\/127\.0\.0\.1:\d+ \(ur \.env\)/);
  });

  await t.test('Enter hoppar över gästnätet, och frågan ställs inte igen', async () => {
    const u = await unraid();
    t.after(u.cleanup);
    const first = await inTerminal(u, [[NAME, ''], [HA, ''], [GO, 'j']]);
    assert.equal(first.code, 0, first.out);
    assert.equal(count(first.out, 'Lösenordet till'), 0);
    assert.match(first.out, /ingen wifi-kod\. Slå på den senare med WIFI_NAMN=<nätets namn> framför bash/);
    const envFile = await read(`${u.PROJ}/.env`);
    assert.match(envFile, /^WIFI_SSID=$/m);
    assert.match(envFile, /^WIFI_PASSWORD=$/m);
    const again = await inTerminal(u, [[GO, 'n']]);
    assert.equal(count(again.out, NAME), 0, again.out);
    assert.match(again.out, /ingen wifi-kod\. Slå på den med WIFI_NAMN=<nätets namn> framför bash/);

    // Byta nät senare: namnet anges, lösenordet frågas efter och ett för kort lösenord avbryter.
    const short = await inTerminal(u, [['Lösenordet till Nytt-nat', 'kort']], { WIFI_NAMN: 'Nytt-nat' });
    assert.equal(short.code, 1, short.out);
    assert.match(short.out, /lösenordet ska vara 8–63 tecken/);
    assert.equal(await read(`${u.PROJ}/.env`), envFile);
  });
});

test('installation och uppdatering från början till slut', async (t) => {
  const u = await unraid();
  t.after(u.cleanup);
  let pin;

  await t.test('installationen skapar projektet, startar servern och kontrollerar den', async () => {
    const r = await u.sh(INSTALL, { DRYRUN: 'false' });
    assert.equal(r.code, 0, r.out);
    assert.match(r.out, /Klart: 0 fel, 0 varningar\./);

    assert.equal(await read(`${u.PROJ}/compose.yaml`), await read(`${REPO}/deploy/compose.yaml`));
    assert.equal(await read(`${u.PROJ}/compose.override.yaml`), 'services: {}');
    assert.equal(await read(`${u.PROJ}/name`), 'boardgames');
    assert.equal(await read(`${u.PROJ}/autostart`), 'true');
    const envFile = await read(`${u.PROJ}/.env`);
    assert.equal((await stat(`${u.PROJ}/.env`)).mode & 0o777, 0o600);
    assert.match(envFile, /^BOARDGAMES_IMAGE=ghcr\.io\/jadrijevic\/self-hosted-boardgames:latest$/m);
    assert.match(envFile, new RegExp(`^BOARDGAMES_PORT=${u.port}$`, 'm'));
    assert.match(envFile, /^PUBLIC_URL=$/m);
    // Utan terminal ställs ingen fråga om gästnätet, och den räknas inte som besvarad.
    assert.doesNotMatch(envFile, /WIFI_/);
    assert.match(r.out, /  \.\.      ingen wifi-kod är inställd/);
    assert.deepEqual(await (await fetch(`http://127.0.0.1:${u.port}/wifi`)).json(), { ssid: null });
    pin = /^ADMIN_PIN=(\d{4})$/m.exec(envFile)?.[1];
    assert.ok(pin, 'pinkoden är fyra siffror');
    assert.doesNotMatch(r.out.split('Klart:')[0], new RegExp(`ADMIN_PIN=${pin}`), 'pinkoden skrivs inte ut under installationen');
    assert.match(r.out, new RegExp(`pinkod: ${pin}`));

    assert.equal((await stat(`${u.POOL_APPDATA}/boardgames/data`)).mode & 0o777, 0o770);
    assert.match(await u.calls(), new RegExp(`chown 99:100 ${u.POOL_APPDATA}/boardgames ${u.POOL_APPDATA}/boardgames/data`));
    assert.equal(await read(`${u.SKRIPTKATALOG}/boardgames-uppdatera-v1.sh`), await read(UPDATE));
    assert.match(await read(u.env.CRONFIL), new RegExp(`^40 \\* \\* \\* \\* /bin/bash ${u.SKRIPTKATALOG}/boardgames-uppdatera-v1\\.sh > /dev/null 2>&1$`, 'm'));

    assert.match(r.out, /^Start: {4}http:\/\/.+\/start /m);
    for (const line of ['servern svarar på port', 'sidan /scen svarar genom porten', 'sidan /start svarar genom porten', 'startsidan', 'WebSocket går fram genom porten', 'containern kör som 99:100', 'WebSocket: läget kom fram (2 lag, lobby)', `läget sparas i ${u.POOL_APPDATA}/boardgames/data`, 'värdens pinkod är fast']) {
      assert.ok(r.out.includes(`  OK      ${line}`), `saknar: ${line}\n${r.out}`);
    }
    assert.equal((await u.lage()).phase, 'lobby');
  });

  await t.test('en ny körning lämnar pinkoden och det som stämmer orört, och ADRESS styr QR-koden', async () => {
    const r = await u.sh(INSTALL, { DRYRUN: 'false', ADRESS: 'https://syna.example.org/' });
    assert.equal(r.code, 0, r.out);
    assert.match(r.out, /port \d+ används av boardgames \(uppdatering\)/);
    assert.match(r.out, /compose\.yaml oförändrad/);
    assert.match(r.out, /Klart: 0 fel, 0 varningar\./);
    const envFile = await read(`${u.PROJ}/.env`);
    assert.match(envFile, new RegExp(`^ADMIN_PIN=${pin}$`, 'm'));
    assert.match(envFile, /^PUBLIC_URL=https:\/\/syna\.example\.org$/m);
    assert.equal(count(envFile, 'BOARDGAMES_PORT='), 1);
    assert.equal(await (await fetch(`http://127.0.0.1:${u.port}/adress`)).text(), 'https://syna.example.org');
  });

  await t.test('gästnätet och en egen pinkod hamnar i .env, och storbilden får wifi-koden', async () => {
    const wifi = { ssid: 'Gäst nät', password: 'p#ss $word; "x' };
    const r = await u.sh(INSTALL, { DRYRUN: 'false', WIFI_NAMN: wifi.ssid, WIFI_LOSEN: wifi.password, PIN: '246810' });
    assert.equal(r.code, 0, r.out);
    assert.match(r.out, /Klart: 0 fel, 0 varningar\./);
    assert.ok(!r.out.includes(wifi.password) && !r.out.includes('p#ss'), 'lösenordet skrivs aldrig ut');
    assert.match(r.out, /  OK      WIFI_PASSWORD=<dold>$/m);
    assert.match(r.out, /  OK      ADMIN_PIN=<dold> \(uppdaterad\)$/m);
    assert.match(r.out, /  OK      wifi-koden till nätet Gäst nät$/m);
    assert.match(r.out, /^Mobiler: {2}skannar wifi-koden till Gäst nät på storbilden, och sedan spelets kod$/m);
    assert.match(r.out, /pinkod: 246810$/m);

    const envFile = await read(`${u.PROJ}/.env`);
    assert.equal((await stat(`${u.PROJ}/.env`)).mode & 0o777, 0o600);
    assert.ok(envFile.includes("\nWIFI_SSID='Gäst nät'\n"), envFile.replace(/PASSWORD=.*/, 'PASSWORD=…'));
    assert.ok(envFile.includes(`\nWIFI_PASSWORD='${wifi.password}'\n`));
    assert.match(envFile, /^ADMIN_PIN=246810$/m);
    assert.equal(count(envFile, 'ADMIN_PIN='), 1);
    pin = '246810';

    const base = `http://127.0.0.1:${u.port}`;
    assert.deepEqual(await (await fetch(`${base}/wifi`)).json(), { ssid: 'Gäst nät' });
    const expected = await QRCode.toString(wifiPayload(wifi), { type: 'svg', margin: 1, errorCorrectionLevel: 'M' });
    assert.equal(await (await fetch(`${base}/wifi.svg`)).text(), expected, 'koden bär exakt det namn och lösenord som angavs');

    // En ny körning utan uppgifter frågar inte igen och lämnar gästnätet och pinkoden som de är.
    const again = await u.sh(INSTALL, { DRYRUN: 'false' });
    assert.equal(again.code, 0, again.out);
    assert.match(again.out, /  OK      wifi-koden visar nätet Gäst nät \(ur \.env\)$/m);
    assert.equal(await read(`${u.PROJ}/.env`), envFile);
    assert.deepEqual(await (await fetch(`${base}/wifi`)).json(), { ssid: 'Gäst nät' });
  });

  await t.test('fel i gästnätets uppgifter eller pinkoden avbryter innan något ändras', async () => {
    const before = await read(`${u.PROJ}/.env`);
    const ups = count(await u.calls(), ' up -d');
    const cases = [
      [{ WIFI_NAMN: 'Syna-gast', WIFI_LOSEN: 'kort' }, /lösenordet ska vara 8–63 tecken/],
      [{ WIFI_NAMN: 'Syna-gast' }, /lösenordet ska vara 8–63 tecken/], // ingen terminal att fråga i
      [{ WIFI_NAMN: 'Syna-gast', WIFI_LOSEN: "det'är-jul-igen" }, /får inte innehålla enkla citattecken eller bakstreck/],
      [{ WIFI_NAMN: 'Syna\\gast', WIFI_LOSEN: 'julafton2026' }, /får inte innehålla enkla citattecken eller bakstreck/],
      [{ WIFI_NAMN: 'x'.repeat(33), WIFI_LOSEN: 'julafton2026' }, /nätets namn är längre än 32 tecken/],
      [{ WIFI: 'av', WIFI_NAMN: 'Syna-gast', WIFI_LOSEN: 'julafton2026' }, /WIFI=av och WIFI_NAMN går inte ihop/],
      [{ WIFI: 'på' }, /WIFI kan bara vara av/],
      [{ HA_ADRESS: '192.168.1.10:8123', HA_TOKEN: 'abc' }, /ska börja med http:\/\/ eller https:\/\//],
      [{ HA_ADRESS: 'http://ha:8123', HA_TOKEN: 'två ord' }, /token ska bara innehålla/],
      [{ HA_ADRESS: 'http://ha:8123' }, /token saknas/], // ingen terminal att fråga i
      [{ HA: 'av', HA_ADRESS: 'http://ha:8123', HA_TOKEN: 'abc' }, /HA=av och HA_ADRESS går inte ihop/],
      [{ HA: 'på' }, /HA kan bara vara av/],
      [{ KIWIX_ADRESS: 'kiwix:8080' }, /KIWIX_ADRESS ska börja med http/],
      [{ PIN: '12a4' }, /PIN ska bara innehålla siffror/],
      [{ PIN: '123' }, /PIN ska vara 4–8 siffror/],
      [{ PIN: '123456789' }, /PIN ska vara 4–8 siffror/],
    ];
    for (const [vars, message] of cases) {
      const r = await u.sh(INSTALL, { DRYRUN: 'false', ...vars });
      assert.equal(r.code, 1, JSON.stringify(vars));
      assert.match(r.out, message);
      assert.match(r.out, /Inget är ändrat\./);
    }
    assert.equal(await read(`${u.PROJ}/.env`), before);
    assert.equal(count(await u.calls(), ' up -d'), ups);
  });

  await t.test('WIFI=av tar bort wifi-koden, och pinkoden ligger kvar', async () => {
    const r = await u.sh(INSTALL, { DRYRUN: 'false', WIFI: 'av' });
    assert.equal(r.code, 0, r.out);
    assert.match(r.out, /wifi-kod: tas bort ur \.env/);
    assert.match(r.out, /^Mobiler: {2}skannar QR-koden på storbilden$/m);
    const envFile = await read(`${u.PROJ}/.env`);
    assert.match(envFile, /^WIFI_SSID=$/m);
    assert.match(envFile, /^WIFI_PASSWORD=$/m);
    assert.match(envFile, /^ADMIN_PIN=246810$/m);
    assert.deepEqual(await (await fetch(`http://127.0.0.1:${u.port}/wifi`)).json(), { ssid: null });
    assert.equal((await fetch(`http://127.0.0.1:${u.port}/wifi.svg`)).status, 404);
    // Frågan är besvarad: nästa körning säger hur koden slås på i stället för att fråga.
    const again = await u.sh(INSTALL, { DRYRUN: 'true' });
    assert.match(again.out, /ingen wifi-kod\. Slå på den med WIFI_NAMN=<nätets namn> framför bash/);
  });

  await t.test('Home Assistant som inte svarar sparas med en varning, Kiwix hittas av sig själv, och HA=av tar bort kopplingen', async () => {
    const dry = await u.sh(INSTALL, { DRYRUN: 'true' });
    assert.match(dry.out, /ingen Kiwix på docker_network/);
    await writeFile(`${u.STUB}/kiwix`, '');
    const found = await u.sh(INSTALL, { DRYRUN: 'true' });
    assert.match(found.out, /  OK      Kiwix hittades på docker_network/);
    assert.match(found.out, /foton: Kiwix på http:\/\/kiwix:8080/);
    await rm(`${u.STUB}/kiwix`);
    // Kiwix på en adress som inte svarar, och Home Assistant som inte svarar: varningar, men inställningarna sparas.
    const r = await u.sh(INSTALL, { DRYRUN: 'false', HA_ADRESS: 'http://127.0.0.1:9', HA_TOKEN: 'abc.def-1', KIWIX_ADRESS: 'http://127.0.0.1:9' });
    assert.equal(r.code, 0, r.out);
    assert.match(r.out, /  VARNING Home Assistant svarar inte på http:\/\/127\.0\.0\.1:9 just nu/);
    assert.match(r.out, /  VARNING Home Assistant går inte att nå/);
    assert.match(r.out, /  VARNING Kiwix går inte att nå på http:\/\/127\.0\.0\.1:9/);
    assert.ok(!r.out.includes('abc.def-1'), 'token syns inte');
    let envFile = await read(`${u.PROJ}/.env`);
    assert.match(envFile, /^HA_URL=http:\/\/127\.0\.0\.1:9$/m);
    assert.match(envFile, /^HA_TOKEN=abc\.def-1$/m);
    assert.match(envFile, /^KIWIX_URL=http:\/\/127\.0\.0\.1:9$/m);
    const off = await u.sh(INSTALL, { DRYRUN: 'false', HA: 'av' });
    assert.equal(off.code, 0, off.out);
    envFile = await read(`${u.PROJ}/.env`);
    assert.match(envFile, /^HA_URL=$/m);
    assert.match(envFile, /^HA_TOKEN=$/m);
    assert.match(off.out, /ingen musik via Home Assistant \(HA_URL och HA_TOKEN\)/);
  });

  await t.test('uppdateringen: samma avbild ger ingen omstart', async () => {
    const before = count(await u.calls(), ' up -d');
    const r = await u.sh(UPDATE, { VILA_SEK: '0' });
    assert.equal(r.code, 0);
    assert.equal(count(await u.calls(), ' up -d'), before);
    assert.equal(await u.syslog(), '');
  });

  await t.test('uppdateringen väntar när någon nyss har varit inne', async () => {
    await writeFile(`${u.STUB}/ny-avbild`, NEW);
    const before = count(await u.calls(), ' up -d');
    const r = await u.sh(UPDATE);
    assert.equal(r.code, 0);
    assert.equal(count(await u.calls(), ' up -d'), before);
    assert.match(await u.syslog(), /någon har nyss varit inne, väntar till nästa timme/);
  });

  await t.test('uppdateringen väntar medan ett spel pågår, och spelet överlever omstarten när den väl görs', async () => {
    const ws = new WebSocket(`ws://127.0.0.1:${u.port}/ws`);
    await new Promise((resolve) => ws.once('open', resolve));
    ws.send(JSON.stringify({ t: 'hello', kind: 'admin', pin }));
    ws.send(JSON.stringify({ t: 'start' }));
    for (let i = 0; i < 40 && (await u.lage()).phase !== 'game'; i++) await sleep(50);
    ws.close();
    assert.equal((await u.lage()).phase, 'game');
    await sleep(300); // servern sparar strax efter ändringen

    const before = count(await u.calls(), ' up -d');
    const waiting = await u.sh(UPDATE, { VILA_SEK: '0' });
    assert.equal(waiting.code, 0);
    assert.equal(count(await u.calls(), ' up -d'), before, 'ingen omstart mitt i spelet');
    assert.match(await u.syslog(), /ett spel pågår, väntar till nästa timme/);
    assert.equal(await read(`${u.STUB}/container-avbild`), OLD);

    // Ett spel som legat orört längre än gränsen hindrar inte uppdateringen. Avbilden hämtades förra
    // gången, och uppdateringen görs ändå, eftersom containern fortfarande kör den gamla.
    const done = await u.sh(UPDATE, { VILA_SEK: '0', SPEL_SEK: '0' });
    assert.equal(done.code, 0, await u.syslog());
    assert.equal(count(await u.calls(), ' up -d'), before + 1);
    assert.equal(await read(`${u.STUB}/container-avbild`), NEW);
    assert.match(await u.syslog(), /uppdaterad till b{12}$/m);
    assert.match(await u.calls(), new RegExp(`docker image rm ${OLD}`));
    const copy = JSON.parse(await read(`${u.POOL_APPDATA}/boardgames/data/room.json.fore-uppdatering`));
    assert.equal(copy.phase, 'game');
    assert.equal((await u.lage()).phase, 'game', 'spelet finns kvar efter omstarten');
  });

  await t.test('uppdateringen gör ingenting under en utskrift', async () => {
    const printer = http.createServer((req, res) => res.end('{"result": {"status": {"print_stats": {"state": "printing"}}}}'));
    await new Promise((resolve) => printer.listen(0, '127.0.0.1', resolve));
    await writeFile(`${u.STUB}/ny-avbild`, OLD);
    const pulls = count(await u.calls(), 'docker pull');
    const r = await u.sh(UPDATE, { VILA_SEK: '0', SPEL_SEK: '0', MOONRAKER: `http://127.0.0.1:${printer.address().port}` });
    printer.close();
    assert.equal(r.code, 0);
    assert.equal(count(await u.calls(), 'docker pull'), pulls, 'avbilden hämtas inte ens');
    assert.match(await u.syslog(), /utskrift pågår, väntar till nästa timme/);
  });

  await t.test('uppdateringen startar inte en stoppad container', async () => {
    await u.stop();
    for (let i = 0; i < 40; i++) {
      try { await u.lage(); await sleep(50); } catch { break; }
    }
    const before = count(await u.calls(), ' up -d');
    const r = await u.sh(UPDATE, { VILA_SEK: '0', SPEL_SEK: '0' });
    assert.equal(r.code, 0);
    assert.equal(count(await u.calls(), ' up -d'), before);
    assert.match(await u.syslog(), /är hämtad, men containern är stoppad och startas inte/);
  });

  await t.test('en avbild som inte går att hämta loggas som ett fel', async () => {
    await writeFile(`${u.STUB}/pull-misslyckas`, '');
    const r = await u.sh(UPDATE);
    assert.equal(r.code, 1);
    assert.match(await u.syslog(), /kunde inte hämta ghcr\.io\/jadrijevic\/self-hosted-boardgames:latest/);
    const install = await u.sh(INSTALL, { DRYRUN: 'false' });
    assert.equal(install.code, 1);
    assert.match(install.out, /Är paketet publikt i GHCR\?/);
  });
});

test('kontrollen godkänner en fungerande server och underkänner en som inte svarar', async (t) => {
  const dataDir = await mkdtemp(path.join(os.tmpdir(), 'kontroll-'));
  const wifiDir = await mkdtemp(path.join(os.tmpdir(), 'kontroll-'));
  const app = await startServer({ port: 0, dataDir, adminPin: '1234' });
  const withWifi = await startServer({ port: 0, dataDir: wifiDir, adminPin: '1234', wifi: { ssid: 'Syna-gast', password: 'julafton2026' } });
  t.after(async () => {
    await app.close();
    await withWifi.close();
    await rm(dataDir, { recursive: true, force: true });
    await rm(wifiDir, { recursive: true, force: true });
  });
  const kontroll = async (env) => {
    try {
      const { stdout } = await run('node', ['deploy/kontroll.js'], { cwd: REPO, env: { ...process.env, ADMIN_PIN: '', WIFI_SSID: '', ...env } });
      return { code: 0, out: stdout };
    } catch (e) {
      return { code: e.code, out: e.stdout };
    }
  };
  const good = await kontroll({ PORT: String(app.port), DATA_DIR: dataDir, ADMIN_PIN: '1234' });
  assert.equal(good.code, 0, good.out);
  assert.equal(count(good.out, '  OK      '), 13);
  assert.match(good.out, /  OK      händelseloggen skrivs\n  OK      händelseloggen går att läsa som text/);
  assert.match(good.out, /  \.\.      ingen wifi-kod är inställd \(WIFI_SSID\)/);
  assert.match(good.out, /  \.\.      Slutstation: inga foton till Julafton 2026 finns på servern\. De hämtas med knappen Hämta fotona/);
  assert.doesNotMatch(good.out, /FEL|VARNING/);

  // Fotona till Slutstations program: ett foto räknas när värden har lagt upp alla sex versionerna.
  const key = await new Promise((resolve, reject) => {
    const ws = new WebSocket(`ws://127.0.0.1:${app.port}/ws`);
    ws.on('open', () => ws.send(JSON.stringify({ t: 'hello', kind: 'admin', pin: '1234' })));
    ws.on('message', (raw) => { const m = JSON.parse(raw.toString()); if (m.t === 'welcome') { ws.close(); resolve(m.key); } });
    ws.on('error', reject);
  });
  const upload = async (foto, levels) => {
    for (const n of levels) {
      const res = await fetch(`http://127.0.0.1:${app.port}/foto/${foto}/${n}`, { method: 'POST', headers: { 'X-Admin-Key': key }, body: Buffer.from([0xff, 0xd8, 0xff, 0xe0, n]) });
      assert.equal(res.status, 204);
    }
  };
  await upload('jul2026-1', [0, 1, 2, 3, 4, 5]);
  await upload('jul2026-2', [0, 1, 2]); // avbruten: den skarpa bilden kom aldrig fram
  const some = await kontroll({ PORT: String(app.port), DATA_DIR: dataDir, ADMIN_PIN: '1234' });
  assert.equal(some.code, 0, some.out);
  assert.match(some.out, /  VARNING Slutstation: 1 av 4 foton till Julafton 2026 finns på servern/);
  for (const n of [2, 3, 4]) await upload(`jul2026-${n}`, [0, 1, 2, 3, 4, 5]);
  const all = await kontroll({ PORT: String(app.port), DATA_DIR: dataDir, ADMIN_PIN: '1234' });
  assert.equal(all.code, 0, all.out);
  assert.match(all.out, /  OK      Slutstation: alla 4 foton till Julafton 2026 finns på servern/);
  assert.equal(count(all.out, '  OK      '), 14);
  assert.doesNotMatch(all.out, /FEL|VARNING/);

  // Med ett gästnät inställt provas wifi-koden också. Är det inställt i .env men inte hos servern är något fel.
  const wifi = await kontroll({ PORT: String(withWifi.port), DATA_DIR: wifiDir, ADMIN_PIN: '1234', WIFI_SSID: 'Syna-gast' });
  assert.equal(wifi.code, 0, wifi.out);
  assert.equal(count(wifi.out, '  OK      '), 14);
  assert.match(wifi.out, /  OK      wifi-koden till nätet Syna-gast/);
  const lost = await kontroll({ PORT: String(app.port), DATA_DIR: dataDir, ADMIN_PIN: '1234', WIFI_SSID: 'Syna-gast' });
  assert.equal(lost.code, 1);
  assert.match(lost.out, /FEL     wifi-koden till nätet Syna-gast: \/wifi\.svg svarade 404/);

  // Rätt server men fel katalog: läget hamnar inte där kontrollen letar.
  const wrongDir = await kontroll({ PORT: String(app.port), DATA_DIR: path.join(dataDir, 'finns-inte') });
  assert.equal(wrongDir.code, 1);
  assert.match(wrongDir.out, /FEL     läget sparas inte i/);
  assert.match(wrongDir.out, /VARNING ADMIN_PIN saknas/);

  const dead = await kontroll({ PORT: String(await freePort()), DATA_DIR: dataDir });
  assert.equal(dead.code, 1);
  assert.match(dead.out, /FEL     servern svarar: \/halsa svarar inte/);
  assert.match(dead.out, /FEL     WebSocket: ECONNREFUSED/);
});

// Fotolinjen: urvalet ur en låtsas-Immich blir filer med slumpade namn och en kort.json som servern läser.
test('fotolinjen-exportera: torrkörning, export, kopia före och tillbaka', async (t) => {
  const u = await unraid();
  t.after(u.cleanup);
  const EXPORT = path.join(REPO, 'deploy/fotolinjen-exportera-v1.sh');
  const data = `${u.POOL_APPDATA}/boardgames/data`;
  await mkdir(data, { recursive: true });
  const ids = Array.from({ length: 14 }, (_, k) => `${String(k).padStart(8, '0')}-1111-2222-3333-444444444444`);
  const orter = ['Arnö', 'Gothenburg', 'Paris 16 Passy', '', 'Rovinj', 'Åmål', 'Säffle'];
  await writeFile(`${u.STUB}/immich.txt`, [
    ...ids.map((id, k) => `${id}|${2016 + (k % 10)}|${orter[k % orter.length]}|/photos/thumbs/${id}_preview.jpeg`),
    'aaaaaaaa-1111-2222-3333-444444444444||Arnö|/photos/x.jpeg', // utan år
    'bbbbbbbb-1111-2222-3333-444444444444|2020|Arnö|/trasig.jpeg', // ffmpeg misslyckas
  ].join('\n'));
  const urval = `${u.root}/urval.txt`;
  await writeFile(urval, ['# familjens foton', ...ids.map((id, k) => (k === 0 ? `${id}|Mormors "hus"` : id)), 'inte-ett-id', 'aaaaaaaa-1111-2222-3333-444444444444', 'bbbbbbbb-1111-2222-3333-444444444444\r', ''].join('\n'));
  const env = { URVAL: urval };

  // Torrkörning: listar och skriver ingenting.
  const dry = await u.sh(EXPORT, env);
  assert.equal(dry.code, 0, dry.out);
  assert.match(dry.out, /Foton som exporteras: 15/);
  assert.match(dry.out, /Göteborg/);
  assert.match(dry.out, /2018 {2}Paris /);
  assert.match(dry.out, /hoppar över, inget Immich-id: inte-ett-id/);
  assert.match(dry.out, /hoppar över, saknar år/);
  assert.match(dry.out, /Torrkörning/);
  assert.equal(existsSync(`${data}/fotolinjen`), false);

  // Export: 14 foton (det trasiga hoppas över), filnamn utan id eller år, plats med citattecken.
  const first = await u.sh(EXPORT, { ...env, KOR: 'ja' });
  assert.equal(first.code, 0, first.out);
  assert.match(first.out, /Klart: 14 foton/);
  const kort = JSON.parse(await read(`${data}/fotolinjen/kort.json`));
  assert.equal(kort.length, 14);
  for (const c of kort) {
    assert.match(c.f, /^[0-9a-f]{16}$/);
    assert.equal(existsSync(`${data}/fotolinjen/${c.f}.jpg`), true);
    assert.match(await read(`${data}/fotolinjen/${c.f}.jpg`), /^jpeg:\/photos\/thumbs\//);
  }
  assert.equal(kort[0].plats, 'Mormors "hus"');
  assert.equal(kort.filter((c) => c.plats === undefined).length, 2, 'ort saknas: ingen plats');
  assert.ok(kort.some((c) => c.plats === 'Göteborg'));
  assert.match(await u.calls(), /chown -R 99:100 .*\/fotolinjen/);

  // Servern läser exporten.
  const app = await startServer({ port: 0, dataDir: data });
  try {
    const ws = new WebSocket(`ws://127.0.0.1:${app.port}/ws`);
    // Hälsokollen räcker: att servern startar med exporten på plats. Listan provas i server.test.js.
    await new Promise((resolve) => ws.on('open', resolve));
    ws.close();
  } finally {
    await app.close();
  }

  // En ny export flyttar den gamla till en kopia, och tillbaka lägger den på plats igen.
  const second = await u.sh(EXPORT, { ...env, KOR: 'ja' });
  assert.equal(second.code, 0, second.out);
  const bak = (await run('ls', [data])).stdout.split('\n').filter((n) => n.startsWith('fotolinjen.bak-'));
  assert.equal(bak.length, 1);
  const andra = await read(`${data}/fotolinjen/kort.json`);
  assert.notEqual(andra, JSON.stringify(kort));
  const back = await u.sh(EXPORT, { ...env, LAGE: 'tillbaka', KOR: 'ja' });
  assert.equal(back.code, 0, back.out);
  assert.deepEqual(JSON.parse(await read(`${data}/fotolinjen/kort.json`)), kort);

  // Utan Immich avbryts exporten innan något ändras.
  await rm(`${u.STUB}/immich.txt`);
  const none = await u.sh(EXPORT, { ...env, KOR: 'ja' });
  assert.notEqual(none.code, 0);
  assert.match(none.out, /immich-postgres svarar inte/);
});
