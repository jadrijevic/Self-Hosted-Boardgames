// Valet av spel: värden väljer i lobbyn, och sidorna ritar det valda spelets vyer.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { newRoom, apply, viewFor, normalize, addDevice } from '../server/room.js';
import { GAMES, GAME_LIST, DEFAULT_GAME } from '../server/games.js';
import { elected, most, vote, voices } from '../games/kit.js';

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

// Så röstar ett lag i alla spel. Antalen är personer, inte mobiler, så att den som delar mobil med två andra inte väger mindre.
test('en person är en röst: mer än halva laget bestämmer, och annars gäller det flest ville när tiden är ute', () => {
  const crew = (seats) => {
    const room = newRoom(2);
    room.people = [];
    for (const [dev, n] of Object.entries(seats)) {
      addDevice(room, `tok-${dev}`, dev);
      apply(room, `tok-${dev}`, { t: 'choose', role: 'team', team: 'rod' });
      for (let i = 0; i < n; i++) room.people.push({ id: `${dev}${i}`, name: `${dev}${i}`, fig: 0, pic: 0, team: 'rod', dev, seen: 0 });
    }
    return room;
  };
  // Tre delar på en mobil, två har var sin, och en har inte sagt vem den är. Sex röster: fyra behövs.
  const room = crew({ a: 3, b: 1, c: 1, d: 0 });
  assert.deepEqual(['a', 'b', 'c', 'd'].map(voices(room)), [3, 1, 1, 1]);
  assert.deepEqual([most(room, 'rod', ['a']), most(room, 'rod', ['b', 'c', 'd']), most(room, 'rod', ['a', 'd']), most(room, 'rod', [])], [false, false, true, false], 'hälften räcker inte');
  assert.equal(most(room, 'rod', ['a', 'x', 'y']), false, 'en mobil utanför laget räknas inte');
  const votes = {};
  assert.equal(vote(room, 'rod', votes, 'a', 'ja', 1), null);
  assert.equal(vote(room, 'rod', votes, 'b', 'nej', 2), null);
  assert.equal(vote(room, 'rod', votes, 'c', 'nej', 3), null);
  assert.equal(elected(votes, voices(room)), 'ja', 'tre mot två');
  assert.equal(elected(votes), 'nej', 'räknat per mobil hade det blivit tvärtom');
  assert.equal(vote(room, 'rod', votes, 'd', 'nej', 4), null, 'tre mot tre: laget får enas');
  assert.equal(elected(votes, voices(room)), 'nej', 'vid lika gäller det som valdes senast');
  assert.equal(vote(room, 'rod', votes, 'd', 'ja', 5), 'ja', 'den som ändrar sig avgör');
  // Den som har somnat håller inte laget kvar.
  room.online = ['b', 'c', 'd'];
  assert.equal(vote(room, 'rod', {}, 'b', 'nej', 6), null);
  assert.equal(vote(room, 'rod', { b: { id: 'nej', at: 6 } }, 'c', 'nej', 7), 'nej', 'två av tre');
  // En ensam mobil bestämmer direkt, hur många som än sitter runt den.
  assert.equal(vote(crew({ a: 4 }), 'rod', {}, 'a', 'ja', 1), 'ja');
  assert.equal(elected({}), null);
});
