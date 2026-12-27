// Slumpade och trasiga meddelanden mot spellogiken i alla spel och alla lägen. Ingenting får kasta ett undantag:
// ett sådant skulle annars bli ett serverfel mitt i en kväll. Masstestet i tools/storm kontrollerar att spelet är rätt.
import test from 'node:test';
import assert from 'node:assert/strict';
import { newRoom, addDevice, apply, viewFor, tick, logKey, logEntry } from '../server/room.js';
import { GAMES } from '../server/games.js';
import { TASKS } from '../games/syna/tasks.js';
import { seeded } from './helpers.js';

// Alla spels meddelandetyper och några till. Varje spel får också de andras.
const TYPES = ['person', 'person', 'seat', 'personDel', 'facePic', 'fun', 'again', 'toLobby', 'star', 'next', 'endGame', 'start', 'reset', 'hello', 'ping', 'setGame', 'choose', 'leave', 'kick', 'renameTeam', 'setTeamCount', 'vote', 'voteClose', 'voteReset', 'paus', 'paus', 'provaHus', 'ljudskarm', 'setLjus', 'setLjusrum', 'setHogtalare', 'setKonduktor', 'setLage', 'lok',
  'card', 'throw', 'throw', 'raise', 'call', 'believe', 'go', 'judge', 'judge', 'count', 'check', 'broke', 'correct', 'skip', 'verdict', 'redeal',
  'stay', 'deep', 'home', 'home', 'scare', 'guess', 'people', 'who', 'redo', 'swap', 'answer', 'stroke', 'undo', 'clear', 'done', 'open', 'blot', 'heart', 'drawers',
  'pick', 'brake', 'brake', 'stamp', 'stamp', 'hurry', 'toot', 'hide', 'setResor', 'ljud', 'foto', 'fotoBort', 'setProgram',
  'place', 'artist', 'buy', 'lock', 'hold', 'rush', 'replay', 'setMal', 'steal', 'pass', 'setSteal', 'setKort', 'setTempo', 'more', 'bank', 'ready',
  'okänd', undefined, null, 5, {}, '__proto__', 'constructor', 'toString'];
const KEYS = ['what', 'ok', 're', 'who', 'say', 'bag', 'person', 'fig', 'a', 'paper', 'cat', 'c', 'more', 'kort', 'tempo', 'team', 'value', 'points', 'part', 'word', 'option', 'count', 'game', 'role', 'on', 'id', 'n', 'lat', 'lon', 'year', 'slot', 'name', 'pick', 'key', 'by', 'd', 'i', 'w', 'yes', 'made', 'lage', 'device', 'target', 'kind', 'pin', 'token', '__proto__', 'constructor'];
const ODD = ['rose', 'tomato', 'yes', 'gems', 'hazard', 'statue', undefined, null, 0, -1, 1, 2, 3, 7, 1e9, -1e9, NaN, Infinity, 0.5, '', 'x', 'rod', 'bla', 'gron', 'team', 'audience', 'judge', 'flip', 'lika', 'hand', 'who:rod', '__proto__', 'constructor', 'hasOwnProperty', [], [1], {}, { a: 1 }, [[1, 2, 3]], [[0, 0, 1000, 1000]], true, false, 'foton', 'hets', 'barn', 'ko', 'nose', 'rod-0', 'portfolj', 'ryggsack', 'ghost', 'stones', 'rom', 'drawers:4', 'a'.repeat(5000), '<script>', 'dev-rod'];

// Som meddelandet ser ut efter JSON över nätet. Servern släpper bara igenom objekt.
const wire = (value) => { const json = JSON.stringify(value); return json === undefined ? undefined : JSON.parse(json); };

// Stegen som slumpprovet ska ha varit igenom, så att det säger något om hela spelet.
const STEPS = {
  slutstation: ['intro', 'ride', 'arrive', 'hide', 'search', 'bags', 'quiz', 'quizend', 'platform', 'end'],
  syna: ['intro', 'choose', 'lot', 'auction', 'sold', 'vote', 'ready', 'countdown', 'look', 'play', 'verdict', 'end'],
  rummet: ['intro', 'card', 'guess', 'try', 'countdown', 'count', 'who', 'result', 'end'],
  kludd: ['intro', 'card', 'draw', 'blot', 'splat', 'guess', 'show', 'score', 'end'],
  grottan: ['intro', 'enter', 'walk', 'choose', 'turn', 'bust', 'camp', 'end'],
  latlinjen: ['intro', 'listen', 'steal', 'reveal', 'end'],
};

