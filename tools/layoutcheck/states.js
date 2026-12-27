// Skriver ut spellägen att prova layouten med, som JSON: varje uppdrag i varje steg med fyra lag,
// och de trängsta fallen med sex lag, långa lagnamn och syn från alla lag som tittar.
// Lägena kommer ur den riktiga spellogiken, så sidorna ritar exakt det servern skulle skicka.

import { addDevice, atEnd, tick, viewFor } from '../../server/room.js';
import { TASKS, taskById, phrase } from '../../games/syna/tasks.js';
import { setup as empty, seeded } from '../../test/helpers.js';
import { PROGRAM } from '../../games/slutstation/program.js';
import { slutstation } from './slutstation.js';
import { grottan } from './grottan.js';
import { latlinjen } from './latlinjen.js';
import { CATS, SAKER } from '../../public/kludd-bilder.js';
import { QUIPS, TEASES } from '../../public/kludd-repliker.js';
import { STEG } from '../../public/foto.js';

const LONG = ['Mormors gänget', 'Kusinerna Berg', 'Farfars pojkar', 'Tomtenissarna', 'Glöggmästarna', 'Pepparkakorna'];
const cases = [];

// Sällskapet: fem i laget när lagen är två, tre när de är fler, med namn så långa som de får vara. Var tredje har ett
// foto. Laget längst ner i listan har inte sagt vilka de är, om lagen är fler än två.
const NAMES = ['Farmor Inger', 'Signe', 'Kusin Viggo', 'Bo', 'Yasmin', 'Mormor Elsa', 'Oskar', 'Karl-Johan', 'Tage', 'Tyra', 'Alexander', 'Nils', 'Greta', 'Wilhelmina', 'Lo', 'Siv'];
export function seatPeople(room) {
  const each = room.teams.length > 2 ? 3 : 5;
  const teams = room.teams.length > 2 ? room.teams.slice(0, -1) : room.teams;
  room.people = teams.flatMap((t, i) => Array.from({ length: each }, (_, k) => ({ id: `p${i}${k}`, name: NAMES[(i * each + k) % NAMES.length], fig: i * 3 + k, pic: k % 3 === 2 ? 1 : 0, team: t.id, dev: null, seen: 0 })));
}
function setup(...args) {
  const g = empty(...args);
  seatPeople(g.room);
  return g;
}

// Storbild, värd, ett lag och publiken. Spelen har dessutom egna roller som ser något annat.
function snap(g, name, more = {}) {
  const { room, clock } = g;
  if (atEnd(room) && !room.fun) { tick(room, clock.now, g.rng); g.as(room.teams[0].id, { t: 'fun', a: 'yes' }); } // frågan om en gång till
  // Alla mobiler är anslutna, om läget inte säger vilka som är det.
  const online = new Set(Object.entries(room.devices).filter(([, d]) => !room.online || room.online.includes(d.id)).map(([token]) => token));
  const as = (id) => viewFor(room, `tok-${id}`, 'player', online);
  const phones = { publik: viewFor(room, 'tok-aud', 'player', online), lag: as(room.teams[0].id) };
  // Låtlinjen en i taget: också ett lag som inte står i tur, och ett som står utan pollett.
  if (room.latlinjen?.steal) { phones.rival = as(room.teams[1].id); if (room.teams[2]) phones.pank = as(room.teams[2].id); }
  // Kludd: lagets andra och tredje mobil, och en mobil i det andra laget.
  if (room.kludd) { phones.rival = as(room.teams[1].id); for (const [label, k] of [['andra', 2], ['tredje', 3]]) if (room.devices[`tok-${room.teams[0].id}${k}`]) phones[label] = as(`${room.teams[0].id}${k}`); }
  // Slutstation: också laget som inte bromsade eller som öppnar väskan, och en mobil till i laget.
  if (room.slutstation) phones.rival = as(room.teams[1].id);
  // Grottan: också en mobil med en enda grottkrypare.
  for (const [label, id] of Object.entries(more)) phones[label] = as(id);
  // Syna: laget som har budet och går upp på scenen, laget som synade och dömer, och ett som tittar på.
  if (room.syna?.bid) {
    const { bid, caller } = room.syna;
    const rest = room.teams.map((t) => t.id).filter((id) => id !== bid.team && id !== caller);
    delete phones.lag;
    phones.scen = as(bid.team);
    if (caller) phones.synar = as(caller);
    if (rest[0]) phones.ovrig = as(rest[0]);
  } else if (room.syna?.chooser) {
    phones.lag = as(room.syna.chooser);
    phones.ovrig = as(room.teams.map((t) => t.id).find((id) => id !== room.syna.chooser));
  }
  // Värdsidan mäts utan en enda uppkopplad mobil. Då hjälper värden alla lag, och sidan är som längst.
  cases.push({ name: `${room.game}-${name}`, now: clock.now, stage: viewFor(room, null, 'stage', online), phones, admin: viewFor(room, null, 'admin') });
}

