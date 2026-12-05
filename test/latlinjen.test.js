// Låtlinjen: lagen placerar samma låt i sina tidslinjer, rätt placerad låt stannar, först till målet vinner.
import test from 'node:test';
import assert from 'node:assert/strict';
import { viewFor, tick, normalize } from '../server/room.js';
import { buildDeck, artistOptions, rightSlot, insertAt, LISTEN_MS, NEXT_AFTER_MS, BUY, TOKEN_MAX, MAX_SONGS, effect } from '../games/latlinjen/game.js';
import { LATAR } from '../games/latlinjen/latar.js';
import * as V from '../public/latlinjen.js';
import { setup, seeded } from './helpers.js';

const idx = (title) => {
  const i = LATAR.findIndex((s) => s.title === title);
  assert.ok(i >= 0, title);
  return i;
};
function latlinjen(teams = 3, settings = {}) {
  const g = setup(teams, 8);
  g.admin({ t: 'setGame', game: 'latlinjen' });
  for (const [t, v] of Object.entries(settings)) g.admin(v);
  assert.equal(g.admin({ t: 'start' }), null);
  return g;
}
// Bestämmer linjerna och nästa låt, så att rätt och fel går att räkna ut i förväg.
function fix(g, lines, next) {
  const s = g.room.latlinjen;
  for (const [id, titles] of Object.entries(lines)) s.lines[id] = titles.map(idx).sort((a, b) => LATAR[a].year - LATAR[b].year);
  if (next) s.deck.unshift(idx(next));
}

test('låtlistan: unika låtar, rimliga år och tillräckligt många för varje läge', () => {
  const keys = LATAR.map((s) => `${s.artist}|${s.title}`);
  assert.equal(new Set(keys).size, LATAR.length);
  for (const s of LATAR) {
    assert.ok(Number.isInteger(s.year) && s.year >= 1950 && s.year <= 2026, `${s.title}: ${s.year}`);
    assert.ok(s.artist.trim() && s.title.trim(), s.title);
  }
  // Varje årtionde finns med, så att linjerna sprids ut.
  for (let d = 1950; d <= 2020; d += 10) assert.ok(LATAR.filter((s) => s.year >= d && s.year < d + 10).length >= 10, `${d}-talet`);
  assert.ok(LATAR.filter((s) => s.barn).length >= 25, 'barnlåtar');
});

test('kortleken: samma startlåt för alla, barnläget har bara barnlåtar och blandat har var tredje', () => {
  const rng = seeded(3);
  for (let k = 0; k < 20; k++) {
    const { start, deck } = buildDeck('blandat', rng);
    assert.ok(LATAR[start].year >= 1975 && LATAR[start].year <= 1995);
    assert.ok(!deck.includes(start));
    assert.equal(new Set(deck).size, deck.length);
    assert.ok(deck.length <= MAX_SONGS);
    // De första tolv: var tredje är en barnlåt.
    assert.deepEqual(deck.slice(0, 12).map((i) => Boolean(LATAR[i].barn)), [false, false, true, false, false, true, false, false, true, false, false, true]);
    const barn = buildDeck('barn', rng);
    assert.ok([barn.start, ...barn.deck].every((i) => LATAR[i].barn));
  }
  const g = latlinjen(4);
  const lines = Object.values(g.room.latlinjen.lines);
  assert.ok(lines.every((l) => l.length === 1 && l[0] === lines[0][0]));
});

test('artisterna att välja bland: fyra olika, den rätta är med och en är från samma årtionde', () => {
  const rng = seeded(5);
  for (let i = 0; i < LATAR.length; i++) {
    const o = artistOptions(i, rng);
    assert.equal(o.length, 4, LATAR[i].title);
    assert.equal(new Set(o).size, 4);
    assert.ok(o.includes(LATAR[i].artist));
    const dec = Math.floor(LATAR[i].year / 10);
    assert.ok(o.some((a) => a !== LATAR[i].artist && LATAR.some((s) => s.artist === a && Math.floor(s.year / 10) === dec)), LATAR[i].title);
  }
});

