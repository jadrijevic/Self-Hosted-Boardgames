// Rummet svarar: lagen gissar, rummet svarar med kroppen, och närmast får poäng.
import test from 'node:test';
import assert from 'node:assert/strict';
import { viewFor, tick, apply, normalize, logEntry } from '../server/room.js';
import { CARD_MS, COUNTDOWN_MS, GUESS_MS, PROGRAM, SURE_MS, TRY_MS, effect, score } from '../games/rummet/game.js';
import { GONE_MS } from '../games/kit.js';
import { LAST, QUESTIONS, questionById } from '../games/rummet/questions.js';
import { CUES, MOODS } from '../server/hemma.js';
import { caption, line } from '../public/rummet-repliker.js';
import * as V from '../public/rummet.js';
import { setup } from './helpers.js';

function rummet(teams = 2, { seed = 6, people = 10, lage, lampor } = {}) {
  const g = setup(teams, seed);
  if (lampor) { g.room.rum = [{ id: 'kok', name: 'Kök', lights: [{ id: 'light.kok', color: true }] }]; g.admin({ t: 'setLjusrum', id: 'kok', on: true }); }
  g.admin({ t: 'setGame', game: 'rummet' });
  if (lage) g.admin({ t: 'setLage', lage });
  g.room.settings.people = people;
  assert.equal(g.admin({ t: 'start' }), null);
  g.s = g.room.rummet;
  g.wait = (ms) => { g.clock.add(ms); return tick(g.room, g.clock.now); };
  g.tap = (id = '') => g.admin({ t: 'lok', id });
  g.stage = () => viewFor(g.room, null, 'stage').rummet;
  g.phone = (id) => viewFor(g.room, `tok-${id}`, 'player').rummet;
  return g;
}
// Till gissningen i nästa fråga av en sort.
function toGuess(g, kind) {
  while (!(g.s.step === 'guess' && questionById(g.s.questions[g.s.round]).kind === kind)) {
    assert.notEqual(g.s.step, 'end', `ingen fråga av sorten ${kind}`);
    g.admin({ t: 'next' });
  }
}
const guess = (g, id, value) => { assert.equal(g.as(id, { t: 'guess', value }), null); if (typeof value === 'number') assert.equal(g.as(id, { t: 'lock' }), null); };

test('närmast får 2, prick 3, lika nära får alla, och i Peka ger rätt lag 2', () => {
  const s = (id, guesses, extra) => ({ questions: [id, LAST.id], round: 0, guesses: Object.fromEntries(Object.entries(guesses).map(([t, value]) => [t, { value, locked: true }])), ...extra });
  const hands = QUESTIONS.find((q) => q.kind === 'hands').id;
  const point = QUESTIONS.find((q) => q.kind === 'point').id;
  assert.deepEqual(score(s(hands, { a: 5, b: 7, c: 9 }, { count: 6 })), { a: 2, b: 2 });
  assert.deepEqual(score(s(hands, { a: 6, b: 7 }, { count: 6 })), { a: 3 });
  assert.deepEqual(score(s(hands, {}, { count: 6 })), {});
  assert.deepEqual(score(s(point, { a: 'b', b: 'a' }, { who: 'b' })), { a: 2 });
  assert.deepEqual(score(s(point, { a: 'b', b: 'a' }, { who: 'lika' })), {}, 'när fingrarna är lika många får ingen poäng');
  assert.deepEqual(score({ ...s(hands, { a: 6, b: 7 }, { count: 6 }), questions: [LAST.id] }), { a: 6 }, 'sista frågan ger dubbelt');
});

test('frågebanken räcker till flera kvällar, och varje fråga går att läsa, visa och berätta om', () => {
  assert.equal(new Set(QUESTIONS.map((q) => q.id)).size, QUESTIONS.length);
  const need = {};
  for (const k of PROGRAM) need[k] = (need[k] ?? 0) + 1;
  for (const [kind, n] of Object.entries(need)) {
    const all = QUESTIONS.filter((q) => q.kind === kind);
    assert.ok(all.length >= n * 10, `${kind}: ${all.length} frågor`);
    // Också med bara barn räcker de till fem kvällar.
    assert.ok(all.filter((q) => q.who !== 'v').length >= n * 5, `${kind} för barn`);
  }
  for (const q of [...QUESTIONS, LAST]) {
    assert.match(q.text, /^(Hur många här|Vem av oss) .*\?$/, q.id);
    assert.ok(q.text.length <= 90, `${q.id}: ${q.text.length} tecken`);
    assert.match(q.tell, /[.!?…]$/, `${q.id}: ${q.tell}`);
    assert.doesNotMatch(q.fact, /\?|undefined/, q.id);
    // En ikon som finns i färg, också på en gammal surfplatta: tecken som annars blir svartvita har sitt tillval.
    assert.match(q.icon, /^(\p{Emoji_Presentation}|\p{Emoji}\uFE0F)/u, `${q.id}: ${q.icon}`);
  }
});

