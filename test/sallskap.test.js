// Foajén: sällskapet med namn och ansikten, frågan om att spela igen, och det surfplattan får göra utan pinkod.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { addDevice, apply, viewFor, tick, normalize, newRoom, atEnd, FIGURES, MAX_PEOPLE, NIGHT_MS, OVER_MS, VOTE_MS } from '../server/room.js';
import { GAMES } from '../server/games.js';
import { createLog, evenings, liked, parse, summary } from '../server/log.js';
import { startServer } from '../server/server.js';
import { foaje } from '../public/foaje.js';
import { foajeMobil, lagetValt, tryck } from '../public/sallskap.js';
import { slutfraga, slutrad } from '../public/slut.js';
import { client, setup } from './helpers.js';

const names = (room, team) => room.people.filter((p) => p.team === team).map((p) => p.name);
const id = (room, name) => room.people.find((p) => p.name === name).id;
// Spelar till slut utan att spela: ställningen visas, som när sista steget är klart.
function finish(g, game = g.room.game) {
  if (g.room.phase === 'lobby') { assert.equal(g.admin({ t: 'setGame', game }), null); assert.equal(g.admin({ t: 'start' }), null); }
  Object.assign(g.room[g.room.game], { step: 'end', endsAt: null });
  assert.equal(tick(g.room, g.clock.now, g.rng), true, 'frågan öppnas');
}

test('den som inte väljer figur får en som ingen annan har, så länge de räcker', () => {
  const g = setup(2, 9);
  const add = (n) => assert.equal(g.as(n % 2 ? 'rod' : 'bla', { t: 'person', name: `Gäst ${n}` }), null);
  assert.equal(g.as('rod', { t: 'person', name: 'Bo', fig: 3 }), null);
  for (let n = 1; n < FIGURES; n++) add(n);
  assert.equal(new Set(g.room.people.map((p) => p.fig)).size, FIGURES, 'alla är olika');
  // Är de fler än figurerna börjar det om, och ingen figur används tre gånger före en annan är använd två.
  for (let n = FIGURES; n < FIGURES + 6; n++) add(n);
  const used = Array.from({ length: FIGURES }, (_, i) => g.room.people.filter((p) => p.fig === i).length);
  assert.deepEqual([Math.min(...used), Math.max(...used)], [1, 2]);
});

test('laget skriver in vilka det är, och samma namn är samma person', () => {
  const g = setup(2);
  assert.equal(g.as('rod', { t: 'person', name: '  Farmor   Inger ' }), null);
  assert.equal(g.as('rod', { t: 'person', name: 'Bo', fig: 3 }), null);
  assert.equal(g.as('rod', { t: 'person', name: 'bo' }), null, 'en gång till sätter bara samma person');
  assert.deepEqual(names(g.room, 'rod'), ['Farmor Inger', 'Bo']);
  assert.equal(g.room.people[1].fig, 3);
  assert.equal(g.as('rod', { t: 'person', name: '   ' }), 'skriv ett namn');
  assert.equal(g.as('aud', { t: 'person', name: 'Eva' }), 'välj lag först');
  assert.equal(g.as('bla', { t: 'person', name: 'Bo' }), 'Bo sitter i ett annat lag');
  // Bara det egna laget ändrar på sina, och två kan inte heta lika.
  assert.equal(g.as('bla', { t: 'person', id: id(g.room, 'Bo'), name: 'Bosse' }), 'Bo sitter i ett annat lag');
  assert.equal(g.as('rod', { t: 'person', id: id(g.room, 'Bo'), name: 'farmor inger' }), 'farmor inger finns redan');
  assert.equal(g.as('rod', { t: 'person', id: id(g.room, 'Bo'), name: 'Bosse', fig: 7 }), null);
  assert.equal(g.room.people[1].fig, 7);
  assert.equal(g.as('rod', { t: 'person', id: 'finns-inte', name: 'X' }), 'personen finns inte');
  // Den som går hem kan sätta sig i det andra laget sedan.
  assert.equal(g.as('rod', { t: 'seat', id: id(g.room, 'Bosse'), on: false }), null);
  assert.equal(g.as('bla', { t: 'seat', id: id(g.room, 'Bosse'), on: true }), null);
  assert.deepEqual([names(g.room, 'rod'), names(g.room, 'bla')], [['Farmor Inger'], ['Bosse']]);
  // Värden rättar och tar bort vem som helst, men ingen annan.
  assert.equal(g.as('bla', { t: 'personDel', id: id(g.room, 'Bosse') }), 'bara värden får ta bort någon');
  assert.equal(g.admin({ t: 'person', id: id(g.room, 'Bosse'), name: 'Bo' }), null);
  assert.equal(g.admin({ t: 'personDel', id: id(g.room, 'Bo') }), null);
  assert.equal(g.admin({ t: 'personDel', id: 'Bo' }), 'personen finns inte');
  assert.deepEqual(names(g.room, 'bla'), []);
});

