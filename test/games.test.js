// Valet av spel: värden väljer i lobbyn, och sidorna ritar det valda spelets vyer.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { newRoom, apply, viewFor, normalize, addDevice } from '../server/room.js';
import { GAMES, GAME_LIST, DEFAULT_GAME } from '../server/games.js';

test('varje spel har namn, beskrivning, lagantal och vyer för sidorna', async () => {
  assert.ok(GAME_LIST.length >= 1);
  for (const g of GAME_LIST) {
    assert.match(g.id, /^[a-z]+$/, g.id);
    assert.ok(g.name && g.tagline && g.about, g.id);
    const [min, max] = g.teams;
    assert.ok(min >= 2 && max <= 6 && min <= max, g.id);
    for (const fn of ['start', 'apply', 'view', 'tick']) assert.equal(typeof GAMES[g.id][fn], 'function', `${g.id}.${fn}`);
    // Sidorna hämtar /<id>.js. Den ska finnas och ha storbild, mobil, värd och knappar.
    assert.ok(existsSync(`public/${g.id}.js`), `public/${g.id}.js`);
    const m = await import(`../public/${g.id}.js`);
    for (const fn of ['stage', 'player', 'admin', 'action']) assert.equal(typeof m[fn], 'function', `public/${g.id}.js ${fn}`);
  }
});

test('bara värden väljer spel, bara i lobbyn och bara bland de spel som finns', () => {
  const room = newRoom(4);
  addDevice(room, 'a', 'da');
  assert.equal(room.game, DEFAULT_GAME);
  for (const game of ['nope', '__proto__', 'constructor', 'toString', '', null, 7]) assert.equal(apply(room, null, { t: 'setGame', game }, true), 'okänt spel', String(game));
  assert.equal(apply(room, 'a', { t: 'setGame', game: DEFAULT_GAME }), 'bara värden får välja spel');
  for (const g of GAME_LIST) {
    assert.equal(apply(room, null, { t: 'setGame', game: g.id }, true), null);
    assert.equal(viewFor(room, null, 'stage').game, g.id);
  }
  assert.equal(apply(room, null, { t: 'setGame', game: DEFAULT_GAME }, true), null);
  assert.equal(apply(room, null, { t: 'start' }, true), null);
  assert.equal(apply(room, null, { t: 'setGame', game: DEFAULT_GAME }, true), 'spelet kan bara väljas i lobbyn');
  // Avsluta går till lobbyn för alla spel, och bara värden får.
  assert.equal(apply(room, 'a', { t: 'endGame' }), 'bara värden får avsluta');
  assert.equal(apply(room, null, { t: 'endGame' }, true), null);
  assert.deepEqual([room.phase, room[DEFAULT_GAME]], ['lobby', null]);
  assert.equal(apply(room, null, { t: 'endGame' }, true), 'inget spel pågår');
});

test('alla vyer bär listan över spel, och ett sparat läge med okänt spel läses som förvalt spel', () => {
  for (const kind of ['stage', 'player', 'admin']) assert.deepEqual(viewFor(newRoom(3), null, kind).games, GAME_LIST);
  const old = normalize({ ...newRoom(4), game: 'borttaget', phase: 'game', borttaget: {} });
  assert.deepEqual([old.game, old.phase], [DEFAULT_GAME, 'lobby']);
  // Ett läge från före valet av spel har game: 'syna' och läses som det är.
  const before = normalize(JSON.parse(JSON.stringify(newRoom(4))));
  assert.equal(before.game, 'syna');
});

test('sidorna hämtar spelets vyer efter id och nämner inget spel vid namn', () => {
  for (const page of ['admin', 'scen', 'index']) {
    const html = readFileSync(`public/${page}.html`, 'utf8');
    assert.match(html, /loadGame\(/, page);
    assert.doesNotMatch(html, /\/syna\.js|state\.syna|s\.syna/, page);
  }
});