function longNames(g) {
  g.room.teams.forEach((t, i) => g.admin({ t: 'renameTeam', team: t.id, name: LONG[i] }));
}

// 1. Syna. Ett nummer spelas från korten till domen. look anropas i varje steg med stegets namn.
// value är budet (annars det högsta), made om det går vägen, och den längsta texten av ämnena används.
function nummer(g, id, look, { value, made = false, called = true, at = 0.4 } = {}) {
  const s = g.room.syna;
  const task = taskById(id);
  const ids = g.room.teams.map((t) => t.id);
  if (s.step === 'intro') { look('intro'); g.admin({ t: 'next' }); }
  look('choose');
  ballot(g, look);
  s.cards[0] = id;
  g.admin({ t: 'card', id });
  if (task.topics) s.topic = [...task.topics].sort((a, b) => phrase(task.ask, { topic: b }).length - phrase(task.ask, { topic: a }).length || b.length - a.length)[0];
  look('lot');
  g.admin({ t: 'next' });
  look('auction-tom');
  g.as(ids[0], { t: 'raise', value: task.bid[0] });
  g.clock.add(1500);
  look('auction');
  s.bid = { team: ids[1], value: value ?? task.bid[2], at: g.clock.now };
  s.bids.push({ team: ids[1], value: s.bid.value });
  s.endsAt = g.clock.now + 8000;
  g.clock.add(2200);
  look('auction-hog');
  if (called) g.as(ids[0], { t: 'call', value: s.bid.value }); else g.admin({ t: 'next' });
  g.clock.add(900);
  look('sold');
  g.admin({ t: 'next' });
  if (s.step === 'vote') {
    look('vote');
    if (ids[2]) g.as(ids[2], { t: 'believe', yes: true });
    if (s.step === 'vote') look('vote-en');
    for (const w of ids.slice(3)) g.as(w, { t: 'believe', yes: false });
  }
  // En, två eller fyra går upp på scenen. Ju fler lag, desto fler ansikten.
  g.room.people.filter((p) => p.team === ids[1]).slice(0, { 2: 1, 4: 2 }[ids.length] ?? 4).forEach((p) => g.as(ids[1], { t: 'star', id: p.id }));
  look('ready');
  // En annan mobil i laget har tagit jobbet att räkna. Den har två namn, som är så långa de får vara.
  if (task.mode === 'count') {
    g.room.devices['tok-räknar'] = { ...g.room.devices[`tok-${ids[0]}`], id: 'dev-räknar', team: ids[0] };
    const two = g.room.people.filter((p) => p.team === ids[0]).slice(0, 2);
    for (const p of two) p.dev = 'dev-räknar';
    s.counter = 'dev-räknar';
    look('ready-räknas');
    s.counter = null;
  }
  g.as(ids[1], { t: 'go' });
  g.clock.add(1100);
  look('countdown');
  g.admin({ t: 'next' });
  if (s.step === 'look') { g.clock.add(2000); look('look'); g.admin({ t: 'next' }); }
  const n = s.bid.value;
  const half = Math.max(1, Math.floor(n * at));
  if (task.mode === 'count') for (let i = 0; i < half; i++) g.as(ids[0], { t: 'count', d: 1 });
  if (task.mode === 'memory') for (let i = 0; i < Math.min(half, 11); i++) g.as(ids[0], { t: 'check', i, on: true });
  if (task.mode === 'words') {
    // Det längsta ordet står framme i mobilen.
    const text = (w) => (Array.isArray(w) ? w[1] : w);
    for (let i = 0; i < half; i++) g.as(ids[1], { t: i % 4 === 3 && s.skips ? 'skip' : 'correct', w: s.w });
    s.words[s.w] = [...task.words].sort((a, b) => text(b).length - text(a).length)[0];
  }
  g.clock.add(3000);
  look('play');
  if (task.mode === 'count') { s.counter = 'dev-räknar'; look('play-räknas'); delete g.room.devices['tok-räknar']; }
  g.admin({ t: 'verdict', made });
  g.clock.add(1500);
  look('verdict');
  // Fem mobiler har kastat allt de har, och de flesta från samma lag.
  const what = made || s.youngLots.includes(s.lot) ? ['rose', 'rose', 'tomato'] : ['tomato', 'rose', 'tomato'];
  s.thrown = Array.from({ length: 30 }, (_, i) => ({ dev: `dev-${i % 5}`, team: i % 3 ? ids[0] : ids[i % ids.length], what: s.youngLots.includes(s.lot) ? 'rose' : what[i % 3] }));
  g.clock.add(2500);
  look('verdict-kast');
  s.thrown = [];
}
// Laget röstar om kortet från fyra mobiler: två vill samma sak, en vill något annat och en har inte sagt vem den är.
function ballot(g, look) {
  const { room } = g;
  const s = room.syna;
  const own = room.people.filter((p) => p.team === s.chooser);
  const more = ['x', 'y', 'z'].map((k) => `${s.chooser}${k}`);
  for (const who of more) { addDevice(room, `tok-${who}`, `dev-${who}`); g.as(who, { t: 'choose', role: 'team', team: s.chooser }); }
  own.slice(0, 3).forEach((p, i) => { p.dev = room.devices[`tok-${[s.chooser, ...more][i]}`].id; });
  g.as(s.chooser, { t: 'card', id: s.cards[1] });
  g.as(more[0], { t: 'card', id: s.cards[0] });
  g.as(more[1], { t: 'card', id: s.cards[1] });
  g.as(more[2], { t: 'card', id: s.cards[2] });
  if (s.step === 'choose') look('choose-röst');
  // Korten med längst namn och längst förklaring. Har laget ingen mobil väljer det på plattan.
  const was = [...s.cards];
  s.picks = {};
  const long = (key) => ['body', 'voice', 'mind'].map((kind) => TASKS.filter((t) => t.kind === kind).sort((a, b) => b[key].length - a[key].length)[0].id);
  s.cards = long('name'); look('choose-namn');
  s.cards = long('short'); look('choose-text');
  room.online = Object.values(room.devices).filter((d) => d.team !== s.chooser).map((d) => d.id);
  look('choose-utan');
  delete room.online;
  s.cards = was;
  own.forEach((p) => { p.dev = null; });
  for (const who of more) delete room.devices[`tok-${who}`];
  s.picks = {};
}