test('de som sitter i laget följer med när mobilen byter lag, och reser sig när laget tas bort', () => {
  const g = setup(3);
  addDevice(g.room, 'tok-rod2', 'dev-rod2');
  g.as('rod2', { t: 'choose', role: 'team', team: 'rod' });
  g.as('rod', { t: 'person', name: 'Siri' });
  g.as('rod2', { t: 'person', name: 'Viggo' });
  assert.equal(g.as('rod', { t: 'leave' }), null);
  assert.deepEqual(names(g.room, 'rod'), ['Viggo'], 'den andra mobilens folk sitter kvar');
  assert.equal(g.as('rod', { t: 'choose', role: 'team', team: 'gron' }), null);
  assert.deepEqual(names(g.room, 'gron'), ['Siri']);
  assert.equal(g.admin({ t: 'setTeamCount', count: 2 }), `det sitter folk i lag ${g.room.teams[2].name}`);
  assert.deepEqual(names(g.room, 'gron'), ['Siri'], 'inget händer förrän någon har svarat ja');
  assert.equal(g.admin({ t: 'setTeamCount', count: 2, sure: true }), null);
  assert.deepEqual(names(g.room, 'gron'), []);
  assert.equal(g.room.people.length, 2, 'de finns kvar till nästa gång');
});

test('sällskapet har en gräns, och den som varit borta längst ger plats', () => {
  const g = setup(2);
  for (let i = 0; i < MAX_PEOPLE; i++) { g.clock.add(1000); assert.equal(g.as('rod', { t: 'person', name: `P${i}` }), null); }
  assert.equal(g.as('rod', { t: 'person', name: 'En till' }), 'sällskapet är fullt');
  g.as('rod', { t: 'seat', id: id(g.room, 'P5'), on: false });
  g.as('rod', { t: 'seat', id: id(g.room, 'P2'), on: false });
  assert.equal(g.as('rod', { t: 'person', name: 'En till' }), null);
  assert.equal(g.room.people.length, MAX_PEOPLE);
  assert.ok(!g.room.people.some((p) => p.name === 'P2'), 'P2 var med för längst sedan');
  assert.ok(g.room.people.some((p) => p.name === 'P5'));
});

test('vyn visar sällskapet utan att säga vilken mobil någon annan har', () => {
  const g = setup(2);
  g.as('rod', { t: 'person', name: 'Siri' });
  g.as('bla', { t: 'person', name: 'Tage' });
  g.as('bla', { t: 'seat', id: id(g.room, 'Tage'), on: false });
  const lobby = viewFor(g.room, 'tok-rod', 'player').people;
  assert.deepEqual(lobby.map((p) => [p.name, p.team, p.mine ?? false]), [['Siri', 'rod', true], ['Tage', null, false]]);
  assert.doesNotMatch(JSON.stringify(viewFor(g.room, null, 'stage').people), /dev-|tok-|seen/);
  // I ett spel visas bara de som är med.
  g.admin({ t: 'setGame', game: 'kludd' });
  g.admin({ t: 'start' });
  assert.deepEqual(viewFor(g.room, null, 'stage').people.map((p) => p.name), ['Siri']);
});

