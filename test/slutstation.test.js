// Slutstation: spelets gång, poängen, vad som är hemligt och vad huset gör. Innehållet provas i
// slutstation-innehall.test.js och skärmarna i slutstation-vyer.test.js.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MOODS, CUES } from '../server/hemma.js';
import { setup } from './helpers.js';
import { barnen, game, vuxna } from './slutstation-spel.js';
import { addDevice, apply as applyRoom, viewFor, tick, normalize } from '../server/room.js';
import { RESMAL } from '../games/slutstation/resmal.js';
import { BARNMAL } from '../games/slutstation/barn.js';
import { PROGRAM } from '../games/slutstation/program.js';
import * as S from '../games/slutstation/game.js';
import { HIDE_MS, LAST_HIDE_MS, SEARCH_MS, STARE_MS } from '../games/slutstation/tull.js';
import { QUIZ_MS } from '../games/slutstation/plats.js';
import { SIX_STATION, drawable, sixTickets, ticketTo } from '../games/slutstation/ledtradar.js';
import { PLACE } from '../public/slutstation-platser.js';
import * as D from '../public/slutstation-delar.js';
import { GONE_MS, LAST_MS } from '../games/kit.js';
import { revealEnd, revealOrder } from '../public/slutstation-tider.js';

const { POINTS, STATION_MS, TRICK_POINTS, VALID_POINTS } = S;

// ---- spelets gång ----

test('tåget går av sig självt, från början till slut utan att någon rör något', () => {
  for (const teams of [2, 3, 6]) {
    const g = game({ teams, seed: teams });
    const from = g.clock.now;
    const steps = [];
    for (let i = 0; g.s.step !== 'end'; i++) { assert.ok(i < 300); if (steps.at(-1) !== g.s.step) steps.push(g.s.step); g.wait(); }
    assert.equal(g.s.results.length, 4);
    assert.deepEqual(steps.slice(0, 7), ['intro', 'ride', 'arrive', 'hide', 'search', 'bags', 'platform']);
    assert.ok(steps.includes('quiz') && steps.includes('quizend'));
    assert.equal(steps.at(-1), 'arrive', 'efter den sista resan är det slut direkt');
    const minutes = (g.clock.now - from) / 60_000;
    assert.ok(minutes < 25, `${minutes} minuter`);
    // Ingen gjorde något: ingen får poäng för en biljett, men smugglarna kom undan.
    for (const r of g.s.results) for (const x of Object.values(r.guesses)) assert.equal(x.points, 0);
  }
});

test('mellan resorna: tullen är med varannan gång, och musiken kommer tidigt när det finns en högtalare', () => {
  const between = (speaker) => {
    const g = setup(2, 4);
    g.room.speakers = [{ id: 'media_player.kok', name: 'Köket' }];
    g.admin({ t: 'setGame', game: 'slutstation' });
    if (speaker) g.admin({ t: 'setHogtalare', id: 'media_player.kok' });
    g.admin({ t: 'setResor', n: 6 });
    g.admin({ t: 'start' });
    const out = [];
    for (let last = ''; g.room.slutstation.step !== 'end';) {
      const s = g.room.slutstation;
      const now = s.step === 'hide' ? 'tull' : s.step === 'quiz' ? s.q.kind : '';
      if (now && now !== last) out.push(now);
      last = now;
      g.admin({ t: 'next' });
    }
    return out;
  };
  assert.deepEqual(between(false), ['tull', 'karta', 'tull', 'melodi', 'tull']);
  assert.deepEqual(between(true), ['tull', 'musik', 'tull', 'karta', 'tull']);
});

test('lobbyn: antal resor, vilka som är med, och resedagboken följer med till nästa kväll', () => {
  const g = game({ set: [{ t: 'setResor', n: 2 }] });
  assert.deepEqual(g.s.kinds, ['barn', 'vuxen'], 'varannan resa är barnens');
  assert.equal(g.admin({ t: 'setResor', n: 6 }), 'inställningen kan bara ändras i lobbyn');
  g.until((s) => s.step === 'end');
  assert.equal(g.room.travelled.length, 2);
  const first = g.room.travelled.map((t) => t.id);
  g.admin({ t: 'endGame' });
  assert.equal(g.admin({ t: 'setResor', n: 3 }), 'antal resor måste vara 2, 4 eller 6');
  assert.equal(g.admin({ t: 'setResor', n: 6 }), null);
  g.admin({ t: 'start' });
  assert.equal(g.s.journeys, 6);
  for (const plan of Object.values(g.s.plan)) assert.ok(!plan.slice(0, 5).some((id) => first.includes(id)), 'förra kvällens resmål kommer sist');
  assert.deepEqual(game({ set: vuxna }).s.kinds, ['vuxen', 'vuxen', 'vuxen', 'vuxen']);
  assert.deepEqual(game({ set: barnen }).s.kinds, ['barn', 'barn', 'barn', 'barn']);
});

// ---- nödbromsen ----

test('nödbromsen stoppar tåget för alla, och stationens klocka står stilla medan laget väljer', () => {
  const g = game({ set: vuxna });
  const [a, b] = g.ids;
  assert.equal(g.as(a, { t: 'brake' }), 'tåget har inte gått än');
  g.admin({ t: 'next' });
  assert.equal(g.as('aud', { t: 'brake' }), 'bara ett lag kan dra i spaken');
  g.clock.add(10_000);
  assert.equal(g.as(a, { t: 'brake' }), null);
  assert.equal(g.as(a, { t: 'brake' }), 'ni har redan en biljett');
  assert.deepEqual(g.see(null).stop.teams, [a]);
  assert.equal(g.see(null).stop.left, STATION_MS.vuxen - 10_000);
  assert.equal(g.as(b, { t: 'pick', id: 'rom' }), 'dra i nödbromsen först');
  assert.equal(g.as(a, { t: 'done' }), 'välj först vart tåget ska');
  assert.equal(g.as(a, { t: 'pick', id: 'finns-inte' }), 'okänd ort');
  assert.equal(g.as(a, { t: 'pick', id: '__proto__' }), 'okänd ort');
  assert.equal(g.as(a, { t: 'pick', id: 'rom' }), null);
  g.clock.add(12_000);
  assert.equal(tick(g.room, g.clock.now, g.rng), false, 'tåget står kvar tills laget är klart');
  assert.equal(g.as(a, { t: 'done' }), null);
  assert.equal(g.as(a, { t: 'pick', id: 'oslo' }), 'ni har redan svarat');
  // Det andra laget får sin tid att fråga om de är säkra, och att stämpla.
  assert.equal(g.s.endsAt - g.clock.now, S.ASK_MS);
  g.as(b, { t: 'stamp', on: a, ok: true });
  g.wait();
  assert.equal(g.s.stop, null);
  assert.equal(g.s.station, 0, 'samma station');
  assert.equal(g.s.endsAt - g.clock.now, STATION_MS.vuxen - 10_000, 'klockan fortsätter där den var');
  assert.ok(g.s.stopped > 12_000);
});

test('bordet får alltid sex sekunder att fråga laget, och en stämpel som ändras håller inte kvar tåget', () => {
  const g = game({ set: vuxna });
  const [a, b] = g.ids;
  g.admin({ t: 'next' });
  g.as(a, { t: 'brake' });
  g.as(a, { t: 'pick', id: 'rom' });
  // Det andra laget stämplar innan laget har valt klart.
  g.clock.add(3000);
  assert.equal(g.as(b, { t: 'stamp', on: a, ok: true }), null);
  g.clock.add(5000);
  g.as(a, { t: 'done' });
  assert.equal(g.s.endsAt - g.clock.now, S.ASK_MS);
  const leaves = g.s.endsAt;
  for (let i = 0; i < 20; i++) {
    g.clock.add(290);
    assert.equal(g.as(b, { t: 'stamp', on: a, ok: i % 2 === 0 }), null);
    assert.equal(g.s.endsAt, leaves, 'avgången ligger fast');
  }
  assert.equal(g.s.stamps[b].ok, false, 'den sista stämpeln gäller');
  g.wait();
  assert.equal(g.s.stop, null);
});

