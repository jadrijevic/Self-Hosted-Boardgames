// Syna: auktionen från ropet till domen. Ren spellogik, utan nätverk.
import test from 'node:test';
import assert from 'node:assert/strict';
import { newRoom, addDevice, apply, tick, viewFor, normalize, logEntry } from '../server/room.js';
import * as syna from '../games/syna/game.js';
import { TASKS, KIMS, taskById, phrase } from '../games/syna/tasks.js';
import { draw, remember } from '../games/kit.js';
import { line } from '../public/syna-repliker.js';
import * as V from '../public/syna.js';
import { CUES, MOODS } from '../server/hemma.js';
import { seeded } from './helpers.js';

const T0 = Date.UTC(2026, 11, 26, 19);
function game(teams = 2, { settings = {}, seed = 1, phones = teams } = {}) {
  const room = newRoom(teams);
  Object.assign(room.settings, settings);
  const g = { room, now: T0, rng: seeded(seed), ids: room.teams.map((t) => t.id) };
  g.ids.slice(0, phones).forEach((id) => { addDevice(room, `tok-${id}`, `dev-${id}`); apply(room, `tok-${id}`, { t: 'choose', role: 'team', team: id }); });
  g.admin = (msg) => apply(room, null, msg, true, g.now, g.rng);
  g.as = (id, msg) => apply(room, `tok-${id}`, msg, false, g.now, g.rng);
  g.wait = (ms) => { g.now += ms; return tick(room, g.now, g.rng); };
  g.view = (id) => viewFor(room, id ? `tok-${id}` : null, id ? 'player' : 'stage').syna;
  assert.equal(g.admin({ t: 'setGame', game: 'syna' }), null);
  assert.equal(g.admin({ t: 'start' }), null);
  g.s = room.syna;
  // Spelar fram till att auktionen är öppen, med ett bestämt nummer på bordet.
  g.open = (task, topic) => {
    if (g.s.step === 'intro') g.admin({ t: 'next' });
    assert.equal(g.s.step, 'choose');
    if (task) g.s.cards[0] = task;
    assert.equal(g.admin({ t: 'card', id: g.s.cards[0] }), null);
    if (topic) g.s.topic = topic;
    g.admin({ t: 'next' });
    assert.equal(g.s.step, 'auction');
  };
  return g;
}

test('laget på tur väljer ett av tre kort, ett av varje sort', () => {
  const g = game(3);
  g.admin({ t: 'next' });
  assert.equal(g.s.step, 'choose');
  assert.deepEqual(g.s.cards.map((id) => taskById(id).kind).sort(), ['body', 'mind', 'voice']);
  const other = g.ids.find((id) => id !== g.s.chooser);
  assert.equal(g.as(other, { t: 'card', id: g.s.cards[0] }), 'ett annat lag väljer');
  assert.equal(g.as(g.s.chooser, { t: 'card', id: 'finns inte' }), 'okänt kort');
  assert.equal(g.as(g.s.chooser, { t: 'card', id: g.s.cards[1] }), null);
  assert.equal(g.s.step, 'lot');
});

test('på kortet står det vad man gör, på alla skärmar', () => {
  for (const x of TASKS) {
    assert.ok(x.short?.length <= 26, `${x.id}: ${x.short}`);
    assert.match(x.short, /^[A-ZÅÄÖ][^.!?]*$/, x.id);
  }
  assert.equal(new Set(TASKS.map((x) => x.short)).size, TASKS.length, 'inga två kort säger samma sak');
  const g = game(2);
  g.admin({ t: 'next' });
  const [mine, other] = [g.s.chooser, g.ids.find((id) => id !== g.s.chooser)];
  for (const html of [V.stage(viewFor(g.room, null, 'stage'), g.now), V.player(viewFor(g.room, `tok-${mine}`, 'player'), g.now), V.player(viewFor(g.room, `tok-${other}`, 'player'), g.now)]) for (const id of g.s.cards) assert.ok(html.includes(taskById(id).short), id);
});

test('lagen turas om att välja, och bara det sista numret väljer laget som ligger under', () => {
  for (const [teams, seed] of [[2, 1], [2, 2], [3, 3], [4, 4], [6, 5]]) {
    const g = game(teams, { seed });
    const order = [];
    // Det första laget i listan vinner varje nummer. Det ska inte ge de andra fler val än det självt får.
    const close = () => { Object.assign(g.s, { step: 'verdict', bid: { team: g.ids[0], value: 6 }, points: { [g.ids[0]]: 3 }, made: true }); g.admin({ t: 'next' }); };
    g.admin({ t: 'next' });
    while (g.s.step === 'choose' && g.s.lot < g.s.lots - 1) { order.push(g.s.chooser); close(); }
    const times = g.ids.map((id) => order.filter((x) => x === id).length);
    assert.ok(Math.max(...times) - Math.min(...times) <= 1, `${teams} lag: ${order}`);
    for (let i = 0; i + teams <= order.length; i += teams) assert.equal(new Set(order.slice(i, i + teams)).size, teams, `alla har valt innan någon väljer igen: ${order}`);
    assert.equal(g.s.step, 'choose');
    assert.notEqual(g.s.chooser, g.ids[0], 'laget som leder väljer inte det sista numret');
    const l = line(g.view(), g.room.teams);
    if (teams === 2) assert.match(l.text, /Kvällens sista nummer\. Nu gäller det 9 poäng! Lag Blå ligger under och får välja\./);
    else assert.match(l.text, /väljer\.$/, 'flera ligger lika sist, och då pekas ingen ut');
  }
});