// Varje nummer med fyra lag: på bordet, i auktionen, på scenen och efter domen.
for (const task of TASKS) {
  const g = setup(4, 11);
  g.admin({ t: 'start' });
  nummer(g, task.id, (step) => { if (['lot', 'auction-hog', 'ready', 'play', 'verdict'].includes(step)) snap(g, `${task.id}-${step}`); });
}
// Alla steg med två lag och med sex lag, som har långa namn, och ett av de yngstas nummer. De korta namnen provas med fyra lag.
for (const [name, teams, id, opt] of [['två', 2, 'grodhopp', { value: 14, made: true }], ['två-såld', 2, 'operan', { value: 24, made: true, called: false }], ['sex', 6, 'tungan', {}], ['sex-kims', 6, 'kims', { made: true }], ['fyra', 4, 'charader', { value: 9, made: true }]]) {
  const g = setup(teams, 5);
  if (teams !== 4) longNames(g);
  g.room.records['syna:grodhopp'] = { value: 13, team: 'Kusinerna Berg', date: '2026-12-24' };
  g.admin({ t: 'start' });
  nummer(g, id, (step) => snap(g, `${name}-${step}`), opt);
}
// De yngstas nummer, det sista numret som ger mest, och slutet: en segrare med långt namn, och delad seger.
for (const teams of [2, 6]) {
  const g = setup(teams, 5);
  if (teams !== 4) longNames(g);
  g.admin({ t: 'start' });
  const s = g.room.syna;
  g.admin({ t: 'next' });
  s.lot = 0; g.room.syna.step = 'verdict'; Object.assign(s, { bid: { team: s.chooser, value: 6, at: 0 }, points: {}, made: false, task: 'kims' });
  g.admin({ t: 'next' });
  nummer(g, 'skattjakten', (step) => { if (['choose', 'lot', 'ready', 'verdict-kast'].includes(step)) snap(g, `yngsta-${teams}-${step}`); }, { made: true });
  s.lot = s.lots - 2;
  g.admin({ t: 'next' });
  nummer(g, 'stenansiktet', (step) => { if (['choose', 'auction', 'verdict', 'verdict-kast'].includes(step)) snap(g, `sista-${teams}-${step}`); }, { value: 35, made: true });
  const ids = g.room.teams.map((t) => t.id);
  const top = 21;
  ids.forEach((id, i) => { s.scores[id] = [top, teams === 2 ? 17 : top, 14, 9, 5, 2][i]; });
  s.points = {};
  g.admin({ t: 'next' });
  g.clock.add(9000);
  snap(g, `slut-${teams}`);
}

