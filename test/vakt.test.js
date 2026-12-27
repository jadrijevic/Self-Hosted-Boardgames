// Ett tryck gäller det man såg: vakten vid knapparna (public/vakt.js) och serverns syn på tryck som kom för sent.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { counts, NEW_MS, TWICE_MS } from '../public/vakt.js';
import { startServer } from '../server/server.js';
import { client } from './helpers.js';

const at = { x: 200, y: 600 };

test('ett dubbeltryck svarar inte på nästa fråga, men den som trycker på nytt efter en stund får svara', () => {
  const last = { at: 10_000, id: 'fråga 1', ...at };
  const next = { ...at, id: 'fråga 2', born: 10_080 }; // knappen under fingret byttes 80 ms efter trycket
  assert.equal(counts({ ...next, now: 10_200 }, last), false, 'ingen hinner läsa en fråga på en tiondel');
  assert.equal(counts({ ...next, now: 10_450 }, last), false, 'ett långsamt dubbeltryck');
  assert.equal(counts({ ...next, now: 10_000 + TWICE_MS + 10 }, last), true);
  // Den som trycker på ett helt annat ställe menar det, så fort knappen har stått framme en stund.
  assert.equal(counts({ ...next, y: 200, now: 10_080 + NEW_MS + 10 }, last), true);
});

test('en knapp som dyker upp under fingret när tiden går ut tar inte emot trycket', () => {
  assert.equal(counts({ ...at, id: 'ny', born: 5_000, now: 5_100 }, null), false);
  assert.equal(counts({ ...at, id: 'ny', born: 5_000, now: 5_000 + NEW_MS }, null), true);
});

test('samma knapp går att trycka på fort, men knapparna som för spelet vidare tar bara ett tryck', () => {
  const last = { at: 10_000, id: 'plus', ...at };
  const again = { ...at, id: 'plus', born: 1_000, now: 10_120 };
  assert.equal(counts(again, last), true, 'den som räknar trycker två gånger i sekunden');
  assert.equal(counts({ ...again, onward: true }, last), false, 'två tryck på Nästa hoppade över ett steg');
  assert.equal(counts({ ...again, onward: true, now: 10_000 + TWICE_MS }, last), true);
  // Plus och minus får ett nytt tal för varje tryck. De har data-snabb.
  assert.equal(counts({ ...again, id: 'plus 8', born: 10_050, quick: true }, last), true);
});

test('två skärmar som trycker på Nästa samtidigt tar ett steg, och ett försenat tryck ger inget felmeddelande', async () => {
  const app = await startServer({ port: 0, dataDir: mkdtempSync(path.join(tmpdir(), 'boardgames-')), adminPin: '4321' });
  try {
    const stage = client(app.port, { kind: 'stage' });
    const phones = {};
    for (const team of ['rod', 'bla']) {
      phones[team] = client(app.port, { kind: 'player' });
      await phones[team].next((m) => m.t === 'welcome');
      phones[team].send({ t: 'choose', role: 'team', team });
      await phones[team].next((m) => m.t === 'state' && m.state.me?.team === team);
    }
    const admin = client(app.port, { kind: 'admin', pin: '4321' });
    await admin.next((m) => m.t === 'state');
    const step = (c, name) => c.next((m) => m.t === 'state' && m.state.syna?.step === name);
    const answered = async (c) => { const pong = c.next((m) => m.t === 'pong'); c.send({ t: 'ping', c: 1 }); await pong; };
    const errors = (c) => c.seen.filter((m) => m.t === 'error').length;

    const intro = step(admin, 'intro');
    admin.send({ t: 'start' });
    const shown = (await intro).state.v;
    // Plattan och värden ser båda reglerna och trycker på samma gång. Förut valde det andra trycket ett nummer åt laget.
    const choose = step(admin, 'choose');
    stage.send({ t: 'lok', seen: shown });
    admin.send({ t: 'next', seen: shown });
    const now = (await choose).state;
    await Promise.all([answered(stage), answered(admin)]);
    assert.equal(admin.seen.filter((m) => m.t === 'state').at(-1).state.syna.step, 'choose');
    assert.equal(errors(stage) + errors(admin), 0);

    // Ett tryck från det förra steget svarar ingenting. Samma tryck från den som ser rätt läge får veta varför det inte går.
    const phone = phones.rod;
    phone.send({ t: 'raise', value: 3, seen: shown });
    await answered(phone);
    assert.equal(errors(phone), 0);
    phone.send({ t: 'raise', value: 3, seen: now.v });
    await answered(phone);
    assert.equal(errors(phone), 1);

    // Den som ser det nya läget för spelet vidare som vanligt.
    const lot = step(admin, 'lot');
    admin.send({ t: 'next', seen: now.v });
    await lot;
    for (const c of [stage, admin, ...Object.values(phones)]) c.ws.close();
  } finally {
    await app.close();
  }
});