test('ett lag med mobil väljer bara i den. Ett lag utan väljer på surfplattan, och bara det som ligger framme', () => {
  const g = game(2);
  const stage = () => V.stage(viewFor(g.room, null, 'stage', new Set(g.room.online ? Object.keys(g.room.devices).filter((k) => g.room.online.includes(g.room.devices[k].id)) : Object.keys(g.room.devices))), g.now);
  assert.equal(g.admin({ t: 'lok' }), null); // introt
  assert.equal(g.admin({ t: 'lok' }), 'det går inte nu');
  // Någon annan runt bordet kan inte välja åt laget, och korten ser inte ut som knappar.
  assert.equal(g.admin({ t: 'lok', id: g.s.cards[2] }), 'laget väljer i sin mobil');
  assert.equal(g.s.step, 'choose');
  assert.doesNotMatch(stage(), /data-stage="card:/);
  // Mobilen har somnat: då går korten att trycka på.
  g.room.online = Object.values(g.room.devices).filter((d) => d.team !== g.s.chooser).map((d) => d.id);
  assert.match(stage(), /väljer\u00A0här/);
  assert.equal(stage().match(/data-stage="card:/g).length, 3);
  assert.equal(g.admin({ t: 'lok', id: 'finns inte' }), 'det går inte nu');
  assert.equal(g.admin({ t: 'lok', id: g.s.cards[2] }), null);
  assert.equal(g.s.task, g.s.cards[2]);
  assert.equal(g.admin({ t: 'lok' }), 'det går inte nu');
  assert.equal(g.as('rod', { t: 'lok' }), 'bara storbilden har den knappen');
});

test('väljer ingen väljer klubban, och utan bud pekar den ut ett lag', () => {
  const g = game(2);
  g.wait(syna.INTRO_MS);
  assert.equal(g.s.step, 'choose');
  g.wait(syna.CHOOSE_MS);
  assert.equal(g.s.step, 'lot');
  g.wait(syna.LOT_MS);
  assert.equal(g.s.step, 'auction');
  assert.equal(g.wait(syna.FIRST_MS - 1), false);
  g.wait(1);
  assert.equal(g.s.step, 'auction');
  assert.equal(g.s.bid.value, taskById(g.s.task).bid[0]);
  assert.equal(g.s.bid.forced, true);
  assert.equal(g.s.endsAt, g.now + syna.BID_MS);
});

test('buden: högre än det förra, aldrig över sitt eget, och klockan börjar om', () => {
  const g = game(2);
  g.open('grodhopp');
  assert.deepEqual(g.view().next, [6, 8]);
  assert.equal(g.as('rod', { t: 'call', value: 6 }), 'det finns inget bud att syna');
  assert.equal(g.as('rod', { t: 'raise', value: 5 }), 'någon hann före');
  assert.equal(g.as('rod', { t: 'raise', value: 7 }), 'ogiltigt bud');
  assert.equal(g.as('rod', { t: 'raise', value: 6 }), null);
  g.now += 5000;
  assert.equal(g.as('rod', { t: 'raise', value: 7 }), 'ni har redan budet');
  assert.equal(g.as('rod', { t: 'call', value: 6 }), 'ni kan inte syna er själva');
  assert.equal(g.as('bla', { t: 'raise', value: 6 }), 'någon hann före');
  assert.equal(g.as('bla', { t: 'raise', value: 9 }), null); // hoppet
  assert.equal(g.s.endsAt, g.now + syna.BID_MS);
  assert.equal(g.as('rod', { t: 'call', value: 6 }), 'budet hann höjas');
  assert.equal(g.as('rod', { t: 'call', value: 9 }), null);
  assert.equal(g.s.step, 'sold');
  assert.deepEqual([g.s.caller, g.s.judge], ['rod', 'rod']);
});

test('budet kan inte gå över numrets tak, men det går att syna', () => {
  const g = game(2);
  g.open('kims');
  g.s.bid = { team: 'rod', value: 11, at: g.now };
  assert.deepEqual(syna.raises(g.s), [12, null]);
  assert.equal(g.as('bla', { t: 'raise', value: 12 }), null);
  assert.deepEqual(g.view().next, [null, null]);
  assert.equal(g.as('rod', { t: 'raise', value: 13 }), 'budet går inte att höja');
  assert.equal(g.as('rod', { t: 'call', value: 12 }), null);
});

// Säljer numret till rod för value. Synar bla om call är satt.
function sell(g, value, call = true) {
  g.s.bid = { team: 'rod', value, at: g.now };
  g.s.bids.push({ team: 'rod', value });
  if (call) assert.equal(g.as('bla', { t: 'call', value }), null); else g.admin({ t: 'next' });
  assert.equal(g.s.step, 'sold');
  g.wait(syna.SOLD_MS);
}

test('laget som synade räknar, numret slutar när budet är nått, och laget får tre poäng', () => {
  const g = game(2);
  g.open('grodhopp');
  sell(g, 7);
  assert.equal(g.s.step, 'ready');
  assert.equal(g.as('bla', { t: 'go' }), 'laget på scenen börjar');
  assert.equal(g.as('rod', { t: 'go' }), null);
  assert.equal(g.s.step, 'countdown');
  g.wait(syna.COUNTDOWN_MS);
  assert.equal(g.s.step, 'play');
  assert.equal(g.s.endsAt, g.now + 15_000);
  assert.equal(g.as('rod', { t: 'count', d: 1 }), 'ett annat lag räknar');
  for (let k = 0; k < 6; k++) assert.equal(g.as('bla', { t: 'count', d: 1 }), null);
  assert.equal(g.as('bla', { t: 'count', d: -1 }), null);
  assert.equal(g.s.count, 5);
  g.as('bla', { t: 'count', d: 1 });
  g.as('bla', { t: 'count', d: 1 });
  assert.equal(g.s.step, 'verdict');
  assert.equal(g.s.made, true);
  assert.deepEqual(g.s.points, { rod: 3 });
  assert.equal(g.s.scores.rod, 0); // läggs till när numret är slut
  g.wait(syna.VERDICT_MS);
  assert.equal(g.s.scores.rod, 3);
  assert.equal(g.s.lot, 1);
});

test('räcker det inte får den som synade tre poäng, och ett tryck i sista sekunden hinner fram', () => {
  const g = game(2);
  g.open('grodhopp');
  sell(g, 6);
  g.admin({ t: 'next' });
  g.wait(syna.COUNTDOWN_MS);
  for (let k = 0; k < 5; k++) g.as('bla', { t: 'count', d: 1 });
  assert.equal(g.wait(15_000), false); // klockan står på noll, men trycket kan vara på väg
  assert.equal(g.wait(syna.LATE_MS), true);
  assert.equal(g.s.made, false);
  assert.deepEqual(g.s.points, { bla: 3 });
});

test('utan syn får ingen poäng när det inte räcker', () => {
  const g = game(2);
  g.open('grodhopp');
  sell(g, 6, false);
  assert.equal(g.s.judge, 'bla'); // det andra laget räknar ändå
  g.admin({ t: 'next' });
  g.wait(syna.COUNTDOWN_MS);
  g.admin({ t: 'next' });
  assert.deepEqual(g.s.points, {});
});

test('håll ut: tiden är budet, och bara den som dömer kan bryta', () => {
  const g = game(2);
  g.open('stenansiktet');
  sell(g, 20);
  g.as('rod', { t: 'go' });
  g.wait(syna.COUNTDOWN_MS);
  assert.equal(g.s.endsAt, g.now + 20_000);
  assert.equal(g.as('rod', { t: 'broke' }), 'ett annat lag dömer');
  assert.equal(g.wait(19_999), false);
  assert.equal(g.wait(1), true);
  assert.equal(g.s.made, true);
  // Och åt andra hållet, i nästa nummer.
  g.wait(syna.VERDICT_MS);
  g.open('operan');
  sell(g, 10);
  g.as('rod', { t: 'go' });
  g.wait(syna.COUNTDOWN_MS);
  g.now += 4000;
  assert.equal(g.as('bla', { t: 'broke' }), null);
  assert.equal(g.s.made, false);
});

test('orden syns bara i mobilen på scenen, och byts när laget har gissat', () => {
  const g = game(2);
  addDevice(g.room, 'tok-rod2', 'dev-rod2');
  apply(g.room, 'tok-rod2', { t: 'choose', role: 'team', team: 'rod' });
  g.open('ljudapan');
  sell(g, 3);
  assert.equal(g.admin({ t: 'lok' }), 'den som ska upp på scenen startar i sin mobil');
  assert.equal(g.as('rod', { t: 'go' }), null);
  g.wait(syna.COUNTDOWN_MS);
  const word = g.view('rod').word;
  assert.ok(word.pic && word.text);
  for (const id of ['rod2', 'bla', null]) assert.equal(g.view(id).word, undefined, `ordet syns för ${id}`);
  assert.ok(!JSON.stringify(g.view()).includes(word.text));
  assert.equal(apply(g.room, 'tok-rod2', { t: 'correct', w: 0 }, false, g.now), 'bara den på scenen trycker');
  assert.equal(g.as('rod', { t: 'correct', w: 1 }), 'ordet är redan bytt');
  assert.equal(g.as('rod', { t: 'correct', w: 0 }), null);
  for (let k = 1; k <= syna.SKIPS; k++) assert.equal(g.as('rod', { t: 'skip', w: k }), null);
  assert.equal(g.as('rod', { t: 'skip', w: 4 }), 'ni har inga hopp kvar');
  g.as('rod', { t: 'correct', w: 4 });
  g.as('rod', { t: 'correct', w: 5 });
  assert.equal(g.s.made, true);
  assert.deepEqual(g.view().guessed.map((w) => w.ok), [true, false, false, false, true, true]);
  // Orden som var framme kommer inte tillbaka förrän de andra har varit det.
  const shown = g.s.words.slice(0, 7).map(String);
  g.wait(syna.VERDICT_MS);
  g.open('ljudapan');
  assert.equal(g.s.words.slice(0, 20).map(String).some((w) => shown.includes(w)), false);
});

test('Kims lek: alla får titta, sedan ser bara den som dömer vad som saknas', () => {
  const g = game(2);
  g.open('kims');
  sell(g, 5);
  g.as('rod', { t: 'go' });
  g.wait(syna.COUNTDOWN_MS);
  assert.equal(g.s.step, 'look');
  assert.equal(g.view().items.filter(Boolean).length, 12);
  g.wait(syna.LOOK_MS);
  assert.equal(g.s.step, 'play');
  assert.equal(g.view().items.filter(Boolean).length, 0);
  assert.equal(g.view('rod').items.filter(Boolean).length, 0);
  assert.equal(g.view('bla').items.filter(Boolean).length, 12);
  assert.equal(g.as('rod', { t: 'check', i: 0, on: true }), 'ett annat lag bockar av');
  assert.equal(g.as('bla', { t: 'check', i: 12, on: true }), 'okänd sak');
  g.as('bla', { t: 'check', i: 3, on: true });
  assert.deepEqual(g.view().items.filter(Boolean), [KIMS[g.s.items[3]]]);
  g.as('bla', { t: 'check', i: 3, on: false }); // ångrar
  assert.equal(g.s.count, 0);
  for (const i of [0, 1, 2, 3, 4]) g.as('bla', { t: 'check', i, on: true });
  assert.equal(g.s.made, true);
});

test('med fler lag säger de andra vad de tror, hemligt tills domen har fallit', () => {
  const g = game(4);
  g.open('grodhopp');
  sell(g, 6);
  assert.equal(g.s.step, 'vote');
  assert.equal(g.as('rod', { t: 'believe', yes: true }), 'ert lag svarar inte den här gången');
  assert.equal(g.as('bla', { t: 'believe', yes: true }), 'ert lag svarar inte den här gången');
  assert.equal(g.as('gron', { t: 'believe', yes: 'ja' }), 'svara ja eller nej');
  assert.equal(g.as('gron', { t: 'believe', yes: true }), null);
  assert.equal(g.view().votes.gron, 'hidden');
  assert.equal(g.view('gron').votes.gron, true);
  assert.equal(g.view('gul').votes.gron, 'hidden');
  assert.equal(g.as('gul', { t: 'believe', yes: false }), null);
  assert.equal(g.s.step, 'ready'); // alla har svarat
  g.admin({ t: 'next' });
  g.wait(syna.COUNTDOWN_MS);
  g.admin({ t: 'verdict', made: true });
  assert.deepEqual(g.s.points, { rod: 3, gron: 1 });
  assert.deepEqual(g.view().votes, { gron: true, gul: false });
  // Domen går att ändra tills nästa nummer börjar, från värden eller surfplattan.
  assert.equal(g.admin({ t: 'lok', id: 'flip' }), null);
  assert.deepEqual(g.s.points, { bla: 3, gul: 1 });
  g.wait(syna.VERDICT_MS);
  assert.deepEqual(g.s.scores, { rod: 0, bla: 3, gron: 0, gul: 1 });
});

test('de yngstas nummer: de går att göra ensam, frågan säger vem det gäller, och rekorden är egna', () => {
  const g = game(2);
  assert.deepEqual(g.s.youngLots, [1, 3]);
  g.open('grodhopp');
  sell(g, 6);
  g.admin({ t: 'next' }); g.wait(syna.COUNTDOWN_MS);
  g.admin({ t: 'verdict', made: true });
  g.wait(syna.VERDICT_MS);
  assert.equal(g.room.records['syna:grodhopp'].value, 6);
  assert.ok(g.s.cards.every((id) => taskById(id).young));
  g.open('grodhopp');
  assert.match(g.view().task.ask, /lagets yngsta/);
  assert.equal(g.view().best, undefined); // de yngstas rekord är inte satt än
  assert.equal(syna.recordKey(g.s), 'syna:grodhopp:young');
  const vuxna = game(2, { settings: { lage: 'vuxen' } });
  assert.deepEqual(vuxna.s.youngLots, []);
  const barn = game(2, { settings: { lage: 'barn' } });
  for (let k = 0; k < 6; k++) {
    if (barn.s.step === 'intro') barn.admin({ t: 'next' });
    assert.ok(barn.s.cards.every((id) => taskById(id).young || taskById(id).kids), barn.s.cards.join());
    for (let i = 0; i < 12 && barn.s.lot === k; i++) barn.admin({ t: 'next' });
  }
});

test('ett rekord skrivs i rekordboken när numret är slut, och visas nästa gång', () => {
  const g = game(2);
  g.room.teams[0].name = 'Kometen';
  g.open('operan');
  sell(g, 12);
  g.admin({ t: 'next' }); g.wait(syna.COUNTDOWN_MS); g.wait(12_000);
  assert.equal(g.view().record, true);
  g.admin({ t: 'lok', id: 'flip' }); // de höll visst inte ut
  assert.equal(g.s.record, false);
  g.admin({ t: 'lok', id: 'flip' });
  g.wait(syna.VERDICT_MS);
  assert.deepEqual(g.room.records['syna:operan'], { value: 12, team: 'Kometen', date: '2026-12-26' });
  g.s.youngLots = [];
  g.open('operan');
  assert.deepEqual(g.view().best, { value: 12, team: 'Kometen' });
});

// Två lag: fem nummer och nio poäng i det sista, så att det nästan alltid går att vinna där och aldrig blir lika.
for (const [teams, lots, stake] of [[2, 5, 9], [3, 6, 6], [5, 7, 6]]) test(`${teams} lag: sista numret av ${lots} är värt ${stake} poäng, och alla lag får en utmärkelse`, () => {
  const g = game(teams, { seed: 4 });
  assert.equal(g.s.lots, lots);
  let last = 0;
  for (let i = 0; i < 400 && g.s.step !== 'end'; i++) {
    if (g.s.step === 'verdict') {
      assert.equal(g.view().stake, g.view().last ? stake : 3);
      g.admin({ t: 'verdict', made: i % 2 === 0 });
      for (const [id, p] of Object.entries(g.s.points)) assert.equal(p, [g.s.bid.team, g.s.caller].includes(id) ? g.view().stake : g.view().stake / 3);
      last += g.view().last ? 1 : 0;
    }
    if (g.s.step === 'auction' && g.s.bid && g.s.bids.length < 3) g.as(g.ids.find((id) => id !== g.s.bid.team), { t: 'raise', value: g.view().next[0] });
    else g.admin({ t: 'next' });
  }
  assert.equal(g.s.step, 'end');
  assert.equal(last, 1);
  assert.equal(new Set(Object.keys(g.s.awards)).size, teams);
  assert.equal(g.admin({ t: 'next' }), 'spelet är slut');
  assert.equal(g.view().standings[0].place, 1);
  assert.equal(g.wait(0), true, 'frågan om att spela igen öppnas');
  assert.equal(g.wait(10 * 60_000), false);
});

test('ett lag utan mobil: värden bjuder, synar, startar och räknar åt det', () => {
  const g = game(2, { phones: 1 });
  g.open('grodhopp');
  assert.equal(g.admin({ t: 'raise', team: 'bla', value: 6 }), null);
  assert.equal(g.admin({ t: 'raise', team: 'finns inte', value: 7 }), 'okänt lag');
  assert.equal(g.admin({ t: 'call', team: 'rod', value: 6 }), null);
  g.wait(syna.SOLD_MS);
  assert.equal(g.admin({ t: 'go', team: 'bla' }), null);
  g.wait(syna.COUNTDOWN_MS);
  for (let k = 0; k < 6; k++) assert.equal(g.admin({ t: 'count', d: 1 }), null);
  assert.deepEqual(g.s.points, { bla: 3 });
  // Och orden visas för värden när laget på scenen inte har någon mobil.
  g.wait(syna.VERDICT_MS);
  g.open('pannan');
  g.s.bid = { team: 'bla', value: 4, at: g.now };
  g.as('rod', { t: 'call', value: 4 });
  g.wait(syna.SOLD_MS);
  assert.equal(g.admin({ t: 'lok' }), null);
  g.wait(syna.COUNTDOWN_MS);
  assert.ok(viewFor(g.room, null, 'admin').syna.word);
});

test('värden kan byta nummer före första budet', () => {
  const g = game(2);
  g.open('grodhopp');
  assert.equal(g.as('rod', { t: 'redeal' }), 'bara värden får byta nummer');
  const [who, times] = [g.s.chooser, { ...g.s.chosen }];
  assert.equal(g.admin({ t: 'redeal' }), null);
  assert.deepEqual([g.s.step, g.s.lot], ['choose', 0]);
  assert.deepEqual([g.s.chooser, g.s.chosen], [who, times], 'samma lag får välja igen, och det räknas en gång');
  g.open('grodhopp');
  g.as('rod', { t: 'raise', value: 6 });
  assert.equal(g.admin({ t: 'redeal' }), 'numret går bara att byta före första budet');
});

test('numren upprepas inte förrän alla av samma sort har varit framme', () => {
  const g = game(2, { settings: { lage: 'vuxen' } });
  const seen = [];
  for (let night = 0; night < 3; night++) {
    for (let i = 0; i < 400 && g.room.syna.step !== 'end'; i++) {
      const s = g.room.syna;
      if (s.step === 'choose') { const id = s.cards.find((c) => taskById(c).kind === 'mind'); seen.push(id); g.admin({ t: 'card', id }); } else g.admin({ t: 'next' });
    }
    g.admin({ t: 'endGame' });
    g.admin({ t: 'start' });
  }
  const n = TASKS.filter((t) => t.kind === 'mind').length;
  assert.equal(new Set(seen.slice(0, n)).size, n);
  assert.equal(seen[n], seen[0]); // sedan det som var framme för längst sedan
  const room = {};
  remember(room, 'bok', 'a'); remember(room, 'bok', 'b'); remember(room, 'bok', 'a');
  assert.deepEqual(draw(room, 'bok', ['a', 'b', 'c'], 3, () => 0, String), ['c', 'b', 'a']);
});

test('varje nummer går att läsa: korta frågor, ett ämne insatt och inget kvar av mallen', () => {
  const ids = new Set();
  for (const t of TASKS) {
    assert.ok(!ids.has(t.id), t.id); ids.add(t.id);
    assert.ok(['count', 'hold', 'words', 'memory'].includes(t.mode), t.id);
    assert.ok(t.bid[0] < t.bid[2] && t.unit.length === 2, t.id);
    assert.equal(Boolean(t.broke), t.mode === 'hold', `${t.id}: knappen som bryter`);
    assert.ok(t.mode === 'hold' || t.seconds >= 10, t.id);
    if (t.mode === 'words') assert.ok(t.words.length >= 18, `${t.id}: för få ord`);
    for (const young of t.young ? [false, true] : [false]) for (const topic of t.topics ?? ['']) {
      const text = phrase(t.ask, { young, topic });
      assert.ok(!/[{}]/.test(text) && text.split(' ').length <= 22, text);
      assert.match(text, /[?.]$/);
    }
  }
  for (const kind of ['body', 'voice', 'mind']) assert.ok(TASKS.filter((t) => t.kind === kind && t.young).length >= 4, `för få nummer för de yngsta: ${kind}`);
});

test('klubban säger något i varje steg, och aldrig ett hemligt ord', () => {
  const g = game(3, { seed: 9 });
  const keys = new Set();
  for (let i = 0; i < 300 && g.s.step !== 'end'; i++) {
    const v = g.view();
    const l = line(v, g.room.teams);
    assert.ok(l?.key, v.step);
    if (v.step !== 'play' && v.step !== 'countdown') assert.ok(l.text.length > 5, v.step);
    assert.ok(!/undefined|null|NaN/.test(l.text), l.text);
    keys.add(v.step);
    g.admin({ t: 'next' });
  }
  assert.match(line(g.view(), g.room.teams).text, /Ridån går ner/);
  assert.ok(keys.size >= 8, [...keys].join());
});

test('ljuset i salongen: mörkare för varje bud, ett ögonblick när någon synar, och ljust på scenen', () => {
  const g = game(2, { settings: { ljus: true, ljusrum: ['sal'] } });
  g.room.rum = [{ id: 'sal', name: 'Sal', lights: [{ id: 'light.a', color: false }] }];
  const modes = [syna.effect(g.room).lights.mode];
  g.open('grodhopp');
  modes.push(syna.effect(g.room).lights.mode);
  for (const [id, value] of [['rod', 6], ['bla', 7], ['rod', 8]]) { g.as(id, { t: 'raise', value }); modes.push(syna.effect(g.room).lights.mode); }
  assert.deepEqual(modes, ['salong', 'bud0', 'bud1', 'bud2', 'bud3']);
  g.as('bla', { t: 'call', value: 8 });
  assert.equal(syna.effect(g.room).cue.name, 'syna');
  g.wait(syna.SOLD_MS); g.admin({ t: 'next' }); g.wait(syna.COUNTDOWN_MS);
  assert.equal(syna.effect(g.room).lights.mode, 'scen');
  g.wait(16_000);
  assert.equal(syna.effect(g.room).cue.name, 'miss');
  const levels = ['bud0', 'bud1', 'bud2', 'bud3', 'bud4', 'bud5'].map((m) => MOODS[m].brightness_pct);
  assert.deepEqual(levels, [...levels].sort((a, b) => b - a));
  for (const m of ['salong', 'mork', 'scen', 'end']) assert.ok(MOODS[m], m);
  for (const c of ['syna', 'klubba', 'vinst', 'miss']) assert.ok(CUES[c], c);
});

test('i högtalaren tiger klubban under auktionen och säger resten', () => {
  const g = game(2, { settings: { hogtalare: 'media_player.sal' } });
  g.room.speakers = [{ id: 'media_player.sal', name: 'Sal', lights: [] }];
  assert.match(syna.effect(g.room).say.text, /Välkomna/);
  g.open('grodhopp');
  assert.equal(syna.effect(g.room), null);
  sell(g, 6);
  assert.match(syna.effect(g.room).say.text, /Upp på scenen/);
  g.room.settings.konduktor = false;
  assert.equal(syna.effect(g.room), null);
});

test('ett sparat läge från före auktionen tas bort, och rekordboken finns kvar', () => {
  const room = newRoom(2);
  room.phase = 'game';
  room.syna = { schedule: [['rod', 'bla']], round: 0, step: 'bid' };
  room.records = { masken: { value: 40, team: 'Röd', date: '2026-12-01' } };
  delete room.spelat;
  normalize(room);
  assert.equal(room.phase, 'lobby');
  assert.equal(room.syna, null);
  assert.equal(room.records.masken.value, 40);
  assert.deepEqual(room.spelat, {});
});

test('loggraden säger vad som såldes och hur det gick, men inte orden', () => {
  const g = game(2);
  g.open('ljudapan');
  sell(g, 3);
  g.as('rod', { t: 'go' }); g.wait(syna.COUNTDOWN_MS);
  const word = g.view('rod').word.text;
  const l = logEntry(g.room);
  assert.deepEqual([l.step, l.lot, l.task, l.bid.value, l.caller], ['play', 1, 'ljudapan', 3, 'bla']);
  assert.ok(!JSON.stringify(l).includes(word));
});

test('sällskapet: laget väljer vem som går upp, och den som klarat flest nummer blir kvällens stjärna', () => {
  const g = game(2);
  for (const name of ['Signe', 'Bo', 'Farmor', 'Siri', 'Kim']) g.as('rod', { t: 'person', name });
  g.as('bla', { t: 'person', name: 'Tage' });
  const id = (name) => g.room.people.find((p) => p.name === name).id;
  g.open('grodhopp');
  assert.equal(g.as('rod', { t: 'star', id: id('Signe') }), 'det går inte att välja nu');
  const bid = g.view().next[0];
  assert.equal(g.as('rod', { t: 'raise', value: bid }), null);
  assert.equal(g.as('bla', { t: 'call', value: bid }), null);
  for (let i = 0; i < 4 && g.s.step !== 'ready'; i++) g.admin({ t: 'next' });
  assert.equal(g.s.step, 'ready');
  assert.equal(g.as('bla', { t: 'star', id: id('Tage') }), 'laget på scenen väljer själv');
  assert.equal(g.as('rod', { t: 'star', id: id('Tage') }), 'välj någon i laget');
  for (const n of ['Signe', 'Bo', 'Farmor', 'Siri']) assert.equal(g.as('rod', { t: 'star', id: id(n) }), null);
  assert.equal(g.as('rod', { t: 'star', id: id('Kim') }), 'högst 4 kan stå i strålkastaren');
  for (const n of ['Bo', 'Farmor', 'Siri']) assert.equal(g.as('rod', { t: 'star', id: id(n) }), null, 'ett tryck till och de sitter ner');
  assert.deepEqual(g.view().stars, [id('Signe')]);
  assert.match(V.stage(viewFor(g.room, null, 'stage'), g.now), /<span class="sy-upp">Signe<\/span> upp på scenen!/);
  assert.match(V.player(viewFor(g.room, 'tok-bla', 'player'), g.now), /Signe/);
  // Signe klarar det. Nästa nummer börjar med tomt ljus.
  g.as('rod', { t: 'go' });
  g.admin({ t: 'next' });
  for (let i = 0; i < bid; i++) assert.equal(g.as('bla', { t: 'count', d: 1 }), null);
  assert.equal(g.s.step, 'verdict');
  assert.equal(g.s.made, true);
  g.admin({ t: 'next' });
  assert.deepEqual(g.s.stars, []);
  for (let i = 0; i < 200 && g.s.step !== 'end'; i++) g.admin({ t: 'next' });
  assert.deepEqual(g.view().star, { id: id('Signe'), made: 1, up: 1 });
  assert.match(V.stage(viewFor(g.room, null, 'stage'), g.now), /Kvällens stjärna[\s\S]*Signe[\s\S]*Klarade ett nummer/);
});

// En mobil till i ett lag, med en person som håller i den.
function second(g, team, name) {
  addDevice(g.room, `tok-${team}2`, `dev-${team}2`);
  apply(g.room, `tok-${team}2`, { t: 'choose', role: 'team', team }, false, g.now, g.rng);
  if (name) assert.equal(g.as(`${team}2`, { t: 'person', name }), null);
}

test('en mobil räknar åt laget, och de andra i laget ser vem det är och kan ta över', () => {
  const g = game(2);
  second(g, 'bla', 'Viggo');
  g.as('bla', { t: 'person', name: 'Signe' });
  g.open('grodhopp');
  sell(g, 7);
  const html = (who) => V.player(viewFor(g.room, `tok-${who}`, 'player'), g.now);
  assert.match(html('bla'), /data-do="judge">Jag räknar</);
  assert.equal(g.as('rod', { t: 'judge' }), 'ett annat lag räknar');
  assert.equal(g.as('bla2', { t: 'judge' }), null);
  assert.match(html('bla2'), /Du räknar!/);
  assert.match(html('bla'), /Viggo räknar[\s\S]*Jag räknar i stället/);
  assert.match(V.stage(viewFor(g.room, null, 'stage'), g.now), /Viggo räknar högt/);
  g.as('rod', { t: 'go' });
  g.wait(syna.COUNTDOWN_MS);
  assert.equal(g.as('bla2', { t: 'count', d: 1 }), null);
  assert.equal(g.as('bla', { t: 'count', d: 1 }), 'någon annan i laget räknar');
  assert.equal(g.s.count, 1);
  assert.doesNotMatch(html('bla'), /data-do="count"/);
  assert.match(html('bla2'), /data-do="count"/);
  // Den andra tar över mitt i, och antalet står kvar.
  assert.equal(g.as('bla', { t: 'judge' }), null);
  assert.equal(g.as('bla', { t: 'count', d: 1 }), null);
  assert.equal(g.as('bla2', { t: 'count', d: 1 }), 'någon annan i laget räknar');
  assert.equal(g.s.count, 2);
  // Lämnar den laget är jobbet ledigt för den som trycker först.
  g.as('bla', { t: 'leave' });
  assert.match(html('bla2'), /data-do="count"/);
  assert.equal(g.as('bla2', { t: 'count', d: 1 }), null);
  assert.equal(g.s.count, 3);
  assert.equal(g.admin({ t: 'count', d: 1 }), null, 'värden räknar alltid');
});

test('två som bockar av samma sak i Kims lek tar inte bort den', () => {
  const g = game(2);
  second(g, 'bla');
  g.open('kims');
  sell(g, 5);
  g.as('rod', { t: 'go' });
  g.wait(syna.COUNTDOWN_MS);
  g.wait(syna.LOOK_MS);
  assert.equal(g.as('bla', { t: 'check', i: 3, on: true }), null);
  assert.equal(g.as('bla2', { t: 'check', i: 3, on: true }), null);
  assert.deepEqual(g.s.found, [3]);
  assert.equal(g.s.count, 1);
  assert.equal(g.as('bla', { t: 'check', i: 3 }), 'med eller inte?');
  // Knappen säger vad ett tryck till ska göra.
  assert.match(V.player(viewFor(g.room, 'tok-bla', 'player'), g.now), /data-i="3" data-on="0"/);
  assert.deepEqual(V.action({ do: 'check', i: '3', on: '0' }), { t: 'check', i: 3, on: false });
});

test('den som håller ut fälls bara av en knapp som hålls in, och ett vanligt tryck gör inget', () => {
  const g = game(2);
  g.open('stenansiktet');
  sell(g, g.view().next[0]);
  g.as('rod', { t: 'go' });
  g.wait(syna.COUNTDOWN_MS);
  const html = V.player(viewFor(g.room, 'tok-bla', 'player'), g.now);
  assert.match(html, /<button class="sp-brot" data-hold="broke"/);
  assert.doesNotMatch(html, /data-do="broke"/);
  assert.equal(V.action({ do: 'broke' }), null);
});

test('laget ser vilka som redan har varit uppe på scenen', () => {
  const g = game(2);
  g.as('rod', { t: 'person', name: 'Signe' });
  g.as('rod', { t: 'person', name: 'Bo' });
  const id = (name) => g.room.people.find((p) => p.name === name).id;
  g.open('grodhopp');
  sell(g, 6);
  assert.equal(g.view('rod').up, undefined);
  g.as('rod', { t: 'star', id: id('Signe') });
  for (let i = 0; i < 30 && g.s.step !== 'choose'; i++) g.admin({ t: 'next' });
  g.open('nynna');
  sell(g, g.view().next[0]);
  assert.deepEqual(g.view('rod').up, { [id('Signe')]: 1 });
  const html = V.player(viewFor(g.room, 'tok-rod', 'player'), g.now);
  assert.match(html, /Signe<\/b><small[^>]*>★<\/small>/);
  assert.match(html, /Bo<\/b><small[^>]*><\/small>/);
  assert.match(html, /★ har redan varit uppe/);
});

test('alla mobiler i laget röstar om kortet, med ansikten, och mer än hälften avgör', () => {
  const g = game(2);
  g.admin({ t: 'next' });
  const [mine, other] = [g.s.chooser, g.ids.find((id) => id !== g.s.chooser)];
  second(g, mine, 'Viggo');
  addDevice(g.room, 'tok-tre', 'dev-tre');
  apply(g.room, 'tok-tre', { t: 'choose', role: 'team', team: mine });
  g.as(mine, { t: 'person', name: 'Signe' });
  const [one, two, three] = g.s.cards;
  assert.equal(g.as(mine, { t: 'card', id: one }), null);
  g.wait(100);
  assert.equal(g.as(`${mine}2`, { t: 'card', id: two }), null);
  assert.equal(g.s.step, 'choose', 'en av tre räcker inte');
  const html = (who) => V.player(viewFor(g.room, who ? `tok-${who}` : null, who ? 'player' : 'stage'), g.now);
  assert.match(html(mine), /Ni är inte överens!/);
  assert.match(html(mine), new RegExp(`data-id="${one}" class="pa"[\\s\\S]*?sp-roster[\\s\\S]*?data-id="${two}" class=""`));
  assert.match(html('tre'), /Ni är inte överens!/);
  assert.equal((html(other).match(/sp-roster/g) ?? []).length, 2, 'de andra ser också vem som vill vad');
  assert.doesNotMatch(html(other), /data-do="card"/);
  assert.equal((V.stage(viewFor(g.room, null, 'stage'), g.now).match(/sy-roster/g) ?? []).length, 2);
  // En röst går att ändra, och när två av tre vill samma sak är kortet valt.
  assert.equal(g.as(`${mine}2`, { t: 'card', id: three }), null);
  assert.equal(g.as('tre', { t: 'card', id: three }), null);
  assert.deepEqual([g.s.step, g.s.task], ['lot', three]);
});

test('är laget oense när tiden är ute vinner det flest vill ha, och vid lika den senaste rösten', () => {
  const split = (after) => {
    const g = game(2);
    g.admin({ t: 'next' });
    second(g, g.s.chooser, 'Viggo');
    const [one, two] = g.s.cards;
    g.as(g.s.chooser, { t: 'card', id: one });
    g.wait(500);
    g.as(`${g.s.chooser}2`, { t: 'card', id: two });
    after?.(g);
    g.wait(syna.CHOOSE_MS);
    return [g.s.task, one, two];
  };
  const [task, , two] = split();
  assert.equal(task, two);
  // Rösten från en mobil som har gått ur laget räknas inte.
  const [left, one] = split((g) => g.as(`${g.s.chooser}2`, { t: 'leave' }));
  assert.equal(left, one);
  // Värden får välja åt laget från sin egen sida.
  const g = game(2);
  g.admin({ t: 'next' });
  second(g, g.s.chooser, 'Viggo');
  assert.equal(g.admin({ t: 'card', id: g.s.cards[2] }), null);
  assert.equal(g.s.step, 'lot');
});

test('spelet kastar bara rosor: tomaterna kommer från någon i rummet', () => {
  const flying = (g, what) => (V.stage(viewFor(g.room, null, 'stage'), g.now).match(new RegExp(`<i class="${what}"`, 'g')) ?? []).length;
  const g = game(2);
  g.open('grodhopp');
  sell(g, 6);
  g.admin({ t: 'next' }); g.wait(syna.COUNTDOWN_MS); g.admin({ t: 'verdict', made: false });
  assert.deepEqual([flying(g, 'rose'), flying(g, 'tomato')], [0, 0], 'ingen har kastat, och då är det tomt');
  g.as('rod', { t: 'throw', what: 'tomato' });
  assert.deepEqual([flying(g, 'rose'), flying(g, 'tomato')], [0, 1]);
  g.admin({ t: 'lok', id: 'flip' }); // de klarade det visst
  assert.deepEqual([flying(g, 'rose'), flying(g, 'tomato')], [4, 1]);
});

test('efter domen kastar alla rosor och tomater: sex var, utan poäng, och ridån väntar in dem', () => {
  const g = game(3, { phones: 2 });
  addDevice(g.room, 'tok-aud', 'dev-aud');
  apply(g.room, 'tok-aud', { t: 'choose', role: 'audience' });
  addDevice(g.room, 'tok-ny', 'dev-ny');
  g.open('grodhopp');
  assert.equal(g.as('rod', { t: 'throw', what: 'rose' }), 'det finns inget att kasta på nu');
  sell(g, 6);
  g.admin({ t: 'next' }); g.wait(syna.COUNTDOWN_MS); g.admin({ t: 'verdict', made: false });
  const [scores, points] = [{ ...g.s.scores }, { ...g.s.points }];
  assert.equal(g.as('rod', { t: 'throw', what: 'sten' }), 'det där går inte att kasta');
  assert.equal(g.as('ny', { t: 'throw', what: 'rose' }), 'bara den som är med kan kasta');
  assert.equal(g.admin({ t: 'throw', what: 'rose' }), 'bara den som är med kan kasta');
  assert.equal(g.as('aud', { t: 'throw', what: 'rose' }), null);
  for (let i = 0; i < syna.THROWS; i++) assert.equal(g.as('rod', { t: 'throw', what: 'tomato' }), null);
  assert.equal(g.as('rod', { t: 'throw', what: 'rose' }), 'du har inget kvar att kasta');
  assert.deepEqual([g.s.scores, g.s.points], [scores, points], 'det som kastas ger inga poäng');
  const v = g.view();
  assert.deepEqual(v.thrown, [['rose', null], ...Array(6).fill(['tomato', 'rod'])]);
  assert.equal(v.throws, undefined, 'surfplattan har inget i handen');
  assert.deepEqual([g.view('rod').throws, g.view('bla').throws, viewFor(g.room, 'tok-aud', 'player').syna.throws], [0, 6, 5]);
  const html = (who) => V.player(viewFor(g.room, `tok-${who}`, 'player'), g.now);
  assert.match(html('bla'), /data-what="rose"[\s\S]*data-what="tomato"[\s\S]*6 kvar att kasta/);
  assert.match(html('rod'), /data-what="rose"[^>]* disabled[\s\S]*Slut på saker att kasta!/);
  // Det som är kastat syns på alla skärmar: rosen från publiken och de sex tomaterna, och några som kommer av sig själva.
  for (const page of [V.stage(viewFor(g.room, null, 'stage'), g.now), html('bla'), html('aud')]) assert.equal((page.match(/data-k="k:\d+"/g) ?? []).length, 7);
  assert.ok(['Akta hatten!', 'Vem ska städa det här?', 'Inte på ridån!'].includes(line(v, g.room.teams).bubble), 'klubban säger något om tomaterna');
  assert.equal(line(v, g.room.teams).key, line({ ...v, thrown: [] }, g.room.teams).key, 'rösten säger inte domen en gång till');
  // Kastar någon i sista sekunden väntar ridån tre sekunder, men aldrig för evigt.
  const end = g.s.at + syna.VERDICT_MS;
  assert.equal(g.s.endsAt, end);
  g.now = end - 500;
  assert.equal(g.as('bla', { t: 'throw', what: 'rose' }), null);
  assert.equal(g.s.endsAt, g.now + 3_000);
  g.now = end + 7_900; g.s.endsAt = g.now + 50;
  g.as('bla', { t: 'throw', what: 'rose' });
  assert.equal(g.s.endsAt, end + 8_000);
  g.admin({ t: 'next' });
  assert.deepEqual(g.s.thrown, [], 'scenen är städad till nästa nummer');
});

test('de yngsta får bara rosor', () => {
  const g = game(2);
  g.admin({ t: 'next' });
  Object.assign(g.s, { step: 'verdict', bid: { team: 'rod', value: 6 }, points: {}, made: false });
  g.admin({ t: 'next' });
  assert.ok(g.view().young);
  g.open('kims');
  sell(g, 5);
  g.admin({ t: 'next' }); g.wait(syna.COUNTDOWN_MS); g.admin({ t: 'next' }); g.admin({ t: 'verdict', made: false });
  assert.equal(g.as('bla', { t: 'throw', what: 'tomato' }), 'de yngsta får bara rosor');
  assert.equal(g.as('bla', { t: 'throw', what: 'rose' }), null);
  const page = V.stage(viewFor(g.room, null, 'stage'), g.now) + V.player(viewFor(g.room, 'tok-bla', 'player'), g.now);
  assert.doesNotMatch(page, /tomat/);
});
