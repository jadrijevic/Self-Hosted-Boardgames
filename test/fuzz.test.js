// Slumpade och trasiga meddelanden mot spellogiken i alla lägen. Ingenting får kasta ett undantag:
// ett sådant skulle annars bli ett serverfel mitt i en kväll.
import test from 'node:test';
import assert from 'node:assert/strict';
import { newRoom, addDevice, apply, viewFor, tick, logKey, logEntry } from '../server/room.js';
import { seeded } from './helpers.js';

const TYPES = ['hello', 'ping', 'setGame', 'choose', 'leave', 'setTeamCount', 'renameTeam', 'kick', 'reset', 'setMaterial', 'setLong', 'setPractice', 'skipPractice', 'toFinal', 'start', 'bid', 'lockBid', 'call', 'count', 'stop', 'setResult', 'next', 'swapTask', 'undo', 'finalResult', 'endGame', 'okänd', undefined, null, 5, {}, '__proto__', 'constructor', 'toString', 'paus', 'setLjusrum', 'provaHus', 'ljudskarm'];
const ODD = [undefined, null, 0, -1, 1, 2, 7, 1e9, -1e9, NaN, Infinity, 0.5, '', 'x', 'rod', 'bla', 'gron', 'gul', 'lila', 'rosa', 'pass', 'team', 'audience', 'judge', '__proto__', 'constructor', 'hasOwnProperty', 'toString', [], [1], {}, { a: 1 }, true, false, 'a'.repeat(5000), '<script>', 'dev-rod', 'dev-judge'];
const KEYS = ['role', 'team', 'name', 'count', 'device', 'on', 'value', 'target', 'delta', 'success', 'kind', 'pin', 'token', 'c', '__proto__', 'constructor'];

// Som meddelandet ser ut efter JSON över nätet. Servern släpper bara igenom objekt.
function wire(value) {
  const json = JSON.stringify(value);
  return json === undefined ? undefined : JSON.parse(json);
}

