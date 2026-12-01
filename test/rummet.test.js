// Rummet svarar: lagen gissar, händerna räknas, närmast får poäng.
import test from 'node:test';
import assert from 'node:assert/strict';
import { viewFor, tick } from '../server/room.js';
import { scoreQuestion, GUESS_MS, ROUNDS } from '../games/rummet/game.js';
import { QUESTIONS } from '../games/rummet/questions.js';
import * as V from '../public/rummet.js';
import { setup } from './helpers.js';

function rummet(teams = 3) {
  const g = setup(teams, 6);
  g.admin({ t: 'setGame', game: 'rummet' });
  assert.equal(g.admin({ t: 'start' }), null);
  return g;
}
const L = (value) => ({ value, locked: true });

test('närmast får 2, exakt rätt 3, lika nära får alla, och utan gissning blir det 0', () => {
  assert.deepEqual(scoreQuestion({ a: L(5), b: L(7), c: L(9) }, 6), { a: 2, b: 2, c: 0 });
  assert.deepEqual(scoreQuestion({ a: L(6), b: L(7), c: { value: 6, locked: false } }, 6), { a: 3, b: 0, c: 0 });
  assert.deepEqual(scoreQuestion({ a: { value: 1, locked: false } }, 1), { a: 0 });
});

test('frågebanken: unika frågor, alla slutar med frågetecken, och fler än en kväll förbrukar', () => {
  assert.equal(new Set(QUESTIONS.map((q) => q.id)).size, QUESTIONS.length);
  for (const q of QUESTIONS) assert.match(q.text, /^[a-zåäö].*\?$/, q.id);
  assert.ok(QUESTIONS.length >= ROUNDS * 4);
});

test('en fråga från gissning till poäng, med hemliga gissningar och värdens rättning', () => {
  const g = rummet(3);
  const s = g.room.rummet;
  assert.equal(g.admin({ t: 'setPeople', value: 12 }), null);
  assert.equal(g.as('rod', { t: 'setPeople', value: 3 }), 'bara värden får ändra antalet');
  g.admin({ t: 'next' });
  assert.equal(s.step, 'guess');
  assert.equal(g.as('rod', { t: 'guess', value: 13 }), 'gissa 0–12');
  g.as('rod', { t: 'guess', value: 4 });
  g.as('rod', { t: 'lockGuess' });
  assert.equal(g.as('rod', { t: 'guess', value: 5 }), 'gissningen är låst');
  // Ingen annan ser Röds gissning medan de andra gissar, och ingen mobil kan byta lag.
  assert.equal(viewFor(g.room, 'tok-bla', 'player').rummet.guesses.rod.value, null);
  assert.equal(viewFor(g.room, null, 'stage').rummet.guesses.rod.value, null);
  assert.equal(viewFor(g.room, 'tok-rod', 'player').rummet.guesses.rod.value, 4);
  assert.equal(g.as('bla', { t: 'choose', role: 'team', team: 'rod' }), 'medan lagen gissar går det inte att byta lag');
  assert.equal(g.admin({ t: 'swap' }), 'frågan byts innan någon har låst');
  g.as('bla', { t: 'guess', value: 8 });
  g.as('bla', { t: 'lockGuess' });
  // Grön har ingen mobil: värden gissar åt laget.
  g.admin({ t: 'guess', team: 'gron', value: 6 });
  g.admin({ t: 'lockGuess', team: 'gron' });
  assert.equal(s.step, 'hands', 'alla har låst');
  assert.equal(viewFor(g.room, null, 'stage').rummet.guesses.rod.value, 4);
  assert.equal(g.as('rod', { t: 'count', value: 5 }), 'bara värden räknar in händerna');
  g.admin({ t: 'count', value: 7 });
  g.admin({ t: 'next' });
  assert.deepEqual(s.points, { rod: 0, bla: 2, gron: 2 });
  // Räknade fel: tillbaka, nytt antal, och poängen räknas om innan de läggs till.
  g.admin({ t: 'recount' });
  g.admin({ t: 'count', value: 6 });
  g.admin({ t: 'next' });
  assert.deepEqual(s.points, { rod: 0, bla: 0, gron: 3 });
  assert.deepEqual(s.scores, { rod: 0, bla: 0, gron: 0 }, 'poängen läggs till först när värden går vidare');
  g.admin({ t: 'next' });
  assert.deepEqual([s.scores.gron, s.round, s.step], [3, 1, 'guess']);
});

test('tiden går ut: lag som inte låst är utan gissning', () => {
  const g = rummet(2);
  g.admin({ t: 'next' });
  g.as('rod', { t: 'lockGuess' });
  assert.equal(tick(g.room, g.clock.now + GUESS_MS), true);
  assert.equal(g.room.rummet.step, 'hands');
  g.admin({ t: 'next' });
  assert.equal(g.room.rummet.points.bla, 0);
});

test('en hel kväll, och alla vyer går att rita i varje steg', () => {
  const g = rummet(4);
  const s = g.room.rummet;
  const seen = new Set();
  for (let k = 0; k < 200 && s.step !== 'end'; k++) {
    seen.add(s.step);
    for (const [kind, tok] of [['stage', null], ['admin', null], ['player', 'tok-rod'], ['player', 'tok-aud']]) {
      const v = viewFor(g.room, tok, kind);
      assert.ok(V[kind === 'player' ? 'player' : kind](v, g.clock.now, ''));
    }
    if (s.step === 'guess') for (const t of g.room.teams) { g.as(t.id, { t: 'guess', value: (k * 3 + t.id.length) % 15 }); g.as(t.id, { t: 'lockGuess' }); }
    else g.admin({ t: 'next' });
  }
  assert.equal(s.step, 'end');
  assert.equal(s.round, ROUNDS);
  const html = V.stage(viewFor(g.room, null, 'stage'), g.clock.now);
  assert.match(html, /vinner|delar segern/);
  for (const step of ['intro', 'guess', 'hands', 'score']) assert.ok(seen.has(step), step);
});

test('när tiden tar slut låses ett inställt tal, ett orört lag blir utan gissning, och räkningen börjar på noll', () => {
  const g = rummet(3);
  const s = g.room.rummet;
  g.admin({ t: 'next' });
  g.as('rod', { t: 'guess', value: 4 });
  assert.equal(tick(g.room, g.clock.now + GUESS_MS), true);
  assert.equal(s.step, 'hands');
  assert.equal(s.count, 0);
  const locked = Object.fromEntries(Object.entries(s.guesses).map(([id, x]) => [id, Boolean(x.locked)]));
  assert.equal(locked.rod, true);
  assert.equal(Object.values(locked).filter(Boolean).length, 1, 'bara laget som rörde talet får en gissning');
});