test('när ett spel är slut svarar varje mobil en gång på om de vill spela igen, och svaren sparas per spel', () => {
  const g = setup(2);
  assert.equal(g.as('rod', { t: 'fun', a: 'yes' }), 'frågan är stängd');
  assert.equal(g.admin({ t: 'again' }), 'spelet är inte slut än');
  assert.equal(g.admin({ t: 'toLobby' }), 'spelet är inte slut än');
  g.admin({ t: 'setGame', game: 'kludd' });
  g.admin({ t: 'start' });
  assert.equal(g.admin({ t: 'again' }), 'spelet är inte slut än');
  finish(g);
  assert.equal(tick(g.room, g.clock.now, g.rng), false, 'frågan öppnas bara en gång');
  assert.equal(g.as('rod', { t: 'fun', a: 'kul' }), 'okänt svar');
  assert.equal(g.as('rod', { t: 'fun', a: 'no' }), null);
  assert.equal(g.as('rod', { t: 'fun', a: 'yes' }), null, 'laget ändrar sig');
  assert.equal(g.as('aud', { t: 'fun', a: 'maybe' }), null, 'publiken får också svara');
  assert.deepEqual(g.room.ratings.kludd, { starts: 1, ends: 1, yes: 1, maybe: 1, no: 0 });
  const stage = viewFor(g.room, null, 'stage', new Set(['tok-rod', 'tok-bla', 'tok-aud']));
  assert.deepEqual(stage.fun, { yes: 1, maybe: 1, no: 0, told: false, mine: null, of: 3 });
  assert.match(slutrad(stage), /data-rum="again"[\s\S]*data-rum="toLobby"/);
  assert.equal(viewFor(g.room, 'tok-rod', 'player').fun.mine, 'yes');
  assert.match(slutfraga(viewFor(g.room, 'tok-bla', 'player')), /Vill ni spela Kludd igen\?/);
  assert.match(slutfraga(viewFor(g.room, 'tok-rod', 'player')), /Tack!/);
  // En gång till: samma spel och samma lag, och frågan är borta tills det spelet är slut.
  assert.equal(g.as('rod', { t: 'again' }), 'tryck på surfplattan');
  assert.equal(g.admin({ t: 'again' }), null);
  assert.equal(g.room.kludd.step, 'intro');
  assert.equal(viewFor(g.room, 'tok-rod', 'player').fun, undefined);
  assert.equal(g.room.ratings.kludd.starts, 2);
  finish(g);
  assert.equal(g.admin({ t: 'toLobby' }), null);
  assert.equal(g.room.phase, 'lobby');
  assert.equal(g.room.devices['tok-rod'].team, 'rod', 'lagen sitter kvar');
  assert.deepEqual(viewFor(g.room, 'tok-rod', 'player').ratings.kludd, { starts: 2, ends: 2, yes: 1, maybe: 1, no: 0 });
});

test('foajén skriver Lag framför ett kort namn, och ett långt namn får stå ensamt så att det ryms', () => {
  const g = setup(2);
  g.admin({ t: 'renameTeam', team: g.room.teams[1].id, name: 'Mormors gänget' });
  const names = () => [...foaje(viewFor(g.room, null, 'stage', new Set()), g.clock.now).matchAll(/fo-lagkort.*?<b[^>]*>(.*?)<\/b>/g)].map((m) => m[1]);
  assert.deepEqual(names(), [`Lag ${g.room.teams[0].name}`, 'Mormors gänget']);
  g.admin({ t: 'setTeamCount', count: 3 });
  assert.deepEqual(names().slice(0, 2), [g.room.teams[0].name, 'Mormors gänget'], 'med tre lag är korten mindre, och då står bara namnen');
});