test('platsen i linjen: före, mellan och efter, och samma år räknas rätt på båda sidor', () => {
  const line = ['Waterloo', 'Joyride', 'Umbrella'].map(idx); // 1974, 1991, 2007
  const dq = idx('Dancing Queen'); // 1976
  assert.equal(rightSlot(line, dq, 1), true);
  assert.equal(rightSlot(line, dq, 0), false);
  assert.equal(rightSlot(line, dq, 2), false);
  assert.equal(insertAt(line, dq), 1);
  const kung = idx('Kung Fu Fighting'); // 1974, samma år som Waterloo
  assert.equal(rightSlot(line, kung, 0), true);
  assert.equal(rightSlot(line, kung, 1), true);
  assert.equal(rightSlot(line, idx('Rock Around the Clock'), 0), true);
  assert.equal(rightSlot(line, idx('Flowers'), 3), true);
});

test('en låt från lyssnande till svar: rätt plats stannar, fel faller bort, och artisten ger en pollett', () => {
  const g = latlinjen(3, { hog: { t: 'setHogtalare', id: '' } });
  fix(g, { rod: ['Waterloo', 'Joyride'], bla: ['Waterloo', 'Joyride'], gron: ['Waterloo', 'Joyride'] }, 'Dancing Queen');
  const s = g.room.latlinjen;
  s.music = true; // som med en högtalare
  g.admin({ t: 'next' });
  assert.equal(s.step, 'listen');
  assert.equal(LATAR[s.song].title, 'Dancing Queen');
  assert.equal(s.endsAt, g.clock.now + LISTEN_MS);
  assert.equal(g.as('rod', { t: 'lock' }), 'välj en plats i linjen först');
  assert.equal(g.as('rod', { t: 'place', slot: 3 }), 'okänd plats i linjen');
  assert.equal(g.as('rod', { t: 'artist', name: 'Okänd' }), 'okänd artist');
  g.as('rod', { t: 'place', slot: 1 });
  g.as('rod', { t: 'artist', name: 'ABBA' });
  g.as('rod', { t: 'lock' });
  assert.equal(g.as('rod', { t: 'place', slot: 0 }), 'laget har redan låst');
  g.as('bla', { t: 'place', slot: 2 });
  g.as('bla', { t: 'lock' });
  // Låten och de andras val är hemliga medan lagen lyssnar. Värden ser låten.
  const rod = viewFor(g.room, 'tok-rod', 'player').latlinjen;
  assert.equal(rod.song, null);
  assert.equal(rod.right, null);
  assert.equal(rod.picks.rod.slot, 1);
  assert.deepEqual(Object.keys(rod.picks.bla).sort(), ['at', 'locked']);
  assert.equal(viewFor(g.room, null, 'stage').latlinjen.song, null);
  assert.equal(viewFor(g.room, null, 'admin').latlinjen.secret.title, 'Dancing Queen');
  assert.equal(viewFor(g.room, null, 'stage').latlinjen.secret, undefined);
  g.as('gron', { t: 'place', slot: 0 });
  g.as('gron', { t: 'lock' });
  // Alla har låst: svaret visas direkt.
  assert.equal(s.step, 'reveal');
  assert.deepEqual(Object.fromEntries(Object.entries(s.result).map(([id, r]) => [id, r.right])), { rod: true, bla: false, gron: false });
  assert.equal(s.tokens.rod, 1);
  assert.equal(s.tokens.bla, 0);
  const st = viewFor(g.room, null, 'stage').latlinjen;
  assert.equal(st.song.year, 1976);
  assert.equal(st.right, 'ABBA');
  // Korten läggs in när värden går vidare, så att storbilden hinner visa dem.
  assert.equal(s.lines.rod.length, 2);
  g.admin({ t: 'next' });
  assert.deepEqual(s.lines.rod.map((i) => LATAR[i].year), [1974, 1976, 1991]);
  assert.equal(s.lines.bla.length, 2);
  assert.equal(s.step, 'listen');
});

test('tiden ute: ett lag som har valt plats behåller den, ett utan plats får ingen låt', () => {
  const g = latlinjen(2);
  fix(g, { rod: ['Waterloo'], bla: ['Waterloo'] }, 'Joyride');
  const s = g.room.latlinjen;
  g.admin({ t: 'next' });
  g.as('rod', { t: 'place', slot: 1 });
  g.clock.add(LISTEN_MS - 1);
  assert.equal(tick(g.room, g.clock.now), false);
  g.clock.add(1);
  assert.equal(tick(g.room, g.clock.now), true);
  assert.equal(s.step, 'reveal');
  assert.equal(s.result.rod.right, true);
  assert.equal(s.result.bla.right, false);
  assert.equal(s.result.bla.placed, false);
});

