// Gubben: tre delar med hemliga ord, gissning bland fyra förslag, och galleriet som sparas.
import test from 'node:test';
import assert from 'node:assert/strict';
import { viewFor, tick, normalize } from '../server/room.js';
import { DRAW_MS, GUESS_MS, MAX_STROKE, MAX_POINTS, GALLERY } from '../games/gubben/game.js';
import { PARTS } from '../games/gubben/words.js';
import * as V from '../public/gubben.js';
import { setup } from './helpers.js';

function gubben(teams = 3) {
  const g = setup(teams, 8);
  g.admin({ t: 'setGame', game: 'gubben' });
  assert.equal(g.admin({ t: 'start' }), null);
  g.admin({ t: 'next' });
  assert.equal(g.room.gubben.step, 'draw');
  return g;
}
const stroke = (n = 10) => Array.from({ length: n * 2 }, (_, i) => (i % 2 ? 300 : 100 + ((i * 5) % 800)));

test('orden: unika inom varje del, och varje lag får fyra förslag med sitt eget ord', () => {
  for (const p of PARTS) assert.equal(new Set(p.words).size, p.words.length, p.id);
  const g = gubben(6);
  const s = g.room.gubben;
  for (const t of g.room.teams) {
    s.words[t.id].forEach((w, k) => {
      assert.ok(PARTS[k].words.includes(w));
      assert.equal(s.options[t.id][k].length, 4);
      assert.equal(new Set(s.options[t.id][k]).size, 4);
      assert.ok(s.options[t.id][k].includes(w));
    });
  }
  // Inga två lag har samma ord för samma del.
  for (let k = 0; k < 3; k++) assert.equal(new Set(g.room.teams.map((t) => s.words[t.id][k])).size, 6);
});

test('ritandet: ordet och teckningen syns bara för laget självt, och draget kontrolleras', () => {
  const g = gubben(3);
  const s = g.room.gubben;
  assert.equal(g.as('rod', { t: 'stroke', points: stroke() }), null);
  const own = viewFor(g.room, 'tok-rod', 'player').gubben;
  assert.equal(own.word, s.words.rod[0]);
  assert.equal(own.mine.length, 1);
  for (const [tok, kind] of [['tok-bla', 'player'], [null, 'stage'], [null, 'admin'], ['tok-aud', 'player']]) {
    const v = viewFor(g.room, tok, kind).gubben;
    assert.ok(v.word !== s.words.rod[0] && !JSON.stringify(v).includes(`"${s.words.rod[0]}"`), `${kind} ${tok}`);
    assert.equal(v.drawing, undefined);
  }
  assert.equal(g.as('rod', { t: 'choose', role: 'team', team: 'bla' }), 'medan lagen ritar går det inte att byta lag');
  for (const bad of [[1], [1, 2, 3], [0, 601], [1001, 0], [1.5, 2], ['1', 2], null, 'x', stroke(MAX_STROKE + 1)]) {
    assert.equal(g.as('rod', { t: 'stroke', points: bad }), 'draget gick inte att läsa', JSON.stringify(bad)?.slice(0, 30));
  }
  assert.equal(g.as('aud', { t: 'stroke', points: stroke() }), 'bara ett lag kan rita');
  g.as('rod', { t: 'undoStroke' });
  assert.equal(s.drawings.rod[0].length, 0);
  // En del rymmer högst MAX_POINTS punkter.
  let err = null;
  for (let i = 0; i < 100 && !err; i++) err = g.as('bla', { t: 'stroke', points: stroke(MAX_STROKE) });
  assert.equal(err, 'delen är full. Tryck Klar');
  assert.ok(s.drawings.bla[0].reduce((n, x) => n + x.length / 2, 0) <= MAX_POINTS);
  g.as('bla', { t: 'clearPart' });
  assert.equal(s.drawings.bla[0].length, 0);
});

test('nästa del börjar när alla är klara eller tiden är ute, och visar kanten av delen innan', () => {
  const g = gubben(2);
  const s = g.room.gubben;
  g.as('rod', { t: 'stroke', points: stroke() });
  g.as('rod', { t: 'donePart' });
  assert.equal(g.as('rod', { t: 'stroke', points: stroke() }), null, 'ett sent streck ignoreras tyst');
  assert.equal(s.part, 0);
  assert.equal(tick(g.room, g.clock.now + DRAW_MS), true);
  assert.equal(s.part, 1);
  const v = viewFor(g.room, 'tok-rod', 'player').gubben;
  assert.deepEqual([v.word, v.above.length, v.mine.length], [s.words.rod[1], 1, 0]);
  g.as('rod', { t: 'donePart' }); g.as('bla', { t: 'donePart' });
  g.as('rod', { t: 'donePart' }); g.as('bla', { t: 'donePart' });
  assert.deepEqual([s.step, s.showing], ['guess', 0]);
});