// 5. Grottan. Lägena byggs i grottan.js.
grottan({ setup, snap, longNames });

// 6. Rummet svarar: varje steg och varje sätt att svara, med två lag, och med sex lag med långa namn och fullt hus.
// Frågorna är de längsta som finns av varje sort, och i sista omgången de med längst uppmaning efteråt.
{
  const { QUESTIONS } = await import('../../games/rummet/questions.js');
  const longest = (kind, field) => QUESTIONS.filter((q) => q.kind === kind).sort((a, b) => b[field].length - a[field].length)[0].id;
  for (const [name, teams, people] of [['två', 2, 14], ['fyra', 4, 9], ['sex', 6, 24]]) {
    const g = setup(teams, 2);
    if (teams !== 4) longNames(g);
    g.admin({ t: 'setGame', game: 'rummet' });
    g.room.settings.people = people;
    g.admin({ t: 'start' });
    snap(g, `${name}-intro`);
    const s = g.room.rummet;
    const ids = g.room.teams.map((t) => t.id);
    s.questions = s.questions.map((id, i) => (i === s.questions.length - 1 ? id : longest(['hands', 'point', 'try', 'secret', 'point', 'hands', 'secret'][i], i > 3 ? 'tell' : 'text')));
    g.admin({ t: 'next' });
    while (s.step !== 'end') {
      const last = s.round === s.questions.length - 1;
      const kind = last ? 'sista' : ['händer', 'peka', 'prova', 'blunda', 'peka-lika', 'händer-prick'][s.round];
      const show = (step) => { if (s.round < 4 || ['result', 'card'].includes(step)) snap(g, `${name}-${kind}-${step}`); };
      g.clock.add(1200);
      show('card');
      g.admin({ t: 'next' });
      const point = [1, 4].includes(s.round);
      // Lagen gissar nära varandra, så att flaggorna trängs.
      const value = (i) => (point ? ids[i % 2] : Math.min(people, Math.max(0, Math.round(people * 0.4) + [0, 1, 1, 3, -2, 2][i])));
      g.as(ids[0], { t: 'guess', value: value(0) });
      if (!point) show('guess'); // laget har dragit men inte låst
      g.as(ids[0], { t: 'lock' });
      if (point) show('guess');
      for (const [i, id] of ids.entries()) if (i) { g.as(id, { t: 'guess', value: value(i) }); g.as(id, { t: 'lock' }); }
      if (point) g.admin({ t: 'next' }); // i Peka går det att ångra sig en stund
      if (s.step === 'try') { g.clock.add(3000); show('try'); g.admin({ t: 'next' }); }
      g.clock.add(1100);
      show('countdown');
      g.admin({ t: 'next' });
      if (point) { show('who'); g.admin({ t: 'who', id: s.round < 4 ? ids[1] : teams === 4 ? 'utan' : 'lika' }); } else {
        const n = s.round === 5 ? value(1) : last ? people - 1 : Math.round(people * 0.4) + 2;
        for (let i = 0; i < n; i++) g.admin({ t: 'count', d: 1 });
        show('count');
        g.admin({ t: 'next' });
      }
      g.clock.add(6000);
      show('result');
      g.admin({ t: 'next' });
    }
    g.clock.add(8000);
    snap(g, `${name}-slut`);
  }
}