test('ett lag utan ansluten mobil håller inte kvar tåget, tullen eller frågan, men värden hinner svara åt det', () => {
  const g = game({ set: vuxna });
  const [a, b] = g.ids;
  const dev = (id) => g.room.devices[`tok-${id}`].id;
  const wake = (...ids) => { g.room.online = ids.map(dev); };
  const check = () => tick(g.room, g.clock.now, g.rng);
  const left = () => g.s.endsAt - g.clock.now;
  wake(a);
  // Laget med mobil bestämmer själv när nästa sak ska komma, och ingen väntar på en stämpel som inte kan komma.
  g.until((s) => s.step === 'ride');
  g.clock.add(S.READ_MS);
  g.as(a, { t: 'hurry' });
  assert.equal(left(), S.HURRY_MS);
  g.wait();
  g.ticket(a);
  assert.equal(left(), S.ASK_MS);
  // Tullen. När båda är med går klockan som den ska.
  wake(a, b);
  g.until((s) => s.step === 'hide');
  g.as(a, { t: 'hide', bag: 'portfolj' });
  assert.equal(check(), false);
  assert.equal(left(), LAST_HIDE_MS, 'det sista laget skyndas på, men får sina sekunder');
  wake(a);
  assert.equal(check(), true);
  assert.equal(left(), GONE_MS);
  assert.equal(g.admin({ t: 'hide', team: b, bag: 'ryggsack' }), null, 'värden gömmer åt laget');
  g.wait();
  g.as(a, { t: 'open', bag: 'portfolj' });
  check();
  assert.equal(g.s.endsAt, Math.max(g.clock.now + GONE_MS, g.s.since + STARE_MS), 'förhöret får sin tid');
  // Mobilen somnar medan laget väljer: då väntar tåget åtta sekunder till, och klockan på skärmen visar det.
  g.until((s) => s.step === 'ride');
  wake(a, b);
  g.as(a, { t: 'brake' });
  assert.equal(check(), false);
  assert.equal(left(), S.SPELL_MS);
  wake(b);
  assert.equal(check(), true);
  assert.deepEqual([left(), g.see(null).stop.until - g.clock.now], [GONE_MS, GONE_MS]);
  g.clock.add(3000);
  assert.equal(check(), false, 'klockan börjar inte om');
  assert.equal(left(), GONE_MS - 3000);
  // Frågan på plats.
  g.until((s) => s.step === 'quiz');
  wake(a);
  g.s.answers[a] = { n: 1 };
  g.as(a, { t: 'done' });
  assert.equal(check(), true);
  assert.equal(left(), GONE_MS);
  // Har inget lag en mobil sköter värden allt, och då går klockan som den går.
  const alone = game({ set: vuxna });
  alone.room.online = [];
  alone.until((s) => s.step === 'hide');
  alone.admin({ t: 'hide', team: alone.ids[0], bag: 'portfolj' });
  assert.equal(tick(alone.room, alone.clock.now, alone.rng), false);
  assert.equal(alone.s.endsAt - alone.clock.now, HIDE_MS);
});

test('ett lag som inte hinner trycka klart får det som de flesta har valt, och utan val en tom biljett', () => {
  const g = game({ set: vuxna });
  const [a, b] = g.ids;
  g.admin({ t: 'next' });
  g.as(a, { t: 'brake' });
  g.as(a, { t: 'pick', id: g.right() });
  g.as(b, { t: 'brake' });
  g.clock.add(S.SPELL_MS);
  tick(g.room, g.clock.now, g.rng);
  assert.deepEqual([g.s.tickets[a].done, g.s.tickets[b].done, g.s.tickets[b].id], [true, true, null]);
  assert.ok(g.s.rush, 'alla har biljett');
  g.wait();
  assert.equal(g.s.step, 'arrive');
  const { guesses } = g.s.results[0];
  assert.deepEqual([guesses[a].right, guesses[a].points, guesses[b].empty, guesses[b].points], [true, 10, true, TRICK_POINTS]);
});

test('fler lag kan bromsa medan tåget står, för samma poäng, och då kör tåget in när alla är klara', () => {
  const g = game({ teams: 3, set: vuxna });
  const [a, b, c] = g.ids;
  g.admin({ t: 'next' });
  g.wait();
  assert.equal(g.s.station, 1);
  for (const id of [a, b, c]) assert.equal(g.as(id, { t: 'brake' }), null);
  assert.deepEqual(Object.values(g.s.tickets).map((t) => t.station), [1, 1, 1]);
  for (const id of [a, b, c]) { g.as(id, { t: 'pick', id: g.right() }); g.as(id, { t: 'done' }); }
  g.wait();
  assert.equal(g.s.rush, true);
  assert.equal(g.as(a, { t: 'brake' }), 'tåget är redan på väg in');
  assert.equal(g.s.endsAt - g.clock.now, S.RUSH_MS);
  g.wait();
  assert.equal(g.s.step, 'arrive');
  assert.deepEqual(g.ids.map((id) => g.s.scores[id]), [8, 8, 8]);
});

test('sista chansen: lag som aldrig drog i nödbromsen får gissa när sista stationen är slut', () => {
  const g = game({ set: vuxna });
  const [a, b] = g.ids;
  g.admin({ t: 'next' });
  for (let i = 0; i < 4; i++) g.wait();
  assert.equal(g.s.station, 4);
  g.wait();
  assert.equal(g.s.stop.final, true);
  assert.deepEqual(g.see(null).stop.teams, [a, b]);
  assert.deepEqual(g.see(a).mine.stampable, [], 'i sista chansen finns det inga kontrollanter');
  g.as(a, { t: 'pick', id: g.right() });
  g.as(b, { t: 'pick', id: g.wrong() });
  g.wait();
  assert.equal(g.s.step, 'arrive');
  assert.equal(g.s.results[0].guesses[a].points, 2);
  assert.equal(g.s.results[0].guesses[b].points, 0, 'och ingen att lura');
});

test('alla lag utan biljett kan be om nästa ledtråd, och då gasar tåget', () => {
  const g = game({ teams: 3, set: vuxna });
  const [a, b, c] = g.ids;
  g.admin({ t: 'next' });
  g.clock.add(2000);
  assert.equal(g.as('aud', { t: 'hurry' }), 'bara ett lag kan be om nästa ledtråd');
  g.as(a, { t: 'hurry' });
  g.as(b, { t: 'hurry' });
  assert.deepEqual(g.see(null).hurry, [a, b]);
  assert.equal(g.s.endsAt, g.s.since + STATION_MS.vuxen, 'ett lag vill inte än');
  g.as(c, { t: 'hurry' });
  assert.equal(g.s.endsAt - g.s.since, S.READ_MS, 'ledtråden visas alltid en stund');
  g.wait();
  assert.equal(g.s.station, 1);
  assert.deepEqual(g.see(null).hurry, [], 'nytt för varje ledtråd');
  // Ett lag med biljett räknas inte, och kan inte heller skynda på.
  g.clock.add(12_000);
  g.ticket(a);
  assert.equal(g.as(b, { t: 'hurry' }), 'det går inte nu');
  g.until((s) => !s.stop);
  assert.equal(g.as(a, { t: 'hurry' }), 'ni har redan en biljett');
  g.as(b, { t: 'hurry' });
  g.as(c, { t: 'hurry' });
  assert.equal(g.s.endsAt - g.clock.now, S.HURRY_MS);
});