// Riktiga meddelanden som blandas in där slumpen annars aldrig skulle ta spelet genom alla steg: i Kludd måste någon rita,
// i Grottan måste några gå hem och skrämma de andra, och i Låtlinjen måste ett lag rösta och låsa.
const REAL = {
  kludd: [{ t: 'open' }, { t: 'open' }, { t: 'stroke', points: [0, 0, 1000, 1000], c: 0 }],
  grottan: [{ t: 'deep' }, { t: 'deep' }, { t: 'deep' }, { t: 'home' }, { t: 'scare', kind: 'ghost' }, { t: 'call', say: 'gems' }, { t: 'call', say: 'hazard' }],
  latlinjen: [{ t: 'place', slot: 0 }, { t: 'place', slot: 1 }, { t: 'lock' }, { t: 'hold' }, { t: 'rush' }, { t: 'steal' }, { t: 'pass' }, { t: 'more' }, { t: 'bank' }, { t: 'ready' }],
};

function evening(id, game, rnd, steps) {
  const pick = (list) => list[Math.floor(rnd() * list.length)];
  // Vartannat spel får löpa hela vägen: värden trycker oftare på Nästa, och ingen nollställer eller avslutar.
  const deep = game % 2 === 0;
  const types = deep ? TYPES.filter((t) => !['reset', 'endGame', 'toLobby'].includes(t)) : TYPES;
  const room = newRoom(2 + Math.floor(rnd() * 5));
  const tokens = room.teams.map((t) => {
    addDevice(room, `tok-${t.id}`, `dev-${t.id}`);
    apply(room, `tok-${t.id}`, { t: 'choose', role: 'team', team: t.id });
    return `tok-${t.id}`;
  });
  addDevice(room, 'tok-aud', 'dev-aud');
  apply(room, 'tok-aud', { t: 'choose', role: 'audience' });
  tokens.push('tok-aud');
  for (const t of tokens) for (const name of ['A', 'B', 'C']) if (rnd() < 0.6) apply(room, t, { t: 'person', name: `${t.slice(4)} ${name}` });
  const set = (msg) => apply(room, null, msg, true);
  set({ t: 'setGame', game: id });
  // Var tredje kväll i Slutstation med kvällens program, så att bildfrågan och talfrågan också får konstiga svar.
  if (id === 'slutstation' && game % 3 === 0) set({ t: 'setProgram', id: 'jul2026' });
  // Varannan kväll med en vald högtalare, så att låtfrågan också får konstiga meddelanden.
  if (game % 4 > 1) {
    room.speakers = [{ id: 'media_player.koket', name: 'Köket' }];
    set({ t: 'setHogtalare', id: 'media_player.koket' });
  }
  if (id === 'latlinjen') set({ t: 'setTempo', tempo: ['lugn', 'snabb', 'hets'][Math.floor(game / 2) % 3] });
  // Var tredje kväll i Låtlinjen med familjens foton, några utan plats.
  if (id === 'latlinjen' && game % 3 === 0) {
    room.fotokort = Array.from({ length: 16 }, (_, k) => ({ f: `fuzzfoto${k}`, y: 2010 + k, plats: k % 4 ? ['Arnö', 'Åmål', 'Rovinj', 'Säffle'][k % 4] : undefined }));
    set({ t: 'setKort', kort: 'foton' });
  }
  room.rum = [{ id: 'kok', name: 'Kök', lights: [{ id: 'light.kok', color: true }] }];
  set({ t: 'setLjusrum', id: 'kok', on: game % 4 > 1 });
  set({ t: 'start' });
  let now = Date.UTC(2026, 11, 24, 17);
  for (let i = 0; i < 400; i++) {
    const odd = { t: pick(types) };
    for (let k = 0; k < 3; k++) if (rnd() < 0.7) odd[pick(KEYS)] = pick(ODD);
    if (rnd() < 0.2 && room.people.length) odd[pick(['id', 'person'])] = pick(room.people).id; // någon som finns
    const real = deep && REAL[id] && rnd() < 0.5;
    const msg = wire(real ? pick(REAL[id]) : deep && rnd() < 0.3 ? { t: 'next' } : rnd() < 0.03 ? pick(ODD) : odd);
    const isAdmin = !real && rnd() < (deep ? 0.6 : 0.4);
    now += Math.floor(rnd() * 12_000);
    const where = `${id}, spel ${game}, drag ${i}, steg ${room[id]?.step ?? room.phase}: ${JSON.stringify(msg)?.slice(0, 120)}`;
    assert.doesNotThrow(() => apply(room, isAdmin ? null : pick([...tokens, 'okänd', null]), msg, isAdmin, now, rnd), where);
    assert.doesNotThrow(() => tick(room, now, rnd), `klockan efter ${where}`);
    assert.doesNotThrow(() => {
      JSON.stringify(viewFor(room, null, 'stage'));
      JSON.stringify(viewFor(room, null, 'admin'));
      for (const t of tokens) JSON.stringify(viewFor(room, t, 'player'));
      logKey(room);
      JSON.stringify(logEntry(room));
      JSON.stringify(GAMES[id].effect?.(room) ?? null);
      JSON.stringify(GAMES[id].picture?.(room) ?? null);
    }, `vyerna efter ${where}`);
    steps.add(room[id]?.step ?? room.phase);
  }
}

