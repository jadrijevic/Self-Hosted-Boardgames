// Händelseloggen: en rad per steg, byggd ur storbildens vy, och en sammanfattning av kvällen som text.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { logKey, logEntry } from '../server/room.js';
import { createLog, parse, evenings, summary } from '../server/log.js';
import { startServer } from '../server/server.js';
import { setup } from './helpers.js';

const START = Date.parse('2026-12-24T18:30:00Z'); // 19:30 i Sverige

// Ett rum där varje ändring går genom loggen, som i servern, men med en klocka som testet styr.
function logged(teams = 4) {
  const g = setup(teams, 3);
  g.admin({ t: 'setGame', game: 'syna' });
  const lines = [];
  let last = logKey(g.room);
  let now = START;
  const note = (by) => {
    const key = logKey(g.room);
    if (key === last) return;
    last = key;
    lines.push(JSON.parse(JSON.stringify({ at: new Date(now).toISOString(), by, ...logEntry(g.room) })));
  };
  const admin = (msg, sec = 0) => { now += sec * 1000; const e = g.admin(msg); if (!e) note(msg.t); return e; };
  const as = (who, msg, sec = 0) => { now += sec * 1000; const e = g.as(who, msg); if (!e) note(msg.t); return e; };
  const text = () => lines.map((l) => `${JSON.stringify(l)}\n`).join('');
  return { g, lines, admin, as, text, get now() { return now; } };
}

// Ett helt nummer med bestämda bud. Varje steg tar så många sekunder som anges. Står kvar i domen.
function number(l, { task, topic = null, bids, caller, made }) {
  const s = l.g.room.syna;
  assert.equal(s.step, 'choose');
  s.cards[0] = task;
  assert.equal(l.admin({ t: 'card', id: task }, 10), null); // valet tog 10 s
  if (topic) s.topic = topic;
  assert.equal(l.admin({ t: 'next' }, 6), null); // ropet 6 s
  for (const [team, value] of bids) assert.equal(l.as(team, { t: 'raise', value }, 5), null); // 5 s per bud
  assert.equal(caller ? l.as(caller, { t: 'call', value: bids.at(-1)[1] }, 5) : l.admin({ t: 'next' }, 5), null);
  while (s.step !== 'play') assert.equal(l.admin({ t: 'next' }, 4), null);
  assert.equal(l.admin({ t: 'verdict', made }, 20), null); // 20 s på scenen
  assert.equal(s.step, 'verdict');
}

test('loggen får en rad per steg och bud, och inget hemligt står i den', () => {
  const l = logged(4);
  assert.equal(l.admin({ t: 'start' }), null);
  assert.equal(l.admin({ t: 'next' }), null);
  const s = l.g.room.syna;
  s.cards[0] = 'charader';
  l.admin({ t: 'card', id: 'charader' });
  l.admin({ t: 'next' });
  assert.equal(l.as('rod', { t: 'raise', value: 3 }), null);
  assert.equal(l.as('bla', { t: 'raise', value: 4 }), null);
  assert.equal(l.as('gron', { t: 'call', value: 4 }), null);
  l.admin({ t: 'next' });
  // Vad laget tror är hemligt till domen, och ordet på scenen ser bara den som står där.
  const before = l.lines.length;
  assert.equal(l.as('rod', { t: 'believe', yes: true }), null);
  assert.equal(l.lines.length, before, 'ett svar som inte avslutar steget ger ingen rad');
  assert.equal(l.as('gul', { t: 'believe', yes: false }), null);
  l.as('bla', { t: 'go' });
  l.admin({ t: 'next' });
  assert.equal(s.step, 'play');
  assert.doesNotMatch(l.text(), /"votes"|"believe":|"word"|"guessed"/);
  const shown = s.words[s.w][1];
  assert.ok(!l.text().includes(`"${shown}"`), shown);

  // Ingen rad innehåller en mobils token eller namn, och varje rad har det som behövs för att läsa den ensam.
  for (const line of l.lines) {
    assert.doesNotMatch(JSON.stringify(line), /tok-|dev-/);
    assert.deepEqual(Object.keys(line.teams).length, 4);
    assert.ok(line.at && line.game === 'syna' && line.phase === 'game' && line.lots === 6);
  }
  assert.deepEqual(l.lines.map((x) => `${x.by}:${x.step}`), ['start:intro', 'next:choose', 'card:lot', 'next:auction', 'raise:auction', 'raise:auction', 'call:sold', 'next:vote', 'believe:ready', 'go:countdown', 'next:play']);
  assert.deepEqual(l.lines.at(-1).bid, { team: 'bla', value: 4 });
});