test('kvällen: händer, peka, prova och blunda i ordning, och sist frågan om de vill spela igen', () => {
  const g = rummet();
  assert.deepEqual(g.s.questions.map((id) => questionById(id).kind), PROGRAM);
  assert.equal(g.s.questions.at(-1), LAST.id);
  g.tap();
  assert.equal(g.s.step, 'card');
  assert.equal(g.stage().question, undefined, 'först visas bara hur rummet ska svara');
  assert.equal(g.wait(CARD_MS), true);
  assert.equal(g.s.step, 'guess');
  // Alla provar har ett steg till, och Peka räknar inga händer.
  toGuess(g, 'try');
  for (const id of ['rod', 'bla']) guess(g, id, 4);
  assert.equal(g.s.step, 'try');
  g.wait(TRY_MS);
  assert.equal(g.s.step, 'countdown');
  g.wait(COUNTDOWN_MS);
  assert.equal(g.s.step, 'count');
});

test('gissningen: hemlig för de andra, går att ändra tills den är låst, och tiden låser det som står i mobilen', () => {
  const g = rummet(3, { people: 12 });
  toGuess(g, 'hands');
  assert.equal(g.as('rod', { t: 'guess', value: 13 }), 'gissa 0–12');
  assert.equal(g.as('rod', { t: 'guess', value: 'bla' }), 'gissa 0–12');
  assert.equal(g.as('rod', { t: 'lock' }), 'gissa först');
  g.as('rod', { t: 'guess', value: 3 });
  guess(g, 'rod', 4);
  assert.equal(g.as('rod', { t: 'guess', value: 5 }), 'gissningen är låst');
  assert.equal(g.phone('bla').guesses.rod.value, null);
  assert.equal(g.stage().guesses.rod.value, null);
  assert.equal(g.stage().guesses.rod.locked, true);
  assert.equal(g.phone('rod').guesses.rod.value, 4);
  assert.equal(g.as('bla', { t: 'choose', role: 'team', team: 'rod' }), 'medan lagen gissar går det inte att byta lag');
  assert.equal(g.as('aud', { t: 'guess', value: 2 }), 'bara ett lag kan gissa');
  g.as('bla', { t: 'guess', value: 9 }); // drar, men låser inte
  assert.equal(g.wait(GUESS_MS), true);
  assert.equal(g.s.step, 'countdown');
  assert.deepEqual(g.s.guesses, { rod: { value: 4, locked: true }, bla: { value: 9, locked: true } }, 'det tredje laget gissade inte');
  g.admin({ t: 'next' });
  assert.equal(g.stage().guesses.rod.value, 4, 'när händerna räknas ser alla vad lagen gissade');
});

test('värden gissar åt ett lag utan mobil, och då väntar ingen på klockan', () => {
  const g = rummet(2);
  g.room.devices['tok-bla'].role = 'audience';
  toGuess(g, 'hands');
  guess(g, 'rod', 4);
  assert.equal(g.s.step, 'countdown', 'laget utan mobil väntas inte in');
  g.admin({ t: 'next' }); g.admin({ t: 'next' }); g.admin({ t: 'next' });
  toGuess(g, 'point');
  g.admin({ t: 'guess', team: 'bla', value: 'rod' });
  assert.equal(g.s.step, 'guess');
  guess(g, 'rod', 'rod');
  g.wait(SURE_MS);
  assert.equal(g.s.step, 'countdown');
  assert.equal(g.s.guesses.bla.value, 'rod');
});