test('gissningen: rätt ord ger en poäng till den som gissade och en till den som ritade', () => {
  const g = gubben(3);
  const s = g.room.gubben;
  for (let k = 0; k < 3; k++) for (const t of ['rod', 'bla', 'gron']) g.as(t, { t: 'donePart' });
  assert.equal(s.step, 'guess');
  const w = s.words.rod;
  const wrong = (k) => s.options.rod[k].find((x) => x !== w[k]);
  assert.equal(g.as('rod', { t: 'answer', part: 0, word: w[0] }), 'ni ritade den här gubben');
  assert.equal(g.as('bla', { t: 'answer', part: 0, word: 'inget-förslag' }), 'okänt ord');
  assert.equal(g.as('bla', { t: 'answer', part: 9, word: w[0] }), 'okänd del');
  g.as('bla', { t: 'answer', part: 0, word: w[0] });
  g.as('bla', { t: 'answer', part: 1, word: w[1] });
  g.as('bla', { t: 'answer', part: 2, word: wrong(2) });
  // Orden syns inte förrän de avslöjas, och ingen mobil kan byta lag.
  assert.equal(viewFor(g.room, null, 'stage').gubben.words, undefined);
  assert.equal(g.as('gron', { t: 'choose', role: 'team', team: 'rod' }), 'medan lagen gissar går det inte att byta lag');
  g.as('gron', { t: 'answer', part: 0, word: w[0] });
  g.as('gron', { t: 'answer', part: 1, word: wrong(1) });
  g.as('gron', { t: 'answer', part: 2, word: wrong(2) });
  assert.equal(s.step, 'reveal', 'alla har svarat');
  assert.deepEqual(s.points, { rod: 3, bla: 2, gron: 1 });
  assert.deepEqual(viewFor(g.room, null, 'stage').gubben.words, w);
  g.admin({ t: 'next' });
  assert.deepEqual([s.step, s.showing], ['guess', 1]);
  assert.equal(tick(g.room, g.clock.now + GUESS_MS), true);
  assert.equal(s.step, 'reveal');
});

test('en hel kväll sparar gubbarna i galleriet, som följer med mellan kvällarna och har ett tak', () => {
  const g = gubben(3);
  const s = g.room.gubben;
  for (let k = 0; k < 3; k++) for (const t of ['rod', 'bla', 'gron']) { g.as(t, { t: 'stroke', points: stroke() }); g.as(t, { t: 'donePart' }); }
  for (let k = 0; k < 3; k++) { g.admin({ t: 'next' }); g.admin({ t: 'next' }); }
  assert.equal(s.step, 'end');
  assert.equal(g.room.gallery.length, 3);
  assert.deepEqual(g.room.gallery[0].words, s.words.rod);
  assert.equal(g.room.gallery[0].parts[2].length, 1);
  // Kvällens alla gubbar går till storbilden, inte till mobilerna.
  assert.equal(viewFor(g.room, null, 'stage').gubben.all.length, 3);
  assert.equal(viewFor(g.room, 'tok-rod', 'player').gubben.all, undefined);
  assert.match(V.stage(viewFor(g.room, null, 'stage'), g.clock.now), /<svg class="gub"/);
  // Galleriet överlever att kvällen avslutas och att läget sparas och läses.
  g.admin({ t: 'endGame' });
  const back = normalize(JSON.parse(JSON.stringify(g.room)));
  assert.equal(back.gallery.length, 3);
  back.gallery = Array.from({ length: GALLERY }, () => back.gallery[0]);
  g.room.gallery = back.gallery;
  g.admin({ t: 'start' });
  for (let i = 0; i < 40 && g.room.gubben.step !== 'end'; i++) g.admin({ t: 'next' });
  assert.equal(g.room.gallery.length, GALLERY);
});

test('alla vyer går att rita i varje steg', () => {
  const g = gubben(4);
  const s = g.room.gubben;
  g.as('rod', { t: 'stroke', points: stroke() });
  for (let k = 0; k < 40 && s.step !== 'end'; k++) {
    for (const [tok, kind] of [[null, 'stage'], [null, 'admin'], ['tok-rod', 'player'], ['tok-bla', 'player'], ['tok-aud', 'player']]) {
      const v = viewFor(g.room, tok, kind);
      assert.ok(V[kind](v, g.clock.now, ''));
    }
    assert.ok(V.speech(viewFor(g.room, null, 'stage').gubben).key);
    g.admin({ t: 'next' });
  }
  assert.equal(s.step, 'end');
});
