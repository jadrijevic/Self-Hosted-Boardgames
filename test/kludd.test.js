// Kludd: viskleken med bilder. Bilden är hemlig för alla utom den som håller i mobilen, och kedjan visas till sist.
import test from 'node:test';
import assert from 'node:assert/strict';
import { viewFor, tick, apply, addDevice, normalize, logEntry } from '../server/room.js';
import { ANSWER_MS, BLOT_MS, CARD_MS, DRAW_MS, FIRST_MS, FRAME_MS, GALLERY, GUESS_LEAST_MS, GUESS_MS, HELP_MS, LEND_MS, LOOK_MS, MAX_POINTS, MAX_STROKE, OPEN_MS, OPTIONS, REGRET_MS, ROUNDS, SPLAT_MS, STAMP, effect, guessMs } from '../games/kludd/game.js';
import { ASK, CATS, SAKER, describe, nameOf, picture } from '../public/kludd-bilder.js';
import { BLOTS, QUIPS, TEASES, blotById, line, plaque } from '../public/kludd-repliker.js';
import { EXAMPLE } from '../public/kludd-exempel.js';
import { CUES, MOODS } from '../server/hemma.js';
import * as V from '../public/kludd.js';
import { GONE_MS, LAST_MS } from '../games/kit.js';
import { setup } from './helpers.js';