test('sammanfattningen visar vad som såldes, hur det gick och tiden per steg', () => {
  const l = logged(2);
  assert.equal(l.admin({ t: 'start' }), null);
  assert.equal(l.admin({ t: 'next' }, 20), null);
  number(l, { task: 'grodhopp', bids: [['rod', 8], ['bla', 11]], caller: 'rod', made: true });
  assert.equal(l.admin({ t: 'next' }, 10), null); // domen visades i 10 s
  number(l, { task: 'listan', topic: 'saker som luktar illa', bids: [['rod', 7]], caller: null, made: false });
  assert.equal(l.admin({ t: 'verdict', made: true }, 5), null); // domen ändras: den sista gäller
  assert.equal(l.admin({ t: 'next' }, 10), null);
  // Resten av kvällen räcker inte tiden.
  assert.equal(l.admin({ t: 'endGame' }, 600), null);

  const text = summary(l.text(), START + 3_600_000, 'Europe/Stockholm');
  if (process.env.VISA) console.log(text);
  const lag = (id) => l.g.room.teams.find((t) => t.id === id).name;
  assert.match(text, /^Händelselogg\nHämtad 2026-12-24 20:30\.\n1 kväll i loggen\.\nBara det som har visats på storbilden står här\. Rådata: \/logg\.jsonl\n/);
  assert.match(text, /Kvällen 2026-12-24, 19:30–19:\d\d, [\d,]+ min\. 2 lag: /);
  assert.match(text, /2 av 5 nummer spelade\. 2 klarade, 1 synade\. Omstarter av servern: 0\./);
  const row = (key, from) => text.slice(text.indexOf(from)).split('\n').find((x) => x.startsWith(`${key} `)).split(/\s{2,}/);
  assert.deepEqual(row('1', 'Auktionerna').slice(1), ['Grodhopp', '11 grodhopp', lag('bla'), '2', lag('rod'), 'ja, rekord', `${lag('bla')} 3`]);
  assert.deepEqual(row('2', 'Auktionerna').slice(1, 7), ['Listan (saker som luktar illa), yngsta', '7 svar', lag('rod'), '1', '–', 'ja, rekord']);
  // Val 10 s, ropet 6 s, två bud och en syn på 5 s vardera, 20 s på scenen och 10 s dom.
  const head = text.split('\n').find((x) => x.startsWith('nr') && x.includes('på scen')).split(/\s{2,}/);
  const one = row('1', 'Tid per steg');
  const at = (name) => one[head.indexOf(name)];
  assert.deepEqual(['val', 'fråga', 'auktion', 'på scen', 'dom'].map(at), ['0:10', '0:06', '0:15', '0:20', '0:10']);
  assert.match(text, /\* Något steg stod kvar i över fem minuter/);
});

test('loggen delas i kvällar, tål trasiga rader och säger när den är tom', () => {
  assert.match(summary('', START), /Inget spel är loggat än\./);
  // En tidszon som inte finns ger svensk tid i stället för ett fel.
  assert.match(summary('', START, 'Ingen/Zon'), /Hämtad 2026-12-24 19:30\./);
  assert.match(summary('', START, 'America/New_York'), /Hämtad 2026-12-24 13:30\./);
  const l = logged(3);
  l.admin({ t: 'start' });
  l.admin({ t: 'next' }, 30);
  l.admin({ t: 'endGame' }, 30);
  l.admin({ t: 'start' }, 3600);
  l.admin({ t: 'next' }, 20);
  const broken = `${l.text()}{"at":"2026-12-24T22:00:00Z","by":"next","pha`;
  assert.equal(parse(`inte json\n${broken}\n\n{"by":"utan tid"}\n`).length, l.lines.length);
  assert.deepEqual(evenings(parse(broken)).map((e) => e.length), [3, 2]);
  const text = summary(broken, START + 7_200_000);
  assert.match(text, /2 kvällar i loggen, den senaste först\./);
  // Den senaste kvällen står först, och den som avslutades i förtid säger det.
  assert.ok(text.indexOf('20:31') < text.indexOf('19:30'));
  assert.match(text, /0 av 6 nummer spelade\./);
});