test('Starta räknar först rösterna, om de pekar på ett annat spel än det som är valt', () => {
  const g = setup(2);
  const online = new Set(Object.keys(g.room.devices));
  const table = () => foaje(viewFor(g.room, null, 'stage', online), g.clock.now);
  g.admin({ t: 'setGame', game: 'kludd' });
  assert.match(table(), /data-rum="start"/);
  g.as('rod', { t: 'vote', game: 'kludd' });
  assert.match(table(), /data-rum="start"/, 'alla röster är på det valda spelet');
  g.as('bla', { t: 'vote', game: 'syna' });
  assert.doesNotMatch(table(), /data-rum="start"/);
  assert.match(table(), /data-rum="voteClose"/);
  assert.equal(g.admin({ t: 'start' }), 'räkna rösterna först, eller välj ett spel');
  assert.equal(g.room.phase, 'lobby');
  // Den som väljer ett spel för hand efter rösterna får starta det, tills någon röstar igen.
  g.admin({ t: 'setGame', game: 'grottan' });
  assert.match(table(), /data-rum="start"/);
  assert.match(table(), /data-rum="voteClose"/, 'rösterna går att räkna ändå');
  g.as('rod', { t: 'vote', game: 'syna' });
  assert.doesNotMatch(table(), /data-rum="start"/);
  assert.equal(g.admin({ t: 'voteClose' }), null);
  assert.equal(g.admin({ t: 'start' }), 'rösterna räknas just nu');
  g.clock.add(VOTE_MS);
  tick(g.room, g.clock.now, g.rng);
  assert.equal(g.room.game, 'syna');
  assert.equal(g.admin({ t: 'start' }), null);
  assert.equal(g.room.phase, 'game');
});

test('ett lag färre: först ett som ingen har satt sig i, och är alla upptagna frågar plattan innan någon mister sin plats', () => {
  const g = setup(4);
  const teams = () => g.room.teams.map((t) => t.id);
  const [, second, third, fourth] = teams();
  const table = (ask) => foaje(viewFor(g.room, null, 'stage'), g.clock.now, { ask });
  apply(g.room, `tok-${second}`, { t: 'leave' });
  assert.deepEqual(viewFor(g.room, null, 'stage').fewer, { id: second, used: false });
  assert.match(table(), /data-rum="setTeamCount" data-n="3"/);
  assert.equal(g.admin({ t: 'setTeamCount', count: 3 }), null);
  assert.ok(!teams().includes(second) && teams().includes(third) && teams().includes(fourth), 'de som sitter där sitter kvar');
  // Nu sitter det folk i alla lag.
  assert.deepEqual(viewFor(g.room, null, 'admin').fewer, { id: fourth, used: true });
  assert.equal(viewFor(g.room, `tok-${third}`, 'player').fewer, undefined);
  assert.doesNotMatch(table(), /data-n="2"/);
  assert.match(table(), new RegExp(`data-ask="${fourth}"`));
  assert.match(table(fourth), /Ta bort lag .*data-n="2" data-sure="1"/s);
  assert.match(table(third), new RegExp(`data-ask="${fourth}"`), 'frågan gäller bara det lag som står på tur');
  assert.match(g.admin({ t: 'setTeamCount', count: 2 }), /^det sitter folk i lag /);
  assert.equal(g.admin({ t: 'setTeamCount', count: 2, sure: true }), null);
  assert.equal(g.room.devices[`tok-${fourth}`].team, null);
  assert.equal(viewFor(g.room, null, 'stage').fewer, null, 'färre än två lag går inte');
});

