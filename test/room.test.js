import test from 'node:test';
import assert from 'node:assert/strict';
import { newRoom, addDevice, apply, viewFor, prune } from '../server/room.js';

function roomWith(...tokens) {
  const room = newRoom(4);
  tokens.forEach((t, i) => addDevice(room, t, `id${i}`));
  return room;
}

test('en mobil väljer lag och syns i lagets lista', () => {
  const room = roomWith('hemlig-a');
  assert.equal(apply(room, 'hemlig-a', { t: 'choose', role: 'team', team: 'rod' }), null);
  const view = viewFor(room, null, 'stage', new Set(['hemlig-a']));
  assert.deepEqual(view.teams[0].devices, [{ id: 'id0', name: '', online: true }]);
});

test('okänt lag och okänd roll avvisas', () => {
  const room = roomWith('a');
  assert.equal(apply(room, 'a', { t: 'choose', role: 'team', team: 'finns-inte' }), 'okänt lag');
  assert.equal(apply(room, 'a', { t: 'choose', role: 'kung' }), 'okänd roll');
  assert.equal(room.devices.a.role, null);
});

test('bara värden får ändra antal lag, och lag som tas bort tömmer sina mobiler', () => {
  const room = roomWith('a', 'b', 'c');
  apply(room, 'a', { t: 'choose', role: 'team', team: 'gul' });
  assert.equal(apply(room, 'a', { t: 'setTeamCount', count: 3 }), 'bara värden får göra det');
  assert.equal(apply(room, null, { t: 'setTeamCount', count: 3 }, true), null);
  assert.deepEqual(room.teams.map((t) => t.id), ['rod', 'bla', 'gul'], 'ett lag utan folk går först');
  assert.equal(room.devices.a.team, 'gul');
  apply(room, 'b', { t: 'choose', role: 'team', team: 'rod' });
  apply(room, 'c', { t: 'choose', role: 'team', team: 'bla' });
  assert.equal(apply(room, null, { t: 'setTeamCount', count: 2 }, true), 'det sitter folk i lag Gul');
  assert.equal(apply(room, null, { t: 'setTeamCount', count: 2, sure: true }, true), null);
  assert.deepEqual(room.teams.map((t) => t.id), ['rod', 'bla']);
  assert.equal(room.devices.a.role, null);
  assert.equal(apply(room, null, { t: 'setTeamCount', count: 7 }, true), 'antal lag måste vara 2–6');
  assert.equal(apply(room, null, { t: 'setTeamCount', count: 6 }, true), null);
  assert.equal(room.teams.length, 6);
});

test('vyn läcker aldrig andras token', () => {
  // Tokens som inget annat i vyn kan råka innehålla, till exempel en spelbeskrivning.
  const room = roomWith('tok9q-a', 'tok9q-b');
  apply(room, 'tok9q-a', { t: 'choose', role: 'team', team: 'rod' });
  apply(room, 'tok9q-b', { t: 'choose', role: 'audience' });
  for (const kind of ['stage', 'player', 'admin']) {
    const text = JSON.stringify(viewFor(room, 'tok9q-a', kind, new Set(['tok9q-a', 'tok9q-b'])));
    assert.ok(!text.includes('tok9q'), kind);
  }
});

test('värden kan byta lagnamn, ta bort en mobil och nollställa', () => {
  const room = roomWith('a', 'b');
  apply(room, 'a', { t: 'choose', role: 'team', team: 'bla' });
  apply(room, 'b', { t: 'choose', role: 'audience' });
  assert.equal(apply(room, null, { t: 'renameTeam', team: 'bla', name: '  Tomtarna  ' }, true), null);
  assert.equal(room.teams[1].name, 'Tomtarna');
  assert.equal(apply(room, null, { t: 'kick', device: 'id0' }, true), null);
  assert.equal(room.devices.a.role, null);
  assert.equal(apply(room, null, { t: 'reset' }, true), null);
  assert.equal(room.devices.b.role, null);
});

test('laget väljer sitt eget namn i lobbyn, andra kan inte', () => {
  const room = roomWith('a', 'b', 'c');
  apply(room, 'a', { t: 'choose', role: 'team', team: 'rod' });
  apply(room, 'b', { t: 'choose', role: 'team', team: 'bla' });
  apply(room, 'c', { t: 'choose', role: 'audience' });
  assert.equal(apply(room, 'a', { t: 'renameTeam', team: 'rod', name: '  Tomtarna ' }), null);
  assert.equal(room.teams[0].name, 'Tomtarna');
  assert.equal(apply(room, 'b', { t: 'renameTeam', team: 'rod', name: 'Ha ha' }), 'bara laget självt får byta sitt namn');
  assert.equal(apply(room, 'c', { t: 'renameTeam', team: 'bla', name: 'Publiken' }), 'bara laget självt får byta sitt namn');
  assert.equal(apply(room, null, { t: 'renameTeam', team: 'bla', name: 'X' }), 'bara laget självt får byta sitt namn');
  assert.equal(apply(room, 'b', { t: 'renameTeam', team: 'bla', name: 'tomtarna' }), 'ett annat lag heter redan så');
  assert.equal(apply(room, 'b', { t: 'renameTeam', team: 'bla', name: '   ' }), 'namnet får inte vara tomt');
  assert.equal(room.teams[1].name, 'Blå');
  room.phase = 'game';
  assert.equal(apply(room, 'a', { t: 'renameTeam', team: 'rod', name: 'Nisse' }), 'namnet byts i lobbyn');
  assert.equal(apply(room, null, { t: 'renameTeam', team: 'rod', name: 'Nisse' }, true), null);
  assert.equal(room.teams[0].name, 'Nisse');
});

