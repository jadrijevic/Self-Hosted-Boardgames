// Prov med riktiga WebSocket-klienter mot en riktig server på en ledig port.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { connect } from 'node:net';
import { tmpdir } from 'node:os';
import path from 'node:path';
import QRCode from 'qrcode';
import { apply, tick } from '../server/room.js';
import { startServer } from '../server/server.js';
import { voice } from '../server/rost.js';
import { wifiPayload } from '../server/wifi.js';
import { client } from './helpers.js';

const rod = (m) => m.t === 'state' && m.state.teams[0].devices;

test('lobbyn synkar mellan tv och mobil, och mobilen känns igen när den kommer tillbaka', async () => {
  const dataDir = mkdtempSync(path.join(tmpdir(), 'boardgames-'));
  let app = await startServer({ port: 0, dataDir, adminPin: '4321' });
  try {
    const stage = client(app.port, { kind: 'stage' });
    await stage.ready;
    const first = await stage.next((m) => m.t === 'state');
    assert.equal(first.state.teams.length, 2, 'två lag tills någon väljer fler');
    assert.equal(first.state.me, null);

    const phone = client(app.port, { kind: 'player' });
    const welcome = await phone.next((m) => m.t === 'welcome');
    assert.match(welcome.token, /^[0-9a-f]{32}$/);
    assert.match(welcome.build, /^[0-9a-f]{12}$/, 'sidornas version följer med');
    phone.send({ t: 'choose', role: 'team', team: 'rod' });
    const joined = await stage.next((m) => rod(m)?.length === 1 && rod(m)[0].online);
    const deviceId = joined.state.teams[0].devices[0].id;

    phone.ws.close();
    await stage.next((m) => rod(m)?.length === 1 && !rod(m)[0].online);

    const onStage = stage.next((m) => rod(m)?.length === 1 && rod(m)[0].online);
    const back = client(app.port, { kind: 'player', token: welcome.token });
    const mine = await back.next((m) => m.t === 'state' && m.state.me?.role === 'team');
    assert.equal(mine.state.me.id, deviceId);
    assert.equal(mine.state.me.team, 'rod');
    await onStage;

    const wrong = client(app.port, { kind: 'admin', pin: '0000' });
    await wrong.next((m) => m.t === 'denied');
    back.send({ t: 'setTeamCount', count: 2 });
    await back.next((m) => m.t === 'error');

    const admin = client(app.port, { kind: 'admin', pin: '4321' });
    await admin.next((m) => m.t === 'state');
    admin.send({ t: 'setTeamCount', count: 3 });
    await stage.next((m) => m.t === 'state' && m.state.teams.length === 3);

    const ping = Date.now();
    back.send({ t: 'ping', c: ping });
    const pong = await back.next((m) => m.t === 'pong');
    assert.equal(pong.c, ping);
    assert.ok(Math.abs(pong.s - ping) < 1000);

    for (const c of [stage, back, wrong, admin]) c.ws.close();
  } finally {
    await app.close();
  }

  // Läget ligger på disk och överlever en omstart.
  const saved = JSON.parse(readFileSync(path.join(dataDir, 'room.json'), 'utf8'));
  assert.equal(saved.teams.length, 3);
  assert.equal(Object.values(saved.devices).filter((d) => d.team === 'rod').length, 1);
  app = await startServer({ port: 0, dataDir, adminPin: '4321' });
  try {
    const stage = client(app.port, { kind: 'stage' });
    const again = await stage.next((m) => m.t === 'state');
    assert.equal(again.state.teams.length, 3);
    assert.equal(again.state.teams[0].devices.length, 1);
    assert.equal(again.state.teams[0].devices[0].online, false);
    stage.ws.close();
  } finally {
    await app.close();
  }
});

test('sidorna, QR-koden och hälsokollen svarar', async () => {
  const app = await startServer({ port: 0, dataDir: mkdtempSync(path.join(tmpdir(), 'boardgames-')), publicUrl: 'https://syna.example.org' });
  try {
    const get = (p) => fetch(`http://127.0.0.1:${app.port}${p}`);
    for (const p of ['/', '/scen', '/admin', '/start']) {
      const r = await get(p);
      assert.equal(r.status, 200, p);
      assert.match(r.headers.get('content-type'), /text\/html/);
    }
    assert.equal(await (await get('/halsa')).text(), 'ok');
    assert.equal(await (await get('/adress')).text(), 'https://syna.example.org');
    const qr = await get('/qr.svg');
    assert.match(qr.headers.get('content-type'), /svg/);
    assert.match(await qr.text(), /<svg/);
    assert.equal((await get('/../package.json')).status, 404);
    assert.equal((await get('/finns-inte.html')).status, 404);
    assert.match(app.pin, /^\d{4}$/);
  } finally {
    await app.close();
  }
});

const qrFor = (text) => QRCode.toString(text, { type: 'svg', margin: 1, errorCorrectionLevel: 'M' });

test('startsidan länkar till storbilden och värdsidan, och QR-koden kan peka på värdsidan', async () => {
  const app = await startServer({ port: 0, dataDir: mkdtempSync(path.join(tmpdir(), 'boardgames-')) });
  try {
    const base = `http://127.0.0.1:${app.port}`;
    const text = async (p) => (await fetch(base + p)).text();
    const start = await text('/start');
    for (const needle of ['href="/scen"', 'href="/admin"', 'src="/qr.svg?till=admin"', 'grep ADMIN_PIN']) assert.ok(start.includes(needle), needle);
    assert.doesNotMatch(start, new RegExp(app.pin), 'pinkoden står inte på startsidan');
    // En platta i helskärm har ingen knapp tillbaka. Därför länkar storbilden aldrig bort, och värdsidan öppnas i plattans egen meny.
    assert.doesNotMatch(await text('/scen'), /<a\s/);
    assert.match(await text('/platta.js'), /frame\.src = '\/admin'/);
    assert.ok((await text('/admin')).includes('href="/start"'), 'inloggningen visar vägen till startsidan');

    assert.equal(await text('/qr.svg'), await qrFor(base));
    assert.equal(await text('/qr.svg?till=admin'), await qrFor(`${base}/admin`));
    assert.equal(await text('/qr.svg?till=start'), await qrFor(`${base}/start`));
    assert.equal(await text('/qr.svg?till=https://example.org'), await qrFor(base), 'koden pekar aldrig utanför spelet');
  } finally {
    await app.close();
  }
});

test('wifi-kodens text följer formatet som mobilkameror läser', () => {
  assert.equal(wifiPayload({ ssid: 'Syna-gast', password: 'julafton2026' }), 'WIFI:T:WPA;S:Syna-gast;P:julafton2026;;');
  assert.equal(wifiPayload({ ssid: 'Gäst nät', password: 'p#ss $word' }), 'WIFI:T:WPA;S:Gäst nät;P:p#ss $word;;');
  // Tecknen \ ; , " och : har en betydelse i formatet och föregås av ett bakstreck.
  assert.equal(wifiPayload({ ssid: 'a;b', password: 'c\\d,e:f"g' }), 'WIFI:T:WPA;S:a\\;b;P:c\\\\d\\,e\\:f\\"g;;');
  assert.equal(wifiPayload({ ssid: 'Öppet', password: '' }), 'WIFI:T:nopass;S:Öppet;;');
});