test('mobilen frågar vem man är när laget är valt, och den som redan har sagt det slipper', () => {
  const g = setup(2);
  const page = () => foajeMobil(viewFor(g.room, 'tok-rod', 'player'), g.clock.now);
  const press = (what) => tryck({ do: what }, viewFor(g.room, 'tok-rod', 'player'), { send() {} }, () => {});
  assert.doesNotMatch(page(), /Vem är du\?<\/h2>/);
  lagetValt();
  assert.match(page(), /<h2>Vem är du\?<\/h2>/);
  assert.match(page(), /Hoppa över/);
  press('mf-stang');
  assert.doesNotMatch(page(), /mf-blad/);
  g.as('rod', { t: 'person', name: 'Signe' });
  lagetValt();
  assert.doesNotMatch(page(), /mf-blad/, 'Signe sitter redan på mobilen');
  // Ett tryck på ansiktet räcker för den som är ensam om mobilen. Är de fler står rutan kvar.
  const face = (name) => { const sent = []; tryck({ do: 'mf-satt', id: id(g.room, name) }, viewFor(g.room, 'tok-bla', 'player'), { send: (m) => sent.push(m) }, () => {}); for (const m of sent) assert.equal(g.as('bla', m), null); };
  for (const name of ['Tage', 'Tyra', 'Bo']) { g.as('bla', { t: 'person', name }); g.as('bla', { t: 'seat', id: id(g.room, name), on: false }); }
  const other = () => foajeMobil(viewFor(g.room, 'tok-bla', 'player'), g.clock.now);
  lagetValt();
  assert.match(other(), /Tage<\/span>/);
  face('Tage');
  assert.doesNotMatch(other(), /mf-blad/);
  press('mf-ny');
  assert.match(other(), /Är ni fler om mobilen\?/);
  face('Tyra');
  assert.match(other(), /Är ni fler om mobilen\?/);
  assert.deepEqual(names(g.room, 'bla'), ['Tage', 'Tyra']);
  press('mf-stang');
});

test('alla spel går att spela en gång till när de är slut', () => {
  for (const game of Object.keys(GAMES)) {
    const g = setup(2, 3);
    finish(g, game);
    assert.equal(atEnd(g.room), true, game);
    assert.equal(g.admin({ t: 'again' }), null, game);
    assert.equal(g.room.phase, 'game', game);
    assert.notEqual(g.room[game].step, 'end', game);
    assert.equal(g.room.ratings[game].starts, 2, game);
  }
});

test('Rummet svarar har redan frågat hela rummet: de händerna räknas, och mobilerna slipper frågan', () => {
  const g = setup(2);
  g.admin({ t: 'setGame', game: 'rummet' });
  g.admin({ t: 'start' });
  const s = g.room.rummet;
  s.history.push({ id: 'secret:igen', kind: 'secret', count: 9, people: 12, guesses: {}, points: {} });
  finish(g);
  assert.deepEqual(g.room.ratings.rummet, { starts: 1, ends: 1, yes: 9, maybe: 0, no: 3 });
  assert.equal(g.as('rod', { t: 'fun', a: 'no' }), 'rummet har redan svarat');
  assert.equal(slutfraga(viewFor(g.room, 'tok-rod', 'player')), '');
  assert.deepEqual(viewFor(g.room, null, 'stage').fun.yes, 9);
});

test('Rummet svarar börjar med så många som har satt sig, om det är rimligt många', () => {
  const g = setup(2);
  g.room.settings.people = 14;
  g.admin({ t: 'setGame', game: 'rummet' });
  g.as('rod', { t: 'person', name: 'Siri' });
  g.admin({ t: 'start' });
  assert.equal(g.room.rummet.people, 14, 'en person är inte hela sällskapet');
  g.admin({ t: 'endGame' });
  for (const n of ['Bo', 'Signe']) g.as('rod', { t: 'person', name: n });
  for (const n of ['Tyra', 'Tage']) g.as('bla', { t: 'person', name: n });
  g.admin({ t: 'start' });
  assert.equal(g.room.rummet.people, 5);
});