test('servern skriver loggen bredvid det sparade läget och lämnar ut den som text', async () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'logg-'));
  let app = await startServer({ port: 0, dataDir: dir, adminPin: '1234', pinDelay: 0 });
  const get = async (p) => { const r = await fetch(`http://127.0.0.1:${app.port}${p}`); return { status: r.status, type: r.headers.get('content-type'), sniff: r.headers.get('x-content-type-options'), cache: r.headers.get('cache-control'), text: await r.text() }; };
  const first = await get('/logg');
  assert.deepEqual([first.status, first.type, first.sniff, first.cache], [200, 'text/plain; charset=utf-8', 'nosniff', 'no-store']);
  assert.match(first.text, /Inget spel är loggat än\./);

  const host = new WebSocket(`ws://127.0.0.1:${app.port}/ws`);
  const states = [];
  host.addEventListener('message', (e) => { const m = JSON.parse(e.data); if (m.t === 'state') states.push(m.state); });
  await new Promise((resolve) => host.addEventListener('open', resolve));
  const until = async (ok) => { for (let i = 0; i < 200 && !ok(); i++) await new Promise((r) => setTimeout(r, 10)); assert.ok(ok()); };
  host.send(JSON.stringify({ t: 'hello', kind: 'admin', pin: '1234' }));
  host.send(JSON.stringify({ t: 'start' }));
  host.send(JSON.stringify({ t: 'next' }));
  await until(() => states.at(-1)?.syna?.step === 'choose');
  const raw = await get('/logg.jsonl');
  assert.deepEqual([raw.status, raw.type], [200, 'text/plain; charset=utf-8']);
  assert.deepEqual(parse(raw.text).map((x) => `${x.by}:${x.phase}:${x.step ?? ''}`), ['serverStart:lobby:', 'start:game:intro', 'next:game:choose']);
  host.close();
  await app.close();
  assert.equal(readFileSync(path.join(dir, 'events.jsonl'), 'utf8'), raw.text, 'filen ligger bredvid room.json');
  assert.ok(existsSync(path.join(dir, 'room.json')));

  // Efter en omstart fortsätter samma fil, med en rad som säger att servern startade mitt i spelet.
  app = await startServer({ port: 0, dataDir: dir, adminPin: '1234', pinDelay: 0 });
  const after = parse((await get('/logg.jsonl')).text);
  assert.deepEqual(after.map((x) => x.by), ['serverStart', 'start', 'next', 'serverStart']);
  assert.deepEqual([after.at(-1).phase, after.at(-1).step], ['game', 'choose']);
  assert.match((await get('/logg')).text, /Omstarter av servern: 1\./);
  await app.close();

  // En fil som vuxit sig stor läggs undan vid start.
  writeFileSync(path.join(dir, 'events.jsonl'), `${'x'.repeat(5_000_001)}\n`);
  app = await startServer({ port: 0, dataDir: dir, adminPin: '1234', pinDelay: 0 });
  await app.close();
  assert.ok(existsSync(path.join(dir, 'events.1.jsonl')));
  assert.equal(parse(readFileSync(path.join(dir, 'events.jsonl'), 'utf8')).length, 1);
});

test('går loggen inte att skriva går spelet vidare ändå', async () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'logg-'));
  const errors = [];
  const original = console.error;
  console.error = (...a) => errors.push(a.join(' '));
  try {
    // En katalog där filen skulle ligga gör att varje skrivning misslyckas.
    const log = createLog(path.join(dir, 'finns-inte'));
    const l = logged(4);
    await log.boot(l.g.room, START);
    l.admin({ t: 'start' });
    log.note(l.g.room, 'start', START);
    l.admin({ t: 'next' });
    log.note(l.g.room, 'next', START);
    await log.flush();
    assert.equal(await log.raw(), '');
    assert.equal(errors.length, 1, 'felet sägs en gång, inte för varje rad');
    assert.match(errors[0], /Kunde inte skriva händelseloggen/);
  } finally {
    console.error = original;
  }
});

test('låtboken fylls ur loggen första gången servern startar med den, och bara då', async () => {
  const dataDir = mkdtempSync(path.join(tmpdir(), 'boardgames-'));
  const row = (artist, title, n) => JSON.stringify({ at: `2026-12-25T17:0${n}:00.000Z`, game: 'latlinjen', phase: 'game', song: { artist, title, year: 1980 } });
  writeFileSync(path.join(dataDir, 'events.jsonl'), `${[row('A', 'ett', 1), row('B', 'två', 2), row('A', 'ett', 3)].join('\n')}\ntrasig rad\n`);
  const heard = () => JSON.parse(readFileSync(path.join(dataDir, 'room.json'), 'utf8')).heard;
  await (await startServer({ port: 0, dataDir })).close();
  assert.deepEqual(heard(), ['B|två', 'A|ett']);
  // Nästa gång gäller det sparade läget, inte loggen.
  const room = JSON.parse(readFileSync(path.join(dataDir, 'room.json'), 'utf8'));
  writeFileSync(path.join(dataDir, 'room.json'), JSON.stringify({ ...room, heard: ['C|tre'] }));
  await (await startServer({ port: 0, dataDir })).close();
  assert.deepEqual(heard(), ['C|tre']);
});