test('wifi-koden visas bara när ett gästnät är inställt, och aldrig genom en omvänd proxy', async () => {
  const wifi = { ssid: 'Syna-gäst', password: 'p#ss $word; "x' };
  const none = await startServer({ port: 0, dataDir: mkdtempSync(path.join(tmpdir(), 'boardgames-')) });
  const app = await startServer({ port: 0, dataDir: mkdtempSync(path.join(tmpdir(), 'boardgames-')), wifi });
  try {
    const off = `http://127.0.0.1:${none.port}`;
    assert.deepEqual(await (await fetch(`${off}/wifi`)).json(), { ssid: null });
    assert.equal((await fetch(`${off}/wifi.svg`)).status, 404);

    const on = `http://127.0.0.1:${app.port}`;
    assert.deepEqual(await (await fetch(`${on}/wifi`)).json(), { ssid: 'Syna-gäst' });
    const code = await fetch(`${on}/wifi.svg`);
    assert.equal(code.status, 200);
    assert.equal(code.headers.get('cache-control'), 'no-store');
    assert.equal(await code.text(), await qrFor('WIFI:T:WPA;S:Syna-gäst;P:p#ss $word\\; \\"x;;'));
    assert.doesNotMatch(await (await fetch(`${on}/scen`)).text(), /p#ss/, 'lösenordet står inte i sidan');
    assert.doesNotMatch(await (await fetch(`${on}/lage`)).text(), /p#ss|Syna-gäst/);

    // En omvänd proxy lägger till rubriker om var anropet kom ifrån. Då lämnas varken nätets namn eller koden ut.
    for (const header of ['X-Forwarded-For', 'X-Forwarded-Host', 'X-Forwarded-Proto', 'X-Real-IP', 'Forwarded']) {
      const headers = { [header]: header === 'Forwarded' ? 'for=203.0.113.7' : header === 'X-Forwarded-Proto' ? 'https' : '203.0.113.7' };
      assert.deepEqual(await (await fetch(`${on}/wifi`, { headers })).json(), { ssid: null }, header);
      assert.equal((await fetch(`${on}/wifi.svg`, { headers })).status, 404, header);
    }
  } finally {
    await none.close();
    await app.close();
  }
});

test('spelet startas av värden, buden når alla skärmar, och ordet når bara mobilen på scenen', async () => {
  const app = await startServer({ port: 0, dataDir: mkdtempSync(path.join(tmpdir(), 'boardgames-')), adminPin: '4321' });
  try {
    const stage = client(app.port, { kind: 'stage' });
    const phones = {};
    const admin = client(app.port, { kind: 'admin', pin: '4321' });
    await admin.next((m) => m.t === 'state');
    admin.send({ t: 'setTeamCount', count: 4 });
    await admin.next((m) => m.t === 'state' && m.state.teams.length === 4);
    for (const team of ['rod', 'bla', 'gron', 'gul']) {
      phones[team] = client(app.port, { kind: 'player' });
      await phones[team].next((m) => m.t === 'welcome');
      phones[team].send({ t: 'choose', role: 'team', team });
      await phones[team].next((m) => m.t === 'state' && m.state.me?.team === team);
    }
    phones.rod.send({ t: 'start' });
    await phones.rod.next((m) => m.t === 'error');
    // Ett nummer med ord som bara den på scenen ser. Korten lottas, så värden delar om tills ett ligger framme.
    admin.send({ t: 'start' });
    const at = (c, step) => c.next((m) => m.t === 'state' && m.state.syna?.step === step);
    await at(admin, 'intro');
    let words = null;
    for (let k = 0; k < 40 && !words; k++) {
      const choosing = at(admin, 'choose');
      admin.send({ t: k ? 'redeal' : 'next' });
      const { cards } = (await choosing).state.syna;
      words = cards.find((c) => ['charader', 'pannan', 'ljudapan', 'rumpan', 'nynna', 'skadespelaren', 'baklanges'].includes(c.id));
      if (!words) { const lot = at(admin, 'lot'); admin.send({ t: 'card', id: cards[0].id }); await lot; }
    }
    assert.ok(words, 'inget nummer med ord delades ut på fyrtio försök');
    const lot = at(admin, 'lot');
    admin.send({ t: 'card', id: words.id });
    await lot;
    const open = at(phones.rod, 'auction');
    admin.send({ t: 'next' });
    const [low] = (await open).state.syna.task.bid;

    const onStage = stage.next((m) => m.t === 'state' && m.state.syna?.bid?.value === low);
    phones.rod.send({ t: 'raise', value: low });
    assert.equal((await onStage).state.syna.bid.team, 'rod');
    phones.bla.send({ t: 'raise', value: low });
    assert.equal((await phones.bla.next((m) => m.t === 'error')).error, 'någon hann före');
    const voting = at(phones.gron, 'vote');
    phones.bla.send({ t: 'call', value: low });
    admin.send({ t: 'next' });
    await voting;
    const ready = at(phones.rod, 'ready');
    for (const team of ['gron', 'gul']) phones[team].send({ t: 'believe', yes: true });
    await ready;
    const playing = Object.fromEntries([...Object.entries(phones), ['stage', stage]].map(([k, c]) => [k, at(c, 'play')]));
    phones.rod.send({ t: 'go' });
    await at(admin, 'countdown');
    admin.send({ t: 'next' });
    assert.ok((await playing.rod).state.syna.word.text, 'den på scenen ser ordet');
    for (const who of ['bla', 'gron', 'gul', 'stage']) assert.equal((await playing[who]).state.syna.word, undefined, who);
    for (const c of [stage, ...Object.values(phones), admin]) c.ws.close();
  } finally {
    await app.close();
  }
});

test('servern startas om mitt i en auktion: budet, klockan och lagens platser finns kvar', async () => {
  const dataDir = mkdtempSync(path.join(tmpdir(), 'boardgames-'));
  let app = await startServer({ port: 0, dataDir, adminPin: '4321' });
  try {
    const phone = client(app.port, { kind: 'player' });
    const { token } = await phone.next((m) => m.t === 'welcome');
    phone.send({ t: 'choose', role: 'team', team: 'rod' });
    const admin = client(app.port, { kind: 'admin', pin: '4321' });
    await admin.next((m) => m.t === 'state');
    const at = (c, step) => c.next((m) => m.t === 'state' && m.state.syna?.step === step);
    for (const [t, step] of [['start', 'intro'], ['next', 'choose'], ['next', 'lot'], ['next', 'auction']]) { const there = at(admin, step); admin.send({ t }); await there; }
    const low = admin.seen.at(-1).state.syna.task.bid[0];
    const bid = admin.next((m) => m.t === 'state' && m.state.syna?.bid?.value === low);
    phone.send({ t: 'raise', value: low });
    const before = (await bid).state.syna;
    for (const c of [phone, admin]) c.ws.close();
    await app.close();

    app = await startServer({ port: 0, dataDir, adminPin: '4321' });
    const back = client(app.port, { kind: 'player', token });
    const after = await back.next((m) => m.t === 'state' && m.state.syna);
    assert.equal(after.state.me.team, 'rod');
    assert.deepEqual([after.state.syna.step, after.state.syna.bid, after.state.syna.endsAt, after.state.syna.task.id], ['auction', before.bid, before.endsAt, before.task.id]);
    back.ws.close();
  } finally {
    await app.close();
  }
});

test('servern tål en klient som bråkar: ett hej per förbindelse, och en flod av meddelanden slås ihop', async () => {
  const app = await startServer({ port: 0, dataDir: mkdtempSync(path.join(tmpdir(), 'boardgames-')), adminPin: '4321' });
  try {
    const admin = client(app.port, { kind: 'admin', pin: '4321' });
    await admin.next((m) => m.t === 'state');
    const stage = client(app.port, { kind: 'stage' });
    await stage.next((m) => m.t === 'state');

    // Femtio hej på samma förbindelse blir en mobil, inte femtio.
    const ghost = client(app.port, { kind: 'player' });
    const welcome = await ghost.next((m) => m.t === 'welcome');
    for (let i = 0; i < 50; i++) ghost.send({ t: 'hello', kind: 'player' });
    ghost.send({ t: 'ping', c: 1 });
    await ghost.next((m) => m.t === 'pong');
    assert.equal(ghost.seen.filter((m) => m.t === 'welcome').length, 1);
    assert.equal(welcome.token.length, 32);

    // Trehundra giltiga meddelanden i ett svep ger en handfull uppdateringar till de andra, och den sista är rätt.
    const before = stage.seen.filter((m) => m.t === 'state').length;
    for (let i = 0; i < 300; i++) ghost.send({ t: 'choose', role: i % 2 ? 'audience' : 'team', team: 'rod' });
    ghost.send({ t: 'ping', c: 2 });
    await ghost.next((m) => m.t === 'pong' && m.c === 2);
    await new Promise((resolve) => setTimeout(resolve, 150));
    const states = stage.seen.filter((m) => m.t === 'state');
    assert.ok(states.length - before >= 1 && states.length - before <= 15, `${states.length - before} uppdateringar`);
    assert.equal(states.at(-1).state.audience.length, 1);
    assert.equal(states.at(-1).state.teams[0].devices.length, 0);
    const adminStates = admin.seen.filter((m) => m.t === 'state');
    assert.equal(adminStates.at(-1).state.unseated, 0);
    for (const c of [admin, stage, ghost]) c.ws.close();
  } finally {
    await app.close();
  }
});

test('Kludd: dragen från en penna går ut samlade, och allt annat går ut direkt', async () => {
  let room = null;
  const logic = { apply: (r, ...rest) => { room = r; return apply(r, ...rest); }, tick };
  const app = await startServer({ port: 0, dataDir: mkdtempSync(path.join(tmpdir(), 'boardgames-')), adminPin: '4321', logic });
  try {
    const admin = client(app.port, { kind: 'admin', pin: '4321' });
    await admin.next((m) => m.t === 'state');
    const phones = [];
    for (const team of ['rod', 'rod', 'bla', 'bla']) {
      const c = client(app.port, { kind: 'player' });
      await c.next((m) => m.t === 'welcome');
      c.send({ t: 'choose', role: 'team', team });
      await c.next((m) => m.state?.me?.role === 'team');
      phones.push(c);
    }
    const [artist, , rival] = phones;
    admin.send({ t: 'setGame', game: 'kludd' });
    admin.send({ t: 'start' });
    for (const step of ['intro', 'card']) { await artist.next((m) => m.state?.kludd?.step === step); admin.send({ t: 'next' }); }
    await artist.next((m) => m.state?.kludd?.step === 'draw');
    artist.send({ t: 'open' });
    await artist.next((m) => m.state?.kludd?.mine?.state === 'look');
    room.kludd.papers.find((p) => p.state === 'look').ends = Date.now(); // titten är slut
    await artist.next((m) => m.state?.kludd?.mine?.state === 'draw');
    const states = (c) => c.seen.filter((m) => m.t === 'state');
    const before = states(rival).length;
    const drawn = (n, state) => rival.next((m) => m.state?.kludd?.papers.some((p) => p.state === state && p.sheet?.strokes.length === n));
    // Tio drag på en halv sekund blir några få uppdateringar, och motståndaren ser alla dragen.
    const ten = drawn(10, 'draw');
    for (let i = 0; i < 10; i++) {
      artist.send({ t: 'stroke', points: [100 + i * 50, 100, 120 + i * 50, 700], c: 0 });
      await new Promise((resolve) => setTimeout(resolve, 50));
    }
    await ten;
    assert.ok(states(rival).length - before <= 4, `${states(rival).length - before} uppdateringar`);
    // Klar går ut direkt, också när ett drag nyss har kommit.
    artist.send({ t: 'stroke', points: [500, 100, 500, 700], c: 0 });
    const sent = Date.now();
    const finished = drawn(11, 'done');
    artist.send({ t: 'done' });
    await finished;
    assert.ok(Date.now() - sent < 200, `det tog ${Date.now() - sent} ms`);
    for (const c of [admin, ...phones]) c.ws.close();
  } finally {
    await app.close();
  }
});

test('servern stänger direkt, också med en mobil på väg in och en förbindelse som inte säger något', async () => {
  const app = await startServer({ port: 0, dataDir: mkdtempSync(path.join(tmpdir(), 'boardgames-')) });
  const silent = connect(app.port, '127.0.0.1');
  silent.on('error', () => {});
  await new Promise((resolve) => silent.on('connect', resolve));
  const seated = client(app.port, { kind: 'player' });
  await seated.next((m) => m.t === 'welcome');
  const late = Array.from({ length: 20 }, () => client(app.port, { kind: 'player' }));
  for (const c of [seated, ...late]) c.ws.on('error', () => {});
  const started = Date.now();
  await app.close();
  assert.ok(Date.now() - started < 1500, `det tog ${Date.now() - started} ms`);
  silent.destroy();
});

test('pinkoden går inte att gissa sig till: fel försök bromsar nästa, och värden som loggat in släpps in direkt', async () => {
  const app = await startServer({ port: 0, dataDir: mkdtempSync(path.join(tmpdir(), 'boardgames-')), adminPin: '4321', pinDelay: 60 });
  try {
    // Fyra fel försök i rad, ett i taget: pauserna 60, 120 och 240 ms ligger mellan svaren.
    const thief = client(app.port, { kind: 'admin', pin: '0000' });
    const started = Date.now();
    await thief.next((m) => m.t === 'denied');
    for (const pin of ['0001', '0002', '0003']) {
      const denied = thief.next((m) => m.t === 'denied');
      thief.send({ t: 'hello', kind: 'admin', pin });
      await denied;
    }
    assert.ok(Date.now() - started >= 400, `fyra försök tog ${Date.now() - started} ms`);

    // Trettio förbindelser gissar samtidigt: bara en handfull får köa, resten nekas direkt utan att prövas.
    const flood = Array.from({ length: 30 }, () => client(app.port, { kind: 'admin', pin: '9999' }));
    await Promise.all(flood.map((c) => c.ready));
    await new Promise((resolve) => setTimeout(resolve, 150));
    const denied = flood.filter((c) => c.seen.some((m) => m.t === 'denied')).length;
    assert.ok(denied >= 24 && denied < 30, `${denied} av 30 nekades direkt`);
    assert.equal(flood.filter((c) => c.seen.some((m) => m.t === 'welcome')).length, 0);
    for (const c of [...flood, thief]) c.ws.close();
  } finally {
    await app.close();
  }

  const calm = await startServer({ port: 0, dataDir: mkdtempSync(path.join(tmpdir(), 'boardgames-')), adminPin: '4321', pinDelay: 60 });
  try {
    // Rätt kod släpper in direkt och ger en nyckel. Med nyckeln behövs ingen kod, och en påhittad nyckel hjälper inte.
    const host = client(calm.port, { kind: 'admin', pin: '4321' });
    const welcome = await host.next((m) => m.t === 'welcome');
    assert.match(welcome.key, /^[0-9a-f]{32}$/);
    const again = client(calm.port, { kind: 'admin', pin: 'fel', key: welcome.key });
    assert.equal((await again.next((m) => m.t === 'welcome')).key, welcome.key);
    const forged = client(calm.port, { kind: 'admin', pin: 'fel', key: 'a'.repeat(32) });
    await forged.next((m) => m.t === 'denied');
    const stage = client(calm.port, { kind: 'stage' });
    const seen = await stage.next((m) => m.t === 'welcome');
    assert.equal(seen.key, undefined, 'bara värden får en nyckel');

    // Det som skickas direkt efter värdens hej kommer fram, i ordning.
    const quick = client(calm.port, { kind: 'admin', pin: '4321' });
    await quick.ready;
    quick.send({ t: 'start' });
    quick.send({ t: 'next' });
    await quick.next((m) => m.t === 'state' && m.state.syna?.step === 'choose');
    for (const c of [host, again, forged, stage, quick]) c.ws.close();
  } finally {
    await calm.close();
  }
});

test('läget i korthet visar fas, anslutna och tid sedan senaste ändring, utan hemligheter', async () => {
  const dataDir = mkdtempSync(path.join(tmpdir(), 'boardgames-'));
  const app = await startServer({ port: 0, dataDir, adminPin: '4321' });
  try {
    const lage = async () => (await fetch(`http://127.0.0.1:${app.port}/lage`)).json();
    assert.deepEqual(Object.keys(await lage()).sort(), ['idleSec', 'online', 'phase', 'v']);
    assert.equal((await lage()).phase, 'lobby');
    assert.equal((await lage()).online, 0);

    const admin = client(app.port, { kind: 'admin', pin: '4321' });
    await admin.next((m) => m.t === 'state');
    assert.equal((await lage()).online, 1);
    admin.send({ t: 'start' });
    await admin.next((m) => m.t === 'state' && m.state.phase === 'game');
    const now = await lage();
    assert.equal(now.phase, 'game');
    assert.ok(now.idleSec <= 1);
    assert.doesNotMatch(JSON.stringify(now), /4321|token/);
    admin.ws.close();
  } finally {
    await app.close();
  }
});

test('ett fel i spellogiken fäller inte servern', async () => {
  const dataDir = mkdtempSync(path.join(tmpdir(), 'boardgames-'));
  const errors = [];
  const original = console.error;
  console.error = (...args) => errors.push(args.join(' '));
  let ticks = 0;
  // En spellogik som går sönder på beställning: ett meddelande som kastar, och en klocka som kastar varannan gång.
  const logic = {
    apply(room, token, msg) {
      if (msg.t === 'krasch') throw new Error('trasig logik');
      return msg.t === 'nej' ? 'nej tack' : null;
    },
    tick() {
      ticks += 1;
      if (ticks % 2) throw new Error('trasig klocka');
      return false;
    },
  };
  const app = await startServer({ port: 0, dataDir, adminPin: '4321', logic });
  try {
    const phone = client(app.port, { kind: 'player' });
    await phone.next((m) => m.t === 'state');
    phone.send({ t: 'krasch' });
    assert.equal((await phone.next((m) => m.t === 'error')).error, 'serverfel, försök igen');
    phone.send({ t: 'nej' });
    assert.equal((await phone.next((m) => m.t === 'error' && m.error === 'nej tack')).error, 'nej tack');
    phone.send({ t: 'ping', c: 1 });
    await phone.next((m) => m.t === 'pong');
    await new Promise((resolve) => setTimeout(resolve, 600));
    assert.ok(ticks >= 2, 'klockan går vidare efter ett fel');
    assert.equal(await (await fetch(`http://127.0.0.1:${app.port}/halsa`)).text(), 'ok');
    assert.ok(errors.some((e) => e.includes('Fel i spellogiken (krasch)')));
    assert.ok(errors.some((e) => e.includes('Fel i spelets klocka')));
    phone.ws.close();
  } finally {
    console.error = original;
    await app.close();
  }
});

test('ett sparat läge som inte går att läsa läggs undan i stället för att skrivas över', async () => {
  const dataDir = mkdtempSync(path.join(tmpdir(), 'boardgames-'));
  writeFileSync(path.join(dataDir, 'room.json'), '{"records": {"djuren": {"value": 14}}, "teams": "trasigt"');
  const original = console.error;
  const errors = [];
  console.error = (...args) => errors.push(args.join(' '));
  const app = await startServer({ port: 0, dataDir, adminPin: '4321' });
  try {
    const stage = client(app.port, { kind: 'stage' });
    const first = await stage.next((m) => m.t === 'state');
    assert.equal(first.state.phase, 'lobby');
    assert.equal(first.state.teams.length, 2);
    stage.ws.close();
    const aside = readdirSync(dataDir).filter((f) => f.startsWith('room.json.olasbar-'));
    assert.equal(aside.length, 1);
    assert.match(readFileSync(path.join(dataDir, aside[0]), 'utf8'), /"djuren": \{"value": 14\}/);
    assert.ok(errors.some((e) => e.includes('gick inte att läsa')));
  } finally {
    console.error = original;
    await app.close();
  }
});

test('typsnittet följer med appen och används av alla sidor', async () => {
  const dataDir = mkdtempSync(path.join(tmpdir(), 'boardgames-'));
  const app = await startServer({ port: 0, dataDir, adminPin: '4321' });
  try {
    const base = `http://127.0.0.1:${app.port}`;
    const font = await fetch(`${base}/inter.woff2`);
    assert.equal(font.status, 200);
    assert.equal(font.headers.get('content-type'), 'font/woff2');
    assert.match(font.headers.get('cache-control'), /max-age=604800/);
    const bytes = Buffer.from(await font.arrayBuffer());
    assert.equal(bytes.subarray(0, 4).toString('latin1'), 'wOF2');
    assert.ok(bytes.length > 30_000 && bytes.length < 120_000, `oväntad storlek: ${bytes.length}`);

    const css = await (await fetch(`${base}/style.css`)).text();
    assert.match(css, /@font-face\{font-family:Syna;src:url\(\/inter\.woff2\) format\("woff2"\);font-weight:100 900;/);
    assert.match(css, /body\{[^}]*font-family:Syna,/);
    for (const page of ['/', '/scen', '/admin', '/start']) {
      assert.match(await (await fetch(base + page)).text(), /<link rel="stylesheet" href="\/style\.css">/, page);
    }
    const license = await fetch(`${base}/inter-licens.txt`);
    assert.equal(license.status, 200);
    assert.match(await license.text(), /SIL OPEN FONT LICENSE Version 1\.1/);
    assert.equal((await fetch(`${base}/style.css`)).headers.get('cache-control'), 'no-cache');
  } finally {
    await app.close();
  }
});

test('servern spelar låten på högtalaren, byter till en melodi när den inte hörs och lämnar ut fotot i tid', async () => {
  const dataDir = mkdtempSync(path.join(tmpdir(), 'boardgames-'));
  const plays = [];
  const stops = [];
  const said = [];
  const lamps = [];
  const LIGHTS = [{ id: 'light.tak', color: false }, { id: 'light.ring', color: true }];
  const hemma = {
    music: true,
    pictures: true,
    speakers: async () => [{ id: 'media_player.koket', name: 'Köket', area: 'Kök', lights: LIGHTS }],
    play: async (player, track) => { plays.push({ player, ...track }); throw new Error('Spotify svarar inte'); },
    stop: async (player) => { stops.push(player); },
    say: async (player, text) => { said.push({ player, text }); },
    snapshot: async (ids) => { lamps.push(`bild:${ids.join(',')}`); },
    restore: async () => { lamps.push('tillbaka'); },
    mood: async (lights, mode) => { lamps.push(`${mode}:${lights.length}`); },
    cue: async (lights, name) => { lamps.push(`cue:${name}:${lights.length}`); },
    flash: async (lights, color) => { lamps.push(`blink:${color}`); },
    photo: async (article) => ({ type: 'image/jpeg', body: Buffer.from(`foto av ${article}`) }),
  };
  const original = console.error;
  const errors = [];
  console.error = (...args) => errors.push(args.join(' '));
  const app = await startServer({ port: 0, dataDir, adminPin: '4321', hemma });
  const base = `http://127.0.0.1:${app.port}`;
  try {
    const host = client(app.port, { kind: 'admin', pin: '4321' });
    let state = (await host.next((m) => m.t === 'state' && m.state.speakers?.length)).state;
    assert.deepEqual(state.speakers, [{ id: 'media_player.koket', name: 'Köket', area: 'Kök', lights: LIGHTS }]);
    // Varje meddelande ger en ny version av läget.
    const send = async (m) => {
      const v = state.v;
      host.send(m);
      state = (await host.next((x) => x.t === 'state' && x.state.v > v)).state;
      return state;
    };
    await send({ t: 'setGame', game: 'slutstation' });
    await send({ t: 'setHogtalare', id: 'media_player.koket' });
    await send({ t: 'setLjus', on: true });
    assert.equal(state.settings.hogtalare, 'media_player.koket');
    await send({ t: 'start' });
    await send({ t: 'next' });
    assert.equal(state.slutstation.step, 'ride');
    assert.equal(state.slutstation.photo, null);
    assert.equal((await fetch(`${base}/bild/nu?k=x`)).status, 404, 'inget foto vid första stationen');
    while (state.slutstation.station < 2) await send({ t: 'next' });
    const res = await fetch(`${base}/bild/nu?k=${state.slutstation.photo}`);
    assert.equal(res.status, 200, 'barnresans foto vid 6 poäng');
    assert.match(await res.text(), /^foto av /);
    assert.match(res.headers.get('cache-control'), /max-age/);
    // Förbi tullen och fram till låtfrågan efter den andra resan.
    while (!(state.slutstation.step === 'arrive' && state.slutstation.journey === 1)) await send({ t: 'next' });
    assert.equal(plays.length, 0, 'ingen musik före låtfrågan');
    // Låten går inte att spela: servern säger till spelet, som byter till en melodi.
    host.send({ t: 'next' });
    state = (await host.next((m) => m.t === 'state' && m.state.slutstation.q?.kind === 'melodi')).state;
    assert.equal(plays.length, 1);
    assert.equal(plays[0].player, 'media_player.koket');
    assert.ok(errors.some((e) => e.includes('Musiken gick inte att spela') && e.includes('Spotify svarar inte')));
    await send({ t: 'next' });
    assert.equal(state.slutstation.step, 'quizend');
    await new Promise((resolve) => setTimeout(resolve, 50));
    assert.deepEqual(stops, ['media_player.koket'], 'högtalaren tystnar när frågan är över');
    assert.equal(plays.length, 1, 'låten spelas bara en gång');
    // Konduktören läste upp introt och varje station en gång, i den valda högtalaren, men inte under melodin.
    assert.ok(said.every((x) => x.player === 'media_player.koket'));
    assert.equal(said.filter((x) => x.text.startsWith('Välkomna ombord. Någon har glömt sin resväska')).length, 1);
    assert.equal(said.filter((x) => x.text.startsWith('Barnens resa. Barnen bestämmer')).length, 1);
    assert.ok(!said.some((x) => x.text.includes('melodin')), 'konduktören tiger när melodin spelas');
    assert.equal(state.slutstation.konduktor, true, 'storbilden vet att konduktören läser');
    // Lamporna: en ögonblicksbild först, sedan resans stämningar, och tillbaka när spelet är slut.
    await send({ t: 'endGame' });
    await new Promise((resolve) => setTimeout(resolve, 100));
    assert.equal(lamps[0], 'bild:light.tak,light.ring');
    assert.equal(lamps.filter((x) => x.startsWith('bild:')).length, 1);
    for (const mode of ['intro:2', 'arrive:2', 'smuggla:2', 'forhor:2', 'perrong:2', 'plats:2', 'cue:tunnel:2', 'cue:framme:2']) assert.ok(lamps.includes(mode), mode);
    assert.ok(lamps.some((x) => ['cue:beslag:2', 'cue:undan:2'].includes(x)), 'tullens lampa');
    assert.ok(lamps.some((x) => /^(dag|skymning|natt):2$/.test(x)), 'ljuset utanför tåget');
    assert.ok(lamps.indexOf('cue:framme:2') < lamps.indexOf('arrive:2'), 'ögonblicket först, stämningen sedan');
    assert.equal(lamps.at(-1), 'tillbaka');
    host.ws.close();
  } finally {
    console.error = original;
    await app.close();
  }
});

test('Låtlinjen spelar låten i högtalaren, spelar om den på begäran och visar den som text när den inte hörs', async () => {
  const dataDir = mkdtempSync(path.join(tmpdir(), 'boardgames-'));
  const plays = [];
  const stops = [];
  let fail = false;
  const hemma = {
    music: true,
    pictures: false,
    speakers: async () => [{ id: 'media_player.koket', name: 'Köket', area: null, lights: [] }],
    play: async (player, track) => { plays.push({ player, ...track }); if (fail) throw new Error('Spotify svarar inte'); },
    stop: async (player) => { stops.push(player); },
    say: async () => {},
  };
  const original = console.error;
  console.error = () => {};
  const app = await startServer({ port: 0, dataDir, adminPin: '4321', hemma });
  try {
    const host = client(app.port, { kind: 'admin', pin: '4321' });
    let state = (await host.next((m) => m.t === 'state' && m.state.speakers?.length)).state;
    const send = async (m) => {
      const v = state.v;
      host.send(m);
      state = (await host.next((x) => x.t === 'state' && x.state.v > v)).state;
      return state;
    };
    const settle = () => new Promise((resolve) => setTimeout(resolve, 50));
    await send({ t: 'setGame', game: 'latlinjen' });
    await send({ t: 'setSteal', on: false });
    await send({ t: 'setHogtalare', id: 'media_player.koket' });
    await send({ t: 'start' });
    await settle();
    assert.equal(plays.length, 0, 'ingen musik före första låten');
    await send({ t: 'next' });
    await settle();
    assert.equal(plays.length, 1);
    assert.equal(plays[0].player, 'media_player.koket');
    assert.equal(plays[0].title, state.latlinjen.secret.title);
    assert.equal(state.latlinjen.song, null, 'låten är hemlig');
    await send({ t: 'replay' });
    await settle();
    assert.equal(plays.length, 2, 'spela igen');
    // Nästa låt går inte att spela: servern säger till, och låten står som text.
    await send({ t: 'next' });
    fail = true;
    host.send({ t: 'next' });
    state = (await host.next((m) => m.t === 'state' && m.state.latlinjen.step === 'listen' && m.state.latlinjen.textOnly)).state;
    assert.equal(plays.length, 3);
    assert.ok(state.latlinjen.song.title);
    await send({ t: 'endGame' });
    await settle();
    assert.deepEqual(stops, ['media_player.koket'], 'högtalaren tystnar när spelet är slut');
    host.ws.close();
  } finally {
    console.error = original;
    await app.close();
  }
});

test('utan Home Assistant blir en låtfråga en melodi direkt', async () => {
  const dataDir = mkdtempSync(path.join(tmpdir(), 'boardgames-'));
  const original = console.error;
  console.error = () => {};
  // Första kvällen med en högtalare, sedan startas servern om utan token.
  const first = await startServer({ port: 0, dataDir, adminPin: '4321', hemma: { music: true, pictures: false, speakers: async () => [{ id: 'media_player.koket', name: 'Köket' }], play: () => new Promise(() => {}), stop: async () => {} } });
  let host = client(first.port, { kind: 'admin', pin: '4321' });
  let state = (await host.next((m) => m.t === 'state' && m.state.speakers?.length)).state;
  const send = async (m) => {
    const v = state.v;
    host.send(m);
    state = (await host.next((x) => x.t === 'state' && x.state.v > v)).state;
  };
  try {
    await send({ t: 'setGame', game: 'slutstation' });
    await send({ t: 'setHogtalare', id: 'media_player.koket' });
    await send({ t: 'start' });
    while (!(state.slutstation.step === 'arrive' && state.slutstation.journey === 1)) await send({ t: 'next' });
    host.ws.close();
    await first.close();
    const app = await startServer({ port: 0, dataDir, adminPin: '4321' });
    host = client(app.port, { kind: 'admin', pin: '4321' });
    state = (await host.next((m) => m.t === 'state')).state;
    host.send({ t: 'next' });
    const m = await host.next((x) => x.t === 'state' && x.state.slutstation.q?.kind === 'melodi');
    assert.equal(m.state.slutstation.step, 'quiz');
    host.ws.close();
    await app.close();
  } finally {
    console.error = original;
  }
});

test('lokförarens knapp tas emot från plattan och från lokförarens egen mobil, men inte från en annan mobil', async () => {
  const dataDir = mkdtempSync(path.join(tmpdir(), 'boardgames-'));
  const app = await startServer({ port: 0, dataDir, adminPin: '4321' });
  try {
    const host = client(app.port, { kind: 'admin', pin: '4321' });
    await host.next((m) => m.t === 'state');
    // En mobil i laget med en person i, som därför får köra tåget, och en mobil utan plats.
    const driver = client(app.port, { kind: 'player' });
    const { state } = await driver.next((m) => m.t === 'state');
    driver.send({ t: 'choose', role: 'team', team: state.teams[0].id });
    driver.send({ t: 'person', name: 'Signe' });
    await host.next((m) => m.t === 'state' && m.state.people?.length === 1);
    host.send({ t: 'setGame', game: 'slutstation' });
    host.send({ t: 'start' });
    const intro = await driver.next((m) => m.t === 'state' && m.state.slutstation?.step === 'intro');
    assert.equal(intro.state.slutstation.mine.drives, true);
    const phone = client(app.port, { kind: 'player' });
    await phone.next((m) => m.t === 'state');
    phone.send({ t: 'lok' });
    assert.equal((await phone.next((m) => m.t === 'error')).error, 'bara lokföraren kan köra');
    driver.send({ t: 'lok' });
    await host.next((m) => m.t === 'state' && m.state.slutstation?.step === 'ride');
    // Och plattan på bordet, i nästa spel.
    host.send({ t: 'endGame' });
    host.send({ t: 'start' });
    await host.next((m) => m.t === 'state' && m.state.slutstation?.step === 'intro');
    const stage = client(app.port, { kind: 'stage' });
    await stage.next((m) => m.t === 'state');
    stage.send({ t: 'lok' });
    await host.next((m) => m.t === 'state' && m.state.slutstation?.step === 'ride');
    for (const c of [host, driver, phone, stage]) c.ws.close();
  } finally {
    await app.close();
  }
});

test('konduktören säger varje replik en gång, och repliken efteråt bara om spelet står kvar där', () => {
  const said = [];
  const timers = [];
  const speak = voice((player, text) => said.push(`${player}: ${text}`), { timer: (fn, ms) => { timers.push({ fn, ms }); return {}; } });
  const run = (ms) => timers.filter((t) => t.ms === ms).forEach((t) => t.fn());
  // En replik utan väntan sägs direkt, och inte igen för samma nyckel.
  speak({ player: 'kök', key: 'a', text: 'Ledtråd ett.' });
  speak({ player: 'kök', key: 'a', text: 'Ledtråd ett.' });
  assert.deepEqual(said, ['kök: Ledtråd ett.']);
  // Vid ankomsten: först var tåget är, efter en stund. Sedan vilka som hade rätt.
  const arrive = { player: 'kök', key: 'framme', text: 'Framme!', delay: 2200, then: { text: 'Lag Röd hade rätt.', delay: 9200 } };
  speak(arrive);
  speak(arrive);
  assert.deepEqual(timers.map((t) => t.ms), [2200, 9200]);
  assert.equal(said.length, 1, 'inget sägs före sin tid');
  run(2200);
  run(9200);
  assert.deepEqual(said.slice(1), ['kök: Framme!', 'kök: Lag Röd hade rätt.']);
  // Har spelet gått vidare till en ny replik tiger den gamla repliken efteråt.
  timers.length = 0;
  speak({ ...arrive, key: 'framme2' });
  speak({ player: 'kök', key: 'fråga', text: 'Var ligger Rom?' });
  run(9200);
  assert.ok(!said.slice(3).includes('kök: Lag Röd hade rätt.'));
  assert.equal(said.at(-1), 'kök: Var ligger Rom?');
  // Och likaså när inget ska sägas längre, som under en melodi.
  timers.length = 0;
  const count = said.length;
  speak({ ...arrive, key: 'framme3' });
  speak(undefined);
  run(9200);
  assert.equal(said.length, count);
  // En replik efteråt utan text räknas inte.
  timers.length = 0;
  speak({ player: 'kök', key: 'x', text: 'Hej.', then: null });
  assert.deepEqual(timers, []);
});

test('egna foton: bara värden lägger upp dem, och servern lämnar aldrig ut en skarpare version än spelet tillåter', async () => {
  const dataDir = mkdtempSync(path.join(tmpdir(), 'boardgames-'));
  const app = await startServer({ port: 0, dataDir, adminPin: '4321' });
  const base = `http://127.0.0.1:${app.port}`;
  try {
    const host = client(app.port, { kind: 'admin', pin: '4321' });
    const welcome = await host.next((m) => m.t === 'welcome');
    await host.next((m) => m.t === 'state');
    const jpg = (n) => Buffer.from([0xff, 0xd8, 0xff, 0xe0, n, n, n, n]);
    const post = (key, n, body, headers = {}) => fetch(`${base}/foto/${key}/${n}`, { method: 'POST', headers, body });
    const get = (n) => fetch(`${base}/foto/nu/${n}?k=x`);
    const auth = { 'X-Admin-Key': welcome.key };

    // Utan värdens nyckel, eller med en påhittad, tas inget emot.
    assert.equal((await post('jul2026-1', 0, jpg(0))).status, 403);
    assert.equal((await post('jul2026-1', 0, jpg(0), { 'X-Admin-Key': 'a'.repeat(32) })).status, 403);
    // Nyckeln blir en mapp på disken och får bara ha små bokstäver, siffror och bindestreck.
    for (const bad of ['Fel_Nyckel', 'a.b', '-x', 'a'.repeat(41)]) assert.equal((await post(bad, 0, jpg(0), auth)).status, 400, bad);
    assert.equal((await post('jul2026-1', 0, Buffer.from('inte en bild'), auth)).status, 400);
    assert.equal((await post('jul2026-1', 0, Buffer.alloc(4_000_001, 0xff), auth)).status, 413);
    assert.equal((await post('jul2026-1', 6, jpg(0), auth)).status, 404, 'det finns sex versioner, 0 till 5');
    assert.deepEqual(readdirSync(dataDir).filter((f) => f === 'foton'), [], 'inget sparades av försöken');

    // Lobbyn: värden får veta vilka foton programmet vill ha och vilka som finns. Ingen annan får det.
    host.send({ t: 'setGame', game: 'slutstation' });
    host.send({ t: 'setProgram', id: 'jul2026' });
    const lobby = await host.next((m) => m.t === 'state' && m.state.fotoJobb?.length === 4);
    assert.deepEqual(lobby.state.foton, []);
    assert.deepEqual(lobby.state.fotoJobb.map((j) => j.key), ['jul2026-1', 'jul2026-2', 'jul2026-3', 'jul2026-4']);
    for (const j of lobby.state.fotoJobb) assert.match(j.titel, /\.jpg$/);
    const phone = client(app.port, { kind: 'player' });
    const pv = await phone.next((m) => m.t === 'state');
    assert.deepEqual([pv.state.foton, pv.state.fotoJobb], [undefined, undefined]);
    const stage = client(app.port, { kind: 'stage' });
    const sv = await stage.next((m) => m.t === 'state');
    assert.deepEqual([sv.state.foton, sv.state.fotoJobb], [undefined, undefined]);

    // Fem versioner för stationerna och den skarpa. Fotot finns för spelet först när den skarpa är uppe.
    for (let n = 0; n < 5; n++) assert.equal((await post('jul2026-1', n, jpg(n), auth)).status, 204);
    assert.equal((await get(0)).status, 404, 'i lobbyn lämnas inget foto ut');
    const info = encodeURIComponent(JSON.stringify({ by: 'Astrid <b>Andersson</b>', licens: 'CC BY-SA 4.0' }));
    assert.equal((await post('jul2026-1', 5, jpg(5), { ...auth, 'X-Foto-Info': info })).status, 204);
    await host.next((m) => m.t === 'state' && m.state.foton?.includes('jul2026-1'));
    assert.deepEqual(readdirSync(path.join(dataDir, 'foton', 'jul2026-1')).sort(), ['0.jpg', '1.jpg', '2.jpg', '3.jpg', '4.jpg', '5.jpg']);

    // Introt: inget foto. Första stationen: bara den suddigaste versionen.
    host.send({ t: 'start' });
    await host.next((m) => m.t === 'state' && m.state.slutstation?.step === 'intro');
    assert.equal((await get(0)).status, 404);
    stage.send({ t: 'lok' });
    let v = await stage.next((m) => m.t === 'state' && m.state.slutstation?.step === 'ride');
    assert.equal(v.state.slutstation.foto.n, 0);
    assert.match(v.state.slutstation.foto.k, /^0\.\d+$/);
    assert.deepEqual(Object.keys(v.state.slutstation.foto).sort(), ['k', 'n'], 'vem som tog fotot sägs först när den skarpa bilden visas');
    const first = await get(0);
    assert.equal(first.status, 200);
    assert.equal(first.headers.get('content-type'), 'image/jpeg');
    assert.deepEqual(Buffer.from(await first.arrayBuffer()), jpg(0));
    for (const n of [1, 2, 3, 4, 5]) assert.equal((await get(n)).status, 404, `version ${n} vid första stationen`);

    // Varje station släpper en version till, och ankomsten den skarpa.
    for (let station = 1; station < 5; station++) {
      host.send({ t: 'next' });
      v = await stage.next((m) => m.t === 'state' && m.state.slutstation?.station === station);
      assert.equal(v.state.slutstation.foto.n, station);
      assert.deepEqual(Buffer.from(await (await get(station)).arrayBuffer()), jpg(station));
      assert.equal((await get(station + 1)).status, 404);
    }
    host.send({ t: 'next' });
    host.send({ t: 'next' });
    v = await stage.next((m) => m.t === 'state' && m.state.slutstation?.step === 'arrive');
    assert.deepEqual([v.state.slutstation.foto.n, v.state.slutstation.foto.by, v.state.slutstation.foto.licens], [5, 'Astrid  b Andersson /b', 'CC BY-SA 4.0']);
    assert.deepEqual(Buffer.from(await (await get(5)).arrayBuffer()), jpg(5));

    // Nästa resa har inget foto på servern: då visas inget, och inget lämnas ut.
    while (!(v.state.slutstation.step === 'ride' && v.state.slutstation.journey === 1)) {
      host.send({ t: 'next' });
      v = await stage.next((m) => m.t === 'state' && m.state.v > v.state.v);
    }
    assert.equal(v.state.slutstation.foto, null);
    assert.equal((await get(0)).status, 404);
    for (const c of [host, phone, stage]) c.ws.close();
  } finally {
    await app.close();
  }

  // Efter en omstart finns fotot kvar. Saknas en av filerna, till exempel efter en återställd
  // säkerhetskopia av bara läget, stryks fotot ur läget, så att lobbyn visar att det ska hämtas igen.
  const lobbyFoton = async () => {
    const again = await startServer({ port: 0, dataDir, adminPin: '4321' });
    try {
      const host = client(again.port, { kind: 'admin', pin: '4321' });
      const m = await host.next((x) => x.t === 'state' && Array.isArray(x.state.foton));
      host.ws.close();
      return m.state.foton;
    } finally {
      await again.close();
    }
  };
  assert.deepEqual(await lobbyFoton(), ['jul2026-1']);
  rmSync(path.join(dataDir, 'foton', 'jul2026-1', '3.jpg'));
  const errors = [];
  const error = console.error;
  console.error = (...a) => errors.push(a.join(' '));
  try {
    assert.deepEqual(await lobbyFoton(), []);
  } finally {
    console.error = error;
  }
  assert.match(errors.join('\n'), /Fotot jul2026-1 saknar filer/);
});

test('servern stängs medan en sparning pågår, och läget går att läsa efteråt', async () => {
  // Varje ändring sparas 150 ms senare. Stängs servern just då sparar den en gång till, med mobilerna
  // bortstädade. De två sparningarna får inte skriva samtidigt: då kunde filen bli oläslig, och nästa
  // start började om utan rekordbok.
  const dataDir = mkdtempSync(path.join(tmpdir(), 'boardgames-'));
  for (const wait of [140, 146, 150, 152, 154, 156, 158, 162, 166, 172]) {
    const app = await startServer({ port: 0, dataDir, adminPin: '4321' });
    try {
      const host = client(app.port, { kind: 'admin', pin: '4321' });
      const phones = [1, 2, 3, 4, 5, 6].map(() => client(app.port, { kind: 'player' }));
      await Promise.all([host, ...phones].map((c) => c.next((m) => m.t === 'welcome')));
      const name = `Lag ${wait}`;
      const renamed = host.next((m) => m.t === 'state' && m.state.teams[0].name === name);
      const sent = Date.now();
      host.send({ t: 'renameTeam', team: 'rod', name });
      await renamed;
      await new Promise((resolve) => setTimeout(resolve, Math.max(0, sent + wait - Date.now())));
    } finally {
      await app.close();
    }
    const saved = JSON.parse(readFileSync(path.join(dataDir, 'room.json'), 'utf8'));
    assert.equal(saved.teams[0].name, `Lag ${wait}`, `det senaste läget är sparat efter ${wait} ms`);
    assert.deepEqual(readdirSync(dataDir).filter((f) => f.includes('olasbar') || f.endsWith('.tmp')), [], `inget ligger kvar efter ${wait} ms`);
  }
});

test('Låtlinjen med foton: servern läser fotolistan och lämnar bara ut fotot som spelas', async () => {
  const dataDir = mkdtempSync(path.join(tmpdir(), 'boardgames-'));
  const dir = path.join(dataDir, 'fotolinjen');
  mkdirSync(dir);
  const list = Array.from({ length: 14 }, (_, k) => ({ f: `bild${String(k).padStart(4, '0')}`, y: 2016 + (k % 10), plats: ['Arnö', 'Åmål', 'Rovinj', 'Säffle'][k % 4] }));
  for (const c of list) writeFileSync(path.join(dir, `${c.f}.jpg`), `jpeg ${c.f}`);
  // Ett foto i listan utan fil räknas inte.
  writeFileSync(path.join(dir, 'kort.json'), JSON.stringify([...list, { f: 'saknas0000', y: 2020 }]));
  const app = await startServer({ port: 0, dataDir, adminPin: '4321' });
  try {
    const admin = client(app.port, { kind: 'admin', pin: '4321' });
    const first = await admin.next((m) => m.t === 'state');
    assert.equal(first.state.fotokort, 14);
    admin.send({ t: 'setGame', game: 'latlinjen' });
    admin.send({ t: 'setKort', kort: 'foton' });
    admin.send({ t: 'start' });
    await admin.next((m) => m.t === 'state' && m.state.latlinjen?.step === 'intro');
    admin.send({ t: 'next' });
    const listen = await admin.next((m) => m.t === 'state' && m.state.latlinjen?.step === 'listen');
    const nu = listen.state.latlinjen.photo;
    const get = (f) => fetch(`http://127.0.0.1:${app.port}/fotolinjen/${f}.jpg`);
    const ok = await get(nu);
    assert.equal(ok.status, 200);
    assert.equal(await ok.text(), `jpeg ${nu}`);
    const inLine = new Set([nu, ...Object.values(listen.state.latlinjen.lines).flat().map((c) => c.file)]);
    const later = list.map((c) => c.f).filter((f) => !inLine.has(f));
    assert.ok(later.length > 0);
    for (const f of later) assert.equal((await get(f)).status, 404, f);
    assert.equal((await fetch(`http://127.0.0.1:${app.port}/fotolinjen/..%2Froom.json`)).status, 404);
    admin.ws.close();
  } finally {
    await app.close();
  }
});
