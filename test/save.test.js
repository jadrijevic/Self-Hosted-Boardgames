// Sparningen av läget: en läsare ska alltid få en hel fil, också när två sparningar begärs samtidigt.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { saver, writeWhole } from '../server/save.js';

const dir = () => mkdtempSync(path.join(tmpdir(), 'boardgames-spara-'));
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

test('två sparningar på en gång lämnar en hel fil med det senaste läget', async () => {
  // Felet som fanns: ett långt läge och strax därefter ett kort, till exempel när servern stängs och
  // mobilerna städas bort. Skrev båda samtidigt låg slutet av det långa kvar efter det korta.
  const file = path.join(dir(), 'room.json');
  const save = saver(file);
  for (let i = 0; i < 40; i++) {
    const long = JSON.stringify({ i, teams: Array.from({ length: 400 }, (_, n) => ({ id: `lag-${n}`, devices: ['a', 'b', 'c'] })) });
    const short = JSON.stringify({ i, teams: [] });
    await Promise.all([save(() => long), save(() => short)]);
    assert.equal(readFileSync(file, 'utf8'), short, `omgång ${i}`);
  }
  assert.deepEqual(readdirSync(path.dirname(file)), ['room.json'], 'inga temporära filer ligger kvar');
});

test('sparningarna går en i taget, i den ordning de begärdes, och läser läget när de börjar skriva', async () => {
  let inFlight = 0;
  let most = 0;
  const written = [];
  const slow = async (file, body) => {
    inFlight += 1;
    most = Math.max(most, inFlight);
    await pause(5);
    written.push(body);
    inFlight -= 1;
  };
  const save = saver('läget', slow);
  let state = 'ett';
  const all = [save(() => state)];
  await pause(1); // den första skriver nu
  all.push(save(() => state), save(() => state));
  state = 'två'; // ändras medan den första skriver: de som står på tur sparar det nya läget
  await Promise.all(all);
  assert.equal(most, 1);
  assert.deepEqual(written, ['ett', 'två', 'två']);
});

test('ett fel i en sparning stoppar inte nästa', async () => {
  const written = [];
  let n = 0;
  const flaky = async (file, body) => {
    n += 1;
    if (n === 1) throw new Error('disken är full');
    written.push(body);
  };
  const save = saver('läget', flaky);
  const first = save(() => 'ett');
  const second = save(() => 'två');
  await assert.rejects(first, /disken är full/);
  await second;
  assert.deepEqual(written, ['två']);
  // Också ett fel när läget ska läsas, till exempel ett läge som inte går att skriva ut, stannar hos den sparningen.
  await assert.rejects(save(() => { throw new Error('går inte att skriva ut'); }), /går inte att skriva ut/);
  await save(() => 'tre');
  assert.deepEqual(written, ['två', 'tre']);
});

test('skrivningar till samma fil delar aldrig temporär fil, och lämnar ingen efter sig', async () => {
  const d = dir();
  const file = path.join(d, '5.jpg');
  const bodies = Array.from({ length: 20 }, (_, i) => Buffer.alloc(1000 + i * 3000, 65 + i));
  await Promise.all(bodies.map((b) => writeWhole(file, b)));
  const got = readFileSync(file);
  assert.ok(bodies.some((b) => b.equals(got)), 'filen är en av skrivningarna, hel');
  assert.deepEqual(readdirSync(d), ['5.jpg']);
  // En skrivning som inte går lämnar varken en halv fil eller en temporär fil.
  await assert.rejects(writeWhole(path.join(d, 'finns-inte', 'x.jpg'), 'x'));
  assert.deepEqual(readdirSync(d), ['5.jpg']);
});