test('en ny kväll väljer alla lag på nytt, och ett spel som är slut och lämnat går tillbaka till foajén', () => {
  const g = setup(2);
  g.as('rod', { t: 'person', name: 'Siri' });
  g.as('bla', { t: 'vote', game: 'kludd' });
  finish(g, 'syna');
  g.clock.add(OVER_MS - 1000);
  assert.equal(tick(g.room, g.clock.now, g.rng), false);
  g.clock.add(2000);
  assert.equal(tick(g.room, g.clock.now, g.rng), true);
  assert.equal(g.room.phase, 'lobby');
  assert.deepEqual(names(g.room, 'rod'), ['Siri'], 'samma kväll: alla sitter kvar');
  g.clock.add(NIGHT_MS + 1000);
  assert.equal(tick(g.room, g.clock.now, g.rng), true);
  assert.equal(g.room.devices['tok-rod'].role, null);
  assert.deepEqual(g.room.people.map((p) => [p.name, p.team]), [['Siri', null]]);
  assert.deepEqual(g.room.vote.votes, {});
  assert.equal(tick(g.room, g.clock.now, g.rng), false, 'en gång räcker');
});

test('ett sparat läge från före foajén får ett tomt sällskap, och skräp i det rensas bort', () => {
  const old = newRoom(2);
  delete old.people; delete old.ratings; delete old.fun;
  const room = normalize(JSON.parse(JSON.stringify(old)));
  assert.deepEqual([room.people, room.ratings, room.fun], [[], {}, null]);
  room.people = [null, 7, { id: 'p1' }, { id: 'p2abc', name: 'Siri', fig: 1, pic: 0, team: null }];
  assert.deepEqual(normalize(room).people.map((p) => p.name), ['Siri']);
});

test('loggen visar hur varje spel gick hem, och svaren hör till spelet som var slut', async () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'hem-'));
  const log = createLog(dir);
  const g = setup(2);
  let now = Date.UTC(2026, 11, 26, 18);
  const note = (by, min = 1) => { now += min * 60_000; log.note(g.room, by, now); };
  g.admin({ t: 'setGame', game: 'kludd' });
  g.admin({ t: 'start' }); note('start');
  finish(g); note('klocka', 12);
  g.as('rod', { t: 'fun', a: 'yes' }); note('fun', 0);
  g.as('bla', { t: 'fun', a: 'yes' }); note('fun', 0);
  g.admin({ t: 'again' }); note('again');
  finish(g); note('klocka', 20);
  g.as('rod', { t: 'fun', a: 'no' }); note('fun', 0);
  g.admin({ t: 'toLobby' }); note('toLobby');
  g.admin({ t: 'setGame', game: 'grottan' });
  g.admin({ t: 'start' }); note('start');
  g.admin({ t: 'endGame' }); note('endGame', 3);
  const text = await log.raw();
  assert.equal(evenings(parse(text)).length, 3, 'en gång till räknas som ett eget spel');
  assert.deepEqual(liked(parse(text)), [
    { game: 'kludd', starts: 2, ends: 2, minutes: [12, 20], yes: 2, maybe: 0, no: 1 },
    { game: 'grottan', starts: 1, ends: 0, minutes: [], yes: 0, maybe: 0, no: 0 },
  ]);
  const shown = summary(text, now, 'Europe/Stockholm');
  assert.match(shown, /3 spel i loggen, det senaste först\./);
  assert.match(shown, /Kludd +2 +2 +16 +2 +0 +1 +67 %/);
  assert.match(shown, /Grottan +1 +0 +– +0 +0 +0 +–/);
  assert.match(shown, /Grottan 2026-12-26, [\d:]+–[\d:]+, 3 min\. 2 lag: .*\. Avslutat i förtid\./);
  assert.match(shown, /Kludd 2026-12-26, [\d:]+–[\d:]+, 12 min\. .* Spelat till slut\.\n(Slutställning: .*\n)?Vill spela igen: 2 ja, 0 kanske, 0 nej\./);
  assert.match(shown, /20 min\. .* Spelat till slut\.\n(Slutställning: .*\n)?Vill spela igen: 0 ja, 0 kanske, 1 nej\./);
  rmSync(dir, { recursive: true });
  // Ställningen står med när spelet har sagt den, också för ett spel som har tagits bort.
  const row = (min, o) => JSON.stringify({ at: new Date(now + min * 60_000).toISOString(), by: 'next', game: 'gubben', phase: 'game', teams: { rod: 'Tomtarna', bla: 'Blå' }, ...o });
  const old = summary([row(0, { step: 'intro' }), row(9, { step: 'end', standings: [{ team: 'bla', score: 7.5, place: 1 }, { team: 'rod', score: 4, place: 2 }] })].join('\n'), now, 'Europe/Stockholm');
  assert.match(old, /Gubben .* 9 min\. 2 lag: Tomtarna, Blå\. Spelat till slut\.\nSlutställning: 1\. Blå 7,5, 2\. Tomtarna 4\./);
});