test('ett lag vars mobiler har somnat får åtta sekunder när de andra är klara, och sedan går det vidare', () => {
  const g = rummet(3);
  toGuess(g, 'hands');
  g.room.online = ['dev-rod', 'dev-gron'];
  guess(g, 'rod', 4);
  assert.equal(g.wait(1_000), false, 'Grön är vaket och har inte låst');
  guess(g, 'gron', 5);
  assert.equal(g.s.step, 'guess');
  assert.equal(g.wait(0), true);
  assert.equal(g.s.endsAt - g.clock.now, GONE_MS);
  assert.match(V.stage(viewFor(g.room, null, 'stage'), g.clock.now), /ingen mobil/);
  // Mobilen vaknar och laget hinner svara.
  g.room.online.push('dev-bla');
  guess(g, 'bla', 6);
  assert.equal(g.s.step, 'countdown');
  // Vaknar den inte räknas laget bort för den här frågan.
  toGuess(g, 'point');
  g.room.online = ['dev-rod', 'dev-gron'];
  guess(g, 'rod', 'gron'); guess(g, 'gron', 'gron');
  assert.equal(g.wait(0), true);
  assert.equal(g.wait(GONE_MS), true);
  assert.deepEqual([g.s.step, g.s.guesses.bla], ['countdown', undefined]);
});

test('surfplattan räknar, rättar och går vidare. Mobilerna kan inte göra det åt den', () => {
  const g = rummet(2, { people: 6 });
  assert.equal(g.as('rod', { t: 'lok' }), 'bara storbilden har den knappen');
  g.tap('more'); g.tap('more'); g.tap('less');
  assert.equal(g.s.people, 7);
  g.tap();
  assert.equal(g.tap(), 'det går inte nu', 'kortet går vidare av sig självt');
  g.admin({ t: 'next' });
  assert.equal(g.tap(), 'det går inte nu', 'ett tryck på plattan avbryter inte lagen som gissar');
  assert.equal(g.tap('hand'), 'det finns inget att räkna nu');
  guess(g, 'rod', 2); guess(g, 'bla', 6);
  g.admin({ t: 'next' });
  for (let i = 0; i < 6; i++) g.tap('hand');
  g.tap('unhand'); g.tap('hand'); g.tap('hand'); g.tap('hand');
  assert.deepEqual([g.s.count, g.s.people], [8, 8], 'någon hade kommit in i rummet');
  assert.equal(g.stage().count, 8);
  assert.equal(g.phone('rod').count, 8, 'mobilen räknar med');
  g.tap();
  assert.deepEqual(g.s.points, { bla: 2 });
  assert.deepEqual(g.s.scores, { rod: 0, bla: 0 }, 'poängen läggs till först när frågan lämnas');
  g.tap('redo');
  assert.equal(g.s.step, 'count');
  for (let i = 0; i < 6; i++) g.tap('unhand');
  g.tap();
  assert.deepEqual(g.s.points, { rod: 3 });
  g.tap();
  assert.deepEqual([g.s.scores, g.s.step, g.s.round], [{ rod: 3, bla: 0 }, 'card', 1]);
  assert.equal(g.tap('__proto__'), 'det går inte nu');
});

test('antalet i rummet minns servern till nästa gång, och det håller sig inom gränserna', () => {
  const g = rummet(2, { people: 14 });
  g.admin({ t: 'people', value: 15 });
  assert.equal(g.admin({ t: 'people', value: 41 }), 'antalet ska vara 2–40');
  assert.equal(g.as('rod', { t: 'people', value: 3 }), 'bara värden får ändra antalet');
  g.admin({ t: 'endGame' });
  g.admin({ t: 'start' });
  assert.equal(g.room.rummet.people, 15);
  g.tap();
  assert.equal(g.tap('more'), 'antalet ställs in före första frågan');
});

