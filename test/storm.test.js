// Masstestet (tools/storm) i liten skala, och felen det har hittat som egna tester: de ska inte komma tillbaka.
import test from 'node:test';
import assert from 'node:assert/strict';
import { addDevice, apply, viewFor, normalize } from '../server/room.js';
import { GAMES } from '../server/games.js';
import * as latlinjen from '../public/latlinjen.js';
import { runMany } from '../tools/storm/scenarios.js';
import { setup } from './helpers.js';

for (const id of Object.keys(GAMES)) {
  test(`masstestet i ${GAMES[id].meta.name}: kvällar där allt krånglar, och inget är fel efteråt`, () => {
    const report = runMany(25, 3, [id]);
    assert.deepEqual(report.violations, {}, JSON.stringify(report.violations, null, 1).slice(0, 1500));
    assert.equal(report.finished + report.rescued, 25, 'varje kväll kom i mål');
    // Provet är bara värt något om det som ska krångla faktiskt har krånglat.
    assert.ok(report.restarts > 10 && report.refused > 10 && report.hostAlone > 10 && report.logged > 100, JSON.stringify(report));
  });
}

test('en mobil utan uppdrag kan inte trycka på storbildens knapp, i något spel', () => {
  // Masstestet hittade det: i Låtlinjen och Grottan var det bara servern som sa nej till en mobil, inte spelet självt.
  for (const id of Object.keys(GAMES)) {
    const g = setup(3, 2);
    g.admin({ t: 'setGame', game: id });
    g.admin({ t: 'start' });
    const before = JSON.stringify(g.room[id]);
    assert.notEqual(g.as('rod', { t: 'lok' }), null, id);
    assert.equal(JSON.stringify(g.room[id]), before, id);
  }
});

test('provet av ljud och lampor är slut när spelet startar, så att en omstart inte ändrar något', () => {
  const g = setup(2, 1);
  g.admin({ t: 'provaHus' });
  assert.ok(g.room.prov);
  g.admin({ t: 'start' });
  assert.equal(g.room.prov, null);
  const see = (room) => JSON.stringify(viewFor(room, null, 'admin'));
  assert.equal(see(normalize(JSON.parse(JSON.stringify(g.room)))), see(g.room));
});

test('ett sparat läge från tiden med kontrollant går att läsa: kontrollanten blir publik', () => {
  const g = setup(2, 1);
  g.room.devices['tok-aud'].role = 'judge';
  Object.assign(g.room.settings, { practice: true, long: false, material: true });
  const room = normalize(JSON.parse(JSON.stringify(g.room)));
  assert.equal(room.devices['tok-aud'].role, 'audience');
  assert.ok(!('practice' in room.settings) && !('long' in room.settings) && !('material' in room.settings));
  assert.equal(apply(room, 'tok-aud', { t: 'choose', role: 'judge' }), 'okänd roll');
});

test('Låtlinjen: mobilen ritas när en av flera i laget låser utan att någon plats är vald, för att laget köper låten', () => {
  // Masstestet hittade det: mobilen letade efter platsen laget var på väg att låsa, men den som köper har ingen plats.
  const g = setup(2, 4);
  addDevice(g.room, 'tok-rod2', 'dev-rod2');
  g.as('rod2', { t: 'choose', role: 'team', team: 'rod' });
  g.admin({ t: 'setGame', game: 'latlinjen' });
  g.admin({ t: 'start' });
  g.admin({ t: 'next' });
  const s = g.room.latlinjen;
  s.spot = 'rod';
  s.tokens.rod = 3;
  assert.equal(g.as('rod', { t: 'buy', on: true }), null);
  assert.equal(g.as('rod', { t: 'lock' }), null);
  assert.ok(s.picks.rod.locking, 'de andra i laget får några sekunder på sig');
  for (const tok of ['tok-rod', 'tok-rod2', 'tok-bla', 'tok-aud']) assert.ok(latlinjen.player(viewFor(g.room, tok, 'player'), g.clock.now), tok);
});