// Rummet svarar när var och en har en mobil: gissningarna syns på figurerna, laget får talet i mitten, och en eller två är
// kvar. Med två lag har alla tio varsin mobil, med fyra och sex lag är de tre i laget. Det sista laget har inte sagt
// vilka de är.
{
  const { QUESTIONS } = await import('../../games/rummet/questions.js');
  const longest = (kind) => QUESTIONS.filter((q) => q.kind === kind).sort((a, b) => b.text.length - a.text.length)[0].id;
  for (const [name, teams, people, each] of [['två', 2, 14, 5], ['fyra', 4, 16, 3], ['sex', 6, 24, 3]]) {
    const g = setup(teams, 3);
    if (teams !== 4) longNames(g);
    const ids = g.room.teams.map((t) => t.id);
    const phone = (id, k) => (k ? `${id}${k + 1}` : id);
    for (const id of ids) for (let k = 0; k < each; k++) {
      if (k) { addDevice(g.room, `tok-${phone(id, k)}`, `dev-${phone(id, k)}`); g.as(phone(id, k), { t: 'choose', role: 'team', team: id }); }
      const p = g.room.people.filter((x) => x.team === id)[k];
      if (p) p.dev = `dev-${phone(id, k)}`;
    }
    g.admin({ t: 'setGame', game: 'rummet' });
    g.room.settings.people = people;
    g.admin({ t: 'start' });
    const s = g.room.rummet;
    s.questions = s.questions.map((id, i) => (i === s.questions.length - 1 ? id : longest(['hands', 'point', 'try', 'secret', 'point', 'hands', 'secret'][i])));
    g.admin({ t: 'next' });
    const roles = { andra: phone(ids[0], 1), sist: phone(ids[1], each - 1) };
    const everyone = ids.flatMap((id) => Array.from({ length: each }, (_, k) => [id, k]));
    const guess = (id, k, v, lock = true) => { g.as(phone(id, k), { t: 'guess', value: v }); if (lock) g.as(phone(id, k), { t: 'lock' }); };
    while (s.step !== 'end') {
      const last = s.round === s.questions.length - 1;
      const kind = last ? 'sista' : ['händer', 'peka', 'prova', 'blunda', 'peka-lika', 'händer-prick'][s.round];
      const look = (step) => { if (s.round < 2 || step === 'result' || (last && step === 'en-kvar')) snap(g, `flera-${name}-${kind}-${step}`, roles); };
      g.admin({ t: 'next' });
      const point = [1, 4].includes(s.round);
      // Hur långt från svaret var och en gissar. Den som är närmast sitter i ett lag utan poäng (händer), i ett lag med poäng
      // (prova, sista), i två lag med poäng (blunda, med långa namn) eller två i samma lag (händer-prick).
      const off = {
        prova: (i, k) => (i ? 2 + (i % 3) : [1, 0, -1, 1, -1][k]), blunda: (i, k) => (i > 1 ? 3 : [0, -1, 1, 2, -2][k]),
        'händer-prick': (i, k) => (i ? 2 + (i % 2) : [0, 0, 2, 2, -1][k]), sista: (i, k) => (i ? -2 - (i % 3) : [1, -1, 0, 1, -1][k]),
      }[kind] ?? ((i, k) => [-3, 0, -5, 0, -2][k] + (i % 3));
      const answer = Math.round(s.people * 0.4) + 2;
      const value = (i, k) => (point ? ids[(i + k) % 2] : Math.min(s.people, Math.max(0, answer + off(i, k))));
      // Först har den första i laget låst, och två andra drar.
      g.clock.add(6_000);
      guess(ids[0], 0, value(0, 0));
      if (!point) for (const k of [1, 2]) guess(ids[0], k, value(0, k), false);
      look('drar');
      for (const [id, k] of everyone) if (id !== ids[1]) guess(id, k, value(ids.indexOf(id), k));
      g.clock.add(1_000);
      tick(g.room, g.clock.now, g.rng);
      if (s.round === 0) look('ett-lag-kvar');
      for (let k = 0; k < each - 2; k++) guess(ids[1], k, value(1, k));
      look('två-kvar');
      guess(ids[1], each - 2, value(1, each - 2));
      look('en-kvar');
      guess(ids[1], each - 1, value(1, each - 1));
      if (point) g.admin({ t: 'next' });
      if (s.step === 'try') g.admin({ t: 'next' });
      g.admin({ t: 'next' });
      if (point) g.admin({ t: 'who', id: ids[1] }); else { for (let i = 0; i < answer; i++) g.admin({ t: 'count', d: 1 }); g.admin({ t: 'next' }); }
      g.clock.add(6_000);
      look('result');
      g.admin({ t: 'next' });
    }
    g.clock.add(8_000);
    snap(g, `flera-${name}-slut`, roles);
  }
}