const stroke = (n = 10, y = 300) => Array.from({ length: n * 2 }, (_, i) => (i % 2 ? y : 100 + ((i * 5) % 800)));
const plain = (html) => html.replace(/\u00AD/g, '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();

// En kväll. phones: mobiler per lag. drawers: så många ritar varje bild.
function kludd(teams = 2, { seed = 4, phones = 1, drawers = 3, lampor } = {}) {
  const g = setup(teams, seed);
  for (const t of g.room.teams) for (let k = 2; k <= phones; k++) { addDevice(g.room, `tok-${t.id}${k}`, `dev-${t.id}${k}`); apply(g.room, `tok-${t.id}${k}`, { t: 'choose', role: 'team', team: t.id }); }
  if (lampor) { g.room.rum = [{ id: 'kok', name: 'Kök', lights: [{ id: 'light.kok', color: true }] }]; g.admin({ t: 'setLjusrum', id: 'kok', on: true }); }
  g.admin({ t: 'setGame', game: 'kludd' });
  assert.equal(g.admin({ t: 'start' }), null);
  g.s = g.room.kludd;
  g.ids = g.room.teams.map((t) => t.id);
  g.wait = (ms) => { g.clock.add(ms); return tick(g.room, g.clock.now, g.rng); };
  g.tap = (id = '') => g.admin({ t: 'lok', id });
  g.stage = () => viewFor(g.room, null, 'stage').kludd;
  g.phone = (who) => viewFor(g.room, `tok-${who}`, 'player').kludd;
  assert.equal(g.tap(`drawers:${drawers}`), null);
  g.begin = () => { g.tap(); g.wait(CARD_MS); assert.equal(g.s.step, 'draw'); };
  // En i laget tittar, ritar och trycker Klar.
  g.paint = (who, points = stroke(), c = 0) => {
    assert.equal(g.as(who, { t: 'open' }), null);
    g.wait(LOOK_MS);
    if (points) assert.equal(g.as(who, { t: 'stroke', points, c }), null);
    if (g.s.papers.some((p) => p.holder === `dev-${who}` && p.state === 'draw')) assert.equal(g.as(who, { t: 'done' }), null);
  };
  // Alla lag ritar ett led. Med plumpar emellan lottas de.
  g.lead = () => { for (const id of g.ids) g.paint(id); if (g.s.step === 'blot') g.wait(BLOT_MS); if (g.s.step === 'splat') g.wait(SPLAT_MS + 2_000); };
  g.toGuess = () => { while (g.s.step === 'draw') g.lead(); assert.equal(g.s.step, 'guess'); };
  g.right = (id, wrong = 0) => { for (const p of g.s.papers.filter((x) => x.team === id)) Object.keys(p.picture).forEach((c, i) => assert.equal(g.as(id, { t: 'answer', paper: p.id, cat: c, id: i < wrong ? p.options[c].find((o) => o !== p.picture[c]) : p.picture[c] }), null)); };
  return g;
}

test('sakerna: unika, går att säga, rita och svara på, och räcker till en kväll utan att något kommer igen', () => {
  assert.deepEqual(Object.keys(SAKER), CATS);
  for (const c of CATS) {
    const list = SAKER[c];
    assert.equal(new Set(list.map((x) => x.id)).size, list.length, c);
    assert.equal(new Set(list.map((x) => x.name)).size, list.length, c);
    assert.ok(list.length >= OPTIONS, `${c}: ${list.length}`);
    assert.match(ASK[c], /\?$/);
    for (const x of list) { assert.ok(x.art.startsWith('<') && x.say, x.id); assert.ok(nameOf(c, x.id)); }
  }
  // Varje sak kan sitta på varje figur.
  for (const w of SAKER.who) assert.doesNotMatch(picture({ who: w.id, ride: SAKER.ride[0].id, hat: SAKER.hat[0].id, thing: SAKER.thing[0].id, place: SAKER.place[0].id }), /undefined|NaN/, w.id);
  assert.equal(describe({ who: 'ko', ride: 'vespa', hat: 'krona' }).startsWith('En ko'), true);
  // Två rundor med sex lag: ingen figur två gånger, och inte heller samma åkdon.
  const g = kludd(6);
  g.tap();
  const seen = { who: [], ride: [] };
  for (let r = 0; r < 2; r++) {
    for (const c of Object.keys(seen)) seen[c].push(...g.s.papers.map((p) => p.picture[c]));
    while (g.s.step !== 'score') g.admin({ t: 'next' });
    g.admin({ t: 'next' });
  }
  for (const list of Object.values(seen)) assert.equal(new Set(list).size, 12, list.join(' '));
});

test('bilden: tre saker i första rundan, fyra i andra och fem i tredje, olika för varje lag, med sex svar för varje', () => {
  const g = kludd(4);
  for (let r = 0; r < ROUNDS; r++) {
    if (r === 0) g.begin(); else g.wait(CARD_MS);
    assert.deepEqual(g.stage().cats, CATS.slice(0, 3 + r));
    assert.equal(new Set(g.s.papers.map((p) => p.picture.who)).size, 4);
    for (const p of g.s.papers) for (const c of g.stage().cats) {
      assert.equal(new Set(p.options[c]).size, OPTIONS);
      assert.ok(p.options[c].includes(p.picture[c]));
    }
    while (g.s.step !== 'score') g.admin({ t: 'next' });
    g.wait(14_000);
  }
  assert.equal(g.s.step, 'end');
});

test('titta och rita: bilden syns bara i mobilen som håller den, i fem sekunder, och sedan ritas den ur minnet', () => {
  const g = kludd(3, { phones: 2 });
  g.begin();
  assert.equal(g.s.papers.length, 3, 'med tre lag har varje lag en bild');
  const secret = g.s.papers[0].picture;
  const leaks = (v) => JSON.stringify(v).includes('"picture"') || JSON.stringify(v).includes('"options"');
  assert.equal(g.as('aud', { t: 'open' }), 'bara ett lag kan rita');
  assert.equal(g.as('rod', { t: 'stroke', points: stroke() }), null, 'ett drag utan bild ignoreras');
  assert.equal(g.as('rod', { t: 'open' }), null);
  assert.equal(g.as('rod2', { t: 'open' }), 'någon annan i laget har redan tagit bilden');
  assert.deepEqual(g.phone('rod').mine.look.picture, secret);
  for (const who of ['rod2', 'bla', 'gron', 'aud']) assert.ok(!leaks(g.phone(who)), who);
  assert.ok(!leaks(g.stage()) && !leaks(viewFor(g.room, null, 'admin').kludd));
  assert.equal(g.as('rod', { t: 'done' }), 'det är inte din tur att rita', 'först ska man titta');
  assert.equal(g.as('rod', { t: 'choose', role: 'team', team: 'bla' }), 'medan lagen ritar går det inte att byta lag');
  // Publiken ser alla lags teckningar växa fram. Den får inte sätta sig i ett lag och gissa på dem, men en ny mobil får det.
  assert.equal(g.as('aud', { t: 'choose', role: 'team', team: 'bla' }), 'medan lagen ritar går det inte att byta lag');
  assert.equal(g.as('aud', { t: 'leave' }), 'medan lagen ritar går det inte att byta lag');
  addDevice(g.room, 'tok-ny', 'dev-ny');
  assert.equal(g.as('ny', { t: 'choose', role: 'team', team: 'bla' }), null);

  assert.equal(g.wait(LOOK_MS), true);
  assert.equal(g.phone('rod').mine.state, 'draw');
  assert.equal(g.phone('rod').mine.look, undefined, 'bilden är borta när ritandet börjar');
  g.as('rod', { t: 'stroke', points: stroke(), c: 3 });
  assert.equal(g.stage().papers[0].strokes, 1, 'surfplattan ser att någon ritar');
  assert.ok(!JSON.stringify(g.stage().papers).includes('"p"'), 'men inte vad');
  assert.ok(!JSON.stringify(g.phone('rod2')).includes('"p"'));
  g.wait(DRAW_MS);
  assert.equal(g.s.papers[0].state, 'done', 'tiden är ute');
  assert.equal(g.s.papers[0].drawings[0].strokes.length, 1);
  assert.equal(g.as('rod', { t: 'stroke', points: stroke() }), null, 'ett drag på väg när tiden tog slut ignoreras');
  assert.equal(g.s.papers[0].drawings[0].strokes.length, 1);
});

test('draget: heltal inom ytan, en färg som finns, och ett papper som kan bli fullt', () => {
  const g = kludd(2);
  g.begin();
  g.as('rod', { t: 'open' });
  g.wait(LOOK_MS);
  for (const points of [[1], [1, 2, 3], [0, 1001], [-1, 0, 5, 5], [1.5, 2, 3, 4], ['1', 2, 3, 4], null, 'x', {}, stroke(MAX_STROKE + 1)]) assert.equal(g.as('rod', { t: 'stroke', points }), 'draget gick inte att läsa', JSON.stringify(points)?.slice(0, 30));
  for (const c of [6, -1, 1.5, '1', null].filter((x) => x !== null)) assert.equal(g.as('rod', { t: 'stroke', points: stroke(), c }), 'draget gick inte att läsa', String(c));
  let err = null;
  for (let i = 0; i < 40 && !err; i++) err = g.as('rod', { t: 'stroke', points: stroke(MAX_STROKE) });
  assert.equal(err, 'papperet är fullt. Tryck Klar');
  const drawn = g.s.papers[0].drawing.strokes;
  assert.ok(drawn.reduce((n, x) => n + x.p.length / 2, 0) <= MAX_POINTS);
  const before = drawn.length;
  assert.equal(g.as('rod', { t: 'undo' }), null);
  assert.equal(drawn.length, before - 1);
  g.as('rod', { t: 'clear' });
  assert.equal(drawn.length, 0);
});

test('kedjan: nästa tecknare ser bara den förra teckningen, och en tom teckning hoppas över', () => {
  const g = kludd(2, { drawers: 4 });
  g.begin();
  g.paint('rod', stroke(12, 111));
  g.paint('bla');
  g.wait(BLOT_MS); g.wait(SPLAT_MS);
  g.as('rod', { t: 'open' });
  const look = g.phone('rod').mine.look;
  assert.equal(look.strokes[0].p[1], 111);
  assert.equal(look.picture, undefined);
  g.wait(LOOK_MS);
  g.as('rod', { t: 'done' }); // ritade inget
  g.s.papers[1].state === 'wait' && g.paint('bla');
  assert.equal(g.s.link, 2);
  assert.equal(g.s.papers[0].drawings[1], null);
  g.as('rod', { t: 'open' });
  assert.equal(g.phone('rod').mine.look.strokes[0].p[1], 111, 'nästa får se samma teckning en gång till');
});

test('ingen tar bilden: kedjan går vidare, snabbare när laget inte har någon mobil ansluten', () => {
  const g = kludd(2);
  g.room.online = ['dev-rod'];
  g.begin();
  assert.equal(g.s.papers[1].ends - g.s.papers[0].ends, LEND_MS - OPEN_MS);
  g.wait(LEND_MS);
  assert.deepEqual(g.s.papers.map((p) => p.state), ['wait', 'done']);
  g.wait(OPEN_MS);
  assert.equal(g.s.step, 'draw', 'ingen ritade, så ingen får en plump');
  assert.equal(g.s.link, 1);
  g.wait(OPEN_MS); g.wait(OPEN_MS);
  assert.equal(g.s.step, 'score', 'utan teckningar finns inget att gissa på');
  assert.deepEqual(g.stage().favs, []);
  g.wait(14_000);
  assert.equal(g.s.step, 'card');
});

test('ett lag vars mobiler har tappat kontakten håller inte kvar de andra, varken i plumpen eller i svaret', () => {
  const g = kludd(2);
  g.begin();
  for (const id of g.ids) g.paint(id);
  assert.equal(g.s.step, 'blot');
  g.room.online = ['dev-rod'];
  assert.equal(g.wait(1), false, 'lag Röd har inte valt än');
  assert.equal(g.as('rod', { t: 'blot', id: g.phone('rod').blots.rod.offer[0] }), null);
  assert.equal(g.wait(1), true, 'nu är alla som är med klara');
  assert.equal(g.s.endsAt, g.clock.now + GONE_MS);
  g.wait(GONE_MS);
  assert.equal(g.s.step, 'splat');
  assert.ok(g.s.blots.bla.pick, 'lotten väljer åt laget utan mobil');
  g.wait(SPLAT_MS);
  g.room.online = ['dev-rod', 'dev-bla'];
  g.toGuess();
  g.room.online = ['dev-bla'];
  g.right('bla');
  assert.equal(g.wait(1), true);
  assert.equal(g.s.endsAt, g.clock.now + GONE_MS, 'så länge har värden på sig att svara åt lag Röd');
  // Kommer mobilen tillbaka i tid räknas svaret som vanligt.
  g.room.online = ['dev-rod', 'dev-bla'];
  g.right('rod');
  g.wait(REGRET_MS);
  assert.equal(g.s.step, 'show');
  // Är alla mobiler borta sköter värden spelet, och då går klockan som vanligt.
  const h = kludd(2);
  h.begin();
  h.toGuess();
  h.room.online = [];
  assert.equal(h.wait(1), false);
  assert.ok(h.s.endsAt > h.clock.now + GONE_MS);
});

test('två lag med två mobiler var har två bilder i gång, och ingen får sin egen teckning tillbaka om det går', () => {
  const g = kludd(2, { phones: 2 });
  g.begin();
  assert.deepEqual(g.s.papers.map((p) => p.team), ['rod', 'rod', 'bla', 'bla']);
  for (const who of ['rod', 'rod2', 'bla', 'bla2']) assert.equal(g.as(who, { t: 'open' }), null, who);
  assert.equal(g.as('rod', { t: 'open' }), 'du har redan en bild');
  assert.notDeepEqual(g.phone('rod').mine.look.picture, g.phone('rod2').mine.look.picture);
  const [first, second] = g.s.papers.filter((p) => p.team === 'rod').map((p) => p.holder);
  g.wait(LOOK_MS);
  for (const who of ['rod', 'rod2', 'bla', 'bla2']) { g.as(who, { t: 'stroke', points: stroke() }); g.as(who, { t: 'done' }); }
  g.wait(BLOT_MS); g.wait(SPLAT_MS);
  g.as('rod', { t: 'open' }); g.as('rod2', { t: 'open' });
  const again = g.s.papers.filter((p) => p.team === 'rod').map((p) => p.holder);
  assert.deepEqual(again, [second, first], 'mobilerna byter bild');
  // En av mobilerna är borta: då räcker en bild per lag.
  const h = kludd(2, { phones: 2 });
  h.room.online = ['dev-rod', 'dev-rod2', 'dev-bla'];
  h.begin();
  assert.equal(h.s.papers.length, 2);
});

test('plumpen: en av tre till motståndarna, minst en med kroppen och en som mobilen sköter, och aldrig samma igen', () => {
  const g = kludd(2);
  const given = { rod: [], bla: [] };
  for (let r = 0; r < ROUNDS; r++) {
    if (r === 0) g.begin(); else g.wait(CARD_MS);
    for (const id of g.ids) g.paint(id);
    assert.equal(g.s.step, 'blot');
    const mine = g.phone('rod').blots;
    assert.equal(mine.rod.offer.length, 3);
    assert.equal(mine.bla.offer, undefined, 'det andra lagets val är hemligt');
    assert.equal(g.stage().blots.rod.offer, undefined);
    assert.ok(mine.rod.offer.some((id) => blotById(id).body) && mine.rod.offer.some((id) => !blotById(id).body));
    for (const id of mine.rod.offer) assert.ok(!given.bla.includes(id));
    assert.equal(g.as('rod', { t: 'blot', id: 'finns-inte' }), 'okänd plump');
    assert.equal(g.as('aud', { t: 'blot', id: mine.rod.offer[0] }), 'bara ett lag kan ge en plump');
    assert.equal(g.as('rod', { t: 'blot', id: mine.rod.offer[0] }), null);
    assert.equal(g.as('rod', { t: 'blot', id: mine.rod.offer[1] }), 'ni har redan valt');
    assert.equal(g.stage().blots.rod.done, true);
    g.wait(BLOT_MS); // lag Blå valde inte: lotten avgör
    assert.equal(g.s.step, 'splat');
    assert.equal(g.stage().splat.bla.blot, mine.rod.offer[0]);
    assert.ok(g.stage().splat.rod.blot);
    given.bla.push(g.s.blots.rod.pick); given.rod.push(g.s.blots.bla.pick);
    g.wait(SPLAT_MS);
    assert.equal(g.s.papers.find((p) => p.team === 'bla').blot, mine.rod.offer[0]);
    while (g.s.step !== 'score') g.admin({ t: 'next' });
    g.wait(14_000);
  }
  for (const list of Object.values(given)) assert.equal(new Set(list).size, ROUNDS);
});

test('plumparna: med fler lag byts det vem som ger till vem, och de gäller bara den andra tecknaren', () => {
  const g = kludd(4);
  const to = [];
  for (let r = 0; r < ROUNDS; r++) {
    if (r === 0) g.begin(); else g.wait(CARD_MS);
    for (const id of g.ids) g.paint(id);
    to.push(g.s.blots.rod.to);
    assert.deepEqual(Object.values(g.s.blots).map((b) => b.to).sort(), [...g.ids].sort(), 'alla får en');
    assert.ok(Object.entries(g.s.blots).every(([id, b]) => id !== b.to));
    g.wait(BLOT_MS); g.wait(SPLAT_MS + 2_000);
    assert.ok(g.s.papers.every((p) => p.blot));
    for (const id of g.ids) g.paint(id);
    assert.ok(g.s.link === 2 && g.s.papers.every((p) => p.blot === null), 'den tredje ritar som vanligt');
    while (g.s.step !== 'score') g.admin({ t: 'next' });
    g.wait(14_000);
  }
  assert.equal(new Set(to).size, 3, to.join(' '));
});

test('plumpar som servern sköter: ett enda streck är klart när fingret lyfts, och frimärket håller sig på sin plats', () => {
  for (const blot of ['line', 'stamp', 'thick']) {
    const g = kludd(2);
    g.begin();
    for (const id of g.ids) g.paint(id);
    g.s.blots.bla.pick = null;
    g.s.blots.bla.offer = [blot];
    g.wait(BLOT_MS); g.wait(SPLAT_MS);
    g.as('rod', { t: 'open' });
    g.wait(LOOK_MS);
    const p = g.s.papers[0];
    assert.equal(g.as('rod', { t: 'stroke', points: stroke(120), more: blot === 'line' }), null);
    if (blot === 'line') {
      assert.equal(p.state, 'draw', 'ett långt streck kommer i bitar');
      g.as('rod', { t: 'undo' }); g.as('rod', { t: 'clear' });
      assert.equal(p.drawing.strokes.length, 1, 'ett streck går inte att ångra');
      g.as('rod', { t: 'stroke', points: stroke() });
      assert.equal(p.state, 'done');
    } else assert.equal(p.state, 'draw');
    const all = (p.drawing ?? p.drawings.at(-1)).strokes.flatMap((x) => x.p);
    if (blot === 'stamp') assert.ok(Math.min(...all) >= STAMP[0] && Math.max(...all) <= STAMP[1]);
    else assert.ok(Math.max(...all) > STAMP[1]);
  }
  for (const b of BLOTS) { assert.ok(b.name.length <= 16 && b.how.length <= 52, b.id); assert.ok(b.tech); }
});

test('svaret: bara det egna laget ser vad det har svarat, det går att ändra, och när alla är klara går det vidare', () => {
  const g = kludd(3);
  g.begin(); g.toGuess();
  const [p, q] = g.s.papers;
  assert.ok(g.stage().papers.every((x) => x.sheet.strokes.length && !x.options && !x.answers), 'surfplattan visar teckningen men inget facit');
  assert.ok(!JSON.stringify(g.phone('bla')).includes(JSON.stringify(p.options.who)));
  assert.ok(!('picture' in g.phone('rod').papers[0]));
  assert.deepEqual([g.phone('rod').papers[0].quiet, g.phone('rod').papers[0].asks.who.may], [false, true], 'lagets enda mobil svarar på allt, också om den visade bilden');
  assert.equal(g.as('rod', { t: 'answer', paper: q.id, cat: 'who', id: q.options.who[0] }), 'det är inte er bild');
  assert.equal(g.as('rod', { t: 'answer', paper: p.id, cat: 'thing', id: 'x' }), 'okänd fråga', 'saken finns inte i första rundan');
  assert.equal(g.as('rod', { t: 'answer', paper: p.id, cat: 'who', id: 'drake-som-inte-finns' }), 'okänt svar');
  assert.equal(g.as('aud', { t: 'answer', paper: p.id, cat: 'who', id: p.options.who[0] }), 'bara ett lag kan svara');
  g.right('rod', 1); g.right('rod'); // ändrar sig
  assert.equal(g.stage().papers[0].done, 3);
  g.right('bla', 3);
  assert.ok(g.s.endsAt - g.clock.now > REGRET_MS);
  g.right('gron', 2);
  assert.equal(g.s.endsAt - g.clock.now, REGRET_MS, 'alla har svarat');
  assert.equal(g.as('rod', { t: 'choose', role: 'team', team: 'bla' }), 'medan lagen ritar går det inte att byta lag');
  g.wait(REGRET_MS);
  assert.equal(g.s.step, 'show');
});

test('kedjan visas led för led: bilden, teckningarna, svaret, och då kommer poängen', () => {
  const g = kludd(2);
  g.begin(); g.toGuess();
  g.right('rod', 1); g.right('bla', 3);
  g.wait(REGRET_MS);
  assert.equal(g.stage().show.kind, 'start');
  assert.deepEqual(g.stage().show.sheets, []);
  g.wait(FIRST_MS);
  assert.equal(g.stage().show.kind, 'sheet');
  assert.equal(g.stage().show.sheets.length, 1, 'nästa teckning syns inte i förväg');
  assert.equal(g.stage().show.answers, undefined);
  g.wait(FRAME_MS); g.wait(FRAME_MS);
  assert.deepEqual(g.stage().scores, { rod: 0, bla: 0 });
  g.wait(FRAME_MS);
  const x = g.stage().show;
  assert.deepEqual([x.kind, x.right, x.team], ['answer', 2, 'rod']);
  assert.deepEqual(g.stage().scores, { rod: 2, bla: 0 });
  // Konstkritikern säger olika saker om varje teckning.
  const said = x.sheets.map((y) => y.quip);
  assert.equal(new Set(said).size, 3);
  assert.equal(QUIPS.find((q) => q.id === said[1]).blot, x.sheets[1].blot, 'en plump har sina egna repliker');
  assert.equal(QUIPS.find((q) => q.id === said[0]).blot, undefined);
  assert.equal(g.tap(), null); // vidare till lag Blås bild
  assert.equal(g.stage().show.team, 'bla');
  for (let i = 0; i < 4; i++) g.tap();
  assert.deepEqual(g.stage().show.right, 0);
  g.wait(ANSWER_MS);
  assert.equal(g.s.step, 'score');
});

test('hjärtan: till andra lag, till det som har visats, ett var, och rundans tavla ger ett poäng', () => {
  const g = kludd(2);
  g.begin(); g.toGuess();
  g.admin({ t: 'next' });
  assert.equal(g.stage().show.kind, 'start');
  assert.equal(g.as('bla', { t: 'heart', i: 0 }), 'okänd teckning', 'den har inte visats än');
  g.tap();
  assert.equal(g.as('rod', { t: 'heart', i: 0 }), 'ni kan inte ge hjärtan till er själva');
  for (const i of [1, -1, 0.5, '0', null, '__proto__']) assert.equal(g.as('bla', { t: 'heart', i }), 'okänd teckning', String(i));
  assert.equal(g.as('bla', { t: 'heart', i: 0 }), null);
  assert.equal(g.as('bla', { t: 'heart', i: 0 }), null);
  assert.equal(g.as('aud', { t: 'heart', i: 0 }), null);
  assert.equal(g.stage().show.sheets[0].hearts, 2, 'ett hjärta var');
  assert.deepEqual([g.phone('bla').show.sheets[0].mine, g.phone('rod').show.sheets[0].mine], [true, false]);
  while (g.s.step === 'show') g.tap();
  assert.deepEqual(g.stage().favs.map((f) => [f.team, f.i, f.hearts]), [['rod', 0, 2]]);
  assert.deepEqual(g.stage().points, { rod: 1, bla: 0 });
  assert.ok(g.stage().favs[0].picture.who);
});

test('rundans tavla räknas i andel, så att ett litet lag inte förlorar på att de andra är många', () => {
  const g = kludd(2, { phones: 3 });
  g.room.devices['tok-bla2'].role = g.room.devices['tok-bla3'].role = null; // lag Blå har en mobil, lag Röd har tre
  delete g.room.devices['tok-aud'];
  g.begin();
  assert.equal(g.s.papers.length, 2);
  for (const id of g.ids) g.paint(id);
  g.wait(BLOT_MS); g.wait(SPLAT_MS);
  while (g.s.step !== 'show') g.admin({ t: 'next' });
  // Röds teckning kan bara få ett hjärta (från Blås enda mobil), Blås kan få tre men får två.
  g.tap();
  g.as('bla', { t: 'heart', i: 0 });
  while (g.stage().show.team === 'rod') g.tap();
  g.tap();
  g.as('rod', { t: 'heart', i: 0 }); g.as('rod2', { t: 'heart', i: 0 });
  while (g.s.step === 'show') g.tap();
  assert.deepEqual(g.stage().favs.map((f) => f.team), ['rod']);
  // Lika stor andel: båda får poängen.
  const h = kludd(2);
  delete h.room.devices['tok-aud'];
  h.begin(); h.toGuess(); h.admin({ t: 'next' }); h.tap();
  h.as('bla', { t: 'heart', i: 0 });
  while (h.stage().show.team === 'rod') h.tap();
  h.tap();
  h.as('rod', { t: 'heart', i: 0 });
  while (h.s.step === 'show') h.tap();
  assert.deepEqual(h.stage().points, { rod: 1, bla: 1 });
});

test('en hel kväll: placeringar, en utmärkelse var och tavlor i galleriet, som har ett tak', () => {
  const g = kludd(3);
  g.room.gallery = Array.from({ length: GALLERY - 2 }, (_, i) => ({ date: '2026-12-04', team: `Gammal ${i}`, color: '#E4572E', words: ['uggla', 'paket', 'fisk'], parts: [[], [], []] }));
  for (let r = 0; r < ROUNDS; r++) {
    if (r === 0) g.begin(); else g.wait(CARD_MS);
    g.toGuess();
    g.right('rod'); g.right('bla', 2); g.right('gron', 3);
    g.wait(REGRET_MS);
    while (g.s.step === 'show') g.tap();
    g.tap();
  }
  const v = g.stage();
  assert.equal(v.step, 'end');
  assert.deepEqual(v.standings.map((x) => [x.team, x.score, x.place]), [['rod', 12, 1], ['bla', 6, 2], ['gron', 3, 3]]);
  assert.equal(v.awards.rod, 'Fotografiskt minne');
  assert.equal(v.awards.gron, 'Störst fantasi');
  assert.ok(Object.values(v.awards).every(Boolean) && Object.keys(v.awards).length === 3);
  assert.equal(v.wall.length, 9);
  assert.equal(g.room.gallery.length, GALLERY);
  const top = g.room.gallery[0];
  assert.deepEqual([top.game, top.drawings.length, top.team], ['kludd', 3, 'Grön']);
  assert.ok(top.drawings[top.best] && top.picture.place && top.answers.who);
  assert.equal(g.tap(), 'det går inte nu');
  // Galleriet ligger kvar när kvällen är slut och servern startas om.
  g.admin({ t: 'endGame' });
  assert.equal(normalize(JSON.parse(JSON.stringify(g.room))).gallery.length, GALLERY);
});

test('omstart mitt i ritandet: teckningen, klockan och platsen finns kvar', () => {
  const g = kludd(2);
  g.begin();
  g.as('rod', { t: 'open' });
  g.wait(LOOK_MS);
  g.as('rod', { t: 'stroke', points: stroke() });
  const before = g.phone('rod');
  const room = normalize(JSON.parse(JSON.stringify(g.room)));
  assert.deepEqual(viewFor(room, 'tok-rod', 'player').kludd, before);
  assert.equal(apply(room, 'tok-rod', { t: 'done' }, false, g.clock.now), null);
  // Ett läge från en annan version går inte att spela vidare.
  room.kludd.v = 99;
  assert.deepEqual([normalize(JSON.parse(JSON.stringify(room))).kludd, room.phase], [null, 'game']);
});

test('värden lånar ut sin mobil till ett lag utan, och kan bryta och gå vidare', () => {
  const g = kludd(2);
  g.room.devices['tok-bla'].role = 'audience';
  g.begin();
  assert.equal(g.admin({ t: 'open', team: '__proto__' }), 'bara ett lag kan rita');
  assert.equal(g.admin({ t: 'open', team: 'bla' }), null);
  assert.ok(viewFor(g.room, null, 'admin').kludd.mine.look.picture);
  assert.equal(viewFor(g.room, null, 'stage').kludd.mine, undefined, 'storbilden visar inte värdens bild');
  g.wait(LOOK_MS);
  assert.equal(g.admin({ t: 'stroke', points: stroke() }), null);
  assert.equal(g.admin({ t: 'done' }), null);
  assert.equal(g.s.papers[1].state, 'done');
  assert.equal(g.admin({ t: 'next' }), null); // bryter: lag Röd hann inte
  assert.equal(g.s.step, 'blot');
  assert.equal(g.as('rod', { t: 'next' }), 'bara värden får gå vidare');
  assert.equal(g.as('rod', { t: 'drawers', value: 2 }), 'bara värden ställer in det');
  const help = plain(V.admin(viewFor(g.room, null, 'admin'), g.clock.now, false));
  assert.match(help, /Lag utan mobil.*Lag Blå ger lag Röd en plump/);
});

test('surfplattan: antal tecknare före start, och vidare i kedjan med ett tryck', () => {
  const g = kludd(2, { drawers: 2 });
  assert.equal(g.stage().links, 2);
  assert.equal(g.tap('drawers:5'), 'välj 2–4 tecknare');
  assert.equal(g.tap('nåt'), 'det går inte nu');
  assert.deepEqual(V.stageKey('drawers:4'), { t: 'lok', id: 'drawers:4' });
  assert.deepEqual(V.stageKey('go'), { t: 'lok' });
  assert.equal(V.stageKey('drawers:44'), null);
  g.begin();
  assert.equal(g.tap(), 'det går inte nu', 'ett tryck på plattan bryter inte medan någon ritar');
  assert.equal(g.tap('drawers:3'), 'det ställs in före första rundan');
  assert.equal(g.room.settings.drawers, 2, 'nästa kväll börjar med samma');
  g.toGuess();
  assert.equal(g.s.papers[0].drawings.length, 2);
});

test('huset: stämningarna och utropen finns, och rösten säger bara det som har visats', () => {
  const g = kludd(2, { lampor: true });
  g.room.settings.hogtalare = 'media_player.koket';
  const seen = new Set();
  const cues = new Set();
  const said = new Set();
  for (let i = 0; i < 400 && g.s.step !== 'end'; i++) {
    const e = effect(g.room);
    seen.add(e.lights.mode ?? e.lights);
    if (e.cue) cues.add(e.cue.name);
    if (e.say) { said.add(e.say.key); assert.doesNotMatch(e.say.text, /undefined|null|NaN/); }
    const text = line(g.stage(), g.room.teams)?.text ?? '';
    if (['draw', 'blot', 'guess'].includes(g.s.step)) for (const p of g.s.papers) assert.ok(!text.includes(describe(p.picture)), text);
    if (g.s.step === 'draw') g.lead(); else g.admin({ t: 'next' });
  }
  const end = effect(g.room);
  cues.add(end.cue.name);
  for (const name of cues) assert.ok(CUES[name], name);
  for (const mode of ['atelje', 'plump', 'visning', 'tavla']) assert.ok(MOODS[mode], mode);
  assert.ok(said.size > 12, [...said].join(' '));
});

test('loggen säger bara det som har visats för alla', () => {
  const g = kludd(2);
  g.begin();
  g.as('rod', { t: 'open' });
  const secret = g.s.papers[0].picture;
  assert.ok(!JSON.stringify(logEntry(g.room)).includes(secret.who));
  g.wait(LOOK_MS); g.as('rod', { t: 'done' });
  while (g.s.step !== 'guess' && g.s.step !== 'score') { if (g.s.step === 'draw') g.paint(g.ids.find((id) => g.s.papers.some((p) => p.team === id && p.state === 'wait'))); else g.wait(BLOT_MS); }
  assert.ok(!('picture' in logEntry(g.room)));
  while (g.stage().show?.kind !== 'answer') g.admin({ t: 'next' });
  const e = logEntry(g.room);
  assert.ok(e.picture.who && e.team && Number.isInteger(e.right));
});

test('mobilen visar det surfplattan visar, i varje steg och för alla roller', () => {
  const g = kludd(2, { phones: 2 });
  const who = ['rod', 'bla', 'aud'];
  const page = (id) => V.player(viewFor(g.room, `tok-${id}`, 'player'), g.clock.now);
  const scen = () => V.stage(viewFor(g.room, null, 'stage'), g.clock.now);
  const all = (text) => { assert.ok(plain(scen()).includes(text), `plattan: ${text}: ${plain(scen())}`); for (const id of who) assert.ok(plain(page(id)).includes(text), `${id}: ${text}: ${plain(page(id))}`); };
  all('Titta i fem sekunder'); all(EXAMPLE.saw);
  g.tap();
  all('Tre saker att minnas'); all('Åker på?');
  g.wait(CARD_MS);
  assert.match(plain(page('rod')), /Vem ritar först\?.*Visa bilden/);
  g.as('rod', { t: 'open' });
  assert.match(page('rod'), /kb /);
  assert.match(plain(page('rod')), /Titta noga!/);
  assert.match(plain(scen()), /Tittar!/);
  g.wait(LOOK_MS);
  assert.match(page('rod'), /data-pad/);
  assert.equal((page('rod').match(/data-ink=/g) ?? []).length, 6);
  g.as('rod', { t: 'done' });
  for (const id of ['rod2', 'bla', 'bla2']) g.paint(id);
  assert.match(plain(page('rod')), /Ge lag Blå en plump!/);
  assert.match(plain(page('aud')), /Dags för en plump!/);
  g.wait(BLOT_MS);
  for (const id of who) { const text = plain(page(id)); assert.ok([...Object.values(g.stage().splat)].some((x) => text.includes(blotById(x.blot).name)), text); }
  g.wait(SPLAT_MS);
  while (g.s.step === 'draw') g.wait(OPEN_MS);
  assert.equal(g.s.step, 'guess');
  for (const id of who) assert.match(page(id), /kl-bild/);
  assert.match(plain(page('rod')), /Vem är det\?|Klart!/);
  g.admin({ t: 'next' });
  assert.ok(plain(page('rod')).includes(plain(describe(g.stage().show.picture))) && plain(scen()).includes(plain(describe(g.stage().show.picture))));
  g.tap();
  const quip = QUIPS.find((q) => q.id === g.stage().show.sheets[0].quip).text;
  all(quip);
  assert.match(plain(page('aud')), /Den är bäst!/);
  assert.doesNotMatch(plain(page(g.stage().show.team)), /Den är bäst!/);
  while (g.stage().show?.kind !== 'answer') g.tap();
  all(`${'Tecknare'} 1`);
  while (g.s.step === 'show') g.tap();
  all(g.stage().favs.length ? 'Rundans tavla' : 'Ställningen');
  while (g.s.step !== 'end') g.admin({ t: 'next' });
  assert.match(plain(scen()), /vinner!|Delad seger!/);
  for (const id of who) assert.match(plain(page(id)), /vinner!|Delad seger!/);
  for (const html of [scen(), ...who.map(page)]) assert.doesNotMatch(html.replace(/<[^>]*>/g, ' '), /undefined|NaN|\[object/);
});

test('skylten: vad tavlan föreställer och hur den är gjord', () => {
  assert.deepEqual(plaque({ who: 'ko', ride: 'vespa' }, null), { title: 'Ko på vespa', tech: 'Finger på glas' });
  assert.deepEqual(plaque({ who: 'ko', ride: 'vespa' }, 'nose', '2026').tech, 'Näsa på glas, 2026');
});

test('sällskapet: den som ritar trycker på sitt ansikte, står bredvid sin teckning och kan bli kvällens konstnär', () => {
  const g = kludd(2);
  for (const name of ['Signe', 'Farmor', 'Bo']) assert.equal(g.as('rod', { t: 'person', name }), null);
  for (const name of ['Tage', 'Tyra']) assert.equal(g.as('bla', { t: 'person', name }), null);
  const id = (name) => g.room.people.find((p) => p.name === name).id;
  g.begin();
  assert.equal(g.as('rod', { t: 'open', person: id('Tage') }), 'välj någon i laget');
  assert.equal(g.as('rod', { t: 'open', person: 'finns-inte' }), 'välj någon i laget');
  assert.match(V.player(viewFor(g.room, 'tok-rod', 'player'), g.clock.now), new RegExp(`data-do="open" data-person="${id('Signe')}"`));
  const drawAs = (who, person) => {
    assert.equal(g.as(who, { t: 'open', person }), null);
    g.wait(LOOK_MS);
    assert.equal(g.as(who, { t: 'stroke', points: stroke(), c: 0 }), null);
    assert.equal(g.as(who, { t: 'done' }), null);
  };
  assert.equal(g.as('rod', { t: 'open', person: id('Signe') }), null);
  assert.match(plain(V.stage(viewFor(g.room, null, 'stage'), g.clock.now)), /Signe tittar/);
  g.wait(LOOK_MS);
  g.as('rod', { t: 'stroke', points: stroke(), c: 0 });
  g.as('rod', { t: 'done' });
  drawAs('bla', id('Tage'));
  while (g.s.step === 'draw' || ['blot', 'splat'].includes(g.s.step)) {
    if (g.s.step === 'blot') { g.wait(BLOT_MS); continue; }
    if (g.s.step === 'splat') { g.wait(SPLAT_MS + 2_000); continue; }
    // Den som redan har sett bilden sägs i mobilen, så att någon annan tar den.
    const free = g.phone('rod').free;
    if (free) assert.ok(free.eyes.includes(id('Signe')), 'Signe har sett bilden');
    drawAs('rod', id('Farmor'));
    drawAs('bla', id('Tyra'));
  }
  assert.equal(g.s.turns[id('Farmor')], 2);
  g.right('rod');
  g.right('bla');
  if (g.s.step === 'guess') g.wait(GUESS_MS);
  // Namnet står under teckningen när kedjan visas, och hjärtan till den går till personen.
  for (let i = 0; i < 40 && g.s.step === 'show'; i++) {
    const x = g.stage().show;
    if (x.kind === 'answer') {
      assert.match(plain(V.stage(viewFor(g.room, null, 'stage'), g.clock.now)), x.team === 'rod' ? /Signe .*Farmor/ : /Tage .*Tyra/);
      if (x.team === 'rod') g.as('bla', { t: 'heart', i: 0 });
    }
    g.tap();
  }
  for (let i = 0; i < 80 && g.s.step !== 'end'; i++) g.admin({ t: 'next' });
  assert.deepEqual(g.stage().star, { id: id('Signe'), hearts: 1 });
  assert.match(plain(V.stage(viewFor(g.room, null, 'stage'), g.clock.now)), /Kvällens konstnär Signe/);
  // I galleriet står namnet, inte numret, så att det går att läsa när personen är borttagen.
  assert.deepEqual(g.room.gallery.map((x) => x.drawings[x.best].by).sort(), ['Signe', 'Tyra']);
  g.admin({ t: 'personDel', id: id('Signe') });
  assert.doesNotThrow(() => V.stage(viewFor(g.room, null, 'stage'), g.clock.now));
});

test('mobilen säger vem som ska göra vad: vem som ritar först, vems tur det är, och att den som har sett får prata men inte rita', () => {
  const page = (g, id = 'rod') => V.player(viewFor(g.room, `tok-${id}`, 'player', new Set(['tok-rod', 'tok-bla'])), g.clock.now);
  const scen = (g) => plain(V.stage(viewFor(g.room, null, 'stage'), g.clock.now));
  const one = kludd(2);
  one.tap();
  assert.equal(one.stage().each, 1);
  for (const text of [scen(one), plain(page(one))]) assert.match(text, /Bestäm vem .*ritar först/);
  const two = kludd(2, { phones: 2 });
  two.tap();
  assert.equal(two.stage().each, 2);
  for (const text of [scen(two), plain(page(two))]) assert.match(text, /Två .*ritar först, på varsin mobil/);
  // Är det bara en i laget som inte har sett bilden finns det inget att välja: mobilen säger vems tur det är.
  const g = kludd(2);
  for (const name of ['Signe', 'Viggo', 'Bo']) g.as('rod', { t: 'person', name });
  const id = (name) => g.room.people.find((p) => p.name === name).id;
  g.begin();
  assert.doesNotMatch(plain(page(g)), /din tur/);
  g.s.papers.find((p) => p.team === 'rod').eyes = [id('Signe'), id('Bo')];
  assert.match(plain(page(g)), /Viggo, din tur!/);
  assert.match(page(g), new RegExp(`data-do="open" data-person="${id('Viggo')}"`));
  assert.doesNotMatch(page(g), new RegExp(`data-person="${id('Signe')}"`));
  assert.match(plain(page(g)), /Någon annan ritar/);
  // Bara prata: den som har sett bilden berättar, och en annan ritar. Det sägs i varje steg.
  const paper = g.s.papers.find((p) => p.team === 'rod');
  paper.blot = 'voice';
  assert.match(plain(page(g)), /Sedan berättar du, och någon annan ritar/);
  assert.doesNotMatch(plain(page(g)), /ritar du/);
  g.as('rod', { t: 'open', person: id('Viggo') });
  assert.match(plain(page(g)), /Sedan berättar du, och någon annan ritar/);
  g.wait(LOOK_MS);
  assert.match(plain(page(g)), /Ge bort mobilen\. Du berättar!/);
});

test('en och samma person ritar inte på två mobiler samtidigt', () => {
  const g = kludd(2, { phones: 2 });
  for (const name of ['Signe', 'Viggo']) g.as('rod', { t: 'person', name });
  const id = (name) => g.room.people.find((p) => p.name === name).id;
  const other = () => V.player(viewFor(g.room, 'tok-rod2', 'player'), g.clock.now);
  g.begin();
  assert.doesNotMatch(plain(other()), /din tur/);
  assert.equal(g.as('rod', { t: 'open', person: id('Signe') }), null);
  assert.equal(g.as('rod2', { t: 'open', person: id('Signe') }), 'den personen ritar redan på en annan mobil');
  assert.match(plain(other()), /Viggo, din tur!/, 'den andra mobilen har bara en att välja på');
  // Är de tre visar den andra mobilen vem som redan är i gång.
  g.as('rod', { t: 'person', name: 'Bo' });
  assert.match(plain(other()), /Signe Ritar nu/);
  assert.match(other(), new RegExp(`data-person="${id('Signe')}"[^>]*disabled`));
  assert.equal(g.as('rod2', { t: 'open', person: id('Viggo') }), null);
  // Den som lånar ut sin mobil utan att säga vem det är får alltid rita.
  assert.equal(g.as('bla', { t: 'open' }), null);
  assert.equal(g.as('bla2', { t: 'open' }), null);
});

test('ritytan: Klar står uppe vid klockan, långt från färgerna, och ångra finns kvar utom när strecket är ett enda', () => {
  const g = kludd(2);
  g.begin();
  g.as('rod', { t: 'open' });
  g.wait(LOOK_MS);
  const page = () => V.player(viewFor(g.room, 'tok-rod', 'player'), g.clock.now);
  const row = (name) => page().split(`data-k="${name}"`)[1].split('data-k=')[0];
  assert.match(row('over'), /data-do="done"/);
  assert.doesNotMatch(row('farger'), /data-do=/);
  assert.match(row('farger'), /data-undo/);
  g.s.papers.find((p) => p.team === 'rod').blot = 'line';
  assert.doesNotMatch(page(), /data-undo/);
});

test('svaret: varje fråga är en egen ruta, så att ett tryck på förra frågan inte hamnar på nästa', () => {
  const g = kludd(2);
  g.begin();
  g.toGuess();
  const page = () => V.player(viewFor(g.room, 'tok-rod', 'player'), g.clock.now);
  const key = () => page().match(/class="kp-svar ny" data-k="([^"]+)"/)[1];
  const first = key();
  const paper = g.s.papers.find((p) => p.team === 'rod');
  g.as('rod', { t: 'answer', paper: paper.id, cat: 'who', id: paper.options.who[0] });
  assert.notEqual(key(), first);
});

test('facit pekar på saken som försvann och aldrig på den som ritade', () => {
  const g = kludd(2);
  g.begin();
  g.toGuess();
  g.right('rod', 1); g.right('bla');
  g.wait(REGRET_MS);
  const seen = {};
  while (g.s.step === 'show') {
    const x = g.stage().show;
    if (x.kind === 'answer') seen[x.team] = [V.stage(viewFor(g.room, null, 'stage'), g.clock.now), V.player(viewFor(g.room, 'tok-aud', 'player'), g.clock.now)].map(plain);
    g.tap();
  }
  for (const text of seen.rod) { assert.match(text, /I vilken bild försvann/); assert.doesNotMatch(text, /skyldig/i); }
  assert.match(seen.bla[0], /fotografiskt minne/);
  assert.doesNotMatch(seen.bla[1], /försvann/);
});

// Ett sällskap: namnen sätter sig vid mobilerna i den ordning som sägs, { mobil: [namn] }.
function seat(g, phones) {
  for (const [who, list] of Object.entries(phones)) for (const name of list) assert.equal(g.as(who, { t: 'person', name }), null, name);
  return (name) => g.room.people.find((p) => p.name === name).id;
}
const FOLK = { rod: ['Signe'], rod2: ['Viggo'], rod3: ['Tyra', 'Bo'], bla: ['Tage'], bla2: ['Yasmin'], bla3: ['Oskar', 'Astrid'] };

test('de som väntar utan mobil får ett uppdrag för varje tecknare, och inget kommer tillbaka samma kväll', () => {
  assert.equal(new Set(TEASES.map((x) => x.id)).size, TEASES.length);
  assert.ok(TEASES.length >= ROUNDS * 4, 'räcker till fyra tecknare i varje runda');
  // En mobil per lag: tecknaren håller i den, och de andra har inget att titta på.
  const g = kludd(2, { drawers: 4 });
  const seen = [];
  for (let i = 0; i < 400 && g.s.step !== 'end'; i++) {
    if (g.s.step === 'draw') {
      const at = `${g.s.round}:${g.s.link}`;
      if (seen.at(-1)?.at !== at) seen.push({ at, id: g.stage().tease });
      for (const id of ['rod', 'bla']) if (g.stage().papers.some((p) => p.team === id && p.state === 'wait')) g.as(id, { t: 'open' });
      const said = line(g.stage(), g.room.teams).text;
      assert.ok(said.includes(TEASES.find((x) => x.id === g.s.tease).text), said);
      g.clock.add(LOOK_MS); tick(g.room, g.clock.now, g.rng);
      const html = V.stage(viewFor(g.room, null, 'stage'), g.clock.now);
      assert.ok(html.includes('kl-bus') && html.includes(TEASES.find((x) => x.id === g.s.tease).text));
      for (const id of ['rod', 'bla']) { g.as(id, { t: 'stroke', points: [0, 0, 500, 500], c: 0 }); g.as(id, { t: 'done' }); }
    } else g.admin({ t: 'next' });
  }
  assert.equal(seen.length, ROUNDS * 4);
  assert.equal(new Set(seen.map((x) => x.id)).size, seen.length, 'inget uppdrag två gånger');
  // Har alla var sin mobil smygtittar de som väntar i stället. Delar två på en är det någon som inte ser.
  const h = kludd(2, { phones: 2 });
  h.admin({ t: 'next' }); h.admin({ t: 'next' });
  assert.equal(h.s.step, 'draw');
  assert.equal(h.stage().tease, undefined);
  assert.match(V.stage(viewFor(h.room, null, 'stage'), h.clock.now), /Smygtitta på de andra i din mobil/);
  for (const name of ['Signe', 'Viggo']) h.as('rod', { t: 'person', name });
  assert.ok(h.stage().tease);
});

test('Bara prata kräver två för varje bild som är i gång, och ges bara till lag som är tillräckligt många', () => {
  const offers = (people, phones) => {
    let hit = 0;
    for (let seed = 1; seed <= 40; seed++) {
      const g = kludd(2, { seed, phones });
      for (let i = 0; i < people; i++) g.room.people.push({ id: `p${i}`, name: `Person ${i}`, fig: i, team: 'rod', dev: `dev-rod${phones > 1 && i % 2 ? 2 : ''}` });
      g.admin({ t: 'next' }); g.admin({ t: 'next' });
      for (const who of phones > 1 ? ['rod', 'rod2', 'bla', 'bla2'] : ['rod', 'bla']) g.as(who, { t: 'open' });
      g.clock.add(LOOK_MS); tick(g.room, g.clock.now, g.rng);
      for (const who of phones > 1 ? ['rod', 'rod2', 'bla', 'bla2'] : ['rod', 'bla']) { g.as(who, { t: 'stroke', points: [0, 0, 500, 500], c: 0 }); g.as(who, { t: 'done' }); }
      assert.equal(g.s.step, 'blot');
      const { offer } = Object.values(g.s.blots).find((b) => b.to === 'rod');
      assert.equal(offer.length, 3);
      assert.ok(offer.some((id) => blotById(id).body) && offer.some((id) => !blotById(id).body));
      if (offer.includes('voice')) hit += 1;
    }
    return hit;
  };
  assert.equal(offers(3, 2), 0, 'tre personer räcker inte till två bilder');
  assert.ok(offers(4, 2) > 0);
  assert.ok(offers(0, 1) > 0, 'en mobil utan namn: minst två i laget');
  // Vid staffliet och under bilden står det att den berättade, inte att den ritade.
  const g = kludd(2);
  g.as('rod', { t: 'person', name: 'Signe' });
  g.admin({ t: 'next' }); g.admin({ t: 'next' });
  g.s.papers.forEach((p) => { p.blot = 'voice'; });
  g.as('rod', { t: 'open', person: g.room.people[0].id });
  g.clock.add(LOOK_MS); tick(g.room, g.clock.now, g.rng);
  assert.match(V.stage(viewFor(g.room, null, 'stage'), g.clock.now), /Signe berättar/);
  g.as('rod', { t: 'stroke', points: [0, 0, 500, 500], c: 0 });
  while (g.s.step !== 'show') g.admin({ t: 'next' });
  while (g.stage().show.kind !== 'sheet') g.admin({ t: 'next' });
  assert.match(V.stage(viewFor(g.room, null, 'stage'), g.clock.now), /Signe berättade/);
  while (g.stage().show.kind !== 'answer') g.admin({ t: 'next' });
  assert.match(V.stage(viewFor(g.room, null, 'stage'), g.clock.now), /💬 Signe/);
});

test('smygtitta: den som väntar ser de andra lagens teckningar växa fram, aldrig det egna lagets och aldrig bilden', () => {
  const g = kludd(2, { phones: 3 });
  g.begin();
  for (const who of ['rod', 'rod2', 'bla', 'bla2']) assert.equal(g.as(who, { t: 'open' }), null);
  const sheets = (who) => g.phone(who).papers.map((p) => p.sheet?.strokes.length ?? null);
  const secret = (v) => ['"picture"', '"options"'].some((x) => JSON.stringify(v).includes(x));
  assert.deepEqual(sheets('rod3'), [null, null, null, null], 'medan den första tittar finns inget att se, och bilden är hemlig');
  assert.ok(!secret(g.phone('rod3')) && !secret(g.phone('aud')));
  g.wait(LOOK_MS);
  g.as('rod', { t: 'stroke', points: stroke(200, 400) }); g.as('bla', { t: 'stroke', points: stroke() }); g.as('bla', { t: 'stroke', points: stroke(10, 600) });
  assert.deepEqual(sheets('rod3'), [null, null, 2, 0], 'motståndarnas två teckningar, streck för streck');
  assert.deepEqual(sheets('bla3'), [1, 0, null, null]);
  assert.deepEqual(sheets('aud'), [1, 0, 2, 0], 'publiken tillhör inget lag och ser alla');
  assert.deepEqual(sheets('rod'), [null, null, null, null], 'den som ritar har nog med sitt');
  assert.ok(!JSON.stringify(g.stage().papers).includes('"sheet"') && !JSON.stringify(viewFor(g.room, null, 'admin').kludd.papers).includes('"sheet"'));
  // Dragen glesas ut på vägen, men början och slutet är med. Det egna originalet är orört.
  const [all, few] = [g.s.papers[0].drawing.strokes[0].p, g.phone('bla3').papers[0].sheet.strokes[0].p];
  assert.ok(few.length < all.length * 0.6, `${few.length} av ${all.length}`);
  assert.deepEqual([few.slice(0, 2), few.slice(-2)], [all.slice(0, 2), all.slice(-2)]);
  const text = plain(V.player(viewFor(g.room, 'tok-rod3', 'player'), g.clock.now));
  assert.match(text, /Smygtitta! Visa inte lag Blå!.*Ert lag:/);
  // När nästa ska titta syns den förra teckningen, tills den nya börjar.
  for (const who of ['rod', 'rod2', 'bla', 'bla2']) { g.as(who, { t: 'stroke', points: stroke() }); g.as(who, { t: 'done' }); }
  g.wait(BLOT_MS); g.wait(SPLAT_MS);
  assert.deepEqual(sheets('aud'), [2, 1, 3, 1]);
  assert.deepEqual(sheets('rod3'), [null, null, 3, 1]);
  g.as('bla3', { t: 'open' });
  g.wait(LOOK_MS);
  assert.equal(sheets('aud')[g.s.papers.findIndex((p) => p.holder === 'dev-bla3')], 0, 'ett nytt papper');
});

test('svaret: var och en får en egen fråga i sin mobil, och den som såg bilden håller tyst', () => {
  const g = kludd(2, { phones: 3 });
  const id = seat(g, FOLK);
  g.room.online = Object.values(g.room.devices).map((d) => d.id);
  g.begin();
  // Signe och Viggo ser var sin bild. Sedan ritar Tyra och Bo.
  for (const [who, name] of [['rod', 'Signe'], ['rod2', 'Viggo'], ['bla', 'Tage'], ['bla2', 'Yasmin']]) { assert.equal(g.as(who, { t: 'open', person: id(name) }), null); }
  g.wait(LOOK_MS);
  for (const who of ['rod', 'rod2', 'bla', 'bla2']) { g.as(who, { t: 'stroke', points: stroke() }); g.as(who, { t: 'done' }); }
  while (g.s.step !== 'guess') g.admin({ t: 'next' });
  const [first, second] = g.s.papers.filter((p) => p.team === 'rod');
  const asked = (p) => Object.values(p.asks).map((a) => a.person);
  assert.ok(!asked(first).includes(id('Signe')) && !asked(second).includes(id('Viggo')), 'den som såg bilden får ingen fråga om den');
  const count = [...asked(first), ...asked(second)].reduce((n, x) => ({ ...n, [x]: (n[x] ?? 0) + 1 }), {});
  assert.deepEqual(Object.keys(count).sort(), ['Bo', 'Signe', 'Tyra', 'Viggo'].map(id).sort(), 'sex frågor på fyra personer: alla får minst en');
  assert.ok(Math.max(...Object.values(count)) <= 2);
  // Bara den som fick frågan kan svara på den.
  const home = Object.fromEntries(Object.entries(FOLK).flatMap(([who, list]) => list.map((name) => [id(name), who])));
  const [cat] = Object.keys(first.asks);
  const owner = home[first.asks[cat].person];
  const [other] = ['rod', 'rod2', 'rod3'].filter((who) => who !== owner);
  assert.equal(g.as(other, { t: 'answer', paper: first.id, cat, id: first.options[cat][0] }), 'den frågan har någon annan i laget');
  assert.equal(g.as(owner, { t: 'answer', paper: first.id, cat, id: first.picture[cat] }), null);
  const page = (who) => plain(V.player(viewFor(g.room, `tok-${who}`, 'player'), g.clock.now));
  for (const c of Object.keys(first.asks)) {
    const who = home[first.asks[c].person];
    const v = g.phone(who).papers.find((p) => p.id === first.id);
    assert.deepEqual([v.asks[c].may, v.asks[c].help], [true, false]);
    assert.equal(g.phone(who).papers.find((p) => p.id === second.id).quiet, who === 'rod2');
  }
  // Signes mobil har bara frågor om den andra bilden. När de är besvarade håller den tyst och ser på.
  for (const p of [first, second]) for (const [c, a] of Object.entries(p.asks)) if (home[a.person] === 'rod' && p === second) { assert.match(page('rod'), /Signe svarar/); assert.equal(g.as('rod', { t: 'answer', paper: p.id, cat: c, id: p.options[c][0] }), null); }
  assert.match(page('rod'), /Håll tyst! .*Du såg .*bilden/);
  assert.match(plain(V.stage(viewFor(g.room, null, 'stage'), g.clock.now)), /Den som såg bilden håller tyst!|Nu väntar vi på/);
  // På slutet får alla hjälpa till med det som är kvar, utom den som vet.
  const open = Object.keys(first.asks).find((c) => !first.answers[c]);
  assert.equal(g.wait(guessMs(0) - HELP_MS), true);
  const helper = ['rod2', 'rod3'].find((who) => who !== home[first.asks[open].person]);
  assert.equal(g.phone(helper).papers.find((p) => p.id === first.id).asks[open].help, true);
  assert.equal(g.as('rod', { t: 'answer', paper: first.id, cat: open, id: first.options[open][0] }), 'den frågan har någon annan i laget', 'Signe vet svaret');
  assert.equal(g.as(helper, { t: 'answer', paper: first.id, cat: open, id: first.options[open][0] }), null);
  // Den som hjälper till svarar där det är tomt. Ett svar som redan finns kan bara den ändra som fick frågan.
  const late = home[first.asks[open].person];
  const second2 = ['rod2', 'rod3'].find((who) => who !== late);
  assert.equal(g.as(second2, { t: 'answer', paper: first.id, cat: open, id: first.options[open][1] }), 'den frågan har någon annan i laget');
  assert.equal(first.answers[open], first.options[open][0]);
  assert.equal(g.as(late, { t: 'answer', paper: first.id, cat: open, id: first.options[open][1] }), null);
  assert.equal(first.answers[open], first.options[open][1]);
});

test('svaret: en mobil som försvinner släpper sin fråga, och en ensam mobil går runt i laget', () => {
  const g = kludd(2, { phones: 3 });
  const id = seat(g, FOLK);
  const all = Object.values(g.room.devices).map((d) => d.id);
  g.room.online = all;
  g.begin();
  for (const [who, name] of [['rod', 'Signe'], ['rod2', 'Viggo'], ['bla', 'Tage'], ['bla2', 'Yasmin']]) g.as(who, { t: 'open', person: id(name) });
  g.wait(LOOK_MS);
  for (const who of ['rod', 'rod2', 'bla', 'bla2']) { g.as(who, { t: 'stroke', points: stroke() }); g.as(who, { t: 'done' }); }
  while (g.s.step !== 'guess') g.admin({ t: 'next' });
  const first = g.s.papers[0];
  const cat = Object.keys(first.asks).find((c) => ['Tyra', 'Bo'].map(id).includes(first.asks[c].person));
  const say = (who) => g.as(who, { t: 'answer', paper: first.id, cat, id: first.options[cat][0] });
  assert.equal(say('rod2'), 'den frågan har någon annan i laget');
  g.room.online = all.filter((x) => x !== 'dev-rod3');
  assert.equal(say('rod2'), null, 'Tyras och Bos mobil är borta: Viggo svarar');
  assert.equal(say('rod'), 'den frågan har någon annan i laget', 'men inte Signe, som såg bilden');
  g.room.online = ['dev-rod', 'dev-bla'];
  assert.equal(say('rod'), null, 'är bara en mobil kvar svarar den på allt');
  // En mobil i laget: den säger vems tur det är, och vem som såg bilden.
  const h = kludd(2);
  const pid = seat(h, { rod: ['Signe', 'Viggo', 'Tyra', 'Bo'] });
  h.begin();
  h.as('rod', { t: 'open', person: pid('Signe') });
  h.wait(LOOK_MS);
  h.as('rod', { t: 'stroke', points: stroke() }); h.as('rod', { t: 'done' });
  h.paint('bla');
  while (h.s.step !== 'guess') h.admin({ t: 'next' });
  const names = [];
  const p = h.s.papers[0];
  for (const c of Object.keys(p.asks)) {
    const text = plain(V.player(viewFor(h.room, 'tok-rod', 'player'), h.clock.now));
    assert.match(text, /Signe såg bilden och håller tyst/);
    names.push(text.match(/(\S+) svarar/)[1]);
    h.as('rod', { t: 'answer', paper: p.id, cat: c, id: p.options[c][0] });
  }
  assert.deepEqual(names.sort(), ['Bo', 'Tyra', 'Viggo']);
});

test('svaret: frågorna fördelas över kvällen, och först till den som inte har ritat i rundan', () => {
  const g = kludd(2, { drawers: 2 });
  const id = seat(g, { rod: ['Signe', 'Viggo', 'Tyra', 'Bo', 'Inger', 'Olle'] });
  for (let r = 0; r < ROUNDS; r++) {
    if (r === 0) g.begin(); else g.wait(CARD_MS);
    for (const name of ['Signe', 'Viggo']) { g.as('rod', { t: 'open', person: id(name) }); g.wait(LOOK_MS); g.as('rod', { t: 'stroke', points: stroke() }); g.as('rod', { t: 'done' }); g.paint('bla'); while (['blot', 'splat'].includes(g.s.step)) g.admin({ t: 'next' }); }
    assert.equal(g.s.step, 'guess');
    if (r === 0) assert.ok(Object.values(g.s.papers[0].asks).every((a) => !['Signe', 'Viggo'].map(id).includes(a.person)));
    while (g.s.step !== 'score') g.admin({ t: 'next' });
    g.wait(14_000);
  }
  const n = ['Viggo', 'Tyra', 'Bo', 'Inger', 'Olle'].map((name) => g.s.asked[id(name)]);
  assert.equal(g.s.asked[id('Signe')], undefined, 'Signe såg bilden i varje runda');
  assert.deepEqual([n.reduce((a, b) => a + b, 0), Math.max(...n) - Math.min(...n)], [12, 1], n.join(' '));
});

test('svaret: är bara ett lag kvar går klockan fortare, men aldrig före 25 sekunder, och den som svarade rätt får sitt ansikte där', () => {
  const g = kludd(2);
  const id = seat(g, { rod: ['Signe', 'Viggo'], bla: ['Tage', 'Tyra'] });
  g.begin();
  for (const [who, name] of [['rod', 'Signe'], ['bla', 'Tage']]) { g.as(who, { t: 'open', person: id(name) }); g.wait(LOOK_MS); g.as(who, { t: 'stroke', points: stroke() }); g.as(who, { t: 'done' }); }
  while (g.s.step !== 'guess') g.admin({ t: 'next' });
  assert.equal(g.s.endsAt - g.clock.now, GUESS_MS);
  g.right('bla');
  assert.equal(g.wait(1), true);
  assert.equal(g.s.endsAt, g.s.at + GUESS_LEAST_MS, 'det sista laget har alltid 25 sekunder');
  g.wait(15_000);
  assert.ok(g.s.open);
  assert.match(plain(V.stage(viewFor(g.room, null, 'stage'), g.clock.now)), /Bara lag Röd kvar\. Alla i laget får hjälpa till!/);
  g.right('rod', 1);
  g.wait(REGRET_MS);
  while (g.stage().show?.kind !== 'answer') g.tap();
  assert.deepEqual(g.stage().show.by, { ride: id('Viggo'), hat: id('Viggo') }, 'den som svarade fel nämns inte');
  // Svarar det första laget sent har det sista laget 15 sekunder.
  const h = kludd(2);
  h.begin(); h.toGuess();
  h.wait(20_000);
  h.right('bla');
  h.wait(1);
  assert.equal(h.s.endsAt, h.clock.now + LAST_MS);
});

test('plumpen: flera mobiler i laget röstar, mer än hälften räcker, och oense avgör det senaste trycket när tiden är ute', () => {
  const g = kludd(2, { phones: 3 });
  const id = seat(g, FOLK);
  g.begin();
  for (const who of ['rod', 'rod2', 'bla', 'bla2']) g.as(who, { t: 'open' });
  g.wait(LOOK_MS);
  for (const who of ['rod', 'rod2', 'bla', 'bla2']) { g.as(who, { t: 'stroke', points: stroke() }); g.as(who, { t: 'done' }); }
  assert.equal(g.s.step, 'blot');
  const [a, b] = g.phone('rod').blots.rod.offer;
  g.as('rod', { t: 'blot', id: a });
  assert.equal(g.s.blots.rod.pick, null, 'en av tre räcker inte');
  assert.deepEqual(g.phone('rod3').blots.rod.votes, [{ id: a, by: [id('Signe')], mine: false }]);
  assert.equal(g.phone('bla').blots.rod.votes, undefined, 'motståndarna ser inte rösterna');
  assert.equal(g.stage().blots.rod.votes, undefined);
  g.as('rod2', { t: 'blot', id: b });
  assert.match(plain(V.player(viewFor(g.room, 'tok-rod3', 'player'), g.clock.now)), /Ni är inte överens!/);
  g.as('rod3', { t: 'blot', id: b });
  assert.equal(g.s.blots.rod.pick, b);
  // Lag Blå är oense när tiden är ute.
  const [c, d] = g.phone('bla').blots.bla.offer;
  g.as('bla', { t: 'blot', id: c }); g.clock.add(1000); g.as('bla2', { t: 'blot', id: d });
  g.wait(BLOT_MS);
  assert.equal(g.s.step, 'splat');
  assert.equal(g.s.blots.bla.pick, d);
});