const JPEG = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(2000, 7), Buffer.from([0xff, 0xd9])]);

test('ett ansikte: bara det egna laget lägger upp det, det måste vara en bild, och det försvinner med personen', async () => {
  const dataDir = mkdtempSync(path.join(tmpdir(), 'ansikte-'));
  let app = await startServer({ port: 0, dataDir, adminPin: '1234', pinDelay: 0 });
  const url = (p) => `http://127.0.0.1:${app.port}${p}`;
  const clients = [];
  const open = async (hello) => { const c = client(app.port, hello); clients.push(c); await c.ready; return c; };
  try {
    const host = await open({ kind: 'admin', pin: '1234' });
    const a = await open({ kind: 'player' });
    const b = await open({ kind: 'player' });
    const tokA = (a.seen.find((m) => m.t === 'welcome') ?? await a.next((m) => m.t === 'welcome')).token;
    const tokB = (b.seen.find((m) => m.t === 'welcome') ?? await b.next((m) => m.t === 'welcome')).token;
    a.send({ t: 'choose', role: 'team', team: 'rod' });
    b.send({ t: 'choose', role: 'team', team: 'bla' });
    a.send({ t: 'person', name: 'Siri' });
    const siri = (await a.next((m) => m.state?.people?.some((p) => p.name === 'Siri'))).state.people[0];
    assert.equal((await fetch(url(`/ansikte/${siri.id}.jpg`))).status, 404, 'inget foto än');
    const post = (token, body, who = siri.id) => fetch(url(`/ansikte/${who}`), { method: 'POST', headers: { 'x-token': token }, body }).then((r) => r.status);
    assert.notEqual(await post('', JPEG), 204);
    assert.notEqual(await post(tokB, JPEG), 204, 'det andra laget får inte byta bild');
    assert.notEqual(await post(tokA, Buffer.from('<svg onload="x">')), 204, 'bara jpeg');
    assert.notEqual(await post(tokA, Buffer.concat([JPEG, Buffer.alloc(300_000)])), 204, 'för stor');
    assert.notEqual(await post(tokA, JPEG, 'p0000zzzz'), 204, 'okänd person');
    const saved = b.next((m) => m.state?.people?.some((p) => p.id === siri.id && p.pic));
    assert.equal(await post(tokA, JPEG), 204);
    await saved;
    const got = await fetch(url(`/ansikte/${siri.id}.jpg`));
    assert.deepEqual([got.status, got.headers.get('content-type'), got.headers.get('x-content-type-options')], [200, 'image/jpeg', 'nosniff']);
    assert.deepEqual(Buffer.from(await got.arrayBuffer()), JPEG);
    const file = path.join(dataDir, 'ansikten', `${siri.id}.jpg`);
    assert.ok(existsSync(file));
    // Servern startas om: fotot finns kvar. Saknas filen visas figuren i stället för en trasig bild.
    for (const c of clients.splice(0)) c.ws.close();
    await app.close();
    app = await startServer({ port: 0, dataDir, adminPin: '1234', pinDelay: 0 });
    assert.equal((await fetch(url(`/ansikte/${siri.id}.jpg`))).status, 200);
    const host2 = await open({ kind: 'admin', pin: '1234' });
    if (!host2.seen.some((m) => m.t === 'state')) await host2.next((m) => m.t === 'state');
    const gone = host2.next((m) => m.t === 'state' && !m.state.people.length);
    host2.send({ t: 'personDel', id: siri.id });
    await gone;
    for (let i = 0; i < 40 && existsSync(file); i++) await new Promise((r) => { setTimeout(r, 25); });
    assert.ok(!existsSync(file), 'fotot är borttaget från disken');
    assert.ok(host.ws);
  } finally {
    for (const c of clients) c.ws.close();
    await app.close();
    rmSync(dataDir, { recursive: true, force: true });
  }
});