test('polletter: högst fem, och tre köper låten oavsett plats', () => {
  const g = latlinjen(2);
  fix(g, { rod: ['Waterloo'], bla: ['Waterloo'] }, 'Joyride');
  const s = g.room.latlinjen;
  s.music = true;
  g.admin({ t: 'next' });
  assert.equal(g.as('rod', { t: 'buy', on: true }), `det kostar ${BUY} polletter`);
  s.tokens.rod = 3;
  s.tokens.bla = TOKEN_MAX;
  g.as('rod', { t: 'buy', on: true });
  g.as('rod', { t: 'lock' });
  g.as('bla', { t: 'place', slot: 1 });
  g.as('bla', { t: 'artist', name: 'Roxette' });
  g.as('bla', { t: 'lock' });
  assert.equal(s.result.rod.right, true);
  assert.equal(s.result.rod.bought, true);
  assert.equal(s.tokens.rod, 0);
  assert.equal(s.result.bla.artist, true);
  assert.equal(s.result.bla.token, false);
  assert.equal(s.tokens.bla, TOKEN_MAX);
});

test('först till målet vinner, och alla lag får en utmärkelse', () => {
  const g = latlinjen(3, { mal: { t: 'setMal', n: 6 } });
  const s = g.room.latlinjen;
  assert.equal(s.target, 6);
  fix(g, { rod: ['Waterloo', 'Joyride', 'Umbrella', 'Wannabe', 'Flowers'], bla: ['Waterloo'], gron: ['Waterloo'] }, 'Rock Around the Clock');
  g.admin({ t: 'next' });
  g.as('rod', { t: 'place', slot: 0 }); g.as('rod', { t: 'lock' });
  g.as('bla', { t: 'place', slot: 0 }); g.as('bla', { t: 'lock' });
  g.as('gron', { t: 'place', slot: 1 }); g.as('gron', { t: 'lock' });
  assert.equal(s.over, true);
  const html = V.stage(viewFor(g.room, null, 'stage'), g.clock.now);
  assert.match(html, /når 6!/);
  assert.match(html, /Till slutet/);
  g.admin({ t: 'next' });
  assert.equal(s.step, 'end');
  const v = viewFor(g.room, null, 'stage').latlinjen;
  assert.deepEqual(v.standings.map((r) => [r.team, r.score, r.place]), [['rod', 6, 1], ['bla', 2, 2], ['gron', 1, 3]]);
  assert.equal(Object.keys(v.awards).length, 3);
  for (const a of Object.values(v.awards)) assert.ok(a.text && !/sist|förlor/i.test(a.text));
  assert.equal(v.awards.gron.kind, 'lyssnare');
  assert.equal(g.admin({ t: 'next' }), 'spelet är slut');
});

test('värden byter låt, spelar om den, och låten blir text när den inte hörs', () => {
  const g = latlinjen(2);
  const s = g.room.latlinjen;
  s.music = true;
  g.room.settings.hogtalare = 'media_player.koket';
  g.admin({ t: 'next' });
  const first = s.song;
  const play = effect(g.room).play;
  assert.equal(play.player, 'media_player.koket');
  assert.equal(play.title, LATAR[first].title);
  g.as('rod', { t: 'place', slot: 0 });
  assert.equal(g.as('rod', { t: 'skip' }), 'bara värden byter låt');
  g.admin({ t: 'skip' });
  assert.notEqual(s.song, first);
  assert.equal(s.round, 0);
  assert.equal(s.picks.rod.slot, null);
  const before = JSON.stringify(effect(g.room));
  g.admin({ t: 'replay' });
  assert.notEqual(JSON.stringify(effect(g.room)), before);
  // Servern säger att låten inte hörs: titel och artist syns, och artisten ger ingen pollett.
  g.as('rod', { t: 'artist', name: LATAR[s.song].artist });
  g.admin({ t: 'ljud', ok: false });
  assert.equal(s.textOnly, true);
  assert.equal(viewFor(g.room, 'tok-bla', 'player').latlinjen.song.title, LATAR[s.song].title);
  assert.equal(g.as('rod', { t: 'artist', name: LATAR[s.song].artist }), 'låten står redan på skärmen');
  g.as('rod', { t: 'place', slot: 0 }); g.as('rod', { t: 'lock' });
  g.as('bla', { t: 'place', slot: 0 }); g.as('bla', { t: 'lock' });
  assert.equal(s.result.rod.artist, false);
});