test('nästa sak: mer än hälften av laget ska vilja vidare, och mobilen visar hur många som vill', () => {
  const g = game({ set: vuxna });
  const [a, b] = g.ids;
  for (const who of ['a2', 'a3']) { addDevice(g.room, `tok-${who}`, `dev-${who}`); g.as(who, { t: 'choose', role: 'team', team: a }); }
  g.admin({ t: 'next' });
  g.clock.add(S.READ_MS);
  g.as(b, { t: 'hurry' });
  for (let k = 0; k < 2; k++) g.as(a, { t: 'hurry' }); // samma mobil räknas en gång
  assert.deepEqual(g.see(a).mine.hurry, { me: true, n: 1, of: 3, all: false });
  assert.deepEqual(g.see('a2').mine.hurry, { me: false, n: 1, of: 3, all: false });
  assert.deepEqual(g.see(null).hurry, [b]);
  assert.equal(g.s.endsAt, g.s.since + STATION_MS.vuxen, 'en ivrig mobil avgör inte för laget');
  g.as('a2', { t: 'hurry' });
  assert.deepEqual(g.see('a3').mine.hurry, { me: false, n: 2, of: 3, all: true });
  assert.equal(g.s.endsAt - g.clock.now, S.HURRY_MS);
  // Två som delar mobil är två röster, och en mobil utan namn är en.
  g.wait();
  g.as(a, { t: 'person', name: 'Signe' });
  g.as(a, { t: 'person', name: 'Viggo' });
  g.as(a, { t: 'hurry' });
  assert.deepEqual(g.see(a).mine.hurry, { me: true, n: 2, of: 4, all: false });
  g.as('a3', { t: 'hurry' });
  assert.deepEqual(g.see(a).mine.hurry, { me: true, n: 3, of: 4, all: true });
  // Värden svarar åt hela laget, och en kväll från en äldre version sparade bara ett ja.
  g.wait();
  g.admin({ t: 'hurry', team: a });
  assert.deepEqual(g.see(null).hurry, [a]);
  g.s.hurry = { [b]: true };
  assert.deepEqual(g.see(null).hurry, [b]);
  assert.deepEqual(g.see(b).mine.hurry, { me: false, n: 0, of: 1, all: true });
});

test('ångvisslan: laget med biljett tutar, och då får de andra halva tiden som är kvar men hinner alltid läsa', () => {
  const g = game({ teams: 3, set: vuxna });
  const [a, b, c] = g.ids;
  const left = () => g.s.endsAt - g.clock.now;
  g.admin({ t: 'next' });
  assert.equal(g.as('aud', { t: 'toot' }), 'bara ett lag kan tuta');
  assert.equal(g.as(a, { t: 'toot' }), 'ni får tuta när ni har en biljett');
  g.clock.add(1000);
  g.ticket(a);
  assert.equal(g.as(a, { t: 'toot' }), 'det går inte nu', 'inte medan tåget står stilla');
  g.until((s) => !s.stop);
  assert.equal(left(), STATION_MS.vuxen - 1000);
  // En sekund har rullat. Hälften av resten är tolv, och det är mer än de elva som alltid är kvar för ledtråden.
  assert.equal(g.as(a, { t: 'toot' }), null);
  assert.equal(left(), 12_000);
  assert.deepEqual(g.see(b).tooted, { [a]: g.clock.now }, 'alla hör vem det var');
  assert.deepEqual([g.see(a).mine.tooted, g.see(b).mine.tooted], [true, false]);
  assert.equal(g.as(a, { t: 'toot' }), 'ni har redan tutat vid den här stationen');
  assert.equal(g.as(b, { t: 'toot' }), 'ni får tuta när ni har en biljett');
  // Den som bromsar efter tutningen har kvar sin tid när tåget rullar igen, och en tutning till kortar den inte.
  g.clock.add(4000);
  g.ticket(b);
  g.until((s) => !s.stop);
  assert.equal(left(), 8000);
  assert.equal(g.as(b, { t: 'toot' }), null);
  assert.equal(left(), 8000, 'den andra tutningen hörs bara');
  // De som är kvar kan be om nästa ledtråd som vanligt.
  g.as(c, { t: 'hurry' });
  assert.equal(left(), S.READ_MS - 5000);
  g.wait();
  assert.equal(g.s.station, 1);
  assert.deepEqual(g.see(null).tooted, {}, 'nytt för varje station');
  // Tutar någon direkt räcker stationen ändå till att läsa ledtråden och bromsa. Sent på stationen är minst fyra sekunder kvar.
  assert.equal(g.as(b, { t: 'toot' }), null);
  assert.equal(left(), Math.max(STATION_MS.vuxen / 2, S.READ_MS + S.TOOT_MS));
  g.wait();
  g.clock.add(STATION_MS.vuxen - 5000);
  assert.equal(g.as(a, { t: 'toot' }), null);
  assert.equal(left(), S.TOOT_MS);
  g.wait();
  g.clock.add(STATION_MS.vuxen - 3000);
  g.as(a, { t: 'toot' });
  assert.equal(left(), 3000, 'klockan blir aldrig längre');
  // Tutandet ger inga poäng. Laget som tutade mest kan få det i passet.
  g.until((s) => s.step === 'arrive');
  assert.deepEqual(g.s.results[0].guesses[a].points, POINTS[0]);
  assert.deepEqual([g.s.tally[a].toots, g.s.tally[b].toots], [3, 2]);
});