test('ett foto som saknas på disken byts mot figuren när servern startar', async () => {
  const dataDir = mkdtempSync(path.join(tmpdir(), 'ansikte-'));
  const room = newRoom(2);
  room.people = [{ id: 'pabcd1', name: 'Siri', fig: 2, pic: 5, team: null, dev: null, seen: 1 }];
  writeFileSync(path.join(dataDir, 'room.json'), JSON.stringify(room));
  const app = await startServer({ port: 0, dataDir, adminPin: '1234' });
  const stage = client(app.port, { kind: 'stage' });
  try {
    const first = await stage.next((m) => m.t === 'state');
    assert.deepEqual(first.state.people.map((p) => [p.name, p.pic]), [['Siri', 0]]);
  } finally {
    stage.ws.close();
    await app.close();
    rmSync(dataDir, { recursive: true, force: true });
  }
});

test('surfplattan väljer spel, ändrar antalet lag, startar och avslutar, men nollställer inget och tar inte bort någon', async () => {
  const dataDir = mkdtempSync(path.join(tmpdir(), 'platta-'));
  const app = await startServer({ port: 0, dataDir, adminPin: '1234' });
  const stage = client(app.port, { kind: 'stage' });
  const phone = client(app.port, { kind: 'player' });
  try {
    await Promise.all([stage.ready, phone.ready]);
    const state = (test) => stage.next((m) => m.t === 'state' && test(m.state));
    let w = state((s) => s.teams.length === 3); stage.send({ t: 'setTeamCount', count: 3 }); await w;
    w = state((s) => s.game === 'grottan'); stage.send({ t: 'setGame', game: 'grottan' }); await w;
    w = state((s) => s.phase === 'game'); stage.send({ t: 'start' }); await w;
    for (const t of ['reset', 'kick', 'personDel', 'setHogtalare', 'fotoBort']) {
      const err = stage.next((m) => m.t === 'error');
      stage.send({ t });
      assert.ok((await err).message ?? (await err).error, t);
    }
    w = state((s) => s.phase === 'lobby'); stage.send({ t: 'endGame' }); await w;
    // En mobil får inget av det.
    for (const m of [{ t: 'start' }, { t: 'setGame', game: 'syna' }, { t: 'setTeamCount', count: 2 }, { t: 'endGame' }]) {
      const err = phone.next((x) => x.t === 'error');
      phone.send(m);
      await err;
    }
    const last = stage.seen.filter((m) => m.t === 'state').at(-1).state;
    assert.deepEqual([last.phase, last.game, last.teams.length], ['lobby', 'grottan', 3]);
  } finally {
    stage.ws.close(); phone.ws.close();
    await app.close();
    rmSync(dataDir, { recursive: true, force: true });
  }
});