test('utan högtalare står låten som text från början och ingen musik efterfrågas', () => {
  const g = latlinjen(2);
  const s = g.room.latlinjen;
  assert.equal(s.music, false);
  g.admin({ t: 'next' });
  assert.equal(s.textOnly, true);
  assert.deepEqual(s.options, []);
  assert.equal(effect(g.room), null);
  assert.ok(viewFor(g.room, 'tok-rod', 'player').latlinjen.song.title);
});

test('storbildens knapp startar och går vidare, men inte förrän svaret har synts en stund', () => {
  const g = latlinjen(2);
  const s = g.room.latlinjen;
  assert.equal(g.admin({ t: 'lok' }), null);
  assert.equal(s.step, 'listen');
  assert.equal(g.admin({ t: 'lok' }), 'inte än');
  g.as('rod', { t: 'place', slot: 0 }); g.as('rod', { t: 'lock' });
  g.as('bla', { t: 'place', slot: 1 }); g.as('bla', { t: 'lock' });
  assert.equal(s.step, 'reveal');
  assert.equal(g.admin({ t: 'lok' }), 'inte än');
  g.clock.add(NEXT_AFTER_MS);
  assert.equal(g.admin({ t: 'lok' }), null);
  assert.equal(s.step, 'listen');
  assert.deepEqual(V.stageKey(' ', viewFor(g.room, null, 'stage')), null);
});

test('inställningarna: målet 6, 8 eller 10 i lobbyn, och ett sparat läge utan mål får 8', () => {
  const g = setup(2, 1);
  assert.equal(g.admin({ t: 'setMal', n: 7 }), 'målet måste vara 6, 8 eller 10 låtar');
  assert.equal(g.as('rod', { t: 'setMal', n: 10 }), 'bara värden får göra det');
  assert.equal(g.admin({ t: 'setMal', n: 10 }), null);
  const old = JSON.parse(JSON.stringify(g.room));
  delete old.settings.mal;
  assert.equal(normalize(old).settings.mal, 8);
});

test('sidorna ritas i varje steg, med lagnamn som text och utan att låten syns för tidigt', () => {
  const g = latlinjen(4);
  g.room.teams[0].name = '<b>Fet</b>';
  const s = g.room.latlinjen;
  s.music = true;
  const all = () => {
    const out = [];
    const st = viewFor(g.room, null, 'stage');
    out.push(V.stage(st, g.clock.now), V.admin(viewFor(g.room, null, 'admin'), g.clock.now, ''), V.player(viewFor(g.room, 'tok-rod', 'player'), g.clock.now), V.player(viewFor(g.room, 'tok-aud', 'player'), g.clock.now));
    for (const html of out) assert.ok(!html.includes('<b>Fet</b>'));
    return out;
  };
  all();
  g.admin({ t: 'next' });
  const title = `${LATAR[s.song].title} · ${LATAR[s.song].artist}`.replace(/&/g, '&amp;').replace(/'/g, '&#39;');
  const [stage, admin, phone, aud] = all();
  for (const html of [stage, phone, aud]) assert.ok(!html.includes(title), 'låten syns medan lagen lyssnar');
  assert.ok(admin.includes(title), 'värden kan se låten');
  assert.match(phone, /Före|Efter/);
  for (const t of g.room.teams) { g.as(t.id, { t: 'place', slot: 0 }); g.as(t.id, { t: 'lock' }); }
  const [stage2, , phone2] = all();
  assert.ok(stage2.includes(String(LATAR[s.song].year)));
  assert.match(phone2, /Rätt!|Fel plats/);
  for (let k = 0; k < 60 && s.step !== 'end'; k++) {
    if (s.step === 'listen') for (const t of g.room.teams) { g.as(t.id, { t: 'place', slot: insertAt(s.lines[t.id], s.song) }); g.as(t.id, { t: 'lock' }); }
    else g.admin({ t: 'next' });
  }
  assert.equal(s.step, 'end');
  const [end] = all();
  assert.match(end, /vinner|delar segern/);
});

test('ett fel i ett meddelande fäller aldrig spelet: konstiga värden ger ett felmeddelande', () => {
  const g = latlinjen(2);
  g.admin({ t: 'next' });
  for (const slot of [-1, 1.5, '0', null, 1e9, NaN]) assert.equal(typeof g.as('rod', { t: 'place', slot }), 'string');
  assert.equal(typeof g.as('rod', { t: 'lock', team: '__proto__' }), 'string');
  assert.equal(typeof g.admin({ t: 'place', slot: 0, team: '__proto__' }), 'string');
  assert.equal(typeof g.admin({ t: 'place', slot: 0, team: 'constructor' }), 'string');
});