// 7. Kludd med två, fyra och sex lag: varje steg, bilderna med de längsta orden, teckningar som fyller hela papperet
// och den längsta kedjan. Med två lag har lagen två mobiler var, så att två bilder är i gång samtidigt i varje lag. Det
// första laget har dessutom en mobil till, som aldrig ritar: den smygtittar, röstar och får egna frågor.
{
  const longest = Object.fromEntries(CATS.map((c) => [c, [...SAKER[c]].sort((a, b) => b.name.length - a.name.length).slice(0, 6).map((x) => x.id)]));
  const said = QUIPS.filter((q) => !q.blot);
  const word = (q) => Math.max(...q.text.split(/[^\p{L}]+/u).map((x) => x.length));
  const [wordy] = [...said].sort((a, b) => word(b) - word(a));
  const [lengthy] = [...said].sort((a, b) => b.text.length - a.text.length);
  // En teckning: ett huvud, en kropp, två hjul och ett streck som går kant till kant.
  const wheel = (x, y, r, k) => Array.from({ length: 42 }, (_, i) => Math.round(i % 2 ? y + (r + k) * Math.sin(i / 6.2) : x + r * Math.cos(i / 6.2)));
  const sketch = (k) => [
    { c: 0, points: wheel(480 + k * 20, 260, 150, k * 8) }, { c: 1, points: wheel(500, 560 + k * 10, 190, k * 12) },
    { c: 2, points: wheel(260, 850, 120, k * 5) }, { c: 3, points: wheel(740 - k * 10, 850, 130, 0) },
    { c: 4, points: [0, 1000, 120, 940, 400, 985, 700, 930, 1000, 990] }, { c: 5, points: [420, 240, 424, 244] },
    { c: 0, points: [330, 20, 640, 40, 690, 130, 280, 120, 330, 20] },
  ];
  for (const [name, teams, drawers, phones] of [['två', 2, 4, 2], ['fyra', 4, 3, 1], ['sex', 6, 4, 1]]) {
    const g = setup(teams, 3);
    if (teams !== 4) longNames(g);
    const ids = g.room.teams.map((t) => t.id);
    const extra = `${ids[0]}${phones + 1}`;
    for (const [id, tok] of [...(phones === 2 ? ids.map((id) => [id, `${id}2`]) : []), [ids[0], extra]]) { addDevice(g.room, `tok-${tok}`, `dev-${tok}`); g.as(tok, { t: 'choose', role: 'team', team: id }); }
    // De som ritar först sitter vid var sin mobil, och resten delar på den som är över.
    for (const id of ids) g.room.people.filter((p) => p.team === id).forEach((p, k) => { p.dev = `dev-${k === 0 ? id : phones === 2 && k === 2 ? `${id}2` : id === ids[0] ? extra : id}`; });
    const all = phones === 2 ? ids.flatMap((id) => [id, `${id}2`]) : ids;
    g.admin({ t: 'setGame', game: 'kludd' });
    g.admin({ t: 'start' });
    const s = g.room.kludd;
    snap(g, `${name}-intro`);
    g.admin({ t: 'drawers', value: drawers });
    g.admin({ t: 'next' });
    // Rundorna har tre, fyra och fem saker. De två första mäts med de korta stegen, den sista i varje steg.
    for (let r = 0; r < 3; r++) {
      const show = (step) => { if (r === 2 || ['answer', 'guess'].includes(step)) snap(g, `${name}-${r + 1}-${step}`); };
      s.papers.forEach((p, i) => { for (const c of Object.keys(p.picture)) { p.picture[c] = longest[c][i % 6]; p.options[c] = [...longest[c]]; } });
      show('card');
      g.admin({ t: 'next' });
      for (let k = 0; k < drawers; k++) {
        show(`väntar${k + 1}`);
        // En kvar i laget som inte har sett bilden: då säger mobilen vems tur det är.
        if (k === drawers - 1) {
          const eyes = s.papers.map((p) => p.eyes);
          s.papers.forEach((p) => { p.eyes = g.room.people.filter((x) => x.team === p.team).slice(1).map((x) => x.id); });
          show('din-tur');
          s.papers.forEach((p, i) => { p.eyes = eyes[i]; });
        }
        // De i sällskapet turas om att rita. Laget som inte har sagt vilka de är öppnar bilden utan namn.
        for (const id of all) { const folk = g.room.people.filter((p) => p.team === id.replace(/2$/, '')); g.as(id, { t: 'open', ...(folk.length ? { person: folk[(k + (id.endsWith('2') ? 2 : 0)) % folk.length].id } : {}) }); }
        g.clock.add(1500);
        if (k < 2) show(`tittar${k + 1}`);
        g.clock.add(3500);
        tick(g.room, g.clock.now, g.rng);
        for (const [i, id] of all.entries()) for (const x of sketch(i + k)) g.as(id, { t: 'stroke', ...x });
        // De som väntar får det längsta uppdraget. Har alla var sin mobil står det något annat där.
        s.tease = [...TEASES].sort((a, b) => b.text.length - a.text.length)[0].id;
        if (k < 2) show(`ritar${k + 1}`);
        s.tease = null;
        if (k < 2) show(`ritar${k + 1}-var-sin`);
        for (const id of all.slice(1)) g.as(id, { t: 'done' });
        if (k === 1) show('en-kvar');
        g.as(all[0], { t: 'done' });
        for (const p of s.papers) if (k === 1 && !p.drawings[1]) p.drawings[1] = { strokes: sketch(1).map((x) => ({ c: x.c, p: x.points })), blot: p.blot, hearts: [] };
        if (s.step === 'blot') {
          // Den plump som har längst namn och den som har längst text, och en till.
          Object.values(s.blots).forEach((b, i) => { b.offer = i % 2 ? ['line', 'nose', 'ghost'] : ['voice', 'ghost', 'line']; });
          show('plump');
          // Mobilerna i det första laget är inte överens, och sedan är de det.
          g.as(ids[0], { t: 'blot', id: s.blots[ids[0]].offer[0] });
          g.as(extra, { t: 'blot', id: s.blots[ids[0]].offer[1] });
          show('plump-oense');
          for (const id of [ids[0], extra, ...(phones === 2 ? [`${ids[0]}2`] : [])]) g.as(id, { t: 'blot', id: s.blots[ids[0]].offer[0] });
          show('plump-vald');
          for (const id of [...ids, ...(phones === 2 ? ids.map((x) => `${x}2`) : [])]) g.as(id, { t: 'blot', id: s.blots[id.replace(/2$/, '')].offer[0] });
          show('plask');
          g.admin({ t: 'next' });
        }
      }
      show('guess');
      // Var och en har svarat på sin fråga, utom en i det första laget. Sedan får alla hjälpa till, och till sist är allt klart.
      s.papers.forEach((p, i) => { for (const [j, c] of Object.keys(p.picture).entries()) { if (i || j) p.answers[c] = longest[c][(i + (j % 2)) % 6]; if (i || j) p.by[c] = p.asks[c]?.person ?? null; } });
      show('guess-svarat');
      s.open = true;
      show('guess-hjälp');
      s.open = false;
      const [first] = Object.keys(s.papers[0].picture);
      s.papers[0].answers[first] = longest[first][0];
      show('guess-klart');
      delete s.papers[0].answers[first];
      g.admin({ t: 'next' });
      for (let i = 0; i < 60 && s.step === 'show'; i++) {
        const last = g.room.kludd.show.paper === 0;
        const v = viewFor(g.room, null, 'stage').kludd.show;
        if (v.kind === 'sheet') {
          g.as(ids.find((id) => id !== v.team), { t: 'heart', i: v.sheets.at(-1).i });
          // Konstkritikern säger det som har längst ord och det som är längst.
          const d = s.papers.find((p) => p.team === v.team && p.drawings.some(Boolean) && p.drawings[v.sheets.at(-1).i]?.quip === v.sheets.at(-1).quip)?.drawings[v.sheets.at(-1).i];
          if (d && d.blot === null) d.quip = (v.frame % 2 ? wordy : lengthy).id;
        }
        g.clock.add(3000);
        if (last && (v.kind !== 'sheet' || v.frame === 1 || v.frame === v.frames - 2)) show(v.kind === 'sheet' ? `bild${v.frame}` : v.kind);
        g.admin({ t: 'next' });
      }
      g.clock.add(3000);
      show('tavla');
      g.admin({ t: 'next' });
    }
    g.clock.add(8000);
    snap(g, `${name}-slut`);
  }
}