for (const id of Object.keys(GAMES)) {
  test(`${GAMES[id].meta.name} kastar aldrig, vilka meddelanden som än kommer`, () => {
    const rnd = seeded(2026 + id.length);
    const steps = new Set();
    for (let game = 0; game < (Number(process.env.FUZZ_SPEL) || 40); game++) evening(id, game, rnd, steps);
    // Provet är bara värt något om spelet faktiskt har rört sig genom alla steg.
    for (const step of STEPS[id] ?? ['intro', 'end']) assert.ok(steps.has(step), `steget ${step} nåddes aldrig, bara ${[...steps].join(', ')}`);
  });
}

test('varje nummer i Syna tål konstiga meddelanden på scenen', () => {
  const rnd = seeded(5);
  const pick = (list) => list[Math.floor(rnd() * list.length)];
  for (const task of TASKS) {
    const room = newRoom(3);
    for (const t of room.teams) { addDevice(room, `tok-${t.id}`, `dev-${t.id}`); apply(room, `tok-${t.id}`, { t: 'choose', role: 'team', team: t.id }); }
    let now = Date.UTC(2026, 11, 24, 17);
    const admin = (msg) => apply(room, null, msg, true, now, rnd);
    admin({ t: 'setGame', game: 'syna' });
    admin({ t: 'start' });
    admin({ t: 'next' });
    room.syna.cards[0] = task.id;
    admin({ t: 'lok', id: task.id });
    for (let i = 0; i < 12 && room.syna.step !== 'play'; i++) admin({ t: 'next' });
    assert.equal(room.syna.step, 'play', task.id);
    for (let i = 0; i < 120; i++) {
      const msg = wire({ t: pick(['count', 'check', 'broke', 'correct', 'skip', 'verdict', 'lok', 'go']), [pick(['d', 'i', 'w', 'made', 'id', 'team'])]: pick(ODD), [pick(['d', 'i', 'w'])]: pick([0, 1, 2, -1]) });
      now += 100;
      assert.doesNotThrow(() => {
        apply(room, pick(['tok-rod', 'tok-bla', 'tok-gron', null]), msg, rnd() < 0.3, now, rnd);
        tick(room, now, rnd);
        for (const t of [null, 'tok-rod', 'tok-bla', 'tok-gron']) JSON.stringify(viewFor(room, t, t ? 'player' : 'stage'));
      }, `${task.id}: ${JSON.stringify(msg)}`);
    }
  }
});