test('spellogiken kastar aldrig, vilka meddelanden som än kommer', () => {
  const rnd = seeded(2026);
  const pick = (list) => {
    const v = list[Math.floor(rnd() * list.length)];
    return v && typeof v === 'object' ? structuredClone(v) : v;
  };
  const steps = new Set();
  const games = Number(process.env.FUZZ_SPEL) || 60;
  let sent = 0;
  let undone = 0;
  for (let game = 0; game < games; game++) {
    // Vartannat spel får löpa hela vägen: värden trycker oftare på nästa, och ingen nollställer eller avslutar.
    const deep = game % 2 === 0;
    const types = deep ? TYPES.filter((t) => t !== 'reset' && t !== 'endGame' && t !== 'toFinal') : TYPES;
    const room = newRoom(2 + Math.floor(rnd() * 5));
    // Hälften av de djupa spelen går utan övningsrond, så att de hinner fram till slutet.
    if (deep && game % 4 === 0) room.settings.practice = false;
    const tokens = [];
    for (const t of room.teams) {
      addDevice(room, `tok-${t.id}`, `dev-${t.id}`);
      apply(room, `tok-${t.id}`, { t: 'choose', role: 'team', team: t.id });
      tokens.push(`tok-${t.id}`);
    }
    addDevice(room, 'tok-judge', 'dev-judge');
    apply(room, 'tok-judge', { t: 'choose', role: 'judge' });
    addDevice(room, 'tok-aud', 'dev-aud');
    apply(room, 'tok-aud', { t: 'choose', role: 'audience' });
    tokens.push('tok-judge', 'tok-aud');
    let now = 1_000_000;
    // De djupa spelen får fler drag: med övningsronden är vägen till slutet en rond längre.
    for (let i = 0; i < (deep ? 800 : 500); i++) {
      const s = room.syna;
      const odd = { t: pick(types) };
      for (let k = 0; k < 3; k++) if (rnd() < 0.7) odd[pick(KEYS)] = pick(ODD);
      // Giltiga drag ibland, så att spelet rör sig genom alla steg.
      const valid = pick([
        ...(deep ? [{ t: 'next' }, { t: 'next' }, { t: 'next' }] : []),
        { t: 'start' }, { t: 'next' }, { t: 'lockBid' }, { t: 'call', target: 'pass' }, { t: 'swapTask' },
        { t: 'count', team: s?.schedule?.[s.round]?.[0], delta: 1 }, { t: 'stop', team: s?.schedule?.[s.round]?.[1] },
        // Ångrandet är sällsynt i de djupa spelen, så att de ändå hinner fram till finalen.
        ...(deep && rnd() < 0.8 ? [] : [{ t: 'undo' }, { t: 'undo', step: s?.step }]),
        { t: 'finalResult', success: rnd() < 0.5 }, { t: 'bid', value: Math.floor(rnd() * 40) }, { t: 'setMaterial', on: rnd() < 0.5 }, { t: 'setLong', on: rnd() < 0.5 }, { t: 'setPractice', on: rnd() < 0.5 }, { t: 'skipPractice' }, ...(deep ? [] : [{ t: 'toFinal' }]),
      ]);
      const msg = wire(rnd() < 0.45 ? valid : rnd() < 0.05 ? pick(ODD) : odd);
      const isAdmin = rnd() < (deep ? 0.7 : 0.4);
      const token = isAdmin ? null : pick([...tokens, 'okänd-token', null]);
      now += Math.floor(rnd() * 3000);
      sent += 1;
      const where = `spel ${game}, drag ${i}, steg ${s?.step ?? room.phase}: ${JSON.stringify(msg)?.slice(0, 120)}`;
      let error;
      assert.doesNotThrow(() => { error = apply(room, token, msg, isAdmin, now, rnd); }, where);
      if (msg?.t === 'undo' && error === null) undone += 1;
      assert.doesNotThrow(() => tick(room, now), `klockan efter ${where}`);
      assert.doesNotThrow(() => {
        JSON.stringify(viewFor(room, null, 'stage'));
        JSON.stringify(viewFor(room, null, 'admin'));
        for (const t of tokens) JSON.stringify(viewFor(room, t, 'player'));
      }, `vyerna efter ${where}`);
      assert.doesNotThrow(() => { logKey(room); JSON.stringify(logEntry(room)); }, `händelseloggen efter ${where}`);
      steps.add(room.syna?.step ?? room.phase);
      if (room.syna?.practice) steps.add('övning');
    }
  }
  assert.equal(sent, games * 650);
  assert.ok(undone > 50, `bara ${undone} steg ångrades`);
  // Provet är bara värt något om spelet faktiskt har rört sig genom alla steg.
  for (const step of ['lobby', 'övning', 'intro', 'bid', 'call', 'ready', 'play', 'result', 'score', 'final', 'end']) {
    assert.ok(steps.has(step), `steget ${step} nåddes aldrig`);
  }
});