test('Peka: den som fick flest fingrar trycker på sitt lag', () => {
  const g = rummet(3);
  toGuess(g, 'point');
  assert.equal(g.as('rod', { t: 'guess', value: 4 }), 'okänt lag');
  guess(g, 'rod', 'gron'); guess(g, 'bla', 'bla'); guess(g, 'gron', 'gron');
  g.admin({ t: 'next' }); g.admin({ t: 'next' });
  assert.equal(g.s.step, 'who');
  assert.equal(g.stage().guesses.rod.value, null, 'vad lagen trodde visas först med svaret');
  assert.equal(g.tap('who:constructor'), 'okänt lag');
  assert.equal(g.tap(), 'det går inte nu');
  g.tap('who:gron');
  assert.deepEqual(g.s.points, { rod: 2, gron: 2 });
  g.tap('redo');
  g.tap('who:lika');
  assert.deepEqual([g.s.step, g.s.points], ['result', {}]);
  // Alla i rummet går att peka på, också den som inte är med i något lag.
  g.tap('redo');
  assert.match(V.stage(viewFor(g.room, null, 'stage'), g.clock.now), /Jag har inget lag/);
  assert.equal(g.tap('who:utan'), null);
  assert.deepEqual([g.s.step, g.s.who, g.s.points], ['result', 'utan', {}]);
  assert.match(V.stage(viewFor(g.room, null, 'stage'), g.clock.now), /Någon<\/small><b>utan lag/);
  assert.match(line(g.stage(), g.room.teams).text, /inte är med i något lag/);
});

test('Peka: laget kan ändra sig tills alla har svarat, och en stund till', () => {
  const g = rummet(2);
  toGuess(g, 'point');
  const mobil = () => V.player(viewFor(g.room, 'tok-rod', 'player', new Set(['tok-rod', 'tok-bla'])), g.clock.now);
  guess(g, 'rod', 'bla');
  assert.match(mobil(), /class="vald"[^>]*>Lag Blå/);
  assert.match(mobil(), /Väntar på Blå/);
  assert.equal(g.as('rod', { t: 'guess', value: 'rod' }), null);
  assert.equal(g.s.guesses.rod.value, 'rod');
  g.clock.add(5_000);
  guess(g, 'bla', 'bla');
  assert.deepEqual([g.s.step, g.s.endsAt - g.clock.now], ['guess', SURE_MS]);
  assert.match(mobil(), /Alla har svarat/);
  assert.equal(g.wait(SURE_MS - 1), false);
  assert.equal(g.as('bla', { t: 'guess', value: 'rod' }), null, 'ett feltryck går att rätta');
  assert.equal(g.s.endsAt - g.clock.now, 1, 'men tiden börjar inte om');
  assert.equal(g.wait(1), true);
  assert.deepEqual([g.s.step, g.s.guesses.bla.value], ['countdown', 'rod']);
});

test('frågan står kvar när rummet räknar ner och blundar', () => {
  const g = rummet(2);
  for (const kind of ['hands', 'point', 'try', 'secret']) {
    toGuess(g, kind);
    const text = g.stage().question.text.slice(0, 24);
    const both = () => [V.stage(viewFor(g.room, null, 'stage'), g.clock.now), V.player(viewFor(g.room, 'tok-rod', 'player'), g.clock.now)];
    while (g.s.step !== 'result') {
      for (const html of both()) assert.ok(html.includes(text), `${kind}: ${g.s.step}`);
      if (g.s.step === 'who') g.tap('who:rod'); else g.admin({ t: 'next' });
    }
  }
  assert.match(line({ ...g.stage(), step: 'count' }, g.room.teams).text, /^Blunda\. Hur många här/);
});

test('Blunda: bara plattan hos den som räknar vet hur många händer som är uppe', () => {
  const g = rummet(2, { people: 8 });
  toGuess(g, 'secret');
  guess(g, 'rod', 3); guess(g, 'bla', 5);
  assert.match(line(g.stage(), g.room.teams).key, /^countdown/);
  g.admin({ t: 'next' });
  for (let i = 0; i < 5; i++) g.tap('hand');
  assert.equal(g.stage().count, 5);
  assert.equal(g.phone('rod').count, null);
  assert.equal(viewFor(g.room, 'tok-aud', 'player').rummet.count, null);
  assert.equal(g.stage().guesses.rod.value, null, 'gissningarna är hemliga tills ögonen öppnas');
  assert.match(line(g.stage(), g.room.teams).text, /^Blunda/, 'den som blundar kan inte läsa, så rösten säger vad som gäller');
  assert.doesNotMatch(V.player(viewFor(g.room, 'tok-rod', 'player'), g.clock.now), /\b5\b/, 'mobilen avslöjar inget');
  assert.doesNotMatch(JSON.stringify(logEntry(g.room)), /"count":5/, 'loggen får antalet först när alla har sett det');
  g.tap();
  assert.match(line(g.stage(), g.room.teams).text, /^Öppna ögonen! 5 av 8!/);
  assert.equal(g.phone('bla').guesses.rod.value, 3);
});

