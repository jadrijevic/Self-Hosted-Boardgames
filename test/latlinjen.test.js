// Låtlinjen: lagen placerar samma låt i sina tidslinjer, rätt placerad låt stannar, först till målet vinner.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { addDevice, viewFor, tick, normalize } from '../server/room.js';
import { TEMPO, HOLD_MS, RUSH, SPLIT_MS, WISH_MS, WANT_MS, buildDeck, buildPhotoDeck, artistOptions, rightSlot, insertAt, fotoAllowed, LISTEN_MS, NEXT_AFTER_MS, BUY, TOKEN_MAX, MAX_SONGS, STEAL_MS, START_TOKENS, effect, LAST_LEAST_MS, awards, ears, pictureOptions, takesTurns } from '../games/latlinjen/game.js';
import { LATAR, LIKA, PASSAR_ALLT } from '../games/latlinjen/latar.js';
import * as V from '../public/latlinjen.js';
import { CHOICE_MS } from '../public/latlinjen-tider.js';
import { CUES, MOODS } from '../server/hemma.js';
import { GONE_MS, LAST_MS } from '../games/kit.js';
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
    // Med högtalare är frågan en bild, och då är bara låtarna som har en med.
    const bilder = buildDeck('barn', rng, 6, [], true);
    assert.equal(bilder.starts.length, 6);
    assert.ok([...bilder.starts, ...bilder.deck].every((i) => LATAR[i].bild));
    assert.equal(bilder.deck.length, MAX_SONGS);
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
  fix(g, { rod: ['Waterloo', 'Joyride'], bla: ['Waterloo', 'Joyride'], gron: ['Waterloo', 'Joyride'] }, 'Fernando');
  const s = g.room.latlinjen;
  s.music = true; // som med en högtalare
  g.admin({ t: 'next' });
  assert.equal(s.step, 'listen');
  assert.equal(LATAR[s.song].title, 'Fernando');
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
  assert.deepEqual(Object.keys(rod.picks.bla).sort(), ['at', 'guesses', 'locked', 'phones', 'quiz'], 'bara hur många som har gissat');
  assert.equal(viewFor(g.room, null, 'stage').latlinjen.song, null);
  assert.equal(viewFor(g.room, null, 'admin').latlinjen.secret.title, 'Fernando');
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
  assert.match(html, /Lag Röd vinner!/);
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
  const esc = (t) => t.replace(/&/g, '&amp;').replace(/'/g, '&#39;');
  const [stage, admin, phone, aud] = all();
  for (const html of [stage, phone, aud]) assert.ok(!html.includes(esc(LATAR[s.song].title)), 'låten syns medan lagen lyssnar');
  assert.ok(admin.includes(`${esc(LATAR[s.song].title)} · ${esc(LATAR[s.song].artist)}`), 'värden kan se låten');
  assert.match(phone, /Före|Efter/);
  for (const t of g.room.teams) { g.as(t.id, { t: 'place', slot: 0 }); g.as(t.id, { t: 'lock' }); }
  const [stage2, , phone2] = all();
  const year = String(LATAR[s.song].year);
  assert.ok(stage2.includes(`<b>${year}</b>`) || stage2.includes(`’${year.slice(2)}`) || stage2.includes(`<b>${year.slice(2)}</b>`), 'året står på skivomslaget');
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
  const g = tur(3, { rod: ['Waterloo', 'Joyride'], bla: ['Waterloo'], gron: ['Waterloo'] }, 'Fernando');
  const s = g.room.latlinjen;
  assert.equal(s.spot, 'rod');
  assert.deepEqual(s.tokens, { rod: START_TOKENS, bla: START_TOKENS, gron: START_TOKENS });
  assert.equal(g.as('bla', { t: 'lock' }), 'det är inte er tur');
  assert.equal(g.as('bla', { t: 'buy', on: true }), 'det är inte er tur');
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
  assert.match(own, /lm-lucka ledar min" data-k="g:2"/);
  assert.match(own, /Lås<\/b><small>efter 1991/);
  // Lagen som väntar har samma luckor att gissa på i smyg, men inget lås.
  const waiting = V.player(viewFor(g.room, 'tok-bla', 'player'), g.clock.now);
  assert.equal((waiting.match(/data-do="place"/g) ?? []).length, 3);
  assert.doesNotMatch(waiting, /data-do="(steal|lock)"/);
  assert.match(waiting, /data-do="rush"/);
  g.as('rod', { t: 'lock' });
  assert.equal(s.step, 'steal');
  assert.equal(s.endsAt, g.clock.now + STEAL_MS);
  // De andra lagen kan välja varje ledig plats, inte platsen där låten ligger, och sedan sno eller stå över.
  const rival = V.player(viewFor(g.room, 'tok-bla', 'player'), g.clock.now);
  assert.deepEqual([...rival.matchAll(/data-do="place" data-slot="(\d)"/g)].map((m) => m[1]), ['0', '1']);
  assert.match(rival, /data-do="steal" disabled/, 'först en plats, sedan polletten');
  assert.match(rival, /data-do="pass"/);
  assert.doesNotMatch(V.player(viewFor(g.room, 'tok-rod', 'player'), g.clock.now), /data-do="(steal|pass|place)"/);
  assert.doesNotMatch(V.player(viewFor(g.room, 'tok-aud', 'player'), g.clock.now), /data-do=/);
  // Storbilden säger vad som gäller och visar linjen hos laget i tur.
  const stage = V.stage(viewFor(g.room, null, 'stage'), g.clock.now);
  assert.match(stage, /Har de rätt\?/);
  assert.match(stage, /Fel plats\? Lägg en pollett på rätt, och låten är er\./);
  assert.match(stage, /ll-okand/);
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
  assert.match(stage(), /Rösta i mobilen.*En till.*Lås 1/s);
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
  assert.match(mobil('rod'), /<b>Lås 2<\/b><small>säkra för alltid/);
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
  assert.match(stage(), /2 olåsta låtar är borta\./);
  assert.match(mobil('bla'), /2 olåsta är borta\./);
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

test('fortsätt eller lås: en snodd låt är låst direkt', () => {
  const { g, s, turn } = duell(2, 2);
  turn(true);
  g.as('rod', { t: 'more' });
  g.as('rod', { t: 'place', slot: 0 });
  g.as('rod', { t: 'lock' });
  g.as('bla', { t: 'steal', slot: s.lines.rod.filter((i) => LATAR[i].year <= LATAR[s.song].year).length });
  assert.equal(s.result.bla.stole, true);
  g.admin({ t: 'next' });
  assert.deepEqual([s.spot, s.lines.rod.length, s.lines.bla.length, s.loose.length], ['bla', 2, 3, 0]);
});

test('två lag: når laget som började målet får det andra laget en sista tur, om det kan komma ikapp', () => {
  const { g, s, turn } = duell(7, 7);
  turn(true);
  assert.deepEqual([s.over, s.final], [false, { chans: 'bla' }]);
  for (const html of [V.stage(viewFor(g.room, null, 'stage'), g.clock.now), V.player(viewFor(g.room, 'tok-bla', 'player'), g.clock.now)]) assert.match(html, /får en sista chans/);
  g.admin({ t: 'next' });
  assert.equal(s.spot, 'bla');
  assert.match(V.stage(viewFor(g.room, null, 'stage'), g.clock.now), /Sista chansen för Lag Blå/);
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
  s.music = true; // som med en högtalare
  s.textOnly = false;
  s.options = artistOptions(s.song, g.rng);
  assert.match(V.player(viewFor(g.room, 'tok-gron', 'player'), g.clock.now), /Vem är det\? <small>Rätt ger en ny pollett/);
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
  // En sparad kväll från tiden då inställningen hette steal: den som hade valt alla samtidigt har det kvar.
  for (const [steal, turns] of [[true, null], [false, false], [undefined, null]]) {
    const old = JSON.parse(JSON.stringify(g.room));
    delete old.settings.turns;
    old.settings.steal = steal;
    assert.deepEqual([normalize(old).settings.turns, 'steal' in old.settings], [turns, false]);
  }
});

test('ett spel som sparades före omröstningarna läggs ner, och kvällen är kvar', () => {
  const g = latlinjen(3);
  g.admin({ t: 'next' });
  g.room.people = [{ id: 'p1', name: 'Signe', fig: 1, team: 'rod', dev: 'dev-rod' }];
  const heard = [...g.room.heard];
  // Ett pågående spel av den nya sorten går att spela vidare efter en omstart.
  const same = normalize(JSON.parse(JSON.stringify(g.room)));
  assert.equal(same.latlinjen.step, 'listen');
  V.stage(viewFor(same, null, 'stage'), g.clock.now);
  // Ett äldre saknar rösterna. Då är sällskapet i lobbyn igen, med lagen, personerna och låtboken kvar.
  const old = JSON.parse(JSON.stringify(g.room));
  delete old.latlinjen.v;
  const room = normalize(old);
  assert.deepEqual([room.phase, room.latlinjen ?? null], ['lobby', null]);
  assert.deepEqual([room.teams.length, room.people.length, room.heard], [3, 1, heard]);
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
  assert.match(stage, /Var hamnar den\?/);
  assert.match(phone, /Var togs den\?/);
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
    assert.equal(left(), CHOICE_MS + TEMPO.hets.choose, 'klockan går från att knapparna syns');
    if (want === 30_000) {
      const mobil = V.player(viewFor(g.room, 'tok-rod', 'player'), g.clock.now);
      assert.match(mobil, /En till<\/b><small>på 25 sekunder/);
      assert.match(mobil, /ring ll-liten.*data-ends/s);
      assert.match(V.stage(viewFor(g.room, null, 'stage'), g.clock.now), /ring ll-liten.*data-ends/s);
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
    g.clock.add(CHOICE_MS + TEMPO[tempo].choose - 1);
    assert.equal(tick(g.room, g.clock.now), false);
    g.clock.add(1);
    assert.equal(tick(g.room, g.clock.now), true);
    assert.deepEqual([s.spot, s.step, s.lines.rod.length, s.loose.length], ['bla', 'listen', 2, 0]);
  }
});

test('tempo: i Lugnt har laget trettio sekunder på sig att välja', () => {
  const { g, s, left, right } = medTempo('lugn');
  assert.equal(left(), LISTEN_MS);
  right();
  assert.equal(left(), CHOICE_MS + 30_000);
  g.clock.add(CHOICE_MS + 29_999);
  assert.equal(tick(g.room, g.clock.now), false);
  assert.equal(s.choice, 'pick');
  g.as('rod', { t: 'more' });
  assert.equal(left(), LISTEN_MS);
  right();
  g.clock.add(CHOICE_MS + 30_000);
  assert.equal(tick(g.room, g.clock.now), true);
  assert.deepEqual([s.spot, s.step, s.lines.rod.length], ['bla', 'listen', 3], 'båda låtarna låstes');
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

// ---- flera mobiler i laget ----

// Fler mobiler i lagen, och de som håller i dem. En mobil utan namn har också en röst.
function mobiler(g, list) {
  g.room.people ??= [];
  for (const [who, team, name] of list) {
    if (!g.room.devices[`tok-${who}`]) addDevice(g.room, `tok-${who}`, `dev-${who}`);
    if (team === 'publik') g.as(who, { t: 'choose', role: 'audience' });
    else g.as(who, { t: 'choose', role: 'team', team });
    if (name) g.room.people.push({ id: `p-${name}`, name, fig: g.room.people.length, team, dev: `dev-${who}` });
  }
}
// En tur med två lag och tre mobiler i varje. Röd lägger Dancing Queen (1976) mellan 1974 och 1991.
function kvall(lines = { rod: ['Waterloo', 'Joyride'], bla: ['Waterloo'] }, next = 'Dancing Queen', settings = []) {
  const g = setup(2, 8);
  mobiler(g, [['rod', 'rod', 'Signe'], ['rod2', 'rod', 'Viggo'], ['rod3', 'rod', 'Farmor Inger'], ['bla', 'bla', 'Tage'], ['bla2', 'bla', 'Astrid'], ['bla3', 'bla', null], ['aud2', 'publik', null]]);
  g.admin({ t: 'setGame', game: 'latlinjen' });
  g.admin({ t: 'setSteal', on: true });
  for (const m of settings) assert.equal(g.admin(m), null);
  assert.equal(g.admin({ t: 'start' }), null);
  fix(g, lines, next);
  const s = g.room.latlinjen;
  s.music = true;
  s.offset = 0;
  g.admin({ t: 'next' });
  const see = (who) => viewFor(g.room, who && `tok-${who}`, who ? 'player' : 'stage').latlinjen;
  const tack = (ms) => { g.clock.add(ms); return tick(g.room, g.clock.now, g.rng); };
  return { g, s, see, tack };
}
const ids = (list) => list.flatMap((b) => b.ids);

test('rösterna: det flest i laget tror på gäller, lika ger den senaste, och ansiktena syns vid platsen', () => {
  const { g, s, see } = kvall(undefined, 'Fernando');
  g.as('rod', { t: 'place', slot: 0 });
  assert.equal(s.picks.rod.slot, 0);
  g.clock.add(1000);
  g.as('rod2', { t: 'place', slot: 1 });
  assert.equal(s.picks.rod.slot, 1, 'en röst var: den senaste leder');
  g.clock.add(1000);
  g.as('rod3', { t: 'place', slot: 1 });
  g.clock.add(1000);
  g.as('rod', { t: 'place', slot: 2 });
  assert.equal(s.picks.rod.slot, 1, 'två mot en');
  // Alla ser vem som tror vad, också på bordet och hos det andra laget: korten ligger öppet.
  for (const v of [see('rod'), see('bla'), see(null)]) {
    const votes = Object.fromEntries(v.picks.rod.votes.map((x) => [x.id, ids(x.by)]));
    assert.deepEqual(votes, { 2: ['p-Signe'], 1: ['p-Viggo', 'p-Farmor Inger'] });
  }
  const html = V.player(viewFor(g.room, 'tok-rod', 'player'), g.clock.now);
  assert.match(html, /lm-lucka ledar" data-k="g:1".*?Viggo \+1/s);
  assert.match(html, /lm-lucka min" data-k="g:2".*?Signe/s);
  assert.match(html, /Lås ändå<\/b><small>2 av 3 tror mellan 1974 och 1991/);
  // Artisten röstar laget också om.
  const other = s.options.find((o) => o !== 'ABBA');
  g.as('rod', { t: 'artist', name: other });
  g.as('rod2', { t: 'artist', name: 'ABBA' });
  g.as('rod3', { t: 'artist', name: 'ABBA' });
  assert.equal(s.picks.rod.artist, 'ABBA');
});

test('lås: är alla överens låses det genast, annars har de andra tre sekunder på sig att säga vänta', () => {
  const { g, s, see, tack } = kvall();
  assert.equal(g.as('rod', { t: 'hold' }), 'ingen låser just nu');
  g.as('rod', { t: 'place', slot: 1 });
  g.as('rod2', { t: 'place', slot: 1 });
  assert.equal(g.as('rod', { t: 'lock' }), null);
  assert.equal(s.picks.rod.locked, false, 'en har inte röstat');
  assert.deepEqual([see('rod3').picks.rod.locking.by.ids, see('rod3').picks.rod.locking.until - g.clock.now], [['p-Signe'], HOLD_MS]);
  assert.match(V.player(viewFor(g.room, 'tok-rod3', 'player'), g.clock.now), /Signe låser mellan 1974 och 1991<\/p><button[^>]*data-do="hold"/);
  // Vänta! Låsningen avbryts, och laget ser vem som sa stopp.
  assert.equal(g.as('rod3', { t: 'hold' }), null);
  assert.equal(tack(HOLD_MS), false);
  assert.equal(s.step, 'listen');
  assert.match(V.player(viewFor(g.room, 'tok-rod', 'player'), g.clock.now), /Farmor Inger: Vänta!/);
  // En ny röst avbryter också.
  g.as('rod', { t: 'lock' });
  g.as('rod3', { t: 'place', slot: 2 });
  assert.equal(s.picks.rod.locking, null);
  // Säger ingen något låses det efter tre sekunder.
  g.as('rod', { t: 'lock' });
  assert.equal(tack(HOLD_MS - 1), false);
  assert.equal(tack(1), true);
  assert.deepEqual([s.step, s.picks.rod.slot, s.picks.rod.locked], ['steal', 1, true]);
  // Ett köp är heller inget som en ensam gör i smyg.
  const d = kvall();
  d.s.tokens.rod = BUY;
  d.g.as('rod', { t: 'buy', on: true });
  d.g.as('rod', { t: 'lock' });
  assert.match(V.player(viewFor(d.g.room, 'tok-rod2', 'player'), d.g.clock.now), /Signe köper låten<\/p><button[^>]*data-do="hold"/);
  // Tror alla lika går det direkt. Värden kan låsa åt laget.
  const b = kvall();
  for (const who of ['rod', 'rod2', 'rod3']) b.g.as(who, { t: 'place', slot: 1 });
  b.g.as('rod2', { t: 'lock' });
  assert.equal(b.s.step, 'steal');
  const c = kvall();
  c.g.admin({ t: 'place', team: 'rod', slot: 0 });
  c.g.admin({ t: 'lock', team: 'rod' });
  assert.equal(c.s.step, 'steal');
});

test('en mobil som har somnat håller inte upp laget', () => {
  const { g, s, tack } = kvall();
  g.room.online = ['dev-rod', 'dev-rod2', 'dev-bla', 'dev-bla2'];
  g.as('rod', { t: 'place', slot: 1 });
  g.as('rod2', { t: 'place', slot: 1 });
  g.as('rod', { t: 'lock' });
  assert.equal(s.step, 'steal', 'de två som är vakna är överens');
  // En röst väger som hälften av två. När den andra mobilen somnar är den ensamma rösten hela laget.
  g.as('bla', { t: 'pass' });
  assert.equal(tack(100), true, 'klockan kortas när laget har börjat svara');
  assert.equal(tack(100), false);
  g.room.online = ['dev-rod', 'dev-rod2', 'dev-bla'];
  assert.equal(tack(100), true);
  assert.equal(s.step, 'reveal');
  g.as('rod', { t: 'bank' });
  assert.equal(s.step, 'reveal');
  g.room.online = ['dev-rod'];
  assert.equal(tack(100), true);
  assert.deepEqual([s.step, s.spot], ['listen', 'bla']);
});

test('i smyg: lagen som väntar och publiken gissar på samma linje, och bara de själva ser var', () => {
  const { g, s, see } = kvall();
  assert.equal(g.as('bla', { t: 'place', slot: 1 }), null);
  assert.equal(g.as('bla2', { t: 'place', slot: 1 }), null);
  assert.equal(g.as('aud2', { t: 'place', slot: 2 }), null);
  assert.equal(g.as('aud2', { t: 'place', slot: 9 }), 'okänd plats i linjen');
  assert.equal(g.as('aud2', { t: 'lock' }), 'bara ett lag kan placera');
  assert.equal(see('bla').picks.bla.guess, 1);
  assert.deepEqual([see('aud2').crowd, see('aud').crowd, see(null).crowd], [{ guesses: 1, mine: 2, right: null }, { guesses: 1, mine: null, right: null }, { guesses: 1, mine: null, right: null }]);
  // På bordet och hos laget i tur syns bara hur många som har gissat.
  for (const v of [see('rod'), see(null), see('aud2')]) {
    assert.equal(v.picks.bla.guesses, 2);
    for (const k of ['votes', 'guess', 'slot', 'mine', 'wants']) assert.ok(v.picks.bla[k] == null, `${k} läcker`);
  }
  assert.equal(viewFor(g.room, null, 'admin').latlinjen.picks.bla.guess, 1, 'värden ser allt');
  assert.equal(g.as('aud', { t: 'place', slot: 1 }), null);
  // Gissningen binder inget lag: röd lägger på samma plats, och då är platsen tagen.
  for (const who of ['rod', 'rod2', 'rod3']) g.as(who, { t: 'place', slot: 1 });
  g.as('rod', { t: 'lock' });
  assert.equal(s.step, 'steal');
  assert.match(V.player(viewFor(g.room, 'tok-bla', 'player'), g.clock.now), /Ni gissade likadant som de/);
  assert.equal(g.as('bla', { t: 'steal' }), 'välj var låten ska ligga först');
  assert.equal(g.as('bla', { t: 'place', slot: 1 }), 'där ligger låten redan');
  // Svaret: var och en i publiken får veta om gissningen var rätt, på sin egen mobil.
  assert.deepEqual([see('aud').crowd.right, see('aud2').crowd.right], [null, null], 'inte förrän året har visats');
  g.admin({ t: 'next' });
  assert.deepEqual([s.step, see('aud').crowd.right, see('aud2').crowd.right, see(null).crowd.right], ['reveal', true, false, null]);
  assert.match(V.player(viewFor(g.room, 'tok-aud', 'player'), g.clock.now), /lm-dom ratt.*Du gissade rätt!/s);
  assert.match(V.player(viewFor(g.room, 'tok-aud2', 'player'), g.clock.now), /Du gissade efter 1991\./);
});

test('stölden: laget säger sno eller stå över, och står det lika vinner den som vågar', () => {
  const { g, s } = kvall();
  for (const who of ['bla', 'bla2', 'bla3']) g.as(who, { t: 'place', slot: 1 });
  for (const who of ['rod', 'rod2', 'rod3']) g.as(who, { t: 'place', slot: 2 });
  g.as('rod', { t: 'lock' });
  assert.equal(s.step, 'steal');
  // Gissningen från förut räcker: ett tryck på sno.
  assert.equal(g.as('bla', { t: 'steal' }), null);
  assert.equal(s.picks.bla.locked, false, 'en av tre');
  assert.equal(g.as('bla2', { t: 'steal' }), null);
  assert.equal(s.step, 'reveal');
  assert.deepEqual([s.result.bla.stole, s.result.bla.slot, s.tokens.bla], [true, 1, START_TOKENS - 1]);
  // Två mobiler, en vill och en vill inte.
  const b = kvall();
  b.g.room.online = ['dev-rod', 'dev-bla', 'dev-bla2'];
  b.g.as('bla', { t: 'place', slot: 1 });
  b.g.as('rod', { t: 'place', slot: 2 });
  b.g.as('rod', { t: 'lock' });
  b.g.as('bla2', { t: 'pass' });
  assert.equal(b.s.step, 'steal');
  b.g.as('bla', { t: 'steal' });
  assert.equal(b.s.result.bla.stole, true);
  // De flesta tror som laget i tur, men en tror något annat: då är det den platsen laget kan sno på, om de andra vill.
  const d = kvall();
  d.g.as('bla', { t: 'place', slot: 1 });
  for (const who of ['bla2', 'bla3']) d.g.as(who, { t: 'place', slot: 2 });
  for (const who of ['rod', 'rod2', 'rod3']) d.g.as(who, { t: 'place', slot: 2 });
  d.g.as('rod', { t: 'lock' });
  assert.equal(d.s.picks.bla.guess, 1);
  const page = V.player(viewFor(d.g.room, 'tok-bla2', 'player'), d.g.clock.now);
  assert.match(page, /tror före|tror mellan/);
  assert.doesNotMatch(page, /data-do="steal" disabled/);
  for (const who of ['bla', 'bla2']) assert.equal(d.g.as(who, { t: 'steal' }), null);
  assert.deepEqual([d.s.result.bla.stole, d.s.result.bla.slot], [true, 1]);
  // Tror alla likadant finns inget att sno förrän någon väljer en annan plats.
  const e = kvall();
  for (const who of ['bla', 'bla2', 'bla3', 'rod', 'rod2', 'rod3']) e.g.as(who, { t: 'place', slot: 2 });
  e.g.as('rod', { t: 'lock' });
  assert.equal(e.s.picks.bla.guess, null);
  assert.equal(e.g.as('bla', { t: 'steal' }), 'välj var låten ska ligga först');
  assert.match(V.player(viewFor(e.g.room, 'tok-bla', 'player'), e.g.clock.now), /Ni gissade likadant som de/);
  assert.equal(e.g.as('bla', { t: 'place', slot: 0 }), null);
  assert.equal(e.s.picks.bla.guess, 0);
  // Tar tiden slut gäller det flest hade hunnit säga, också när en är tyst. Har två sagt olika vinner den som vågar.
  // Har ingen sagt något står laget över och behåller polletten.
  for (const [say, stole] of [[['steal'], true], [['pass'], false], [['steal', 'pass'], true], [['pass', 'steal'], true], [[], false]]) {
    const c = kvall();
    c.g.as('bla', { t: 'place', slot: 1 });
    c.g.as('rod', { t: 'place', slot: 2 });
    c.g.as('rod', { t: 'lock' });
    c.tack(HOLD_MS);
    say.forEach((m, i) => c.g.as(['bla', 'bla2'][i], { t: m }));
    assert.equal(c.s.step, 'steal', 'den tredje har inte sagt något');
    assert.equal(c.tack(STEAL_MS), true);
    assert.deepEqual([c.s.step, c.s.result.bla.stole, c.s.tokens.bla], ['reveal', stole, START_TOKENS - (stole ? 1 : 0)]);
  }
});

test('hetsa: tiden halveras, en gång per lag och tur och högst två per låt, och laget har alltid tid kvar', () => {
  const { g, s, see } = kvall({ rod: ['Waterloo', 'Joyride'], bla: ['Waterloo'] }, 'Dancing Queen', [{ t: 'setTempo', tempo: 'hets' }]);
  assert.equal(g.as('bla', { t: 'rush' }), 'låt dem höra låten först');
  g.clock.add(RUSH.after);
  assert.equal(g.as('rod', { t: 'rush' }), 'ni kan inte hetsa er själva');
  assert.equal(g.admin({ t: 'rush' }), 'bara de som väntar kan hetsa');
  assert.equal(g.as('bla2', { t: 'rush' }), null);
  assert.equal(s.endsAt - g.clock.now, 12_000, 'hälften av 24 sekunder');
  assert.deepEqual([see(null).rush.team, see(null).rush.by.ids, see(null).total], ['bla', ['p-Astrid'], 30_000]);
  assert.match(V.stage(viewFor(g.room, null, 'stage'), g.clock.now), /ll-hets siren.*Skynda på!.*Astrid hetsar/s);
  assert.match(V.player(viewFor(g.room, 'tok-rod', 'player'), g.clock.now), /ll-hets siren/);
  assert.equal(g.as('bla', { t: 'rush' }), 'ni har redan hetsat i den här turen');
  // Publiken har en egen gång, men den andra gången på samma låt har laget minst femton sekunder kvar.
  assert.equal(g.as('aud', { t: 'rush' }), 'de har redan bråttom');
  // En ny tur: alla får hetsa igen. Så nära slutet är det för sent.
  g.as('rod', { t: 'place', slot: 1 });
  g.as('rod', { t: 'lock' });
  g.clock.add(HOLD_MS);
  tick(g.room, g.clock.now, g.rng);
  g.admin({ t: 'pass', team: 'bla' });
  g.admin({ t: 'bank' });
  assert.deepEqual([s.spot, s.rushed], ['bla', []]);
  g.clock.add(30_000 - RUSH.listen);
  assert.equal(g.as('rod', { t: 'rush' }), 'de har redan bråttom');
  // Tre lag och Lugnt: de två första får hetsa på låten, sedan är det nog.
  const c = tur(3, { rod: ['Waterloo', 'Joyride'], bla: ['Waterloo'], gron: ['Waterloo'] }, 'Dancing Queen');
  const left = () => c.room.latlinjen.endsAt - c.clock.now;
  c.clock.add(RUSH.after);
  assert.equal(c.as('bla', { t: 'rush' }), null);
  assert.equal(left(), 27_000);
  c.clock.add(1_000);
  assert.equal(c.as('gron', { t: 'rush' }), null);
  assert.equal(left(), RUSH.again, 'hälften av 26 är för lite');
  assert.equal(c.as('aud', { t: 'rush' }), 'de har redan hetsats 2 gånger på den här låten');
  assert.match(V.player(viewFor(c.room, 'tok-aud', 'player'), c.clock.now), /De har redan hetsats två gånger på den här låten/);
  assert.match(V.player(viewFor(c.room, 'tok-bla', 'player'), c.clock.now), /Ni har hetsat i den här turen/);
  // Nästa låt i samma tur räknas från början, för dem som inte har hetsat i turen.
  c.as('rod', { t: 'place', slot: 1 });
  c.as('rod', { t: 'lock' });
  for (const id of ['bla', 'gron']) c.as(id, { t: 'pass' });
  c.as('rod', { t: 'more' });
  assert.deepEqual([c.room.latlinjen.spot, c.room.latlinjen.rushes], ['rod', 0]);
  c.clock.add(RUSH.after);
  assert.equal(c.as('aud', { t: 'rush' }), null);
});

test('hetsa valet: laget får halva tiden, aldrig under fyra sekunder, och sedan låses det', () => {
  const { g, s, see, tack } = kvall();
  g.admin({ t: 'place', team: 'rod', slot: 1 });
  g.admin({ t: 'lock', team: 'rod' });
  g.admin({ t: 'pass', team: 'bla' });
  assert.deepEqual([s.choice, s.endsAt - g.clock.now], ['pick', CHOICE_MS + TEMPO.lugn.choose]);
  assert.equal(g.as('bla', { t: 'rush' }), 'inte än', 'laget har inte fått se knapparna');
  g.clock.add(CHOICE_MS);
  assert.match(V.player(viewFor(g.room, 'tok-bla', 'player'), g.clock.now), /Vågar ni inte\?<\/b><small>De får halva tiden/);
  assert.equal(g.as('bla', { t: 'rush' }), null);
  assert.equal(s.endsAt - g.clock.now, TEMPO.lugn.choose / 2);
  assert.match(V.stage(viewFor(g.room, null, 'stage'), g.clock.now), /ll-hets hona.*Tage hetsar/s);
  g.clock.add(9000);
  assert.equal(g.as('aud', { t: 'rush' }), null);
  assert.equal(s.endsAt - g.clock.now, RUSH.least, 'aldrig under fyra sekunder');
  assert.equal(see(null).total, TEMPO.lugn.choose);
  assert.equal(tack(RUSH.least), true);
  assert.deepEqual([s.spot, s.lines.rod.length], ['bla', 3], 'låten är låst');
});

test('ett hets från lyssningen ropar inte ”Vågar ni inte?” när svaret kommer', () => {
  const { g, s } = kvall();
  g.clock.add(RUSH.after);
  g.as('bla2', { t: 'rush' });
  g.admin({ t: 'place', team: 'rod', slot: 1 });
  g.admin({ t: 'lock', team: 'rod' });
  g.admin({ t: 'pass', team: 'bla' });
  assert.deepEqual([s.step, s.choice], ['reveal', 'pick']);
  const pages = () => [V.stage(viewFor(g.room, null, 'stage'), g.clock.now), ...['rod', 'bla', 'aud'].map((who) => V.player(viewFor(g.room, `tok-${who}`, 'player'), g.clock.now))];
  for (const page of pages()) assert.doesNotMatch(page, /ll-hets/);
  g.clock.add(CHOICE_MS);
  assert.equal(g.as('aud', { t: 'rush' }), null, 'publiken har inte hetsat än');
  for (const page of pages()) assert.match(page, /ll-hets hona/);
});

test('mobilen säger vem som köpte låten, vem som hade rätt och vem som snodde den, till alla', () => {
  const page = (g, who) => V.player(viewFor(g.room, `tok-${who}`, 'player'), g.clock.now).replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ');
  const buy = kvall();
  buy.s.tokens.rod = 3;
  buy.g.admin({ t: 'buy', team: 'rod', on: true });
  assert.match(V.stage(viewFor(buy.g.room, null, 'stage'), buy.g.clock.now), /Köper låten!/);
  buy.g.as('rod', { t: 'lock' });
  assert.match(V.stage(viewFor(buy.g.room, null, 'stage'), buy.g.clock.now), /Signe köper/, 'de andra i laget har tre sekunder på sig att säga vänta');
  buy.tack(HOLD_MS);
  assert.equal(buy.s.step, 'reveal');
  assert.match(page(buy.g, 'rod'), /Köpt!/);
  for (const who of ['bla', 'aud']) assert.match(page(buy.g, who), /Lag Röd köpte låten/, who);
  const right = kvall();
  right.g.admin({ t: 'place', team: 'rod', slot: 1 });
  right.g.admin({ t: 'lock', team: 'rod' });
  right.g.admin({ t: 'pass', team: 'bla' });
  for (const who of ['bla', 'aud']) assert.match(page(right.g, who), /Lag Röd hade rätt/, who);
  const theft = kvall();
  theft.g.admin({ t: 'place', team: 'rod', slot: 2 });
  theft.g.admin({ t: 'lock', team: 'rod' });
  theft.g.admin({ t: 'steal', team: 'bla', slot: 1 });
  assert.equal(theft.s.step, 'reveal');
  assert.match(page(theft.g, 'rod'), /Fel plats Lag Blå snodde den\./);
  assert.match(page(theft.g, 'bla'), /Ni snodde låten! Lag Röd lade den fel\./);
  assert.match(page(theft.g, 'aud'), /Lag Blå snodde den/);
});

test('fel svar: låten och det olåsta faller, och resten av linjen gör plats där låten hörde hemma', () => {
  const page = (g) => V.stage(viewFor(g.room, null, 'stage'), g.clock.now);
  const card = (html, title) => html.match(new RegExp(`<div class="([^"]*)" data-k="c:${idx(title)}"[^>]*>`))[0];
  const to = (tag) => Number(tag.match(/--x2:(-?[\d.]+)/)?.[1]);
  const hole = (html) => Number(html.match(/class="ll-hemma"[^>]*--x:(-?[\d.]+)/)[1]);
  const wrong = (loose = [], rival = { t: 'pass' }) => {
    const { g, s } = kvall({ rod: ['Waterloo', 'Joyride', 'Bye Bye Bye'], bla: ['Waterloo'] });
    s.loose = loose.map(idx);
    g.admin({ t: 'place', team: 'rod', slot: 3 });
    g.admin({ t: 'lock', team: 'rod' });
    g.admin({ ...rival, team: 'bla' });
    assert.equal(s.step, 'reveal');
    return page(g);
  };
  // Ingen fick den: 1976 hör hemma mellan 1974 och 1991, och där ligger den kvar som en skugga.
  const none = wrong();
  assert.ok(to(card(none, 'Waterloo')) < hole(none) && hole(none) < to(card(none, 'Joyride')) && to(card(none, 'Joyride')) < to(card(none, 'Bye Bye Bye')));
  assert.match(none, /class="ll-hade"/);
  assert.doesNotMatch(none, /ll-snodd|faller/);
  // Det olåsta faller, och de som är kvar går ihop.
  const lost = wrong(['Joyride']);
  assert.match(card(lost, 'Joyride'), / faller"/);
  assert.ok(Number.isNaN(to(card(lost, 'Joyride'))));
  assert.ok(Math.abs((hole(lost) - to(card(lost, 'Waterloo'))) - (to(card(lost, 'Bye Bye Bye')) - hole(lost))) < 0.05, 'lika långt till båda grannarna');
  // Tjuven: låten landar på platsen och flyger till laget, och polletten blir kvar där.
  const stolen = wrong([], { t: 'steal', slot: 1 });
  assert.match(stolen, /class="ll-snodd"/);
  assert.equal(to(stolen.match(/<div class="ll-bud glider"[^>]*>/)[0]), hole(stolen));
});

test('hinner ingen i laget rösta frågar spelet inte om de har rätt', () => {
  const { g, s } = kvall();
  g.admin({ t: 'next' }); // värden går vidare, som när tiden tar slut
  assert.deepEqual([s.step, s.picks.rod.slot], ['steal', null]);
  const stage = V.stage(viewFor(g.room, null, 'stage'), g.clock.now);
  assert.match(stage, /De hann inte!/);
  const phone = (who) => V.player(viewFor(g.room, `tok-${who}`, 'player'), g.clock.now);
  assert.match(phone('bla'), /Lag Röd hann inte/);
  assert.match(phone('bla'), /Vi vet inte/);
  assert.match(phone('aud'), /Lag Röd hann inte/);
  for (const html of [stage, phone('bla'), phone('aud'), phone('rod')]) assert.doesNotMatch(html, /Har de rätt|rätt\?|De har rätt/);
});

test('en till eller lås: fler än hälften avgör, och står laget lika får det åtta sekunder att enas', () => {
  const start = () => {
    const k = kvall();
    k.g.admin({ t: 'place', team: 'rod', slot: 1 });
    k.g.admin({ t: 'lock', team: 'rod' });
    k.g.admin({ t: 'pass', team: 'bla' });
    return k;
  };
  const a = start();
  a.g.as('rod', { t: 'more' });
  assert.deepEqual([a.s.step, a.see('rod2').wish.votes.map((v) => [v.id, ids(v.by)])], ['reveal', [['more', ['p-Signe']]]]);
  a.g.as('rod2', { t: 'more' });
  assert.deepEqual([a.s.step, a.s.spot, a.s.loose.length], ['listen', 'rod', 1]);
  // Två mobiler som vill olika.
  const b = start();
  b.g.room.online = ['dev-rod', 'dev-rod2', 'dev-bla'];
  b.g.as('rod', { t: 'more' });
  b.g.as('rod2', { t: 'bank' });
  assert.deepEqual([b.s.step, b.see('rod').wish.split, b.s.endsAt - b.g.clock.now], ['reveal', true, SPLIT_MS]);
  assert.match(V.player(viewFor(b.g.room, 'tok-rod', 'player'), b.g.clock.now), /Ni står lika\. Enas!/);
  assert.equal(b.tack(SPLIT_MS), true);
  assert.deepEqual([b.s.spot, b.s.lines.rod.length], ['bla', 3], 'ingen förlorar på att de inte kom överens');
  // Ändrar sig den ena är det klart direkt.
  const c = start();
  c.g.room.online = ['dev-rod', 'dev-rod2', 'dev-bla'];
  c.g.as('rod', { t: 'more' });
  c.g.as('rod2', { t: 'bank' });
  c.g.as('rod2', { t: 'more' });
  assert.deepEqual([c.s.step, c.s.spot], ['listen', 'rod']);
});

test('en till eller lås: har någon röstat får de andra tio sekunder, och sedan gäller det som är sagt', () => {
  const start = () => {
    const k = kvall();
    k.g.room.online = ['dev-rod', 'dev-rod2', 'dev-rod3', 'dev-bla'];
    k.g.admin({ t: 'place', team: 'rod', slot: 1 });
    k.g.admin({ t: 'lock', team: 'rod' });
    k.g.admin({ t: 'pass', team: 'bla' });
    return k;
  };
  const vem = (k, who) => ids(k.see(who).wish.waits);
  const mobil = (k, who) => V.player(viewFor(k.g.room, `tok-${who}`, 'player'), k.g.clock.now);
  const scen = (k) => V.stage(viewFor(k.g.room, null, 'stage'), k.g.clock.now);
  // Ingen har röstat: hela tiden är kvar, och ingen pekas ut.
  const a = start();
  assert.equal(a.s.endsAt - a.g.clock.now, CHOICE_MS + TEMPO.lugn.choose);
  assert.deepEqual(vem(a, 'rod'), []);
  assert.match(scen(a), /Rösta i mobilen/);
  a.g.as('rod', { t: 'bank' });
  assert.deepEqual([a.s.step, a.s.endsAt - a.g.clock.now], ['reveal', WISH_MS]);
  assert.deepEqual(vem(a, 'rod'), ['p-Viggo', 'p-Farmor Inger']);
  assert.match(scen(a), /Väntar på Viggo och Farmor Inger/);
  assert.match(mobil(a, 'rod'), /Väntar på Viggo och Farmor Inger/);
  assert.match(mobil(a, 'rod2'), /Vågar ni ta en till\?/);
  // En till röst, men inte fler än hälften: klockan går vidare, och den som fattas får veta det.
  a.tack(4_000);
  a.g.as('rod2', { t: 'more' });
  assert.equal(a.s.endsAt - a.g.clock.now, WISH_MS - 4_000);
  assert.match(mobil(a, 'rod3'), /De andra väntar på dig!/);
  a.g.as('rod2', { t: 'bank' });
  assert.deepEqual([a.s.step, a.s.spot], ['listen', 'bla'], 'två av tre räcker');
  // De andra svarar aldrig. En röst om en till är lagets svar.
  const b = start();
  b.g.as('rod', { t: 'more' });
  assert.equal(b.tack(WISH_MS - 1), false);
  assert.equal(b.tack(1), true);
  assert.deepEqual([b.s.step, b.s.spot, b.s.loose.length], ['listen', 'rod', 1]);
  // Nästa val börjar med hela tiden igen.
  b.g.admin({ t: 'place', team: 'rod', slot: insertAt(b.s.lines.rod, b.s.song) });
  b.g.admin({ t: 'lock', team: 'rod' });
  if (b.s.step === 'steal') b.g.admin({ t: 'pass', team: 'bla' });
  assert.deepEqual([b.s.choice, b.s.endsAt - b.g.clock.now, b.s.asked], ['pick', CHOICE_MS + TEMPO.lugn.choose, null]);
  // Med tempo Snabbt eller Hets är klockan kortare än så, och den förlängs aldrig.
  const c = kvall(undefined, undefined, [{ t: 'setTempo', tempo: 'hets' }]);
  c.g.room.online = ['dev-rod', 'dev-rod2', 'dev-bla'];
  c.g.admin({ t: 'place', team: 'rod', slot: 1 });
  c.g.admin({ t: 'lock', team: 'rod' });
  c.g.admin({ t: 'pass', team: 'bla' });
  c.tack(CHOICE_MS + 3_000);
  const { endsAt } = c.s;
  c.g.as('rod', { t: 'more' });
  assert.equal(c.s.endsAt, endsAt);
});

test('en till eller lås: somnar en mobil så att laget står lika börjar de åtta sekunderna, och alla får veta det', () => {
  const { g, s, tack, see } = kvall();
  g.room.online = ['dev-rod', 'dev-rod2', 'dev-rod3', 'dev-bla'];
  g.admin({ t: 'place', team: 'rod', slot: 1 });
  g.admin({ t: 'lock', team: 'rod' });
  g.admin({ t: 'pass', team: 'bla' });
  g.as('rod', { t: 'more' });
  g.as('rod2', { t: 'bank' });
  assert.equal(see('rod').wish.split, false);
  g.room.online = ['dev-rod', 'dev-rod2', 'dev-bla'];
  assert.equal(tack(500), true, 'sidorna måste få den nya klockan');
  assert.deepEqual([see('rod').wish.split, see('rod').wish.waits, s.endsAt - g.clock.now], [true, [], SPLIT_MS]);
  assert.equal(tack(500), false);
});

test('en person är en röst: de som delar mobil väger lika mycket som de som har var sin', () => {
  const { g, s } = kvall();
  // Signe och Tuva håller i samma mobil. Viggo och farmor har var sin.
  g.room.people.push({ id: 'p-Tuva', name: 'Tuva', fig: 9, team: 'rod', dev: 'dev-rod' });
  g.as('rod', { t: 'place', slot: 1 });
  g.clock.add(500);
  g.as('rod2', { t: 'place', slot: 2 });
  assert.equal(s.picks.rod.slot, 1, 'två mot en');
  g.clock.add(500);
  g.as('rod3', { t: 'place', slot: 2 });
  assert.equal(s.picks.rod.slot, 2, 'två mot två: den senaste gäller');
  g.as('rod', { t: 'place', slot: 2 });
  g.as('rod', { t: 'lock' });
  // Det andra laget är fem på tre mobiler: de tre vid samma mobil är mer än hälften och avgör direkt.
  for (const name of ['Maja', 'Sven']) g.room.people.push({ id: `p-${name}`, name, fig: 10, team: 'bla', dev: 'dev-bla' });
  for (const who of ['bla', 'bla2', 'bla3']) g.as(who, { t: 'place', slot: 1 });
  assert.equal(g.as('bla2', { t: 'pass' }), null);
  assert.equal(s.step, 'steal');
  assert.equal(g.as('bla', { t: 'steal' }), null);
  assert.deepEqual([s.step, s.result.bla.stole], ['reveal', true]);
});

test('vi är redo: laget som spelar nästa låt startar den i sin mobil, tidigast när svaret har visats', () => {
  const { g, s, see } = kvall();
  const page = (who) => V.player(viewFor(g.room, who && `tok-${who}`, 'player'), g.clock.now);
  assert.equal(g.as('bla', { t: 'ready' }), 'det går inte nu', 'låten spelas');
  g.admin({ t: 'place', team: 'rod', slot: 0 });
  g.admin({ t: 'lock', team: 'rod' });
  g.admin({ t: 'next' });
  assert.deepEqual([s.step, s.result.rod.right], ['reveal', false]);
  assert.equal(see('bla').nextSpot, 'bla');
  assert.match(page('bla'), /data-do="ready"><b>Vi är redo!/);
  assert.doesNotMatch(page('rod'), /data-do="ready"/);
  assert.match(page('rod'), /Lag Blå spelar nästa låt/);
  assert.equal(g.as('bla', { t: 'ready' }), 'inte än');
  g.clock.add(NEXT_AFTER_MS);
  assert.equal(g.as('rod', { t: 'ready' }), 'bara laget som spelar härnäst säger till');
  assert.equal(g.as('aud', { t: 'ready' }), 'bara laget som spelar härnäst säger till');
  assert.equal(g.as('bla2', { t: 'ready' }), null, 'vem som helst i laget');
  assert.deepEqual([s.step, s.spot, s.round], ['listen', 'bla', 1]);
  // Har laget rätt väljer det mellan en till och lås. Då är det ingen annans tur än.
  fix(g, { bla: ['Waterloo'] });
  s.song = idx('Fernando');
  g.admin({ t: 'place', team: 'bla', slot: 1 });
  g.admin({ t: 'lock', team: 'bla' });
  g.admin({ t: 'next' });
  assert.equal(s.choice, 'pick');
  g.clock.add(NEXT_AFTER_MS);
  for (const who of ['rod', 'bla']) {
    assert.equal(g.as(who, { t: 'ready' }), 'det går inte nu');
    assert.doesNotMatch(page(who), /data-do="ready"/);
  }
});

test('en tyst mobil håller inte kvar de andra lagen: sno eller stå över, och ett lag utan mobil', () => {
  const start = (online) => {
    const k = kvall();
    k.g.room.online = online;
    k.g.admin({ t: 'place', team: 'rod', slot: 0 });
    k.g.admin({ t: 'lock', team: 'rod' });
    assert.equal(k.s.step, 'steal');
    return k;
  };
  const a = start(['dev-rod', 'dev-bla', 'dev-bla2', 'dev-bla3']);
  assert.deepEqual([a.tack(1_000), a.s.endsAt - a.g.clock.now], [false, STEAL_MS - 1_000], 'ingen har sagt något än');
  a.g.as('bla', { t: 'pass' });
  assert.equal(a.tack(0), true);
  assert.equal(a.s.endsAt - a.g.clock.now, WANT_MS);
  assert.equal(a.tack(WANT_MS), true);
  assert.equal(a.s.step, 'reveal', 'de andra två svarade aldrig');
  // Inga mobiler i laget som får sno: värden hinner svara, men ingen väntar 25 sekunder på ingen.
  const b = start(['dev-rod']);
  assert.equal(b.tack(0), true);
  assert.equal(b.s.endsAt - b.g.clock.now, GONE_MS);
  assert.equal(b.g.admin({ t: 'steal', team: 'bla', slot: 1 }), null);
  assert.equal(b.s.step, 'reveal');
  // Är mindre tid kvar än så ändras inget.
  const c = start(['dev-rod', 'dev-bla', 'dev-bla2']);
  c.tack(STEAL_MS - 2_000);
  c.g.as('bla', { t: 'pass' });
  assert.deepEqual([c.tack(0), c.s.endsAt - c.g.clock.now], [false, 2_000]);
});

test('alla samtidigt: har alla lag med mobil låst väntar de inte ut tiden på ett lag utan', () => {
  const g = latlinjen(3);
  const s = g.room.latlinjen;
  s.offset = 0;
  g.admin({ t: 'next' });
  g.room.online = ['dev-rod', 'dev-bla'];
  g.as('rod', { t: 'place', slot: 0 });
  g.as('rod', { t: 'lock' });
  assert.equal(tick(g.room, g.clock.now), false, 'Blå har en mobil och är inte klart');
  g.as('bla', { t: 'place', slot: 0 });
  g.as('bla', { t: 'lock' });
  assert.equal(s.step, 'listen');
  assert.equal(tick(g.room, g.clock.now), true);
  assert.equal(s.endsAt - g.clock.now, GONE_MS);
  g.clock.add(GONE_MS);
  assert.equal(tick(g.room, g.clock.now), true);
  assert.equal(s.step, 'reveal');
});

test('kvällens öra: den som hade rätt mot sitt lag får stå med namn, och ingen pekas ut för att ha haft fel', () => {
  const { g, s } = kvall({ rod: ['Waterloo', 'Joyride'], bla: ['Waterloo'] }, 'Fernando');
  g.as('rod', { t: 'place', slot: 2 });
  g.as('rod2', { t: 'place', slot: 2 });
  g.as('rod3', { t: 'place', slot: 1 });
  g.as('bla', { t: 'place', slot: 1 });
  g.as('bla2', { t: 'place', slot: 0 });
  g.as('aud', { t: 'place', slot: 1 });
  g.as('rod2', { t: 'artist', name: 'ABBA' });
  g.admin({ t: 'lock', team: 'rod' });
  g.as('bla', { t: 'steal' });
  g.admin({ t: 'next' });
  assert.equal(s.step, 'reveal');
  const v = viewFor(g.room, null, 'stage').latlinjen;
  assert.deepEqual(v.knew.teams.rod, { ids: ['p-Farmor Inger'], n: 1, of: 3 });
  assert.deepEqual(v.knew.crowd, { n: 1, of: 1 });
  const phone = V.player(viewFor(g.room, 'tok-rod', 'player'), g.clock.now);
  assert.match(phone, /Farmor Inger hade rätt\. Lyssna på Farmor Inger nästa gång!/);
  assert.doesNotMatch(phone, /(Signe|Viggo)[^<]*(fel|hade)/);
  // Slutet: var och en som har hört något rätt får sitt årtionde, och de andra en egen utmärkelse.
  g.admin({ t: 'next' });
  s.folk['p-Farmor Inger'] = { n: 6, right: 5, dec: { 197: 3, 195: 2 }, lone: 1, artist: 0, stole: 0, rush: 0, more: 0 };
  s.folk['p-Tage'] = { n: 6, right: 3, dec: { 198: 2, 197: 1 }, lone: 0, artist: 0, stole: 1, rush: 0, more: 0 };
  s.folk['p-Viggo'] = { n: 6, right: 0, dec: {}, lone: 0, artist: 4, stole: 0, rush: 0, more: 0 };
  s.step = 'end';
  const end = viewFor(g.room, null, 'stage').latlinjen;
  assert.deepEqual(end.ears.best, { ids: ['p-Farmor Inger'], right: 5, n: 6 });
  assert.deepEqual(end.ears.folk.map((f) => [f.id, f.dec, f.in]), [['p-Farmor Inger', 1970, 3], ['p-Tage', 1980, 2]]);
  assert.deepEqual(end.ears.special.map((x) => [x.id, x.kind, x.n]).sort(), [['p-Tage', 'tjuv', 1], ['p-Viggo', 'artist', 4]]);
  const wall = V.stage(viewFor(g.room, null, 'stage'), g.clock.now);
  assert.match(wall, /Farmor Inger<\/b><span>Kvällens öra<\/span><small>5 rätt av 6/);
  assert.match(wall, /Tage<\/b><span>Låttjuven/);
  assert.match(wall, /Viggo<\/b><span>Artistkoll/);
  assert.ok(!/Signe|Astrid/.test(wall), 'den som inte hörde något rätt nämns inte');
  const tage = V.player(viewFor(g.room, 'tok-bla', 'player'), g.clock.now);
  assert.match(tage, /Du är<\/small><b>80-talist<\/b><span>2 rätt från 80-talet, <em>3 rätt i allt/);
  assert.match(tage, /Du snodde 1 låt/);
});

test('kvällens öra: vid lika avgör rätt mot sitt lag och sedan artisterna, och delar flera på titeln står alla med namn', () => {
  const { g, s } = kvall();
  const f = (more) => ({ n: 6, right: 4, dec: { 197: 3 }, lone: 0, artist: 0, stole: 0, rush: 0, more: 0, ...more });
  const best = (folk) => {
    s.folk = Object.fromEntries(Object.entries(folk).map(([name, more]) => [`p-${name}`, f(more)]));
    return viewFor(g.room, null, 'stage').latlinjen.ears.best.ids.map((id) => id.slice(2));
  };
  s.step = 'end';
  assert.deepEqual(best({ Signe: {}, Viggo: { n: 5 }, Tage: {} }), ['Viggo'], 'färre gissningar');
  assert.deepEqual(best({ Signe: { artist: 5 }, Viggo: { lone: 1 }, Tage: {} }), ['Viggo'], 'rätt mot sitt lag');
  assert.deepEqual(best({ Signe: { artist: 1 }, Viggo: {}, Tage: { artist: 2 } }), ['Tage'], 'flest artister');
  assert.deepEqual(best({ Signe: {}, Viggo: { right: 3 }, Tage: {} }), ['Signe', 'Tage']);
  assert.match(V.stage(viewFor(g.room, null, 'stage'), g.clock.now), /Signe och Tage<\/b><span>Kvällens öron/);
  best({ Signe: {}, Viggo: {}, Tage: {}, Astrid: { right: 1 } });
  assert.match(V.stage(viewFor(g.room, null, 'stage'), g.clock.now), /Signe, Viggo och Tage<\/b><span>Kvällens öron/);
});

test('lamporna: lagets färg, stölden, årtiondet när svaret kommer, och en blink när någon hetsar', () => {
  const { g, s } = kvall();
  g.room.settings.ljus = true;
  g.room.settings.ljusrum = ['rum-1'];
  g.room.rum = [{ id: 'rum-1', name: 'Rummet', lights: ['light.prov'] }];
  const see = () => effect(g.room);
  assert.deepEqual(see().lights, { mode: 'tur-rod', lights: ['light.prov'] });
  g.clock.add(RUSH.after);
  g.as('bla', { t: 'rush' });
  assert.equal(see().flash.color, '#FF1E0A');
  g.admin({ t: 'place', team: 'rod', slot: 1 });
  g.admin({ t: 'lock', team: 'rod' });
  assert.equal(see().lights.mode, 'stold');
  g.admin({ t: 'pass', team: 'bla' });
  assert.deepEqual([see().lights.mode, see().cue.name], ['ar70', 'ar70']);
  s.result = Object.fromEntries(Object.entries(s.result).map(([id, r]) => [id, { ...r, right: false }]));
  assert.equal(see().cue.name, 'fel70');
  // Varje stämning och övergång som spelet ber om finns i husets lista.
  for (const t of g.room.teams) assert.ok(MOODS[`tur-${t.id}`], t.id);
  for (let y = 0; y < 100; y += 10) if (y >= 50 || y <= 20) for (const k of ['ar', 'fel']) assert.ok(CUES[`${k}${String(y).padStart(2, '0')}`] && MOODS[`ar${String(y).padStart(2, '0')}`], `${k}${y}`);
});

// ---- bilderna som hör till barnlåtarna ----

test('bilderna: varje bild finns och har ett namn, och ingen av de tre andra passar till låten', () => {
  const songs = LATAR.map((x, i) => i).filter((i) => LATAR[i].bild);
  assert.ok(songs.length >= 60, `${songs.length} låtar har en bild`);
  for (const b of [...LIKA.flat(), ...PASSAR_ALLT]) assert.ok(V.PICTURES[b], `${b} finns inte bland bilderna`);
  const spots = [0, 0, 0, 0];
  for (const i of songs) {
    const { bild, barn, title } = LATAR[i];
    assert.ok(barn, `${title}: bara barnlåtarna har en bild`);
    assert.ok(existsSync(new URL(`../public/saker/${bild}.webp`, import.meta.url)), `${title}: ${bild}.webp saknas`);
    assert.ok(V.PICTURES[bild], `${title}: ${bild} har inget namn`);
    for (let k = 0; k < 20; k++) {
      const four = pictureOptions(i, seeded(i * 100 + k + 1));
      assert.deepEqual([four.length, new Set(four).size, four.includes(bild)], [4, 4, true], title);
      for (const b of four) if (b !== bild) assert.ok(!PASSAR_ALLT.includes(b) && !LIKA.some((x) => x.includes(b) && x.includes(bild)), `${title}: ${b} passar också`);
      spots[four.indexOf(bild)] += 1;
    }
  }
  for (const n of spots) assert.ok(n > songs.length * 20 * 0.2, `den rätta bilden står för sällan på en av platserna: ${spots}`);
});

test('bildfrågan: alla lag får svara, men polletten går bara till dem som får gissa artisten', () => {
  const { g, s, see } = kvall(); // Dancing Queen: kronan
  const page = (who) => (who ? V.player(viewFor(g.room, `tok-${who}`, 'player'), g.clock.now) : V.stage(viewFor(g.room, null, 'stage'), g.clock.now));
  assert.deepEqual([s.pics, s.options.length, s.options.includes('krona'), s.options.includes('ABBA')], [true, 4, true, false]);
  // Bordet visar de fyra bilderna och mobilerna har en knapp för var och en, före linjen. Vilken som är rätt syns ingenstans.
  assert.equal((page(null).match(/class="ll-bild"/g) ?? []).length, 4);
  assert.match(page(null), /Vilken bild hör till låten\? Den yngsta svarar i mobilen\./);
  for (const [who, text] of [['rod', 'Den yngsta svarar. Rätt ger '], ['bla', 'Den yngsta gissar med.']]) {
    assert.equal((page(who).match(/data-do="artist"/g) ?? []).length, 4, who);
    assert.ok(page(who).includes(text), who);
    assert.ok(page(who).indexOf('data-do="artist"') < page(who).indexOf('data-do="place"'), 'bilderna står före linjen');
  }
  for (const who of ['rod', 'bla', 'aud', null]) assert.deepEqual([see(who).right, see(who).song], [null, null]);
  // Laget i tur svarar rätt. Lag Blå har polletter och får ingen till, men där svarar två av tre rätt.
  const wrong = s.options.find((o) => o !== 'krona');
  assert.equal(g.as('bla', { t: 'artist', name: 'ABBA' }), 'okänd bild');
  for (const [who, name] of [['rod2', 'krona'], ['bla', 'krona'], ['bla2', wrong], ['bla3', 'krona']]) assert.equal(g.as(who, { t: 'artist', name }), null, who);
  assert.equal(see('rod').picks.bla.names, undefined, 'det ett lag tror är lagets eget');
  g.admin({ t: 'place', team: 'rod', slot: 1 });
  g.admin({ t: 'lock', team: 'rod' });
  assert.equal(s.step, 'steal');
  assert.equal(g.as('rod', { t: 'artist', name: 'krona' }), null, 'det går att svara tills svaret kommer');
  g.admin({ t: 'pass', team: 'bla' });
  assert.equal(s.step, 'reveal');
  assert.deepEqual([s.result.rod.artist, s.result.rod.token, s.result.bla.artist, s.result.bla.token], [true, true, true, false]);
  assert.deepEqual(s.tokens, { rod: START_TOKENS + 1, bla: START_TOKENS });
  // Svaret: bilden står vid låten, och de som kände igen den står bredvid med sina ansikten.
  assert.equal(see(null).right, 'krona');
  assert.deepEqual([...see(null).knew.pics].sort(), ['p-Signe', 'p-Tage', 'p-Viggo']);
  const kand = page(null).match(/<div class="ll-kand".*?<\/div>/s)[0];
  assert.match(kand, /saker\/krona\.webp.*Dancing Queen/s);
  assert.equal((kand.match(/class="ans/g) ?? []).length, 3);
  assert.match(page('rod'), /Rätt bild: en pollett till/);
  assert.match(page('bla'), /Rätt bild!/);
});

test('bildfrågan: den som svarade fel får se vilken bild det var, och ingen annan får höra det', () => {
  const { g, s } = kvall();
  g.as('rod', { t: 'artist', name: s.options.find((o) => o !== 'krona') });
  g.admin({ t: 'place', team: 'rod', slot: 1 });
  g.admin({ t: 'lock', team: 'rod' });
  g.admin({ t: 'pass', team: 'bla' });
  const page = (who) => V.player(viewFor(g.room, `tok-${who}`, 'player'), g.clock.now);
  assert.match(page('rod'), /Rätt bild var <img class="ll-bild" src="\/saker\/krona\.webp"/);
  assert.doesNotMatch(page('bla'), /Rätt bild/, 'de som bara gissade med får inget nej');
  const kand = V.stage(viewFor(g.room, null, 'stage'), g.clock.now).match(/<div class="ll-kand".*?<\/div>/s)[0];
  assert.doesNotMatch(kand, /ll-roster/, 'ingen kände igen den, och då står det ingen där');
});

test('bildfrågan finns inte när bara vuxna spelar, när musiken inte hörs eller med familjens foton', () => {
  const adult = kvall(undefined, undefined, [{ t: 'setLage', lage: 'vuxen' }]);
  assert.deepEqual([Boolean(adult.s.pics), adult.s.options.includes('ABBA')], [false, true]);
  assert.match(V.player(viewFor(adult.g.room, 'tok-rod', 'player'), adult.g.clock.now), /ABBA/);
  const quiet = kvall();
  quiet.g.admin({ t: 'ljud', ok: false });
  assert.equal(quiet.g.as('rod', { t: 'artist', name: 'krona' }), 'låten står redan på skärmen');
  for (const page of [V.stage(viewFor(quiet.g.room, null, 'stage'), quiet.g.clock.now), V.player(viewFor(quiet.g.room, 'tok-rod', 'player'), quiet.g.clock.now)]) assert.doesNotMatch(page, /ll-bild/);
  quiet.g.admin({ t: 'place', team: 'rod', slot: 1 });
  quiet.g.admin({ t: 'lock', team: 'rod' });
  quiet.g.admin({ t: 'pass', team: 'bla' });
  for (const page of [V.stage(viewFor(quiet.g.room, null, 'stage'), quiet.g.clock.now), V.player(viewFor(quiet.g.room, 'tok-rod', 'player'), quiet.g.clock.now)]) assert.doesNotMatch(page, /ll-bild|Rätt bild/);
  // Utan högtalare står titeln där från början, och då finns ingen fråga alls.
  const none = latlinjen(2);
  fix(none, { rod: ['Waterloo'], bla: ['Waterloo'] }, 'Dancing Queen');
  none.admin({ t: 'next' });
  assert.deepEqual([Boolean(none.room.latlinjen.pics), none.room.latlinjen.options], [false, []]);
});

test('bilderna i slutet: den som kände igen flest är Låtdetektiven, och laget Barnlåtskännarna', () => {
  const { g, s } = kvall();
  const song = idx('Dancing Queen');
  const row = (rod, bla) => ({ song, pics: true, results: { rod: { right: false, artist: rod }, bla: { right: false, artist: bla } } });
  s.history = [row(true, true), row(false, true), row(false, true)];
  assert.deepEqual(awards(g.room).bla, { kind: 'bild', text: 'Barnlåtskännarna: 3 rätt bilder' });
  assert.notEqual(awards(g.room).rod.kind, 'bild', 'en enda bild är ingen utmärkelse');
  s.folk = { 'p-Signe': { n: 4, right: 4, dec: { 197: 4 }, lone: 0, artist: 0, pics: 1, stole: 0, rush: 0, more: 0 }, 'p-Tage': { n: 4, right: 0, dec: {}, lone: 0, artist: 0, pics: 3, stole: 0, rush: 0, more: 0 } };
  assert.deepEqual(ears(g.room).special.map((x) => [x.id, x.kind, x.n]), [['p-Tage', 'bild', 3]]);
  s.step = 'end';
  assert.match(V.stage(viewFor(g.room, null, 'stage'), g.clock.now), /Tage<\/b><span class="lang">Låtdetektiven<\/span><small>3 barnlåtar/);
  // En person från en kväll före bilderna har inget sådant tal.
  delete s.folk['p-Signe'].pics;
  assert.equal(ears(g.room).special.length, 1);
});

// ---- hur många lag som är med ----

test('två och tre lag turas om, fyra och fler lägger samtidigt, och värden kan välja själv', () => {
  for (const teams of [2, 3, 4, 5, 6]) {
    const g = setup(teams, 8);
    g.admin({ t: 'setGame', game: 'latlinjen' });
    assert.equal(g.room.settings.turns, null);
    const lobby = V.lobby(viewFor(g.room, null, 'admin'));
    assert.match(lobby, teams < 4 ? /btn ghost on" data-do="setSteal" data-on="1"/ : /btn ghost on" data-do="setSteal" data-on="0"/);
    assert.equal(/Valt för att ni är/.test(lobby), teams >= 4);
    assert.equal(takesTurns(g.room), teams < 4);
    g.admin({ t: 'start' });
    assert.equal(g.room.latlinjen.steal, teams < 4);
  }
  for (const [teams, on] of [[2, false], [6, true]]) {
    const g = setup(teams, 8);
    g.admin({ t: 'setGame', game: 'latlinjen' });
    g.admin({ t: 'setSteal', on });
    assert.doesNotMatch(V.lobby(viewFor(g.room, null, 'admin')), /Valt för att ni är/);
    g.admin({ t: 'start' });
    assert.equal(g.room.latlinjen.steal, on);
  }
});

test('alla samtidigt: det sista laget får femton sekunder, men alla får höra låten i trettio', () => {
  const start = () => {
    const g = latlinjen(3);
    g.room.online = ['dev-rod', 'dev-bla', 'dev-gron'];
    g.admin({ t: 'next' });
    const lock = (id) => { g.as(id, { t: 'place', slot: 0 }); g.as(id, { t: 'lock' }); };
    const left = () => g.room.latlinjen.endsAt - g.clock.now;
    return { g, lock, left, tack: (ms = 0) => { g.clock.add(ms); return tick(g.room, g.clock.now, g.rng); } };
  };
  const early = start();
  early.g.clock.add(5_000);
  early.lock('rod');
  early.tack();
  assert.equal(early.left(), LISTEN_MS - 5_000, 'två lag är kvar: ingen brådska');
  early.lock('bla');
  early.tack();
  assert.equal(early.left(), LAST_LEAST_MS - 5_000);
  const late = start();
  late.g.clock.add(38_000);
  late.lock('rod');
  late.lock('bla');
  late.tack();
  assert.equal(late.left(), LAST_MS);
  assert.equal(late.tack(LAST_MS), true);
  assert.equal(late.g.room.latlinjen.step, 'reveal');
  // Är det lite tid kvar redan blir det inte mer.
  const last = start();
  last.g.clock.add(52_000);
  last.lock('rod');
  last.lock('bla');
  last.tack();
  assert.equal(last.left(), 8_000);
});

test('alla samtidigt: laget kan svara på bilden också efter att det har låst', () => {
  const g = latlinjen(2);
  fix(g, { rod: ['Waterloo', 'Joyride'], bla: ['Waterloo', 'Joyride'] }, 'Dancing Queen');
  const s = g.room.latlinjen;
  s.music = true;
  g.admin({ t: 'next' });
  const page = (who) => V.player(viewFor(g.room, `tok-${who}`, 'player'), g.clock.now);
  g.as('rod', { t: 'place', slot: 1 });
  g.as('rod', { t: 'lock' });
  assert.equal(g.as('rod', { t: 'place', slot: 0 }), 'laget har redan låst');
  assert.equal((page('rod').match(/data-do="artist"/g) ?? []).length, 4);
  assert.equal(g.as('rod', { t: 'artist', name: 'krona' }), null);
  g.as('bla', { t: 'place', slot: 1 });
  g.as('bla', { t: 'lock' });
  assert.equal(s.step, 'reveal');
  assert.deepEqual([s.result.rod.artist, s.tokens.rod, s.result.bla.artist, s.tokens.bla], [true, 1, false, 0]);
  assert.equal(g.as('rod', { t: 'artist', name: 'krona' }), 'det är inte dags att placera');
});
