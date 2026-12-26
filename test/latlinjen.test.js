// Låtlinjen: lagen placerar samma låt i sina tidslinjer, rätt placerad låt stannar, först till målet vinner.
import test from 'node:test';
import assert from 'node:assert/strict';
import { viewFor, tick, normalize } from '../server/room.js';
import { TEMPO, CARDS_MS, buildDeck, buildPhotoDeck, artistOptions, rightSlot, insertAt, fotoAllowed, LISTEN_MS, NEXT_AFTER_MS, BUY, TOKEN_MAX, MAX_SONGS, STEAL_MS, START_TOKENS, effect } from '../games/latlinjen/game.js';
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
  g.admin({ t: 'setSteal', on: false }); // testerna av en i taget slår på det själva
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

test('låtlistan: varje låt har en uppslagen inspelning, och ingen inspelning står två gånger', () => {
  for (const s of LATAR) assert.match(s.uri ?? '', /^spotify--[A-Za-z0-9]+:\/\/track\/[A-Za-z0-9]{22}$/, s.title);
  assert.equal(new Set(LATAR.map((s) => s.uri)).size, LATAR.length);
});

test('kortleken: en egen startlåt per lag, barnläget har bara barnlåtar och blandat har var tredje', () => {
  const rng = seeded(3);
  for (let k = 0; k < 20; k++) {
    const { starts, deck } = buildDeck('blandat', rng, 6);
    assert.equal(starts.length, 6);
    assert.ok(starts.every((i) => LATAR[i].year >= 1975 && LATAR[i].year <= 1995 && !deck.includes(i)));
    assert.equal(new Set(starts.map((i) => LATAR[i].year)).size, 6, 'inga två lag börjar på samma år');
    assert.equal(new Set(deck).size, deck.length);
    assert.ok(deck.length <= MAX_SONGS);
    // De första tolv: var tredje är en barnlåt.
    assert.deepEqual(deck.slice(0, 12).map((i) => Boolean(LATAR[i].barn)), [false, false, true, false, false, true, false, false, true, false, false, true]);
    const barn = buildDeck('barn', rng, 6);
    assert.ok([...barn.starts, ...barn.deck].every((i) => LATAR[i].barn));
  }
  const g = latlinjen(4);
  const lines = Object.values(g.room.latlinjen.lines);
  assert.ok(lines.every((l) => l.length === 1));
  assert.equal(new Set(lines.flat()).size, 4);
  // Även med få foton får varje lag ett eget startfoto.
  const cards = Array.from({ length: 12 }, (_, k) => ({ year: 2015 + (k % 4) }));
  const foto = buildPhotoDeck(cards, rng, 6);
  assert.equal(new Set(foto.starts).size, 6);
  assert.equal(foto.deck.length, 6);
  assert.ok(foto.starts.every((i) => !foto.deck.includes(i)));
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
  assert.equal(g.as('rod', { t: 'lok' }), 'bara storbilden har den knappen');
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

// ---- en i taget, med stöld ----

function tur(teams = 3, lines = null, next = null) {
  const g = setup(teams, 8);
  g.admin({ t: 'setGame', game: 'latlinjen' });
  assert.equal(g.admin({ t: 'setSteal', on: true }), null);
  assert.equal(g.admin({ t: 'start' }), null);
  if (lines) fix(g, lines, next);
  g.room.latlinjen.music = true;
  g.room.latlinjen.offset = 0; // annars lottas vilket lag som börjar
  g.admin({ t: 'next' });
  return g;
}

test('en i taget: laget i tur lägger öppet, och bara det laget får lägga', () => {
  const g = tur(3, { rod: ['Waterloo', 'Joyride'], bla: ['Waterloo'], gron: ['Waterloo'] }, 'Dancing Queen');
  const s = g.room.latlinjen;
  assert.equal(s.spot, 'rod');
  assert.deepEqual(s.tokens, { rod: START_TOKENS, bla: START_TOKENS, gron: START_TOKENS });
  assert.equal(g.as('bla', { t: 'place', slot: 0 }), 'det är inte er tur');
  assert.equal(g.as('bla', { t: 'steal', slot: 0 }), 'det är inte dags att utmana');
  assert.equal(g.as('bla', { t: 'artist', name: 'ABBA' }), 'artisten gissar laget i tur och lag utan pollett');
  assert.equal(g.as('rod', { t: 'artist', name: s.options[0] }), null);
  g.as('rod', { t: 'place', slot: 2 });
  // Platsen syns för alla direkt, som ett kort på bordet. Låten och artistgissningarna är hemliga.
  const bla = viewFor(g.room, 'tok-bla', 'player').latlinjen;
  assert.equal(bla.picks.rod.slot, 2);
  assert.equal(bla.picks.rod.artist, undefined);
  assert.equal(bla.song, null);
  assert.equal(viewFor(g.room, null, 'stage').latlinjen.picks.bla.artist, undefined);
  // Mobilen hos laget i tur: en knapp per plats, och den valda är märkt.
  const own = V.player(viewFor(g.room, 'tok-rod', 'player'), g.clock.now);
  assert.equal((own.match(/data-do="place"/g) ?? []).length, 3);
  assert.match(own, /Efter 1991<\/b><small>♪ Här lägger vi den/);
  assert.doesNotMatch(V.player(viewFor(g.room, 'tok-bla', 'player'), g.clock.now), /data-do="(place|steal|lock)"/);
  g.as('rod', { t: 'lock' });
  assert.equal(s.step, 'steal');
  assert.equal(s.endsAt, g.clock.now + STEAL_MS);
  // De andra lagen får en knapp per ledig plats, inte för platsen där låten ligger.
  const rival = V.player(viewFor(g.room, 'tok-bla', 'player'), g.clock.now);
  assert.deepEqual([...rival.matchAll(/data-do="steal" data-slot="(\d)"/g)].map((m) => m[1]), ['0', '1']);
  assert.match(rival, /data-do="pass"/);
  assert.doesNotMatch(V.player(viewFor(g.room, 'tok-rod', 'player'), g.clock.now), /data-do="(steal|pass)"/);
  assert.doesNotMatch(V.player(viewFor(g.room, 'tok-aud', 'player'), g.clock.now), /data-do=/);
  // Storbilden säger vad som gäller och visar linjen hos laget i tur.
  const stage = V.stage(viewFor(g.room, null, 'stage'), g.clock.now);
  assert.match(stage, /Lag Röd står i tur/);
  assert.match(stage, /Fel\? Lägg en pollett där den ska ligga!/);
  assert.match(stage, /ll-qcard/);
});

test('en i taget: rätt pollett snor låten när laget i tur har fel, och polletten är förbrukad', () => {
  const g = tur(3, { rod: ['Waterloo', 'Joyride'], bla: ['Waterloo'], gron: ['Waterloo'] }, 'Dancing Queen');
  const s = g.room.latlinjen;
  g.as('rod', { t: 'place', slot: 2 }); // efter 1991: fel, 1976 hör hemma mellan
  g.as('rod', { t: 'lock' });
  assert.equal(g.as('rod', { t: 'steal', slot: 1 }), 'laget i tur kan inte utmana sig självt');
  assert.equal(g.as('bla', { t: 'steal', slot: 2 }), 'där ligger låten redan');
  assert.equal(g.as('bla', { t: 'steal', slot: 9 }), 'okänd plats i linjen');
  assert.equal(g.as('bla', { t: 'steal', slot: 1 }), null);
  assert.equal(s.tokens.bla, START_TOKENS - 1);
  assert.equal(g.as('gron', { t: 'steal', slot: 1 }), 'där ligger redan en pollett');
  assert.equal(g.as('gron', { t: 'steal', slot: 0 }), null);
  // Alla har valt: svaret visas.
  assert.equal(s.step, 'reveal');
  assert.deepEqual(Object.fromEntries(Object.entries(s.result).map(([id, r]) => [id, [r.right, Boolean(r.stole)]])), { rod: [false, false], bla: [true, true], gron: [false, false] });
  assert.equal(s.tokens.gron, START_TOKENS - 1, 'en pollett som låg fel är också förbrukad');
  const stage = V.stage(viewFor(g.room, null, 'stage'), g.clock.now + 5000);
  assert.match(stage, /Lag Blå snor låten!/);
  assert.match(V.player(viewFor(g.room, 'tok-bla', 'player'), g.clock.now), /Ni snodde låten!/);
  assert.match(V.player(viewFor(g.room, 'tok-rod', 'player'), g.clock.now), /Fel plats/);
  assert.equal(viewFor(g.room, null, 'stage').latlinjen.nextSpot, 'bla');
  g.admin({ t: 'next' });
  assert.deepEqual(s.lines.bla.map((i) => LATAR[i].year), [1974, 1976]);
  assert.equal(s.lines.rod.length, 2, 'ingen linje blir kortare');
  assert.equal(s.spot, 'bla', 'turen går vidare');
});

test('en i taget: har laget i tur rätt behåller det låten, och utmanarna förlorar sina polletter', () => {
  const g = tur(3, { rod: ['Waterloo', 'Joyride'], bla: ['Waterloo'], gron: ['Waterloo'] }, 'Dancing Queen');
  const s = g.room.latlinjen;
  g.as('rod', { t: 'place', slot: 1 });
  g.as('rod', { t: 'lock' });
  g.as('bla', { t: 'steal', slot: 0 });
  g.as('gron', { t: 'pass' });
  assert.equal(s.step, 'reveal');
  assert.equal(s.result.rod.right, true);
  assert.equal(s.result.bla.right, false);
  assert.deepEqual([s.tokens.bla, s.tokens.gron], [START_TOKENS - 1, START_TOKENS]);
  assert.match(V.stage(viewFor(g.room, null, 'stage'), g.clock.now + 5000), /Lag Röd tar låten!/);
});

test('en i taget: utan polletter hos de andra, eller med ett köp, visas svaret direkt', () => {
  const g = tur(2, { rod: ['Waterloo'], bla: ['Waterloo'] }, 'Joyride');
  const s = g.room.latlinjen;
  s.tokens.bla = 0;
  g.as('rod', { t: 'place', slot: 0 });
  g.as('rod', { t: 'lock' });
  assert.equal(s.step, 'reveal', 'ingen kan utmana');
  assert.equal(s.result.rod.right, false);
  g.admin({ t: 'next' });
  // Nästa låt: Blå står i tur och köper låten för tre polletter.
  assert.equal(s.spot, 'bla');
  s.tokens.bla = 3; s.tokens.rod = 2;
  g.as('bla', { t: 'buy', on: true });
  g.as('bla', { t: 'lock' });
  assert.equal(s.step, 'reveal');
  assert.deepEqual([s.result.bla.right, s.result.bla.bought, s.tokens.bla], [true, true, 0]);
});

test('en i taget: tiden går ut i båda stegen, och en låt utan plats står öppen för stöld', () => {
  const g = tur(2, { rod: ['Waterloo'], bla: ['Waterloo'] }, 'Joyride');
  const s = g.room.latlinjen;
  g.clock.add(LISTEN_MS);
  assert.equal(tick(g.room, g.clock.now), true);
  assert.equal(s.step, 'steal');
  assert.equal(s.picks.rod.slot, null);
  assert.equal(g.as('bla', { t: 'steal', slot: 1 }), null);
  assert.equal(s.step, 'reveal');
  assert.equal(s.result.bla.stole, true);
  g.admin({ t: 'next' });
  g.as('bla', { t: 'place', slot: 0 });
  g.as('bla', { t: 'lock' });
  assert.equal(s.step, 'steal');
  g.clock.add(STEAL_MS);
  assert.equal(tick(g.room, g.clock.now), true);
  assert.equal(s.step, 'reveal');
});

test('en i taget: först till målet vinner, och den som snodde flest får en utmärkelse', () => {
  const g = tur(2, { rod: ['Waterloo', 'Joyride', 'Umbrella', 'Wannabe', 'Flowers', 'Respect', 'Sommartider'], bla: ['Waterloo'] }, 'Rock Around the Clock');
  const s = g.room.latlinjen;
  assert.equal(s.target, 8);
  g.as('rod', { t: 'place', slot: 3 });
  g.as('rod', { t: 'lock' });
  g.as('bla', { t: 'steal', slot: 0 });
  assert.equal(s.result.bla.stole, true);
  assert.equal(s.over, false);
  g.admin({ t: 'next' });
  // Blå står i tur och lägger fel. Röd snor låten och når målet.
  const song = s.song;
  g.as('bla', { t: 'place', slot: insertAt(s.lines.bla, song) === 0 ? 2 : 0 });
  g.as('bla', { t: 'lock' });
  g.as('rod', { t: 'steal', slot: insertAt(s.lines.bla, song) });
  assert.equal(s.result.rod.stole, true);
  assert.equal(s.over, true);
  g.admin({ t: 'next' });
  assert.equal(s.step, 'end');
  const v = viewFor(g.room, null, 'stage').latlinjen;
  assert.equal(v.standings[0].team, 'rod');
  assert.deepEqual(Object.values(v.awards).map((a) => a.kind).sort(), ['tjuv', 'tjuv']);
});

// Två lag: röd börjar. Linjerna är så långa som testet säger, och varje tur slutar rätt eller fel.
function duell(rod, bla) {
  const g = tur(2, {});
  const s = g.room.latlinjen;
  const years = [...LATAR.keys()].sort((a, b) => LATAR[a].year - LATAR[b].year);
  s.lines.rod = years.slice(0, rod);
  s.lines.bla = years.slice(0, bla);
  s.deck = s.deck.filter((i) => LATAR[i].year > 1990);
  g.admin({ t: 'skip' });
  const turn = (right) => {
    const team = s.spot;
    g.as(team, { t: 'place', slot: right ? insertAt(s.lines[team], s.song) : 0 });
    g.as(team, { t: 'lock' });
    g.as(team === 'rod' ? 'bla' : 'rod', { t: 'pass' });
    assert.equal(s.step, 'reveal');
  };
  return { g, s, turn };
}

test('fortsätt eller lås: olåsta låtar försvinner vid fel svar, och det låsta är säkert', () => {
  const { g, s, turn } = duell(1, 1);
  const stage = () => V.stage(viewFor(g.room, null, 'stage'), g.clock.now);
  const mobil = (id) => V.player(viewFor(g.room, `tok-${id}`, 'player'), g.clock.now);
  turn(true);
  assert.equal(s.choice, 'pick');
  assert.match(stage(), /1 olåst\. Fortsätta eller låsa\?/);
  assert.doesNotMatch(stage(), /data-stage="lok"/, 'storbilden kan inte välja åt laget');
  g.clock.add(NEXT_AFTER_MS);
  assert.equal(g.admin({ t: 'lok' }), 'laget väljer först');
  assert.match(mobil('rod'), /data-do="more".*data-do="bank"/s);
  assert.doesNotMatch(mobil('bla'), /data-do="more"/);
  assert.equal(g.as('bla', { t: 'bank' }), 'bara laget i tur väljer');
  assert.equal(g.as('aud', { t: 'more' }), 'bara laget i tur väljer');
  // Två rätt till: laget står på tre, och låser.
  assert.equal(g.as('rod', { t: 'more' }), null);
  assert.equal(g.as('rod', { t: 'more' }), 'det finns inget att välja nu');
  assert.equal(s.spot, 'rod');
  assert.equal(s.loose.length, 1);
  turn(true);
  assert.match(mobil('rod'), /Lås 2 låtar/);
  assert.equal(g.as('rod', { t: 'bank' }), null);
  assert.deepEqual([s.spot, s.lines.rod.length, s.loose.length], ['bla', 3, 0]);
  // Blå tar två och får sedan fel: båda försvinner, startlåten är kvar.
  turn(true);
  g.as('bla', { t: 'more' });
  turn(true);
  g.as('bla', { t: 'more' });
  assert.equal(s.lines.bla.length, 3);
  turn(false);
  assert.equal(s.result.bla.lost, 2);
  assert.match(stage(), /2 olåsta låtar borta/);
  assert.match(mobil('bla'), /2 olåsta låtar försvann/);
  g.admin({ t: 'next' });
  assert.deepEqual([s.spot, s.lines.bla.length, s.lines.rod.length], ['rod', 1, 3]);
  // Röd tar en och får fel: tillbaka till de tre låsta. Värden går vidare åt ett lag som inte väljer, och då låses det.
  turn(true);
  g.as('rod', { t: 'more' });
  turn(false);
  g.admin({ t: 'next' });
  assert.equal(s.lines.rod.length, 3);
  turn(true);
  g.admin({ t: 'next' });
  assert.deepEqual([s.spot, s.lines.bla.length], ['rod', 2]);
});

test('fortsätt eller lås: en snodd låt är låst direkt, och ett äldre sparat spel går att spela vidare', () => {
  const { g, s, turn } = duell(2, 2);
  turn(true);
  g.as('rod', { t: 'more' });
  g.as('rod', { t: 'place', slot: 0 });
  g.as('rod', { t: 'lock' });
  g.as('bla', { t: 'steal', slot: s.lines.rod.filter((i) => LATAR[i].year <= LATAR[s.song].year).length });
  assert.equal(s.result.bla.stole, true);
  g.admin({ t: 'next' });
  assert.deepEqual([s.spot, s.lines.rod.length, s.lines.bla.length], ['bla', 2, 3]);
  for (const k of ['loose', 'choice', 'final', 'turn', 'nextTurn']) delete s[k];
  const room = normalize(JSON.parse(JSON.stringify(g.room)));
  assert.match(V.stage(viewFor(room, null, 'stage'), g.clock.now), /står i tur/);
  g.room.latlinjen = room.latlinjen;
  g.as('bla', { t: 'place', slot: 3 });
  assert.equal(g.as('bla', { t: 'lock' }), null);
  assert.equal(g.room.latlinjen.step, 'steal');
});

test('två lag: når laget som började målet får det andra laget en sista tur, om det kan komma ikapp', () => {
  const { g, s, turn } = duell(7, 7);
  turn(true);
  assert.deepEqual([s.over, s.final], [false, { chans: 'bla' }]);
  for (const html of [V.stage(viewFor(g.room, null, 'stage'), g.clock.now), V.player(viewFor(g.room, 'tok-bla', 'player'), g.clock.now)]) assert.match(html, /har en sista chans att komma ikapp/);
  g.admin({ t: 'next' });
  assert.equal(s.spot, 'bla');
  assert.match(V.stage(viewFor(g.room, null, 'stage'), g.clock.now), /sista chansen/);
  turn(false);
  assert.deepEqual([s.over, s.final], [true, null]);
  // Blå fick inte låten. Skärmarna ska ändå säga att röd vann.
  const rod = 'Lag ' + g.room.teams[0].name;
  assert.match(V.stage(viewFor(g.room, null, 'stage'), g.clock.now), new RegExp(`Ingen fick den\\. ${rod} vinner!`));
  assert.match(V.player(viewFor(g.room, 'tok-bla', 'player'), g.clock.now), new RegExp(`${rod} vinner!`));

  // Är det långt efter spelar det tills det är ikapp eller får fel. Att låsa vore att ge upp, så det går inte.
  const b = duell(7, 6);
  b.turn(true);
  b.g.admin({ t: 'next' });
  b.turn(true);
  assert.deepEqual([b.s.over, b.s.choice], [false, 'must']);
  assert.equal(b.g.as('bla', { t: 'bank' }), 'det finns inget att välja nu');
  b.g.admin({ t: 'next' });
  assert.equal(b.s.spot, 'bla');
  b.turn(false);
  assert.equal(b.s.over, true);
  b.g.admin({ t: 'next' });
  assert.deepEqual([b.s.lines.rod.length, b.s.lines.bla.length], [8, 6]);

  // Når laget som är tvåa i varvet målet är det slut direkt.
  const c = duell(6, 7);
  c.turn(true);
  assert.equal(c.s.over, false);
  c.g.admin({ t: 'next' });
  c.turn(true);
  assert.equal(c.s.over, true);
});

test('två lag: står det lika vid målet höjs det med ett, och de får lika många turer till', () => {
  const { g, s, turn } = duell(7, 7);
  turn(true);
  g.admin({ t: 'next' });
  turn(true);
  assert.deepEqual([s.over, s.final], [false, { lika: true }]);
  assert.match(V.stage(viewFor(g.room, null, 'stage'), g.clock.now), /Lika! Nu gäller det att nå 9/);
  assert.equal(s.target, 9);
  g.admin({ t: 'next' });
  assert.equal(s.spot, 'rod');
  turn(false);
  assert.deepEqual([s.over, s.final], [false, null]);
  g.admin({ t: 'next' });
  turn(true);
  assert.equal(s.over, true);
  g.admin({ t: 'next' });
  assert.equal(s.step, 'end');
  assert.equal(viewFor(g.room, null, 'stage').latlinjen.standings[0].team, 'bla');

  // Tar låtarna slut är det slut, även om det står lika.
  const d = duell(8, 7);
  d.turn(false);
  assert.deepEqual([d.s.over, d.s.final], [false, { chans: 'bla' }]);
  d.g.admin({ t: 'next' });
  d.s.deck = [];
  d.turn(true);
  assert.deepEqual([d.s.over, d.s.final], [true, null]);
});

test('en i taget: bara laget i tur gissar artisten, och lag som står utan pollett', () => {
  const g = tur(3, { rod: ['Waterloo'], bla: ['Waterloo'], gron: ['Waterloo'] }, 'Dancing Queen');
  const s = g.room.latlinjen;
  s.tokens.gron = 0;
  g.admin({ t: 'skip' }); // ny låt, så att rätten att gissa räknas om
  const right = LATAR[s.song].artist;
  assert.deepEqual(Object.fromEntries(Object.entries(s.picks).map(([id, p]) => [id, p.quiz])), { rod: true, bla: false, gron: true });
  assert.match(V.player(viewFor(g.room, 'tok-gron', 'player'), g.clock.now), /Ni har ingen pollett\. Vem är det\? Rätt ger en ny\./);
  assert.doesNotMatch(V.player(viewFor(g.room, 'tok-bla', 'player'), g.clock.now), /Vem är det/);
  assert.equal(g.as('gron', { t: 'artist', name: right }), null);
  assert.equal(g.as('rod', { t: 'artist', name: right }), null);
  g.as('rod', { t: 'place', slot: 0 });
  g.as('rod', { t: 'lock' });
  // Grön har ingen pollett och står över av sig självt. Blå väljer.
  assert.equal(s.step, 'steal');
  assert.equal(s.picks.gron.locked, true);
  assert.equal(g.as('gron', { t: 'steal', slot: 1 }), 'laget har redan valt');
  g.as('bla', { t: 'pass' });
  assert.equal(s.step, 'reveal');
  assert.deepEqual([s.tokens.rod, s.tokens.bla, s.tokens.gron], [START_TOKENS + 1, START_TOKENS, 1]);
  assert.match(V.player(viewFor(g.room, 'tok-gron', 'player'), g.clock.now), /Rätt artist: en pollett till/);
  assert.doesNotMatch(V.player(viewFor(g.room, 'tok-bla', 'player'), g.clock.now), /Rätt artist|Det var /);
});

test('en i taget: vilket lag som börjar lottas, och sedan turas lagen om i samma ordning', () => {
  const first = new Set();
  // Fröna ligger långt isär: testernas slump ger nästan samma tal för frön som ligger intill varandra.
  for (let k = 1; k <= 30; k++) {
    const g = setup(4, k * 104729);
    g.admin({ t: 'setGame', game: 'latlinjen' });
    g.admin({ t: 'setSteal', on: true });
    g.admin({ t: 'start' });
    g.admin({ t: 'next' });
    const s = g.room.latlinjen;
    const ids = g.room.teams.map((t) => t.id);
    first.add(s.spot);
    const start = ids.indexOf(s.spot);
    // Byt låt ändrar inte vems tur det är.
    g.admin({ t: 'skip' });
    assert.equal(s.spot, ids[start]);
    const order = [0, 1, 2, 3, 0, 1, 2, 3, 0, 1];
    for (let n = 1; n < order.length; n++) {
      assert.equal(viewFor(g.room, null, 'stage').latlinjen.nextSpot, ids[(start + order[n]) % 4]);
      g.admin({ t: 'next' });
      if (s.step === 'steal') g.admin({ t: 'next' });
      g.admin({ t: 'next' });
      assert.equal(s.spot, ids[(start + order[n]) % 4]);
    }
  }
  assert.equal(first.size, 4, 'alla lag får börja någon gång');
});

test('en i taget: sidorna ritas i varje steg för alla roller, och inställningen sparas', () => {
  const g = tur(4);
  const s = g.room.latlinjen;
  const all = () => {
    V.stage(viewFor(g.room, null, 'stage'), g.clock.now);
    V.admin(viewFor(g.room, null, 'admin'), g.clock.now, '');
    for (const t of g.room.teams) V.player(viewFor(g.room, `tok-${t.id}`, 'player'), g.clock.now);
    V.player(viewFor(g.room, 'tok-aud', 'player'), g.clock.now);
  };
  for (let k = 0; k < 200 && s.step !== 'end'; k++) {
    all();
    if (s.step === 'listen') { g.as(s.spot, { t: 'place', slot: k % 2 ? insertAt(s.lines[s.spot], s.song) : 0 }); all(); g.as(s.spot, { t: 'lock' }); }
    else if (s.step === 'steal') { for (const t of g.room.teams) { if (s.step === 'steal' && t.id !== s.spot && !s.picks[t.id].locked) g.as(t.id, k % 3 ? { t: 'pass' } : { t: 'steal', slot: insertAt(s.lines[s.spot], s.song) }); all(); } if (s.step === 'steal') g.admin({ t: 'next' }); }
    else g.admin({ t: 'next' });
  }
  assert.equal(s.step, 'end');
  all();
  const old = JSON.parse(JSON.stringify(g.room));
  delete old.settings.steal;
  assert.equal(normalize(old).settings.steal, false);
});

test('ett spel som sparades före stölden fanns går att spela klart', () => {
  const g = latlinjen(3);
  g.admin({ t: 'next' });
  const s = g.room.latlinjen;
  // Så såg läget ut i room.json innan fälten fanns.
  for (const k of ['steal', 'spot', 'offset', 'stealAt']) delete s[k];
  const room = normalize(JSON.parse(JSON.stringify(g.room)));
  const v = viewFor(room, null, 'stage').latlinjen;
  assert.deepEqual([v.steal, v.spot, v.nextSpot], [false, null, null]);
  V.stage(viewFor(room, null, 'stage'), g.clock.now);
  V.player(viewFor(room, 'tok-rod', 'player'), g.clock.now);
  g.room.latlinjen = room.latlinjen;
  for (const t of g.room.teams) { assert.equal(g.as(t.id, { t: 'place', slot: 0 }), null); assert.equal(g.as(t.id, { t: 'lock' }), null); }
  assert.equal(g.room.latlinjen.step, 'reveal');
  assert.equal(g.as('rod', { t: 'steal', slot: 0 }), 'det är inte dags att utmana');
  assert.equal(g.admin({ t: 'next' }), null);
  assert.equal(g.room.latlinjen.step, 'listen');
  assert.equal(g.room.latlinjen.spot, null);
});

// ---- familjens foton ----

const PLATSER = ['Arnö', 'Åmål', 'Säffle', 'Rovinj', 'Göteborg'];
const fotokort = (n = 20) => Array.from({ length: n }, (_, k) => ({ f: `foto${String(k).padStart(4, '0')}`, y: 2016 + (k % 11), plats: k % 7 === 6 ? null : PLATSER[k % PLATSER.length] }));
function fotolinjen(teams = 3, settings = [], n = 20) {
  const g = setup(teams, 8);
  g.admin({ t: 'setGame', game: 'latlinjen' });
  g.admin({ t: 'setSteal', on: false });
  g.room.fotokort = fotokort(n);
  assert.equal(g.admin({ t: 'setKort', kort: 'foton' }), null);
  for (const m of settings) assert.equal(g.admin(m), null);
  assert.equal(g.admin({ t: 'start' }), null);
  return g;
}

test('foton: utan tillräckligt många foton på servern går spelet inte att starta', () => {
  const g = setup(3, 8);
  g.admin({ t: 'setGame', game: 'latlinjen' });
  assert.equal(g.admin({ t: 'setKort', kort: 'foton' }), null);
  assert.match(g.admin({ t: 'start' }), /0 foton.*minst 12/);
  g.room.fotokort = fotokort(11);
  assert.match(g.admin({ t: 'start' }), /11 foton/);
  assert.equal(g.admin({ t: 'setKort', kort: 'bilder' }), 'välj låtar eller foton');
  assert.equal(g.as('rod', { t: 'setKort', kort: 'latar' }), 'bara värden får göra det');
  // Foton med fel filnamn eller år räknas inte.
  g.room.fotokort = [...fotokort(11), { f: '../hemlig', y: 2020 }, { f: 'giltig0000', y: 'i fjol' }];
  assert.match(g.admin({ t: 'start' }), /11 foton/);
});

test('foton: bilden visas utan år tills svaret, och frågan gäller var den togs', () => {
  const g = fotolinjen();
  const s = g.room.latlinjen;
  assert.equal(s.music, false);
  g.admin({ t: 'next' });
  assert.equal(s.step, 'listen');
  const kort = s.cards[s.song];
  for (const who of ['tok-rod', 'tok-aud', null]) {
    const v = viewFor(g.room, who, who ? 'player' : 'stage').latlinjen;
    assert.equal(v.photo, kort.file);
    assert.equal(v.song, null, 'året är hemligt medan lagen placerar');
    assert.equal(v.right, null);
    assert.doesNotMatch(JSON.stringify(v), new RegExp(`"year":${kort.year}[^0-9][^}]*"file":"${kort.file}"`));
  }
  // Frågan: fyra platser med den rätta, eller ingen fråga om fotot saknar plats.
  if (kort.artist) {
    assert.equal(s.options.length, 4);
    assert.ok(s.options.includes(kort.artist));
    assert.equal(new Set(s.options).size, 4);
  } else assert.deepEqual(s.options, []);
  assert.equal(g.as('rod', { t: 'artist', name: 'Atlantis' }), 'okänd plats');
  // Rätt år ger fotot i linjen, och svaret visar året och platsen.
  for (const t of g.room.teams) {
    assert.equal(g.as(t.id, { t: 'place', slot: insertAt(s.lines[t.id], s.song, s.cards) }), null);
    if (kort.artist) g.as(t.id, { t: 'artist', name: kort.artist });
    assert.equal(g.as(t.id, { t: 'lock' }), null);
  }
  assert.equal(s.step, 'reveal');
  const open = viewFor(g.room, 'tok-rod', 'player').latlinjen;
  assert.equal(open.song.year, kort.year);
  assert.equal(open.right, kort.artist);
  assert.equal(s.result.rod.right, true);
  if (kort.artist) assert.equal(s.result.rod.token, true);
  g.admin({ t: 'next' });
  assert.equal(s.lines.rod.length, 2);
  // Linjen är sorterad efter året.
  const years = s.lines.rod.map((i) => s.cards[i].year);
  assert.deepEqual(years, [...years].sort((a, b) => a - b));
});

test('foton: en i taget visar fotot på varje mobil, också hos laget i tur och hos lagen som får utmana', () => {
  const g = fotolinjen(3, [{ t: 'setSteal', on: true }]);
  const s = g.room.latlinjen;
  g.admin({ t: 'next' });
  const bild = `/fotolinjen/${s.cards[s.song].file}.jpg`;
  const alla = [...g.room.teams.map((t) => `tok-${t.id}`), 'tok-aud'];
  const syns = (steg) => {
    assert.equal(s.step, steg);
    for (const who of alla) assert.equal(V.player(viewFor(g.room, who, 'player'), g.clock.now).split(bild).length, 2, `${who} ser fotot en gång i ${steg}`);
  };
  syns('listen');
  g.as(s.spot, { t: 'place', slot: 0 });
  g.as(s.spot, { t: 'lock' });
  syns('steal');
});

test('foton: servern lämnar bara ut fotot som spelas och foton som ligger i en linje', () => {
  const g = fotolinjen();
  const s = g.room.latlinjen;
  const files = s.cards.map((c) => c.file);
  const first = s.cards[s.lines.rod[0]].file;
  assert.equal(fotoAllowed(g.room, first), true, 'startfotot ligger i alla linjer');
  g.admin({ t: 'next' });
  const nu = s.cards[s.song].file;
  assert.equal(fotoAllowed(g.room, nu), true);
  const kommande = s.deck.map((i) => s.cards[i].file);
  for (const f of kommande) assert.equal(fotoAllowed(g.room, f), false, f);
  assert.equal(fotoAllowed(g.room, 'finnsinte00'), false);
  assert.ok(files.includes(nu));
  g.admin({ t: 'endGame' });
  assert.equal(fotoAllowed(g.room, first), false, 'efter spelet lämnas inget ut');
});

test('foton: spelet går från början till slutet med stöld, och utmärkelserna talar om foton', () => {
  const g = fotolinjen(3, [{ t: 'setSteal', on: true }, { t: 'setMal', n: 6 }], 40);
  const s = g.room.latlinjen;
  for (let k = 0; k < 200 && s.step !== 'end'; k++) {
    if (s.step === 'listen') { g.as(s.spot, { t: 'place', slot: k % 2 ? insertAt(s.lines[s.spot], s.song, s.cards) : 0 }); g.as(s.spot, { t: 'lock' }); }
    else if (s.step === 'steal') { for (const t of g.room.teams) if (s.step === 'steal' && t.id !== s.spot && !s.picks[t.id].locked) g.as(t.id, { t: 'steal', slot: insertAt(s.lines[s.spot], s.song, s.cards) }); if (s.step === 'steal') g.admin({ t: 'next' }); }
    else g.admin({ t: 'next' });
  }
  assert.equal(s.step, 'end');
  const v = viewFor(g.room, null, 'stage').latlinjen;
  assert.ok(Object.values(v.awards).every((a) => !/låt|artist|lyssnar/i.test(a.text)), JSON.stringify(v.awards));
});

test('foton: sidorna talar om bilder i stället för låtar, och visar fotot', () => {
  const g = fotolinjen();
  g.admin({ t: 'next' });
  const s = g.room.latlinjen;
  const file = s.cards[s.song].file;
  const stage = V.stage(viewFor(g.room, null, 'stage'), g.clock.now);
  const phone = V.player(viewFor(g.room, 'tok-rod', 'player'), g.clock.now);
  const host = V.admin(viewFor(g.room, null, 'admin'), g.clock.now, false);
  // data-do="artist" är meddelandets namn i protokollet och syns inte.
  for (const html of [stage, phone, host].map((h) => h.replaceAll('data-do="artist"', ''))) assert.doesNotMatch(html, /(?<![A-Za-zåäö])[Ll]åt(en|ar|arna)?(?![A-Za-zåäö])|artist/i, html.slice(0, 300));
  assert.match(stage, new RegExp(`/fotolinjen/${file}\\.jpg`));
  assert.match(phone, new RegExp(`/fotolinjen/${file}\\.jpg`));
  assert.match(stage, /Vilket år togs den\?/);
  // Ett lagnamn som råkar innehålla ordet i ett längre ord får vara i fred.
  assert.equal(V.ord('Låtsaslaget fick låten', true), 'Låtsaslaget fick bilden');
  assert.equal(V.ord('Låten', false), 'Låten');
});

test('foton: lobbyn visar valet och hur många foton servern har, inte vilka', () => {
  const g = setup(3, 8);
  g.admin({ t: 'setGame', game: 'latlinjen' });
  g.room.fotokort = fotokort(20);
  const host = viewFor(g.room, null, 'admin');
  assert.equal(host.fotokort, 20);
  assert.equal(viewFor(g.room, 'tok-rod', 'player').fotokort, undefined);
  assert.doesNotMatch(JSON.stringify(viewFor(g.room, 'tok-rod', 'player')), /foto0000/);
  assert.match(V.lobby(host), /Familjens foton/);
  g.admin({ t: 'setKort', kort: 'foton' });
  const html = V.lobby(viewFor(g.room, null, 'admin'));
  assert.match(html, /20 foton ur familjens album/);
  assert.doesNotMatch(html, /Högtalare/);
  // Ett sparat läge utan inställningen, eller med ett okänt värde, blir låtar.
  g.room.settings.kort = 'okänt';
  normalize(g.room);
  assert.equal(g.room.settings.kort, 'latar');
});

test('låtboken: ingen låt kommer tillbaka förrän alla andra har spelats, startlåtarna inräknade', () => {
  const g = setup(2, 5);
  g.admin({ t: 'setGame', game: 'latlinjen' });
  g.admin({ t: 'setLage', lage: 'vuxen' });
  const seen = [];
  let games = 0;
  while (seen.length < LATAR.length + 60) {
    assert.equal(g.admin({ t: 'start' }), null);
    games += 1;
    const s = g.room.latlinjen;
    seen.push(...Object.values(s.lines).flat());
    g.admin({ t: 'next' });
    seen.push(s.song);
    for (let k = 0; k < 24; k++) { assert.equal(g.admin({ t: 'skip' }), null); seen.push(s.song); }
    g.admin({ t: 'endGame' });
  }
  assert.ok(games > 5);
  // Startlåtarna tas från 1975 till 1995, så de årens låtar tar slut lite före de andra.
  const gaps = seen.map((i, n) => { const last = seen.lastIndexOf(i, n - 1); return n > 0 && last >= 0 ? n - last : Infinity; });
  assert.ok(Math.min(...gaps) >= LATAR.length - 30, `kortaste avståndet var ${Math.min(...gaps)} låtar`);
  assert.equal(new Set(seen.slice(0, LATAR.length - 30)).size, LATAR.length - 30);
});

test('låtboken finns bara på servern, och följer med när kvällen nollställs', () => {
  const g = latlinjen(2);
  g.admin({ t: 'next' });
  const now = `${LATAR[g.room.latlinjen.song].artist}|${LATAR[g.room.latlinjen.song].title}`;
  assert.equal(g.room.heard.at(-1), now);
  for (const kind of ['stage', 'player', 'admin']) assert.equal('heard' in viewFor(g.room, null, kind), false);
  g.admin({ t: 'reset' });
  assert.equal(g.room.heard.at(-1), now);
  // En trasig bok stoppar inte spelet.
  for (const bad of [undefined, 'x', { a: 1 }, [1, null]]) {
    g.room.heard = bad;
    assert.equal(g.admin({ t: 'start' }), null);
    g.admin({ t: 'endGame' });
  }
});

test('fotona minns spelet på samma sätt', () => {
  const cards = Array.from({ length: 30 }, (_, i) => ({ file: `foto${i}`, year: 1990 + i, artist: null, title: 'Foto' }));
  const heard = cards.slice(0, 20).map((c) => `foto|${c.file}`);
  const { starts, deck } = buildPhotoDeck(cards, seeded(4), 1, heard);
  const order = deck.filter((i) => !starts.includes(i));
  assert.ok(order.slice(0, 9).every((i) => i >= 20), 'de nya fotona först');
  assert.deepEqual(order.filter((i) => i < 20), [...order.filter((i) => i < 20)].sort((a, b) => a - b), 'sedan de äldsta');
});

test('fel alternativ till artisten är aldrig någon som är med på låten', () => {
  const i = LATAR.findIndex((s) => s.artist === 'Elton John & Dua Lipa');
  for (let k = 0; k < 300; k++) {
    const o = artistOptions(i, seeded(k + 1));
    assert.equal(o.length, 4);
    assert.ok(!o.includes('Elton John') && !o.includes('Dua Lipa'), o.join(', '));
  }
});

// ---- tempo ----

function medTempo(tempo, steal = true) {
  const g = setup(2, 8);
  g.admin({ t: 'setGame', game: 'latlinjen' });
  g.admin({ t: 'setSteal', on: steal });
  assert.equal(g.admin({ t: 'setTempo', tempo }), null);
  assert.equal(g.admin({ t: 'start' }), null);
  const s = g.room.latlinjen;
  s.offset = 0;
  g.admin({ t: 'next' });
  const left = () => (s.endsAt == null ? null : s.endsAt - g.clock.now);
  const right = () => {
    g.as(s.spot, { t: 'place', slot: insertAt(s.lines[s.spot], s.song) });
    g.as(s.spot, { t: 'lock' });
    if (s.step === 'steal') g.as(s.spot === 'rod' ? 'bla' : 'rod', { t: 'pass' });
  };
  return { g, s, left, right };
}

test('tempo: i Hets krymper tiden för varje låt i rad och börjar om när turen går vidare', () => {
  const { g, s, left, right } = medTempo('hets');
  for (const want of [30_000, 25_000, 20_000, 15_000, 15_000]) {
    assert.equal(left(), want);
    right();
    assert.equal(s.choice, 'pick');
    assert.equal(left(), CARDS_MS + TEMPO.hets.choose);
    if (want === 30_000) {
      const mobil = V.player(viewFor(g.room, 'tok-rod', 'player'), g.clock.now);
      assert.match(mobil, /Fortsätt, nu på 25\u00a0s/);
      assert.match(mobil, /Väljer ni inte i tid låses låten/);
      assert.match(V.stage(viewFor(g.room, null, 'stage'), g.clock.now), /ll-fast.*data-ends/s);
    }
    g.as('rod', { t: 'more' });
  }
  right();
  g.as('rod', { t: 'bank' });
  assert.deepEqual([s.spot, left()], ['bla', 30_000]);
});

test('tempo: väljer laget inte i tid låses låtarna och turen går vidare', () => {
  for (const tempo of ['snabb', 'hets']) {
    const { g, s, right } = medTempo(tempo);
    right();
    g.clock.add(CARDS_MS + TEMPO[tempo].choose - 1);
    assert.equal(tick(g.room, g.clock.now), false);
    g.clock.add(1);
    assert.equal(tick(g.room, g.clock.now), true);
    assert.deepEqual([s.spot, s.step, s.lines.rod.length, s.loose.length], ['bla', 'listen', 2, 0]);
  }
});

test('tempo: Lugnt är som förut, utan klocka på valet, också för ett spel som sparades utan tempo', () => {
  const { g, s, left, right } = medTempo('lugn');
  assert.equal(left(), LISTEN_MS);
  delete s.tempo;
  right();
  assert.equal(left(), null);
  g.clock.add(3_600_000);
  assert.equal(tick(g.room, g.clock.now), false);
  assert.equal(s.choice, 'pick');
  assert.doesNotMatch(V.player(viewFor(g.room, 'tok-rod', 'player'), g.clock.now), /ll-fast|Väljer ni inte i tid/);
  g.as('rod', { t: 'more' });
  assert.equal(left(), LISTEN_MS);
  const old = JSON.parse(JSON.stringify(g.room));
  delete old.settings.tempo;
  assert.equal(normalize(old).settings.tempo, 'lugn');
});

test('tempo: tar tiden slut utan placering är det fel, och det olåsta försvinner', () => {
  const { g, s, right } = medTempo('hets');
  right();
  g.as('rod', { t: 'more' });
  g.clock.add(25_000);
  tick(g.room, g.clock.now);
  if (s.step === 'steal') g.as('bla', { t: 'pass' });
  assert.equal(s.result.rod.lost, 1);
  assert.equal(s.endsAt, null);
});

test('tempo: hörs låten inte får laget hela tiden från början, men bara en gång', () => {
  const { g, s, left } = medTempo('hets');
  s.music = true;
  s.textOnly = false;
  g.clock.add(12_000);
  g.admin({ t: 'ljud', ok: false });
  assert.equal(left(), 30_000);
  g.clock.add(5_000);
  g.admin({ t: 'ljud', ok: false });
  assert.equal(left(), 25_000);
});

test('tempo: alla samtidigt får 60, 30 eller 20 sekunder, och bara värden väljer i lobbyn', () => {
  for (const [tempo, want] of [['lugn', 60_000], ['snabb', 30_000], ['hets', 20_000]]) assert.equal(medTempo(tempo, false).left(), want);
  const g = setup(2, 8);
  g.admin({ t: 'setGame', game: 'latlinjen' });
  assert.equal(g.as('rod', { t: 'setTempo', tempo: 'hets' }), 'bara värden får göra det');
  assert.equal(g.admin({ t: 'setTempo', tempo: '__proto__' }), 'välj lugnt, snabbt eller hets');
  g.admin({ t: 'setTempo', tempo: 'hets' });
  assert.match(V.lobby(viewFor(g.room, null, 'admin')), /class="btn ghost on" data-do="setTempo" data-tempo="hets"/);
  assert.deepEqual(V.action({ do: 'setTempo', tempo: 'snabb' }), { t: 'setTempo', tempo: 'snabb' });
  g.admin({ t: 'start' });
  assert.equal(g.admin({ t: 'setTempo', tempo: 'lugn' }), 'inställningen kan bara ändras i lobbyn');
});