test('en fråga går att byta innan någon har låst, men inte den sista', () => {
  const g = rummet();
  toGuess(g, 'hands');
  const first = g.s.questions[0];
  g.as('rod', { t: 'guess', value: 2 });
  assert.equal(g.stage().swaps, true);
  g.tap('swap');
  assert.notEqual(g.s.questions[0], first);
  assert.deepEqual([g.s.step, g.s.guesses], ['guess', {}], 'den nya frågan börjar om');
  guess(g, 'rod', 2);
  assert.equal(g.tap('swap'), 'frågan byts innan någon har låst');
  // Extrafrågorna tar slut utan att något går sönder.
  g.s.guesses = {};
  for (let i = 0; i < 9; i++) g.tap('swap');
  assert.equal(g.tap('swap'), 'det finns inga fler frågor av den sorten');
  assert.equal(g.stage().swaps, false);
  g.s.round = g.s.questions.length - 1;
  assert.equal(g.tap('swap'), 'sista frågan går inte att byta');
});

test('frågorna passar sällskapet, och samma fråga kommer inte igen nästa kväll', () => {
  for (const seed of [1, 2, 3, 4, 5]) {
    const who = (g) => [...g.s.questions.slice(0, -1), ...Object.values(g.s.spare).flat()].map((id) => questionById(id).who);
    assert.ok(!who(rummet(2, { seed, lage: 'barn' })).includes('v'), 'inget som bara vuxna har hunnit med');
    assert.ok(!who(rummet(2, { seed, lage: 'vuxen' })).includes('b'), 'inget som bara är för barn');
    const mixed = who(rummet(2, { seed, lage: 'blandat' }));
    assert.ok(mixed.filter((w) => w === 'v').length <= mixed.length / 3, 'högst en av tre är något för bara vuxna');
  }
  const g = rummet();
  const seen = new Set();
  for (let night = 0; night < 4; night++) {
    for (const id of g.room.rummet.questions.slice(0, -1)) { assert.ok(!seen.has(id), `${id} kom igen`); seen.add(id); }
    for (let i = 0; i < 80 && g.room.rummet.step !== 'end'; i++) g.admin({ t: 'next' });
    assert.equal(g.room.rummet.step, 'end');
    g.admin({ t: 'endGame' });
    g.admin({ t: 'start' });
  }
});

test('slutet: varje lag får en utmärkelse, det som överraskade mest står först, och loggen säger om de vill spela igen', () => {
  const g = rummet(2, { people: 10 });
  const s = g.s;
  g.tap();
  while (s.step !== 'end') {
    if (s.step === 'guess') {
      const point = questionById(s.questions[s.round]).kind === 'point';
      guess(g, 'rod', point ? 'bla' : 5); guess(g, 'bla', point ? 'rod' : 9);
      if (point) g.wait(SURE_MS);
    } else if (s.step === 'who') g.tap('who:bla');
    else if (s.step === 'count') {
      const n = s.round === 3 ? 0 : s.round === 6 ? 8 : 5;
      while (s.count < n) g.tap('hand');
      g.tap();
    } else g.admin({ t: 'next' });
  }
  const v = g.stage();
  assert.equal(v.standings[0].team, 'rod');
  assert.deepEqual(v.awards, { rod: 'Tankeläsarna', bla: 'Tror att alla har gjort allt' });
  assert.equal(v.facts[0].fact, questionById(s.questions[3]).fact, 'noll händer trodde ingen på');
  assert.equal(v.facts.length, PROGRAM.length - 1);
  assert.deepEqual(v.again, { count: 8, people: 10 });
  assert.deepEqual(logEntry(g.room).again, { count: 8, people: 10 });
});