test('spelen utöver Syna kastar aldrig, vilka meddelanden som än kommer', async () => {
  const { GAMES } = await import('../server/games.js');
  const rnd = seeded(77);
  const pick = (list) => list[Math.floor(rnd() * list.length)];
  // Alla spels meddelandetyper och några till. Varje spel får också de andras.
  const types = ['next', 'endGame', 'start', 'reset', 'stay', 'home', 'guess', 'lockGuess', 'answer', 'stroke', 'undoStroke', 'clearPart', 'donePart', 'pick', 'brake', 'pause', 'setResor', 'svar', 'klar', 'setPlats', 'ljud', 'setHogtalare', 'foto', 'fotoBort', 'vote', 'voteClose', 'voteReset', 'setLage', 'setKonduktor', 'setLjus', 'hemsvar', 'hemresaAdd', 'hemresaDel', 'setHemresa', 'lok', 'setPeople', 'choose', 'leave', 'setGame', 'hello', 'place', 'artist', 'buy', 'lock', 'replay', 'skip', 'setMal', 'steal', 'pass', 'setSteal', 'setProgram', 'setKort', 'setTempo', 'more', 'bank', 'paus', 'paus', 'setLjusrum', 'provaHus', 'ljudskarm'];
  const keys = ['kort', 'tempo', 'team', 'value', 'points', 'part', 'word', 'option', 'count', 'game', 'role', 'on', 'id', 'n', 'lat', 'lon', 'year', 'slot', 'name', 'pick', 'key', 'by'];
  const odd = [undefined, null, 0, -1, 1, 3, 1e9, NaN, '', 'x', 'rod', 'bla', '__proto__', 'constructor', [], {}, [[1, 2, 3]], [[0, 0, 1000, 1000]], true, 'foton', 'hets'];
  for (const id of Object.keys(GAMES).filter((g) => g !== 'syna')) {
    for (let game = 0; game < 30; game++) {
      const room = newRoom(2 + Math.floor(rnd() * 5));
      const tokens = room.teams.map((t) => {
        addDevice(room, `tok-${t.id}`, `dev-${t.id}`);
        apply(room, `tok-${t.id}`, { t: 'choose', role: 'team', team: t.id });
        return `tok-${t.id}`;
      });
      apply(room, null, { t: 'setGame', game: id }, true);
      // Var tredje kväll i Slutstation med kvällens program, så att bildfrågan och talfrågan också får konstiga svar.
      if (id === 'slutstation' && game % 3 === 0) apply(room, null, { t: 'setProgram', id: 'jul2026' }, true);
      // Varannan kväll med en vald högtalare, så att låtfrågan också får konstiga meddelanden.
      if (game % 2) {
        room.speakers = [{ id: 'media_player.koket', name: 'Köket' }];
        apply(room, null, { t: 'setHogtalare', id: 'media_player.koket' }, true);
      }
      // Låtlinjen i alla tre tempon.
      if (id === 'latlinjen') apply(room, null, { t: 'setTempo', tempo: ['lugn', 'snabb', 'hets'][Math.floor(game / 2) % 3] }, true);
      // Var tredje kväll i Låtlinjen med familjens foton, några utan plats.
      if (id === 'latlinjen' && game % 3 === 0) {
        room.fotokort = Array.from({ length: 16 }, (_, k) => ({ f: `fuzzfoto${k}`, y: 2010 + k, plats: k % 4 ? ['Arnö', 'Åmål', 'Rovinj', 'Säffle'][k % 4] : undefined }));
        apply(room, null, { t: 'setKort', kort: 'foton' }, true);
      }
      room.rum = [{ id: 'kok', name: 'Kök', lights: [{ id: 'light.kok', color: true }] }];
      apply(room, null, { t: 'setLjusrum', id: 'kok', on: game % 4 > 1 }, true);
      apply(room, null, { t: 'start' }, true);
      let now = Date.UTC(2026, 11, 24, 17);
      for (let i = 0; i < 400; i++) {
        const msg = { t: pick(types) };
        for (let k = 0; k < 3; k++) if (rnd() < 0.7) msg[pick(keys)] = pick(odd);
        const wired = JSON.parse(JSON.stringify(msg));
        const isAdmin = rnd() < 0.4;
        now += Math.floor(rnd() * 20_000);
        const where = `${id}, spel ${game}, drag ${i}: ${JSON.stringify(wired).slice(0, 100)}`;
        assert.doesNotThrow(() => apply(room, isAdmin ? null : pick([...tokens, 'okänd', null]), wired, isAdmin, now, rnd), where);
        assert.doesNotThrow(() => tick(room, now), `klockan efter ${where}`);
        assert.doesNotThrow(() => {
          JSON.stringify(viewFor(room, null, 'stage'));
          JSON.stringify(viewFor(room, null, 'admin'));
          for (const t of tokens) JSON.stringify(viewFor(room, t, 'player'));
          JSON.stringify(logEntry(room));
          logKey(room);
          JSON.stringify(GAMES[id].effect?.(room) ?? null);
          JSON.stringify(GAMES[id].picture?.(room) ?? null);
        }, `vyerna efter ${where}`);
      }
    }
  }
});