test('enheter utan roll som inte är anslutna rensas bort', () => {
  const room = roomWith('a', 'b', 'c');
  apply(room, 'a', { t: 'choose', role: 'audience' });
  prune(room, new Set(['b']));
  assert.deepEqual(Object.keys(room.devices).sort(), ['a', 'b']);
});

import { VOTE_MS, tick, normalize } from '../server/room.js';

test('omröstningen: en röst per mobil, värden stänger, flest röster vinner och lika lottas', () => {
  const room = newRoom(4);
  for (const [tok, team] of [['a', 'rod'], ['b', 'rod'], ['c', 'bla'], ['d', null]]) {
    addDevice(room, tok, `id-${tok}`);
    apply(room, tok, team ? { t: 'choose', role: 'team', team } : { t: 'choose', role: 'audience' });
  }
  assert.equal(apply(room, null, { t: 'voteClose' }, true), 'ingen har röstat än');
  assert.equal(apply(room, 'a', { t: 'vote', game: 'finns-inte' }), 'okänt spel');
  assert.equal(apply(room, 'a', { t: 'vote', game: '__proto__' }), 'okänt spel');
  assert.equal(apply(room, 'okänd', { t: 'vote', game: 'syna' }), 'okänd enhet');
  apply(room, 'a', { t: 'vote', game: 'grottan' });
  apply(room, 'a', { t: 'vote', game: 'slutstation' }); // ändrad röst
  apply(room, 'b', { t: 'vote', game: 'kludd' });
  apply(room, 'c', { t: 'vote', game: 'slutstation' });
  apply(room, 'd', { t: 'vote', game: 'kludd' });
  const seen = viewFor(room, 'a', 'player').vote;
  assert.equal(seen.counts.slutstation, 2);
  assert.equal(seen.counts.kludd, 2);
  assert.equal(seen.counts.grottan, 0);
  assert.equal(seen.mine, 'slutstation');
  assert.deepEqual(seen.dots.kludd, ['#9AA3AE', '#E4572E'], 'en prick per röst i lagets färg, grå för publik');
  assert.ok(!JSON.stringify(viewFor(room, null, 'stage').vote).includes('id-'), 'vem som röstade syns inte');
  assert.equal(apply(room, 'a', { t: 'voteClose' }), 'bara värden får göra det');
  assert.equal(apply(room, null, { t: 'voteClose' }, true, 1000), null);
  assert.equal(apply(room, null, { t: 'voteClose' }, true, 1000), 'omröstningen stänger redan');
  assert.equal(tick(room, 1000 + VOTE_MS - 1), false);
  // Lika: servern lottar mellan slutstation och kludd, i spellistans ordning.
  assert.equal(tick(room, 1000 + VOTE_MS, () => 0.99), true);
  assert.deepEqual(room.vote.result.tied, ['slutstation', 'kludd']);
  assert.equal(room.vote.result.game, 'kludd');
  assert.equal(room.game, 'kludd');
  assert.equal(apply(room, 'b', { t: 'vote', game: 'syna' }), 'omröstningen är avgjord');
  // Spelet startar och omröstningen börjar om. I spelet går det inte att rösta.
  assert.equal(apply(room, null, { t: 'start' }, true), null);
  assert.deepEqual(room.vote, { votes: {}, endsAt: null, result: null });
  assert.equal(apply(room, 'a', { t: 'vote', game: 'syna' }), 'man röstar i lobbyn');
  assert.equal(viewFor(room, 'a', 'player').vote, undefined);
});

test('omröstningen: en klar vinnare, röster från mobiler som har gått räknas inte, och den går att börja om', () => {
  const room = newRoom(4);
  for (const tok of ['a', 'b', 'c']) { addDevice(room, tok, `id-${tok}`); apply(room, tok, { t: 'choose', role: 'audience' }); }
  apply(room, 'a', { t: 'vote', game: 'rummet' });
  apply(room, 'b', { t: 'vote', game: 'rummet' });
  apply(room, 'c', { t: 'vote', game: 'grottan' });
  delete room.devices.b; // mobilen rensades bort
  apply(room, 'a', { t: 'vote', game: 'grottan' });
  apply(room, null, { t: 'voteClose' }, true, 0);
  tick(room, VOTE_MS, () => 0);
  assert.deepEqual(room.vote.result.tied, ['grottan']);
  assert.equal(room.game, 'grottan');
  assert.equal(apply(room, null, { t: 'voteReset' }, true), null);
  assert.equal(room.vote.result, null);
  assert.equal(room.game, 'grottan', 'valt spel ligger kvar');
  // Alla som röstade har gått: inget avgörs.
  apply(room, 'c', { t: 'vote', game: 'syna' });
  apply(room, null, { t: 'voteClose' }, true, 0);
  delete room.devices.c;
  assert.equal(tick(room, VOTE_MS), true);
  assert.equal(room.vote.result, null);
  // Ett läge från före omröstningen går att läsa.
  delete room.vote;
  normalize(room);
  assert.deepEqual(room.vote, { votes: {}, endsAt: null, result: null });
});