test('loket på tavlan hoppar inte när någon tutar, bromsar eller vill ha nästa ledtråd', () => {
  const g = game({ teams: 3, set: vuxna });
  const [a, b, c] = g.ids;
  const at = () => { const s = g.state(null); return Number(D.track(s, { ...s.slutstation, now: s.now }).match(/class="tg-loket"[^>]*style="--x0:([\d.]+)/)[1]); }; // i stationer, 0 till 5
  const still = (text, does) => { const was = at(); does(); assert.ok(Math.abs(at() - was) < 0.01, `${text}: ${was} blev ${at()}`); };
  g.admin({ t: 'next' });
  g.clock.add(3000);
  still('broms', () => g.ticket(a));
  still('tåget rullar igen', () => g.wait());
  g.clock.add(2000);
  still('tutning', () => g.as(a, { t: 'toot' }));
  const slow = at();
  g.clock.add(1000);
  assert.ok(at() > slow, 'loket rullar');
  still('broms efter tutningen', () => g.ticket(b));
  still('tåget rullar igen efter tutningen', () => g.wait());
  still('nästa ledtråd', () => g.as(c, { t: 'hurry' }));
  g.clock.add(g.s.endsAt - g.clock.now);
  const next = at();
  tick(g.room, g.clock.now, g.rng);
  assert.ok(Math.abs(at() - next) < 0.01, 'loket är framme vid stationen när ledtråden kommer');
});

test('de sex biljetterna i allas resa: från den tredje stationen räcker det att känna igen flaggan', () => {
  for (let seed = 1; seed <= 12; seed++) {
    const g = game({ seed, set: vuxna });
    const [a, b] = g.ids;
    g.admin({ t: 'next' });
    for (let i = 0; i < SIX_STATION; i++) g.wait();
    const { six } = g.see(a).trip;
    assert.equal(new Set(six.map((t) => t.id)).size, 6);
    assert.ok(six.some((t) => t.id === g.right()), 'resmålet är med');
    assert.ok(six.every((t) => t.name && t.land && /^flagga-/.test(t.flag)), 'varje biljett har en flagga');
    assert.deepEqual(g.see(null).trip.six, six, 'samma på plattan');
    // Nu går det bara att välja en av de sex, och det går fortare än att stava.
    g.as(a, { t: 'brake' });
    assert.equal(g.s.endsAt - g.clock.now, S.ANSWER_MS);
    const other = Object.keys(PLACE).find((id) => !six.some((t) => t.id === id));
    assert.equal(g.as(a, { t: 'pick', id: other }), 'okänd biljett');
    assert.equal(g.as(a, { t: 'pick', id: '__proto__' }), 'okänd biljett');
    assert.equal(g.as(a, { t: 'pick', id: g.right() }), null);
    g.as(a, { t: 'done' });
    g.as(b, { t: 'brake' });
    g.as(b, { t: 'pick', id: six.find((t) => t.id !== g.right()).id });
    g.until((s) => s.step === 'arrive');
    assert.deepEqual([g.s.results[0].guesses[a].right, g.s.results[0].guesses[b].right], [true, false]);
  }
  // Före den tredje stationen letar laget fram orten själv.
  const early = game({ set: vuxna });
  early.admin({ t: 'next' });
  early.as(early.ids[0], { t: 'brake' });
  assert.equal(early.s.endsAt - early.clock.now, S.SPELL_MS);
  assert.equal(early.as(early.ids[0], { t: 'pick', id: 'rom' }), null);
});

test('de sex biljetterna: resmålet, de två närmaste och tre andra, och inget som redan har varit med', () => {
  const near = (x, y) => Math.hypot((x.lat - y.lat), (x.lon - y.lon) * Math.cos((x.lat * Math.PI) / 180));
  const all = drawable(RESMAL).map((d) => d.id);
  for (const id of all) {
    const visited = all.filter((x) => x !== id).slice(0, 5);
    const six = sixTickets(id, visited, () => 0.4);
    assert.equal(new Set(six).size, 6);
    assert.ok(six.includes(id));
    assert.ok(!six.some((x) => visited.includes(x)), 'ett resmål från i kväll går att räkna bort');
    const closest = all.filter((x) => x !== id && !visited.includes(x)).sort((x, y) => near(PLACE[x], PLACE[id]) - near(PLACE[y], PLACE[id])).slice(0, 4);
    assert.ok(six.filter((x) => closest.includes(x)).length >= 2, 'två ligger så nära att kartan inte räcker');
    assert.ok(ticketTo(id).flag, 'resmålet har en flagga');
  }
});

test('när alla lag utom ett är klara går tiden fortare, i frågan, när sakerna göms och i tullen', () => {
  const g = game({ teams: 3, set: vuxna });
  const [a, b, c] = g.ids;
  const left = () => g.s.endsAt - g.clock.now;
  g.until((s) => s.step === 'hide');
  g.as(a, { t: 'hide', bag: 'portfolj' });
  assert.equal(left(), HIDE_MS, 'två lag är kvar');
  g.as(b, { t: 'hide', bag: 'portfolj' });
  assert.equal(left(), LAST_HIDE_MS);
  g.as(a, { t: 'hide', bag: 'ryggsack' });
  g.clock.add(2000);
  g.as(b, { t: 'hide', bag: 'ryggsack' });
  assert.equal(left(), LAST_HIDE_MS - 2000, 'den som ändrar sig ger inte det sista laget mer tid');
  g.as(c, { t: 'hide', bag: 'ryggsack' });
  assert.equal(left(), 1500);
  g.wait();
  assert.equal(g.s.step, 'search');
  g.as(a, { t: 'open', bag: 'portfolj' });
  g.as(b, { t: 'open', bag: 'portfolj' });
  assert.equal(left(), Math.max(LAST_MS, STARE_MS), 'förhöret får sin tid');
  assert.ok(LAST_MS < SEARCH_MS);
  g.until((s) => s.step === 'quiz');
  for (const id of [a, b]) { g.s.answers[id] = { lat: 1, lon: 1 }; g.as(id, { t: 'done' }); }
  assert.equal(left(), LAST_MS);
  assert.ok(LAST_MS < QUIZ_MS[g.s.q.kind]);
  g.clock.add(LAST_MS);
  tick(g.room, g.clock.now, g.rng);
  assert.equal(g.s.step, 'quizend');
});

test('en resa som sparades före ångvisslan och de sex biljetterna går att köra klart', () => {
  const g = game({ set: vuxna });
  const [a, b] = g.ids;
  g.admin({ t: 'next' });
  for (let i = 0; i < SIX_STATION; i++) g.wait();
  g.clock.add(3000);
  g.ticket(a);
  delete g.s.trip.six;
  delete g.s.run;
  delete g.s.tooted;
  delete g.s.stop.x;
  delete g.s.stop.early;
  for (const id of g.ids) delete g.s.tally[id].toots;
  normalize(g.room);
  assert.equal(g.see(null).trip.six, null);
  assert.deepEqual(g.see(null).tooted, {});
  g.until((s) => !s.stop);
  assert.equal(g.as(a, { t: 'toot' }), null);
  assert.equal(g.as(b, { t: 'brake' }), null);
  assert.equal(g.s.endsAt - g.clock.now, S.SPELL_MS, 'utan de sex biljetterna stavar laget som förut');
  assert.equal(g.as(b, { t: 'pick', id: g.right() }), null);
  g.until((s) => s.step === 'arrive');
  assert.equal(g.s.results[0].guesses[b].right, true);
  g.until((s) => s.step === 'ride');
  assert.equal(g.s.trip.six.length, 6, 'nästa resa har dem');
});

// ---- poängen ----

test('rätt biljett ger stationens poäng och sista resan dubbelt', () => {
  const g = game({ set: [...vuxna, { t: 'setResor', n: 2 }] });
  const [a] = g.ids;
  g.admin({ t: 'next' });
  g.wait();
  g.ticket(a);
  g.until((s) => s.step === 'arrive');
  assert.equal(g.s.results[0].guesses[a].points, 8);
  g.until((s) => s.step === 'ride');
  assert.equal(g.see(null).double, true);
  assert.deepEqual(g.see(null).points, POINTS.map((p) => p * 2));
  g.ticket(a);
  g.until((s) => s.step === 'arrive');
  assert.equal(g.s.results[1].guesses[a].points, 20);
});

test('stämplarna: en falsk biljett är värd tre poäng, för den som avslöjar den eller för laget som åkte på den', () => {
  assert.deepEqual([TRICK_POINTS, VALID_POINTS], [3, 1], 'att ropa tjuvåkare ska vara värt risken');
  // [biljetten är rätt, kontrollanten säger giltig] -> poäng för laget med biljetten och för kontrollanten
  for (const [right, ok, forTicket, forStamp] of [[true, true, 10, 1], [true, false, 10, 0], [false, false, 0, 3], [false, true, 3, 0], [false, null, 3, 0]]) {
    const g = game({ set: vuxna });
    const [a, b] = g.ids;
    g.admin({ t: 'next' });
    g.ticket(a, right);
    if (ok != null) assert.equal(g.as(b, { t: 'stamp', on: a, ok }), null);
    g.until((s) => s.step === 'arrive');
    const r = g.s.results[0];
    assert.deepEqual([g.s.scores[a], g.s.scores[b]], [forTicket, forStamp], JSON.stringify([right, ok]));
    assert.equal(r.guesses[a].dodged, !right && ok !== false);
    assert.ok(Object.values(g.s.scores).every((x) => x >= 0), 'inget ger minus');
  }
});

test('sista resan är allt värt dubbelt: biljetten, stämplarna och den falska biljetten', () => {
  for (const [right, ok, forTicket, forStamp] of [[true, true, 20, 2], [false, false, 0, 6], [false, true, 6, 0]]) {
    const g = game({ set: [...vuxna, { t: 'setResor', n: 2 }] });
    const [a, b] = g.ids;
    g.until((s) => s.step === 'ride' && s.journey === 1);
    const { stamp } = g.see(b);
    assert.deepEqual([stamp.valid, stamp.trick], [2, 6], 'mobilen visar vad stämplarna är värda nu');
    const before = { ...g.s.scores };
    g.ticket(a, right);
    g.as(b, { t: 'stamp', on: a, ok });
    g.until((s) => s.step === 'arrive');
    assert.deepEqual([g.s.scores[a] - before[a], g.s.scores[b] - before[b]], [forTicket, forStamp], JSON.stringify([right, ok]));
  }
});

test('en stämpel per lag och resa, bara på en annans biljett och bara medan tåget står', () => {
  const g = game({ teams: 3, set: vuxna });
  const [a, b, c] = g.ids;
  g.admin({ t: 'next' });
  assert.equal(g.as(b, { t: 'stamp', on: a, ok: true }), 'det finns ingen biljett att stämpla nu');
  g.ticket(a, false);
  assert.equal(g.as(a, { t: 'stamp', on: a, ok: true }), 'det finns ingen biljett att stämpla nu', 'inte sin egen');
  assert.equal(g.as(b, { t: 'stamp', on: a, ok: 'ja' }), 'giltig eller tjuvåkare');
  assert.equal(g.as(b, { t: 'stamp', on: a, ok: true }), null);
  assert.equal(g.as(b, { t: 'stamp', on: a, ok: false }), null, 'den går att ändra så länge tåget står');
  assert.equal(g.s.stamps[b].ok, false);
  // Ingen annan får veta vad de stämplade, bara att de har gjort det.
  assert.deepEqual(g.see(null).stamp.done, { [b]: a });
  assert.ok(!JSON.stringify(g.see(c)).includes('"ok":false'));
  assert.deepEqual(g.see(b).mine.stamp, { on: a, ok: false });
  g.as(c, { t: 'stamp', on: a, ok: true });
  g.until((s) => !s.stop);
  g.clock.add(3000);
  g.ticket(b, true);
  assert.deepEqual(g.see(c).mine.stampable, [], 'lag tre har redan stämplat i den här resan');
  assert.equal(g.as(c, { t: 'stamp', on: b, ok: true }), 'ni har redan stämplat');
  assert.deepEqual(g.see(a).mine.stampable, [b], 'lag ett har sin stämpel kvar');
});

test('ombokningen: en gång per kväll, vid en senare station, och den som har stämplat får stämpla om', () => {
  const g = game({ set: vuxna });
  const [a, b] = g.ids;
  g.admin({ t: 'next' });
  assert.equal(g.as(a, { t: 'brake', re: true }), 'ni har ingen biljett att byta');
  g.ticket(a, false);
  g.as(b, { t: 'stamp', on: a, ok: true });
  assert.equal(g.as(a, { t: 'brake', re: true }), 'vänta på nästa ledtråd');
  g.wait();
  g.wait();
  assert.equal(g.s.station, 1);
  assert.equal(g.see(a).mine.rebook, true);
  assert.equal(g.as(a, { t: 'brake', re: true }), null);
  assert.deepEqual(g.s.stamps, {}, 'stämpeln på den gamla biljetten är tillbaka');
  assert.equal(g.s.tickets[a].station, 1);
  assert.equal(g.s.stop.line.kind, 'change');
  assert.equal(g.as(a, { t: 'done' }), 'välj en ny biljett först', 'den gamla orten för färre poäng är inget nytt svar');
  g.as(a, { t: 'pick', id: g.right() });
  g.as(a, { t: 'done' });
  assert.deepEqual(g.see(b).mine.stampable, [a]);
  g.as(b, { t: 'stamp', on: a, ok: true });
  g.until((s) => s.step === 'arrive');
  assert.deepEqual([g.s.scores[a], g.s.scores[b]], [8, VALID_POINTS]);
  g.until((s) => s.step === 'ride');
  g.ticket(a, false);
  g.until((s) => s.station === 1);
  assert.equal(g.as(a, { t: 'brake', re: true }), 'ni har redan bytt biljett i kväll');
});

// ---- laget ----

test('flera mobiler i samma lag röstar, namnen står vid förslagen och det flest tror på gäller', () => {
  const g = game({ set: vuxna, folk: [['Signe', 'Viggo'], ['Tyra']] });
  const [a, b] = g.ids;
  // En mobil till i lag ett, med en egen person.
  addDevice(g.room, 'tok-extra', 'dev-extra');
  applyRoom(g.room, 'tok-extra', { t: 'choose', role: 'team', team: a });
  assert.equal(applyRoom(g.room, 'tok-extra', { t: 'person', name: 'Farmor Inger' }), null);
  addDevice(g.room, 'tok-tre', 'dev-tre');
  applyRoom(g.room, 'tok-tre', { t: 'choose', role: 'team', team: a });
  g.admin({ t: 'next' });
  g.as(a, { t: 'brake' });
  g.as(a, { t: 'pick', id: 'rom' });
  g.clock.add(100);
  g.as('extra', { t: 'pick', id: 'oslo' });
  const mine = g.see(a).mine.ticket;
  assert.equal(mine.id, 'rom', 'de två som delar mobil är två röster');
  const name = (id) => g.room.people.find((p) => p.id === id).name;
  assert.deepEqual(Object.fromEntries(mine.votes.map((v) => [v.name, v.by.flatMap((w) => w.ids.map(name))])), { Rom: ['Signe', 'Viggo'], Oslo: ['Farmor Inger'] });
  g.clock.add(100);
  g.as('tre', { t: 'pick', id: 'oslo' });
  assert.equal(g.see(a).mine.ticket.id, 'oslo', 'lika många röster: den senaste gäller');
  g.as('tre', { t: 'pick', id: '' });
  assert.equal(g.see(a).mine.ticket.id, 'rom', 'en röst går att ta tillbaka');
  g.as('tre', { t: 'pick', id: 'oslo' });
  // Det andra laget och plattan ser bara att laget väljer.
  for (const who of [b, null, 'aud']) assert.ok(!JSON.stringify(g.see(who)).match(/oslo|Oslo|votes/), String(who));
  assert.equal(viewFor(g.room, null, 'admin').slutstation.host.tickets[a].name, 'Oslo');
});

test('uppdragen går runt i laget, och bara lokföraren och plattan kan köra', () => {
  const g = game({ set: vuxna, folk: [['Signe', 'Viggo', 'Bo'], ['Tyra', 'Tage']] });
  const [a, b] = g.ids;
  const drivers = new Set();
  const brakes = [];
  while (g.s.step !== 'end') {
    const { driver, brake, stamp } = g.s.crew;
    drivers.add(driver);
    brakes.push(brake[a]);
    assert.notEqual(brake[a], stamp[a], 'inte samma person på båda');
    const j = g.s.journey;
    g.until((s) => s.journey > j || s.step === 'end');
  }
  assert.equal(brakes.length, 4);
  assert.equal(new Set(brakes).size, 3, 'alla tre i laget får bromsa under fyra resor');
  assert.equal(drivers.size, 4, 'en ny lokförare varje resa');
  const h = game({ set: vuxna, folk: [['Signe'], ['Tyra']] });
  const team = h.room.people.find((p) => p.id === h.s.crew.driver).team;
  const other = [a, b].find((x) => x !== team);
  assert.equal(h.see(team).mine.drives, true);
  assert.equal(h.see(other).mine.drives, false);
  assert.equal(h.as(other, { t: 'lok' }), 'bara lokföraren kan köra');
  assert.equal(h.as(team, { t: 'lok' }), null);
  assert.equal(h.s.step, 'ride');
  assert.equal(h.admin({ t: 'lok' }), 'vänta lite', 'under resan kör tåget själv');
  h.until((s) => s.step === 'arrive');
  assert.equal(h.admin({ t: 'lok' }), 'vänta lite');
  h.clock.add(h.see(null).lokAt - h.clock.now);
  assert.equal(h.admin({ t: 'lok' }), null);
  assert.equal(h.s.step, 'hide');
  // I barnens resa väljer lagen själva vilka barn som bromsar: inga namn.
  assert.deepEqual(game({ set: barnen, folk: [['Signe'], ['Tyra']] }).s.crew.brake, {});
});

test('barnens resa: en struken biljett går inte att välja, och strykningen kommer först vid nästa ledtråd', () => {
  const g = game({ set: barnen });
  const [a] = g.ids;
  g.admin({ t: 'next' });
  const gone = g.s.trip.clues[0].rules[0];
  assert.ok(g.see(null).trip.tickets.every((t) => !t.crossed), 'först får barnen tänka själva');
  g.wait();
  assert.equal(g.see(null).trip.tickets.find((t) => t.id === gone).crossed, true);
  g.as(a, { t: 'brake' });
  assert.equal(g.as(a, { t: 'pick', id: gone }), 'den biljetten är struken');
  assert.equal(g.as(a, { t: 'pick', id: 'rom' }), 'okänd biljett');
  assert.equal(g.as(a, { t: 'pick', id: g.right() }), null);
});

test('ingen kan byta lag när det finns hemligheter att se', () => {
  const g = game({ set: vuxna });
  const [a, b] = g.ids;
  const move = () => g.as(b, { t: 'choose', role: 'team', team: a });
  g.admin({ t: 'next' });
  assert.equal(move(), null);
  g.as(b, { t: 'choose', role: 'team', team: b });
  g.as(a, { t: 'brake' });
  assert.match(move(), /vänta till perrongen/);
  g.until((s) => s.step === 'hide');
  assert.match(move(), /vänta till perrongen/);
  g.until((s) => s.step === 'platform');
  assert.equal(move(), null);
});

// ---- tullen ----

test('tullen: varje lag gömmer en sak och öppnar en väska hos nästa lag', () => {
  const g = game({ teams: 3 });
  const [a, b, c] = g.ids;
  g.until((s) => s.step === 'hide');
  const { bags } = g.s;
  assert.deepEqual([bags[a].by, bags[b].by, bags[c].by], [b, c, a], 'i en ring');
  const things = Object.values(bags).map((x) => x.thing);
  assert.equal(new Set(things).size, 3, 'alla smugglar olika saker');
  assert.ok(things.every((id) => g.s.trip.things.some((t) => t.id === id) && !id.startsWith('flagga')), 'saker ur väskan som just packades upp');
  assert.equal(g.as(a, { t: 'hide', bag: 'kylskåp' }), 'okänd väska');
  assert.equal(g.as(a, { t: 'open', bag: 'ryggsack' }), 'väskorna är inte framme än');
  g.as(a, { t: 'hide', bag: 'portfolj' });
  g.as(a, { t: 'hide', bag: 'ryggsack' });
  // Alla ser vad laget smugglar, men bara laget ser var.
  for (const who of [b, c, null]) assert.ok(!('hid' in g.see(who).bags[a]) && !JSON.stringify(g.see(who)).includes('"ryggsack"'), String(who));
  assert.deepEqual([g.see(a).mine.bags.hid, g.see(a).mine.bags.target], ['ryggsack', c]);
  assert.equal(g.see(null).bags[a].hidden, true);
  g.as(b, { t: 'hide', bag: 'portfolj' });
  g.wait();
  assert.equal(g.s.step, 'search');
  assert.equal(g.clock.now - g.s.since, 0);
  assert.equal(g.s.bags[c].auto, true, 'packmästaren gömde åt laget som inte hann');
  assert.equal(g.s.endsAt - g.s.since, SEARCH_MS);
  assert.equal(g.as(a, { t: 'hide', bag: 'portfolj' }), 'tullen är inte här');
  const before = { ...g.s.scores };
  g.as(b, { t: 'open', bag: 'ryggsack' }); // b letar hos a och hittar
  g.as(c, { t: 'open', bag: 'rullvaska' }); // c letar hos b och hittar inget
  assert.ok(!('opened' in g.see(null).bags[a]), 'valet syns inte förrän väskorna öppnas');
  g.as(a, { t: 'open', bag: g.s.bags[c].hid }); // a hittar hos c
  assert.equal(g.s.endsAt - g.s.since, STARE_MS, 'alla har valt, men förhöret får sin tid');
  g.wait();
  assert.equal(g.s.step, 'bags');
  const shown = g.see(null).bags;
  assert.deepEqual([shown[a].found, shown[b].found, shown[c].found], [true, false, true]);
  assert.equal(shown[a].in, shown[a].thing.id);
  assert.ok(shown[b].junk, 'i den tomma väskan låg det skräp');
  const won = Object.fromEntries(g.ids.map((id) => [id, g.s.scores[id] - before[id]]));
  assert.deepEqual(won, { [a]: TRICK_POINTS, [b]: 2 * TRICK_POINTS, [c]: 0 }, 'beslag till b och a, och b kom undan med sin egen');
  g.wait();
  assert.equal(g.s.step, 'platform');
});

test('tullen: när alla har gömt går det vidare, och en väska som ingen öppnade är undan', () => {
  const g = game();
  const [a, b] = g.ids;
  g.until((s) => s.step === 'hide');
  assert.equal(g.s.endsAt - g.s.since, HIDE_MS);
  g.as(a, { t: 'hide', bag: 'portfolj' });
  g.as(b, { t: 'hide', bag: 'portfolj' });
  assert.ok(g.s.endsAt - g.clock.now <= 1500);
  g.wait();
  const before = { ...g.s.scores };
  g.wait();
  assert.deepEqual(g.ids.map((id) => g.s.scores[id] - before[id]), [TRICK_POINTS, TRICK_POINTS]);
  assert.equal(g.see(null).bags[a].in, null);
});

// ---- frågan på plats ----

test('frågan på plats: svaren är hemliga tills tiden är slut, och närmast får poängen', () => {
  const g = game({ set: vuxna });
  const [a, b] = g.ids;
  g.until((s) => s.step === 'quiz');
  assert.equal(g.s.q.kind, 'karta');
  assert.equal(g.s.endsAt - g.s.since, QUIZ_MS.karta);
  const { lat, lon } = g.s.q.answer;
  assert.equal(g.as(a, { t: 'done' }), 'svara först');
  assert.equal(g.as(a, { t: 'answer', lat: 200, lon: 0 }), 'ogiltig plats');
  g.as(a, { t: 'answer', lat: lat + 1, lon });
  g.as(b, { t: 'answer', lat: lat + 9, lon });
  for (const who of [b, null, 'aud']) {
    const v = g.see(who);
    assert.equal(v.answers[a], undefined, String(who));
    assert.deepEqual([v.q.answer, v.q.result], [null, null]);
    assert.equal(v.answered[a], true);
  }
  assert.ok(g.see(a).answers[a].lat);
  g.as(a, { t: 'done' });
  assert.equal(g.as(a, { t: 'answer', lat, lon }), 'ni har redan svarat');
  g.as(b, { t: 'done' });
  assert.ok(g.s.endsAt - g.clock.now <= S.RUSH_MS);
  const before = { ...g.s.scores };
  g.wait();
  assert.equal(g.s.step, 'quizend');
  assert.deepEqual(g.see(null).q.result.won, [a]);
  assert.deepEqual([g.s.scores[a] - before[a], g.s.scores[b] - before[b]], [TRICK_POINTS, 0]);
});

test('låten spelas bara medan frågan pågår, titeln syns först i svaret, och en låt som inte hörs blir en melodi', () => {
  const g = setup(2, 3);
  g.room.speakers = [{ id: 'media_player.kok', name: 'Köket' }];
  g.admin({ t: 'setGame', game: 'slutstation' });
  assert.equal(g.admin({ t: 'setHogtalare', id: 'media_player.annan' }), 'okänd högtalare');
  g.admin({ t: 'setHogtalare', id: 'media_player.kok' });
  g.admin({ t: 'start' });
  const s = g.room.slutstation;
  while (s.step !== 'quiz') { assert.equal(S.effect(g.room)?.play, undefined); g.admin({ t: 'next' }); }
  assert.equal(s.q.kind, 'musik');
  const { artist, title } = s.q.track;
  assert.deepEqual([S.effect(g.room).play.artist, S.effect(g.room).play.title], [artist, title]);
  assert.equal(S.effect(g.room).say, undefined, 'konduktören tiger när musiken spelar');
  for (const kind of ['stage', 'admin']) assert.ok(!JSON.stringify(viewFor(g.room, null, kind).slutstation).includes(JSON.stringify(title)), `${kind} ser inte låten`);
  // Går låten inte att spela blir det en av de inbyggda melodierna, med full tid.
  g.as('rod', { t: 'answer', lat: 1, lon: 1 });
  g.clock.add(9000);
  assert.equal(g.as('rod', { t: 'ljud', ok: false }), 'bara servern säger det');
  assert.equal(g.admin({ t: 'ljud', ok: false }), null);
  assert.deepEqual([s.q.kind, s.answers], ['melodi', {}]);
  assert.equal(s.endsAt - g.clock.now, QUIZ_MS.melodi);
  // Det sista laget skyndas på, men får alltid höra melodin i en halv minut.
  const from = g.clock.now;
  g.as('rod', { t: 'answer', lat: 1, lon: 1 });
  g.as('rod', { t: 'done' });
  assert.equal(s.endsAt - from, S.MUSIC_LEAST_MS);
  assert.ok(S.MUSIC_LEAST_MS > LAST_MS && S.MUSIC_LEAST_MS < QUIZ_MS.melodi);
  assert.ok(viewFor(g.room, null, 'stage').slutstation.q.notes);
  assert.equal(S.effect(g.room)?.play, undefined);
});

// ---- hemligheterna ----

test('saker, ledtrådar, landskap och resmål syns först när det är dags', () => {
  const g = game({ set: vuxna });
  g.admin({ t: 'next' });
  const id = g.right();
  const place = RESMAL.find((d) => d.id === id);
  for (let st = 0; st < 5; st++) {
    assert.equal(g.s.station, st);
    for (const who of [null, g.ids[0], 'aud']) {
      const v = g.see(who);
      const text = JSON.stringify({ ...v, trip: { ...v.trip, six: null } });
      assert.equal(v.trip.things.length, st + 1);
      assert.equal(v.trip.clues.length, st + 1);
      assert.ok(v.trip.things.every((x) => Object.keys(x).join() === 'id,name,label'), 'skälet till saken kommer först vid ankomsten');
      assert.ok(!text.includes(`"${id}"`) && !text.includes(place.wiki) && !('plan' in v), `station ${st}`);
      assert.equal(v.trip.six != null, st >= SIX_STATION, 'resmålet står först bland de sex biljetterna');
      assert.equal(v.trip.landskap != null, st >= S.PHOTO_STATION.vuxen);
      assert.equal(v.trip.circle != null, st >= 3);
      assert.equal(v.trip.ring != null, st >= 4);
      assert.equal(v.photo != null, st >= S.PHOTO_STATION.vuxen);
    }
    assert.equal(S.picture(g.room), st >= S.PHOTO_STATION.vuxen ? place.wiki : null);
    g.wait();
  }
  g.until((s) => s.step === 'arrive');
  const { arrived } = g.see(null);
  assert.equal(arrived.id, id);
  assert.equal(arrived.things.length, 5);
  assert.ok(arrived.things.every((t) => t.why));
});

test('kvällens program: bara namnet syns, förklaringarna kommer vid ankomsten och varje resa har tre frågor', () => {
  const g = game({ set: [{ t: 'setProgram', id: 'jul2026' }] });
  const { resor, name } = PROGRAM.jul2026;
  assert.equal(g.s.journeys, resor.length);
  for (const who of [null, g.ids[0]]) assert.equal(g.see(who).program, name);
  const quiz = [];
  while (g.s.step !== 'end') {
    const s = g.s;
    if (s.step === 'ride' && s.station === 0) {
      assert.equal(s.trip.id === resor[s.journey].id, true, `resa ${s.journey + 1}`);
      assert.equal(g.see(null).stationMs, s.trip.kind === 'vuxen' ? STATION_MS.written : STATION_MS.barn);
      assert.equal(JSON.stringify(g.see(null)).includes('"why"'), false);
    }
    if (s.step === 'arrive') assert.ok(g.see(null).arrived.why.length >= 1);
    if (s.step === 'quiz') quiz.push(s.q.kind);
    assert.notEqual(s.step, 'hide', 'programmet har sina egna frågor i stället för tullen');
    g.admin({ t: 'next' });
  }
  assert.deepEqual(quiz, resor.flatMap((r) => r.plats.map((q) => q.kind)));
  assert.equal(g.admin({ t: 'setProgram', id: '' }), 'inställningen kan bara ändras i lobbyn');
});

test('ett eget foto klarnar station för station, och den skarpa bilden kommer vid ankomsten', () => {
  const g = setup(2, 3);
  g.admin({ t: 'setGame', game: 'slutstation' });
  g.admin({ t: 'setProgram', id: 'jul2026' });
  assert.equal(g.as('rod', { t: 'foto', key: 'jul2026-1' }), 'bara servern säger det');
  for (const bad of ['', 'Fel', '../x', 'a b', '__proto__', 7, null]) assert.equal(g.admin({ t: 'foto', key: bad }), 'ogiltig nyckel', String(bad));
  assert.equal(g.admin({ t: 'foto', key: 'jul2026-1', by: 'Bo Berg', licens: 'CC BY-SA 4.0' }), null);
  assert.equal(g.admin({ t: 'foto', key: 'jul2026-2', by: '<script>x</script>'.repeat(20) }), null);
  assert.ok(g.room.foton['jul2026-2'].by.length <= 80 && !/[<>]/.test(g.room.foton['jul2026-2'].by));
  assert.equal(S.fotoNow(g.room), null, 'i lobbyn finns inget foto att visa');
  g.admin({ t: 'start' });
  assert.equal(S.fotoNow(g.room), null, 'inte i introt heller');
  g.admin({ t: 'next' });
  const s = g.room.slutstation;
  const v = g.room.foton['jul2026-1'].v;
  const stage = () => viewFor(g.room, null, 'stage').slutstation;
  for (let st = 0; st < 5; st++) {
    assert.deepEqual(S.fotoNow(g.room), { key: 'jul2026-1', level: st });
    assert.deepEqual(stage().foto, { n: st, k: `0.${v}` });
    if (st < 4) g.admin({ t: 'next' });
  }
  while (s.step === 'ride') g.admin({ t: 'next' });
  assert.deepEqual(stage().foto, { n: 5, k: `0.${v}`, by: 'Bo Berg', licens: 'CC BY-SA 4.0' });
  g.admin({ t: 'next' });
  assert.deepEqual([s.step, S.fotoNow(g.room).level], ['quiz', 5], 'fotot står kvar under frågorna');
  while (s.step !== 'platform') g.admin({ t: 'next' });
  assert.equal(S.fotoNow(g.room), null);
  g.admin({ t: 'next' });
  assert.equal(S.fotoNow(g.room).key, 'jul2026-2');
  assert.equal(g.admin({ t: 'fotoBort', key: 'jul2026-2' }), null);
  assert.equal(S.fotoNow(g.room), null, 'tas fotot bort försvinner det direkt');
});

// ---- slutet ----

test('passet: varje lag får en stämpel, olika när det går, och bara för något laget var bäst på', () => {
  for (const teams of [2, 4, 6]) {
    const g = game({ teams, seed: teams + 3 });
    while (g.s.step !== 'end') {
      if (g.s.step === 'ride' && !g.s.stop && g.s.station === 1 && !g.s.tickets[g.ids[0]]) { g.ticket(g.ids[0]); g.as(g.ids[1], { t: 'stamp', ok: true }); }
      g.admin({ t: 'next' });
    }
    const { awards, standings, best } = g.see(null);
    assert.deepEqual(Object.keys(awards).sort(), [...g.ids].sort());
    for (const a of Object.values(awards)) assert.ok(a.pic && a.title && a.text);
    const special = Object.values(awards).map((a) => a.title).filter((t) => t !== 'Bästa resesällskapet');
    assert.equal(new Set(special).size, special.length);
    assert.equal(awards[g.ids[0]].title, 'Snabbast av alla');
    assert.equal(awards[g.ids[1]].title, 'Skarpaste kontrollanterna');
    assert.equal(standings.length, teams);
    // Samma station på varje resa: den sista gav dubbelt, och det är de poängen som står på myntet när biljetten vänds.
    assert.deepEqual([best.team, best.points], [g.ids[0], 2 * POINTS[1]]);
    assert.equal(awards[g.ids[0]].text, `Rätt redan vid ${2 * POINTS[1]} poäng`);
  }
});

// ---- huset ----

test('huset: konduktören läser det plattan visar, lamporna följer resan och blinkar i lagets färg', () => {
  const g = setup(2, 2);
  g.room.speakers = [{ id: 'media_player.kok', name: 'Köket', area: 'Köket', lights: [{ id: 'light.tak', color: false }, { id: 'light.ring', color: true }] }];
  g.admin({ t: 'setGame', game: 'slutstation' });
  g.admin({ t: 'setHogtalare', id: 'media_player.kok' });
  g.admin({ t: 'setLjus', on: true });
  g.admin({ t: 'start' });
  const s = g.room.slutstation;
  const [a, b] = g.room.teams.map((t) => t.id);
  const names = g.room.teams.map((t) => t.name);
  const say = () => S.effect(g.room).say;
  assert.equal(viewFor(g.room, null, 'stage').slutstation.konduktor, true);
  assert.match(say().text, /^Välkomna ombord/);
  assert.equal(say().player, 'media_player.kok');
  g.admin({ t: 'next' });
  assert.equal(S.effect(g.room).lights.mode, s.trip.sky, 'lamporna lyser som himlen på resmålet');
  assert.equal(S.effect(g.room).cue, undefined, 'ingen tunnel före första stationen');
  assert.match(say().text, /^Barnens resa\. Barnen bestämmer, de vuxna stämplar\. För 10 poäng\. /);
  assert.ok(say().text.endsWith(s.trip.clues[0].text));
  const first = say().key;
  // En broms innan ledtråden hann läsas: den läses om när tåget rullar.
  g.clock.add(3000);
  g.as(a, { t: 'brake' });
  assert.match(say().text, new RegExp(`^Nödbroms! .*Lag ${names[0]}`));
  assert.equal(S.effect(g.room).flash.color, g.room.teams[0].color);
  g.as(a, { t: 'pick', id: s.trip.id });
  g.as(a, { t: 'done' });
  assert.match(say().text, new RegExp(`Lag ${names[1]}, är biljetten giltig\\?$`));
  g.admin({ t: 'next' });
  assert.ok(say().text.startsWith('Tåget rullar vidare. ') && say().text.endsWith(s.trip.clues[0].text));
  assert.notEqual(say().key, first);
  g.admin({ t: 'next' });
  assert.equal(S.effect(g.room).cue.name, 'tunnel');
  assert.match(say().text, /^För 8 poäng\. /);
  // Framme: först var tåget är, och sedan biljetterna i takt med plattan.
  while (s.step !== 'arrive') g.admin({ t: 'next' });
  const v = viewFor(g.room, null, 'stage').slutstation;
  assert.equal(say().text, `Framme! Vi är i ${v.arrived.name}.`);
  assert.ok(say().delay > 0, 'konduktören väntar in tavlan');
  const order = revealOrder(v.arrived.guesses, g.room.teams, v.arrived.stamps).filter((r) => v.arrived.guesses[r.team].name);
  assert.deepEqual(say().then.map((x) => x.delay), order.map((r) => r.at));
  assert.ok(say().then.every((x) => x.delay <= revealEnd(v.arrived.guesses, g.room.teams, v.arrived.stamps)));
  // Tullen har sitt eget ljus.
  const lights = {};
  while (s.step !== 'end') { const e = S.effect(g.room); lights[s.step] = e.lights.mode; if (e.cue) assert.ok(CUES[e.cue.name], e.cue.name); g.admin({ t: 'next' }); }
  lights.end = S.effect(g.room).lights.mode;
  assert.deepEqual([lights.hide, lights.search, lights.bags, lights.platform], ['smuggla', 'forhor', 'forhor', 'perrong']);
  for (const mood of Object.values(lights)) assert.ok(MOODS[mood], mood);
  assert.match(say().text, /^Slutstation\./);
  // Konduktören går att slå av, och utan rum tänds inga lampor.
  const h = setup(2, 2);
  h.room.speakers = g.room.speakers;
  h.admin({ t: 'setGame', game: 'slutstation' });
  h.admin({ t: 'setHogtalare', id: 'media_player.kok' });
  h.admin({ t: 'setKonduktor', on: false });
  h.admin({ t: 'setLjus', on: false });
  h.admin({ t: 'start' });
  assert.equal(S.effect(h.room), null);
  assert.equal(viewFor(h.room, null, 'stage').slutstation.konduktor, false);
});

test('konduktören säger bara det plattan redan visar', () => {
  // Varje replik under en hel kväll jämförs med det publiken ser: inget resmål före ankomsten.
  for (const [seed, set] of [[3, []], [5, vuxna], [7, [{ t: 'setProgram', id: 'jul2026' }]]]) {
    const g = setup(3, seed);
    g.room.speakers = [{ id: 'media_player.kok', name: 'Köket' }];
    g.admin({ t: 'setGame', game: 'slutstation' });
    g.admin({ t: 'setHogtalare', id: 'media_player.kok' });
    for (const m of set) g.admin(m);
    g.admin({ t: 'start' });
    const s = g.room.slutstation;
    for (let i = 0; s.step !== 'end' && i < 300; i++) {
      const line = S.effect(g.room)?.say;
      if (s.step === 'ride') {
        const name = [...BARNMAL].find((x) => x.id === s.trip.id)?.name;
        if (name) assert.ok(!line.text.includes(name), 'resmålet sägs inte under resan');
        assert.ok(line.key.startsWith(`${s.id}:`));
      }
      if (line) assert.ok(line.text.length < 330, `${line.text.length} tecken: ${line.text}`);
      g.admin({ t: 'next' });
    }
  }
});

// ---- sparade lägen och pausen ----

test('ett sparat läge från den gamla Slutstation släpps, men resedagboken och övriga val följer med', () => {
  const g = game();
  g.until((s) => s.step === 'platform');
  const saved = JSON.parse(JSON.stringify(g.room));
  assert.deepEqual(normalize(JSON.parse(JSON.stringify(saved))).slutstation, saved.slutstation, 'ett pågående spel överlever en omstart');
  const old = JSON.parse(JSON.stringify(saved));
  delete old.slutstation.v;
  Object.assign(old.settings, { plats: true, hemresa: true, resor: 6 });
  old.hemresor = [{ id: 'x' }];
  normalize(old);
  assert.equal(old.slutstation, null);
  assert.equal(old.phase, 'lobby');
  assert.equal(old.travelled.length, 1);
  assert.ok(!('plats' in old.settings) && !('hemresa' in old.settings) && !('hemresor' in old));
  assert.equal(old.settings.resor, 4, 'förr var sex resor det vanliga, nu fyra');
});

test('pausen fryser tåget, och allt fortsätter där det var', () => {
  const g = game({ set: vuxna });
  const [a] = g.ids;
  g.admin({ t: 'next' });
  g.clock.add(5000);
  const left = g.s.endsAt - g.clock.now;
  // Tiderna måste vara riktiga klockslag för att pausen ska känna igen dem.
  assert.equal(g.admin({ t: 'paus', on: true }), null);
  assert.equal(viewFor(g.room, null, 'stage').paus != null, true);
  g.clock.add(60_000);
  assert.notEqual(g.as(a, { t: 'brake' }), null, 'ingen kan bromsa under pausen');
  tick(g.room, g.clock.now, g.rng);
  assert.equal(g.s.station, 0);
  assert.ok(left > 0);
});
