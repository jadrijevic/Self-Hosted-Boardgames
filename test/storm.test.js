// Masstestet (tools/storm) i liten skala, och felen det har hittat som egna tester: de ska inte komma tillbaka.
import test from 'node:test';
import assert from 'node:assert/strict';
import { apply, viewFor, normalize } from '../server/room.js';
import { GAMES } from '../server/games.js';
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