// 8. Slutstation. Lägena byggs i slutstation.js.
slutstation({ setup, snap, longNames });

// 9. Låtlinjen. Lägena byggs i latlinjen.js.
latlinjen({ setup, snap, longNames });

const lobby = setup(6, 5);
longNames(lobby);

// Rutan som frågar innan en mobil lämnar sitt lag, över varje spel och med det längsta namnet som finns i lägena.
for (const id of new Set(cases.map((c) => c.stage.game))) {
  const long = (c) => c.phones.lag?.teams.find((t) => t.id === c.phones.lag.me?.team)?.name.length ?? 0;
  const c = cases.filter((x) => x.stage.game === id && x.phones.lag).sort((a, b) => long(b) - long(a))[0];
  cases.push({ ...c, name: `${id}-lämna-laget`, phones: { lag: { ...c.phones.lag, leaving: true } } });
}

// Foajén: två till sex lag, tom och full, med röster, medan röstningen stänger, när lotten avgör och när spelet är valt.
const foajeer = [];
for (let n = 2; n <= 6; n++) {
  const g = setup(n, 5);
  if (n !== 4) longNames(g);
  const online = new Set(Object.keys(g.room.devices));
  const look = (name, who = online, net = {}) => foajeer.push({ name: `foajén-${n}-${name}`, net, now: g.clock.now, stage: viewFor(g.room, null, 'stage', who), phones: { lag: viewFor(g.room, `tok-${g.room.teams[0].id}`, 'player', who), publik: viewFor(g.room, 'tok-aud', 'player', who), ny: { ...viewFor(g.room, 'tok-ny', 'player', who), me: { id: 'ny', role: null, team: null, name: '' } } } });
  look('tom', new Set());
  look('full');
  const games = ['kludd', 'latlinjen', 'syna', 'grottan', 'rummet', 'slutstation'];
  g.room.teams.forEach((t, i) => g.as(t.id, { t: 'vote', game: games[i % 2] }));
  g.as('aud', { t: 'vote', game: games[n % 2 ? 1 : 0] });
  look('röster');
  g.admin({ t: 'setGame', game: 'grottan' });
  look('eget-val'); // någon har valt ett spel för hand efter rösterna
  if (n > 2) look('ta-bort', online, { ask: g.room.teams.at(-1).id });
  g.admin({ t: 'voteClose' });
  g.clock.add(2000);
  look('stänger');
  g.room.vote.votes = { 'dev-rod': 'kludd', 'dev-bla': 'slutstation' };
  g.clock.add(9000);
  tick(g.room, g.clock.now, g.rng);
  g.clock.add(1200);
  look('lotten');
  g.clock.add(6000);
  look('valt');
  // Varje spels affisch och rad stor på väggen.
  if (n === 2 || n === 6) for (const id of games) { g.admin({ t: 'setGame', game: id }); g.admin({ t: 'voteReset' }); look(`spel-${id}`); }
}

// Bredderna som fotona till kvällens program ska få i sina fem suddiga versioner, resa för resa.
const fotosteg = PROGRAM.jul2026.resor.map((r) => r.foto?.steg ?? STEG);
process.stdout.write(JSON.stringify({ lobby: lobby.room, cases, foajeer, fotosteg }));