test('lamporna: en färg för varje sätt att svara, nästan släckt när alla blundar, och ljust när ögonen öppnas', () => {
  const g = rummet(2, { lampor: true });
  const mode = () => effect(g.room)?.lights?.mode;
  const moods = new Set([mode()]);
  toGuess(g, 'secret');
  moods.add(mode());
  g.admin({ t: 'next' }); g.admin({ t: 'next' });
  assert.equal(mode(), 'blunda');
  assert.equal(effect(g.room).cue, undefined, 'inget som blinkar medan alla blundar');
  assert.ok(MOODS.blunda.mork && MOODS.blunda.brightness_pct < 10);
  g.tap();
  assert.equal(effect(g.room).cue.name, 'oppna');
  for (const m of ['rumgul', 'rumbla', 'rumrosa', 'rumlila', 'blunda']) assert.ok(MOODS[m], m);
  for (const c of ['upp', 'peka', 'oppna', 'vinst']) assert.ok(CUES[c], c);
});

test('ett sparat läge från det gamla Rummet svarar kastas, och rekordboken finns kvar', () => {
  const g = setup(2);
  g.room.game = 'rummet';
  g.room.phase = 'game';
  g.room.rummet = { step: 'hands', round: 3, questions: ['ettben'], guesses: {}, scores: {} };
  g.room.records['syna:grodhopp'] = { value: 9, team: 'Röd', date: '2026-12-24' };
  const room = normalize(JSON.parse(JSON.stringify(g.room)));
  assert.equal(room.rummet, null);
  assert.equal(room.phase, 'lobby');
  assert.equal(room.records['syna:grodhopp'].value, 9);
  assert.equal(apply(room, null, { t: 'start' }, true), null);
});

test('ett sparat spel går vidare, men inte om det har en fråga som inte finns längre', () => {
  const g = rummet(2);
  toGuess(g, 'point');
  const saved = () => JSON.parse(JSON.stringify(g.room));
  assert.equal(normalize(saved()).rummet.step, 'guess');
  g.s.spare.hands[0] = 'hands:borttagen';
  const room = normalize(saved());
  assert.deepEqual([room.rummet, room.phase], [null, 'lobby']);
});

test('alla vyer går att rita i varje steg, med tecken i lagnamnen som måste skrivas om', () => {
  for (const teams of [2, 4, 6]) {
    const g = rummet(teams, { people: teams * 5 });
    g.admin({ t: 'renameTeam', team: 'rod', name: '<b>A&B' });
    const s = g.room.rummet;
    const seen = new Set();
    for (let k = 0; k < 400; k++) {
      seen.add(s.step);
      for (const [kind, tok] of [['stage', null], ['admin', null], ['player', 'tok-rod'], ['player', 'tok-aud']]) {
        const v = viewFor(g.room, tok, kind);
        const html = V[kind](v, g.clock.now, false);
        assert.ok(html.length > 80);
        assert.doesNotMatch(html, /undefined|NaN|null|\[object|<b>A&B/, `${kind} i ${s.step}`);
      }
      assert.equal(typeof (V.speech(g.stage(), viewFor(g.room, null, 'stage'))?.text ?? ''), 'string');
      assert.equal(typeof caption(g.stage()), 'string');
      if (s.step === 'end') break;
      if (s.step === 'guess' && k % 3) for (const [i, t] of g.room.teams.entries()) { g.as(t.id, { t: 'guess', value: questionById(s.questions[s.round]).kind === 'point' ? 'rod' : (i * 3 + k) % 9 }); g.as(t.id, { t: 'lock' }); }
      else if (s.step === 'count' && s.count < 4) g.tap('hand');
      else if (s.step === 'who') g.tap(k % 2 ? 'who:rod' : 'who:lika');
      else g.admin({ t: 'next' });
    }
    assert.deepEqual([...seen].sort(), ['card', 'count', 'countdown', 'end', 'guess', 'intro', 'result', 'try', 'who']);
  }
});

test('knapparna på plattan och i mobilen blir rätt meddelanden', () => {
  assert.deepEqual(V.stageKey('go'), { t: 'lok' });
  assert.deepEqual(V.stageKey('who:rod'), { t: 'lok', id: 'who:rod' });
  assert.equal(V.stageKey('endGame'), null);
  assert.deepEqual(V.action({ do: 'guess', value: '4' }), { t: 'guess', value: 4 });
  assert.deepEqual(V.action({ do: 'guess', lag: 'bla' }), { t: 'guess', value: 'bla' });
  assert.deepEqual(V.action({ do: 'guess', value: '4', team: 'bla' }), { t: 'guess', value: 4, team: 'bla' });
  assert.equal(V.action({ do: 'kick' }), null);
});
