// Skriver ut spellägen att prova layouten med, som JSON: varje uppdrag i varje steg med fyra lag,
// och de trängsta fallen med sex lag, långa lagnamn och syn från alla lag som tittar.
// Lägena kommer ur den riktiga spellogiken, så sidorna ritar exakt det servern skulle skicka.

import { addDevice, atEnd, tick, viewFor } from '../../server/room.js';
import { TASKS, taskById, phrase } from '../../games/syna/tasks.js';
import { setup as empty, seeded } from '../../test/helpers.js';
import { platsQuestion, adultLadder, drawable } from '../../games/slutstation/game.js';
import { RESMAL } from '../../games/slutstation/resmal.js';
import { insertAt } from '../../games/latlinjen/game.js';
import { LATAR } from '../../games/latlinjen/latar.js';
import { PROGRAM } from '../../games/slutstation/program.js';
import { CATS, SAKER } from '../../public/kludd-bilder.js';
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
function snap(g, name) {
  const { room, clock } = g;
  if (atEnd(room) && !room.fun) { tick(room, clock.now, g.rng); g.as(room.teams[0].id, { t: 'fun', a: 'yes' }); } // frågan om en gång till
  const online = new Set(Object.keys(room.devices));
  const as = (id) => viewFor(room, `tok-${id}`, 'player', online);
  const phones = { publik: viewFor(room, 'tok-aud', 'player', online), lag: as(room.teams[0].id) };
  // Låtlinjen en i taget: också ett lag som inte står i tur, och ett som står utan pollett.
  if (room.latlinjen?.steal) { phones.rival = as(room.teams[1].id); if (room.teams[2]) phones.pank = as(room.teams[2].id); }
  // Kludd: lagets andra mobil, och en mobil i det andra laget.
  if (room.kludd) { phones.rival = as(room.teams[1].id); if (room.devices[`tok-${room.teams[0].id}2`]) phones.andra = as(`${room.teams[0].id}2`); }
  // Slutstation vid en nödbroms: också ett lag som svarar medan tåget står stilla.
  const answering = room.slutstation?.stop ? room.teams.map((t) => t.id).find((id) => room.slutstation.locked[id]?.done === false) : null;
  if (answering) phones.svarar = as(answering);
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
  g.as(ids[1], { t: 'go' });
  g.clock.add(1100);
  look('countdown');
  g.admin({ t: 'next' });
  if (s.step === 'look') { g.clock.add(2000); look('look'); g.admin({ t: 'next' }); }
  const n = s.bid.value;
  const half = Math.max(1, Math.floor(n * at));
  if (task.mode === 'count') for (let i = 0; i < half; i++) g.as(ids[0], { t: 'count', d: 1 });
  if (task.mode === 'memory') for (let i = 0; i < Math.min(half, 11); i++) g.as(ids[0], { t: 'check', i });
  if (task.mode === 'words') {
    // Det längsta ordet står framme i mobilen.
    const text = (w) => (Array.isArray(w) ? w[1] : w);
    for (let i = 0; i < half; i++) g.as(ids[1], { t: i % 4 === 3 && s.skips ? 'skip' : 'correct', w: s.w });
    s.words[s.w] = [...task.words].sort((a, b) => text(b).length - text(a).length)[0];
  }
  g.clock.add(3000);
  look('play');
  g.admin({ t: 'verdict', made });
  g.clock.add(1500);
  look('verdict');
}

// Varje nummer med fyra lag: på bordet, i auktionen, på scenen och efter domen.
for (const task of TASKS) {
  const g = setup(4, 11);
  g.admin({ t: 'start' });
  nummer(g, task.id, (step) => { if (['lot', 'auction-hog', 'ready', 'play', 'verdict'].includes(step)) snap(g, `${task.id}-${step}`); });
}
// Alla steg med två lag, med sex lag och långa namn, och ett av de yngstas nummer.
for (const [name, teams, id, opt] of [['två', 2, 'grodhopp', { value: 14, made: true }], ['två-såld', 2, 'operan', { value: 24, made: true, called: false }], ['sex', 6, 'tungan', {}], ['sex-kims', 6, 'kims', { made: true }], ['fyra', 4, 'charader', { value: 9, made: true }]]) {
  const g = setup(teams, 5);
  if (teams === 6) longNames(g);
  g.room.records['syna:grodhopp'] = { value: 13, team: 'Kusinerna Berg', date: '2026-12-24' };
  g.admin({ t: 'start' });
  nummer(g, id, (step) => snap(g, `${name}-${step}`), opt);
}
// De yngstas nummer, det sista numret som ger mest, och slutet: en segrare med långt namn, och delad seger.
for (const teams of [2, 6]) {
  const g = setup(teams, 5);
  if (teams === 6) longNames(g);
  g.admin({ t: 'start' });
  const s = g.room.syna;
  g.admin({ t: 'next' });
  s.lot = 0; g.room.syna.step = 'verdict'; Object.assign(s, { bid: { team: s.chooser, value: 6, at: 0 }, points: {}, made: false, task: 'kims' });
  g.admin({ t: 'next' });
  nummer(g, 'skattjakten', (step) => { if (['choose', 'lot', 'ready'].includes(step)) snap(g, `yngsta-${teams}-${step}`); }, { made: true });
  s.lot = s.lots - 2;
  g.admin({ t: 'next' });
  nummer(g, 'stenansiktet', (step) => { if (['choose', 'auction', 'verdict'].includes(step)) snap(g, `sista-${teams}-${step}`); }, { value: 35, made: true });
  const ids = g.room.teams.map((t) => t.id);
  const top = 21;
  if (teams === 2) g.admin({ t: 'renameTeam', team: ids[0], name: LONG[0] });
  ids.forEach((id, i) => { s.scores[id] = [top, teams === 2 ? 17 : top, 14, 9, 5, 2][i]; });
  s.points = {};
  g.admin({ t: 'next' });
  g.clock.add(9000);
  snap(g, `slut-${teams}`);
}

// 5. Grottan med sex lag, långa namn och den längsta stigen: alla skatter och fem faror, en av varje.
{
  const g = setup(6, 2);
  longNames(g);
  g.admin({ t: 'setGame', game: 'grottan' });
  g.admin({ t: 'start' });
  snap(g, 'intro');
  g.admin({ t: 'next' });
  const s = g.room.grottan;
  const cards = [17, 15, 14, 13, 11, 11, 9, 7, 7, 5, 5, 4, 3, 2, 1].map((value) => ({ kind: 'skatt', value }));
  ['ras', 'orm', 'spindel', 'eld', 'vatten'].forEach((hazard, i) => cards.splice(2 + i * 3, 0, { kind: 'fara', hazard }));
  s.path = []; s.deck = [...cards, { kind: 'fara', hazard: 'vatten' }];
  for (const id of s.inside) s.pack[id] = 0;
  s.step = 'turn';
  g.admin({ t: 'next' });
  snap(g, 'choose-första');
  // En guldstaty som ligger kvar på stigen, och ett lag som smiter ensamt med den: den längsta raden.
  s.deck.splice(0, 0, { kind: 'staty', value: 10 });
  for (const id of [...s.inside]) g.as(id, { t: 'stay' });
  g.admin({ t: 'next' });
  snap(g, 'choose-staty');
  g.as(s.inside[1], { t: 'home' });
  for (const id of [...s.inside]) if (s.step === 'choose' && !s.choices[id]) g.as(id, { t: 'stay' });
  snap(g, 'turn-staty');
  g.admin({ t: 'next' });
  while (s.step === 'choose' || s.step === 'turn') {
    if (s.step === 'turn') { if (s.path.length === 10) snap(g, 'turn'); g.admin({ t: 'next' }); continue; }
    if (s.path.length === 19) snap(g, 'choose-lång');
    for (const id of [...s.inside]) if (s.step === 'choose') g.as(id, { t: 'stay' });
  }
  snap(g, 'bust');
  g.admin({ t: 'next' });
  snap(g, 'camp');
  s.expedition = 3; s.tent = Object.fromEntries(g.room.teams.map((t, i) => [t.id, [120, 120, 87, 45, 3, 0][i]]));
  s.step = 'turn'; s.inside = [];
  g.admin({ t: 'next' });
  snap(g, 'end');
}

// 6. Rummet svarar: varje steg och varje sätt att svara, med två lag, och med sex lag med långa namn och fullt hus.
// Frågorna är de längsta som finns av varje sort, och i sista omgången de med längst uppmaning efteråt.
{
  const { QUESTIONS } = await import('../../games/rummet/questions.js');
  const longest = (kind, field) => QUESTIONS.filter((q) => q.kind === kind).sort((a, b) => b[field].length - a[field].length)[0].id;
  for (const [name, teams, people] of [['två', 2, 14], ['fyra', 4, 9], ['sex', 6, 24]]) {
    const g = setup(teams, 2);
    if (teams === 6) longNames(g);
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
      if (s.step === 'try') { g.clock.add(3000); show('try'); g.admin({ t: 'next' }); }
      g.clock.add(1100);
      show('countdown');
      g.admin({ t: 'next' });
      if (point) { show('who'); g.admin({ t: 'who', id: s.round === 4 ? 'lika' : ids[1] }); } else {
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

// 7. Kludd med två, fyra och sex lag: varje steg, bilderna med de längsta orden, teckningar som fyller hela papperet
// och den längsta kedjan. Med två lag har lagen två mobiler var, så att två bilder är i gång samtidigt i varje lag.
{
  const longest = Object.fromEntries(CATS.map((c) => [c, [...SAKER[c]].sort((a, b) => b.name.length - a.name.length).slice(0, 6).map((x) => x.id)]));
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
    if (teams === 6) longNames(g);
    const ids = g.room.teams.map((t) => t.id);
    if (phones === 2) for (const id of ids) { addDevice(g.room, `tok-${id}2`, `dev-${id}2`); g.as(`${id}2`, { t: 'choose', role: 'team', team: id }); }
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
        // De i sällskapet turas om att rita. Laget som inte har sagt vilka de är öppnar bilden utan namn.
        for (const id of all) { const folk = g.room.people.filter((p) => p.team === id.replace(/2$/, '')); g.as(id, { t: 'open', ...(folk.length ? { person: folk[(k + (id.endsWith('2') ? 2 : 0)) % folk.length].id } : {}) }); }
        g.clock.add(1500);
        if (k < 2) show(`tittar${k + 1}`);
        g.clock.add(3500);
        tick(g.room, g.clock.now, g.rng);
        for (const [i, id] of all.entries()) for (const x of sketch(i + k)) g.as(id, { t: 'stroke', ...x });
        if (k < 2) show(`ritar${k + 1}`);
        for (const id of all.slice(1)) g.as(id, { t: 'done' });
        if (k === 1) show('en-kvar');
        g.as(all[0], { t: 'done' });
        for (const p of s.papers) if (k === 1 && !p.drawings[1]) p.drawings[1] = { strokes: sketch(1).map((x) => ({ c: x.c, p: x.points })), blot: p.blot, hearts: [] };
        if (s.step === 'blot') {
          // Den plump som har längst namn och den som har längst text, och en till.
          Object.values(s.blots).forEach((b, i) => { b.offer = i % 2 ? ['line', 'nose', 'ghost'] : ['voice', 'ghost', 'line']; });
          show('plump');
          g.as(ids[0], { t: 'blot', id: s.blots[ids[0]].offer[0] });
          show('plump-vald');
          for (const id of ids) g.as(id, { t: 'blot', id: s.blots[id].offer[0] });
          show('plask');
          g.admin({ t: 'next' });
        }
      }
      show('guess');
      s.papers.forEach((p, i) => { for (const [j, c] of Object.keys(p.picture).entries()) if (i || j) p.answers[c] = longest[c][(i + (j % 2)) % 6]; });
      show('guess-svarat');
      g.admin({ t: 'next' });
      for (let i = 0; i < 60 && s.step === 'show'; i++) {
        const last = g.room.kludd.show.paper === 0;
        const v = viewFor(g.room, null, 'stage').kludd.show;
        if (v.kind === 'sheet') g.as(ids.find((id) => id !== v.team), { t: 'heart', i: v.sheets.at(-1).i });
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

// 8. Slutstation med sex lag och långa namn: en barnresa och en vuxenresa i varje steg. Tre lag drar i
// nödbromsen vid samma station (flest flaggor och flest namn i raden på en gång), de andra tre svarar i
// sista chansen, och sedan framme med gissningar långt bort och slutet.
{
  const g = setup(6, 4);
  longNames(g);
  g.admin({ t: 'setGame', game: 'slutstation' });
  // En högtalare med långt namn, så att den tredje frågan blir en riktig låt.
  g.room.speakers = [{ id: 'media_player.vardagsrummet', name: 'Vardagsrummets stora högtalare' }];
  g.admin({ t: 'setHogtalare', id: 'media_player.vardagsrummet' });
  // Hemresan med det längsta namnet och de längsta ledtrådarna som går att skriva in.
  g.admin({ t: 'hemresaAdd', name: 'Farmor och farfars sommarstuga', lat: 59.75, lon: 13.2, clues: ['Här firade vi midsommar varje år när pappa och farbror Anders var små.', 'Kort ledtråd.'] });
  g.admin({ t: 'start' });
  snap(g, 'intro');
  const s = g.room.slutstation;
  const ids = g.room.teams.map((t) => t.id);
  g.admin({ t: 'next' });
  // De längsta ledtrådarna som en lottad vuxenresa kan få, station för station, räknat i tecken. Med
  // dem prövas storbilden och mobilerna med det värsta fallet och inte bara med det som slumpen gav här.
  const longest = [0, 1, 2, 3].map((i) => {
    let best = '';
    for (const d of drawable(RESMAL)) {
      for (let k = 0; k < 30; k++) {
        const t = adultLadder(d, Date.UTC(2026, k % 12, 15, 9 + (k % 3) * 5), seeded(k + 1)).clues[i].text;
        if (t.length > best.length) best = t;
      }
    }
    return best;
  });
  for (let k = 0; k < 2; k++) {
    const kind = s.trip.kind;
    if (kind === 'vuxen') s.trip.clues.slice(0, 4).forEach((c, i) => { c.text = longest[i]; });
    const pickOf = (i) => (kind === 'barn' ? s.trip.tickets[i % 6] : ['rom', 'sankt-petersburg', 'buenos-aires', 'los-angeles', 'vatikanstaten', 'kopenhamn'][i]);
    snap(g, `${kind}-station1`);
    // Hälften av lagen drar i nödbromsen vid första stationen: först blinkar storbilden, sedan står
    // tåget stilla medan de svarar. Ett lag har valt orten med det längsta namnet.
    ids.slice(1, 4).forEach((id) => g.as(id, { t: 'brake' }));
    g.clock.add(1000); // skakningen är över, blinken syns
    snap(g, `${kind}-broms`);
    g.clock.add(3300);
    g.as(ids[1], { t: 'pick', id: pickOf(1) });
    snap(g, `${kind}-stopp`);
    ids.slice(1, 4).forEach((id, i) => { g.as(id, { t: 'pick', id: pickOf(i + 1) }); g.as(id, { t: 'klar' }); });
    g.clock.add(3000);
    g.admin({ t: 'next' }); // tåget rullar vidare
    snap(g, `${kind}-vidare`);
    g.admin({ t: 'next' });
    g.admin({ t: 'next' });
    snap(g, `${kind}-station3`);
    g.admin({ t: 'next' });
    snap(g, `${kind}-station4`);
    g.admin({ t: 'next' });
    snap(g, `${kind}-station5`);
    // Sista chansen: de tre lag som aldrig bromsade svarar samtidigt.
    g.admin({ t: 'next' });
    g.clock.add(4000);
    // I barnresan är alla biljetter utom den rätta strukna vid det här laget.
    [0, 4, 5].forEach((i) => g.as(ids[i], { t: 'pick', id: kind === 'barn' ? s.trip.id : pickOf(i) }));
    snap(g, `${kind}-sista`);
    g.admin({ t: 'next' });
    snap(g, `${kind}-framme`);
    // Lagens svar visas ett i taget. Här har de flesta kommit fram, och konfettin har landat.
    g.clock.add(15_000);
    snap(g, `${kind}-framme-svar`);
    g.admin({ t: 'next' });
    // Frågan på plats: hälften av lagen har svarat, sedan svaren. Nålarna står inom kartan som mobilen
    // visar, kring det rätta svaret: en mobil kan inte sätta en nål utanför sin egen karta.
    ids.slice(0, 3).forEach((id, i) => g.as(id, s.q.input === 'year' ? { t: 'svar', year: 1900 + i * 37 } : { t: 'svar', lat: s.q.answer.lat + (i - 1) * 3, lon: s.q.answer.lon + (i - 1) * 4 }));
    g.as(ids[0], { t: 'klar' });
    snap(g, `plats-${s.q.kind}`);
    g.admin({ t: 'next' });
    snap(g, `platssvar-${s.q.kind}`);
    g.admin({ t: 'next' });
  }
  // Den tredje sortens fråga: en riktig låt, i båda formerna (årtal och karta), och sedan melodin som
  // tar över när låten inte hörs. Frågan byggs om här för att få med båda formerna.
  while (s.step === 'ride') g.admin({ t: 'next' });
  g.admin({ t: 'next' });
  const answerAll = () => ids.slice(0, 4).forEach((id, i) => g.as(id, s.q.input === 'year' ? { t: 'svar', year: 1950 + i * 11 } : { t: 'svar', lat: s.q.answer.lat + (i - 1.5) * 4, lon: s.q.answer.lon + (i - 1.5) * 7 }));
  for (const input of ['year', 'map']) {
    let tries = 0;
    while (s.q.input !== input && tries++ < 50) s.q = platsQuestion(s, Math.random);
    s.answers = {};
    s.done = {};
    answerAll();
    snap(g, `plats-${s.q.kind}-${input}`);
    g.admin({ t: 'next' });
    snap(g, `platssvar-${s.q.kind}-${input}`);
    s.step = 'plats';
  }
  g.admin({ t: 'ljud', ok: false });
  answerAll();
  snap(g, `plats-${s.q.kind}`);
  g.admin({ t: 'next' });
  snap(g, `platssvar-${s.q.kind}`);
  s.journey = s.journeys - 1;
  s.step = 'arrive';
  s.scores = Object.fromEntries(ids.map((id, i) => [id, [48, 48, 30, 12, 2, 0][i]]));
  while (s.step !== 'end') g.admin({ t: 'next' }); // förbi frågan på plats
  snap(g, 'end');
  // Hemresan: nålar från hälften av lagen, sista ledtråden, och framme.
  g.admin({ t: 'next' });
  ids.slice(0, 3).forEach((id, i) => g.as(id, { t: 'hemsvar', lat: 59 + i * 0.4, lon: 13 + i * 0.6 }));
  while (s.station < s.hemClues.length - 1) g.admin({ t: 'next' });
  snap(g, 'hem');
  g.admin({ t: 'next' });
  snap(g, 'hemma');
}

// 8b. Slutstation med kvällens program: alla fyra resorna. Vuxenresornas skrivna ledtrådar är kvällens
// längsta texter, och ritas vid varje station både medan tåget rullar och under en nödbroms, där skylten
// överst är som högst. Vid ankomsten förklaras ledtrådarna en i taget före svaren. Sex lag med långa
// namn, som har svarat vid olika stationer.
{
  const g = setup(6, 4);
  longNames(g);
  g.admin({ t: 'setGame', game: 'slutstation' });
  g.admin({ t: 'setProgram', id: 'jul2026' });
  // Värden har lagt upp foton till den andra och den tredje resan, en vuxenresa och en barnresa. Då står
  // fotot bredvid ledtråden och fyller ankomsten. De två andra resorna ritas utan foto.
  // Upphovsmannen är så lång som servern tar emot, 80 tecken: raden under fotot ska rymmas ändå.
  for (const n of [2, 3]) g.admin({ t: 'foto', key: `jul2026-${n}`, by: 'Matti&Keti; Lorenz.King at Giessen.university.de och Karl-Johan Andersson-Lindqvist', licens: 'CC BY-SA 4.0' });
  g.admin({ t: 'start' });
  const s = g.room.slutstation;
  const ids = g.room.teams.map((t) => t.id);
  for (let n = 0; n < 4; n++) {
    while (!(s.step === 'ride' && s.journey === n)) g.admin({ t: 'next' });
    const kind = s.trip.kind;
    const label = `program-resa${n + 1}`;
    const wrong = kind === 'barn' ? s.trip.tickets.find((x) => x !== s.trip.id) : 'sankt-petersburg';
    for (let st = 0; st < (kind === 'barn' ? 2 : 5); st++) {
      // Sex sekunder in på stationen: de första trådarna har kommit, den sista är på väg.
      g.clock.add(6000);
      snap(g, `${label}-station${st + 1}`);
      g.as(ids[st], { t: 'brake' });
      g.clock.add(4300);
      if (kind === 'vuxen') snap(g, `${label}-stopp${st + 1}`);
      g.as(ids[st], { t: 'pick', id: st === 1 ? wrong : s.trip.id });
      g.as(ids[st], { t: 'klar' });
      g.clock.add(3000);
      g.admin({ t: 'next' }); // tåget rullar vidare
      g.admin({ t: 'next' }); // nästa station
    }
    while (s.step === 'ride') g.admin({ t: 'next' });
    // Första förklaringen står på storbilden.
    g.clock.add(6400);
    snap(g, `${label}-framme-forklaring`);
    // Alla förklaringar är lästa och svaren visas.
    g.clock.add(kind === 'barn' ? 12_000 : 26_000);
    snap(g, `${label}-framme-svar`);
    if (n < 2) {
      // Samma ankomst med det längsta namnet i banken, som ska rymmas bredvid kartan. Namnen har också
      // de bredaste bokstäverna, M och W, som ska rymmas i tavlans rutor.
      const long = JSON.parse(JSON.stringify(cases.at(-1)));
      long.name = `slutstation-${label}-framme-langst`;
      for (const v of [long.stage, long.admin, ...Object.values(long.phones)]) v.slutstation.arrived.name = kind === 'barn' ? 'Wallabyland' : 'Köpenhamn Mw';
      cases.push(long);
    }
    // Resans tre frågor på plats: bilden, talet och kartan. Först medan lagen svarar (två är klara,
    // tre har valt, bland dem laget vars mobil ritas, och ett har inte svarat), sedan med svaren.
    g.admin({ t: 'next' });
    for (let k = 0; k < 3; k++) {
      const q = s.q;
      const target = Array.isArray(q.answer?.n) ? q.answer.n[0] : q.answer?.n; // svaret kan vara ett spann
      ids.slice(0, 5).forEach((id, i) => {
        if (q.input === 'pick') g.as(id, { t: 'svar', pick: i < 3 ? q.answer.i : (q.answer.i + i) % 4 });
        else if (q.input === 'number') g.as(id, { t: 'svar', n: Math.round(Math.min(q.max, Math.max(q.min, target + (i - 2) * 7))) });
        else g.as(id, { t: 'svar', lat: q.answer.lat + (i - 2) * 3, lon: q.answer.lon + (i - 1) * 4 });
        if (i === 1 || i === 2) g.as(id, { t: 'klar' });
      });
      g.clock.add(5000);
      snap(g, `${label}-plats${k + 1}`);
      g.admin({ t: 'next' });
      g.clock.add(7000);
      snap(g, `${label}-platssvar${k + 1}`);
      g.admin({ t: 'next' });
    }
  }
}

// 9. Låtlinjen med sex lag och långa namn: linjer med nio låtar (en från målet), den längsta titeln
// som text, ett svar där varje sorts utfall finns med och alla når målet, och slutet med utmärkelser.
{
  const g = setup(6, 6);
  longNames(g);
  g.admin({ t: 'setGame', game: 'latlinjen' });
  g.admin({ t: 'setMal', n: 10 });
  g.room.speakers = [{ id: 'media_player.vardagsrummet', name: 'Vardagsrummets stora högtalare' }];
  g.admin({ t: 'setHogtalare', id: 'media_player.vardagsrummet' });
  g.admin({ t: 'start' });
  snap(g, 'intro');
  const s = g.room.latlinjen;
  const ids = g.room.teams.map((t) => t.id);
  const idx = (title) => LATAR.findIndex((x) => x.title === title);
  const nine = ['Tutti Frutti', 'Respect', 'Waterloo', 'Sommartider', 'Joyride', 'Wannabe', 'Umbrella', 'Wake Me Up', 'Flowers'].map(idx);
  for (const id of ids) { s.lines[id] = [...nine]; s.tokens[id] = 5; }
  s.deck.unshift(idx('I Wanna Dance with Somebody (Who Loves Me)'));
  g.admin({ t: 'next' });
  ids.slice(0, 3).forEach((id) => { g.as(id, { t: 'place', slot: 4 }); g.as(id, { t: 'lock' }); });
  g.as(ids[3], { t: 'artist', name: s.options[0] });
  snap(g, 'listen');
  g.admin({ t: 'ljud', ok: false });
  snap(g, 'listen-text');
  // Rätt, fel längst bort, köpt, ingen plats, rätt och fel.
  g.as(ids[3], { t: 'place', slot: 0 }); g.as(ids[3], { t: 'lock' });
  g.as(ids[4], { t: 'buy', on: true }); g.as(ids[4], { t: 'lock' });
  g.admin({ t: 'next' });
  snap(g, 'reveal');
  for (const id of ids) s.lines[id] = [...nine, idx('Dancing Queen')].sort((a, b) => LATAR[a].year - LATAR[b].year);
  s.lines[ids[5]] = s.lines[ids[5]].slice(0, 3);
  g.admin({ t: 'next' });
  s.step = 'end'; s.song = null; s.result = null;
  snap(g, 'end');
}
// 10. Låtlinjen med fyra lag, bara barn, utan högtalare: låten står som text från början.
{
  const g = setup(4, 7);
  g.admin({ t: 'setGame', game: 'latlinjen' });
  g.admin({ t: 'setLage', lage: 'barn' });
  g.admin({ t: 'start' });
  g.admin({ t: 'next' });
  snap(g, 'barn-listen');
  for (const t of g.room.teams) { g.as(t.id, { t: 'place', slot: 1 }); g.as(t.id, { t: 'lock' }); }
  snap(g, 'barn-reveal');
}

// 12. Låtlinjen med familjens foton: sex lag med långa namn, nio foton i linjen, den längsta platsen,
// ett stående foto (filnamn med "hog") och ett liggande, alla samtidigt och en i taget.
{
  const PLATSER = ['Mormor och morfars sommarstuga', 'Arnö', 'Åmål', 'Rovinj', 'Göteborg'];
  const foton = Array.from({ length: 24 }, (_, k) => ({ f: `${k % 2 ? 'hog' : 'bred'}foto${String(k).padStart(3, '0')}`, y: 2016 + (k % 11), plats: PLATSER[k % PLATSER.length] }));
  for (const steal of [false, true]) {
    const g = setup(6, 6);
    longNames(g);
    g.admin({ t: 'setGame', game: 'latlinjen' });
    g.room.fotokort = foton;
    g.admin({ t: 'setKort', kort: 'foton' });
    g.admin({ t: 'setMal', n: 10 });
    g.admin({ t: 'setSteal', on: steal });
    g.admin({ t: 'start' });
    const name = steal ? 'foto-tur' : 'foto';
    snap(g, `${name}-intro`);
    const s = g.room.latlinjen;
    const ids = g.room.teams.map((t) => t.id);
    s.offset = 0;
    const nine = s.cards.map((c, i) => i).filter((i) => s.cards[i].year !== 2021).slice(0, 9).sort((a, b) => s.cards[a].year - s.cards[b].year);
    for (const id of ids) { s.lines[id] = [...nine]; s.tokens[id] = 2; }
    s.deck.unshift(s.cards.findIndex((c) => c.year === 2021)); // 2021 hör hemma mitt i linjen
    g.admin({ t: 'next' });
    if (!steal) {
      ids.slice(0, 3).forEach((id) => { g.as(id, { t: 'place', slot: 4 }); g.as(id, { t: 'lock' }); });
      g.as(ids[3], { t: 'artist', name: s.options[0] });
      snap(g, `${name}-listen`);
      g.admin({ t: 'next' });
      snap(g, `${name}-reveal`);
    } else {
      g.as(ids[0], { t: 'artist', name: s.options[0] });
      g.as(ids[0], { t: 'place', slot: 2 });
      snap(g, `${name}-listen`);
      g.as(ids[0], { t: 'lock' });
      g.as(ids[1], { t: 'steal', slot: 5 });
      snap(g, `${name}-steal`);
      g.admin({ t: 'next' });
      snap(g, `${name}-reveal`);
    }
  }
}

// 11. Låtlinjen en i taget, med stöld. Sex lag med långa namn och nio låtar i linjen hos laget i tur:
// laget lägger, köper, blir utmanat av alla som kan, får rätt, blir bestulet och ingen får låten.
{
  const idx = (title) => LATAR.findIndex((x) => x.title === title);
  const nine = ['Tutti Frutti', 'Respect', 'Waterloo', 'Sommartider', 'Joyride', 'Wannabe', 'Umbrella', 'Wake Me Up', 'Flowers'].map(idx);
  const begin = (teams, long, lines, next) => {
    const g = setup(teams, 6);
    if (long) longNames(g);
    g.admin({ t: 'setGame', game: 'latlinjen' });
    g.admin({ t: 'setMal', n: 10 });
    g.admin({ t: 'setSteal', on: true });
    g.room.speakers = [{ id: 'media_player.vardagsrummet', name: 'Vardagsrummets stora högtalare' }];
    g.admin({ t: 'setHogtalare', id: 'media_player.vardagsrummet' });
    g.admin({ t: 'start' });
    const s = g.room.latlinjen;
    s.offset = 0;
    const ids = g.room.teams.map((t) => t.id);
    ids.forEach((id, k) => { s.lines[id] = [...lines(k)]; s.tokens[id] = k === 2 ? 0 : k === 0 ? 5 : 2; });
    s.deck.unshift(idx(next));
    return { g, s, ids };
  };
  {
    const { g, s, ids } = begin(6, true, (k) => (k === 3 ? nine.slice(0, 5) : nine), 'I Wanna Dance with Somebody (Who Loves Me)');
    snap(g, 'tur-intro');
    g.admin({ t: 'next' });
    snap(g, 'tur-listen-tom');
    g.as(ids[0], { t: 'artist', name: s.options[0] });
    g.as(ids[2], { t: 'artist', name: s.options[1] });
    g.as(ids[0], { t: 'buy', on: true });
    snap(g, 'tur-listen-kop');
    g.as(ids[0], { t: 'place', slot: 9 }); // sist: fel, 1987 hör hemma mellan 1982 och 1991
    snap(g, 'tur-listen');
    g.as(ids[0], { t: 'lock' });
    snap(g, 'tur-steal-tom');
    g.clock.add(3000);
    g.as(ids[1], { t: 'steal', slot: 0 });
    g.clock.add(1500);
    g.as(ids[3], { t: 'steal', slot: 4 }); // rätt plats
    g.as(ids[4], { t: 'pass' });
    snap(g, 'tur-steal');
    g.as(ids[5], { t: 'steal', slot: 5 });
    snap(g, 'tur-reveal-stold');
    s.over = true;
    g.admin({ t: 'next' });
    snap(g, 'tur-end');
  }
  {
    // Laget i tur har rätt och når målet. Två utmanare förlorar sina polletter.
    const { g, ids } = begin(6, true, () => nine, 'Dancing Queen');
    g.admin({ t: 'next' });
    g.as(ids[0], { t: 'place', slot: 3 });
    g.as(ids[0], { t: 'lock' });
    g.as(ids[1], { t: 'steal', slot: 2 });
    g.as(ids[3], { t: 'steal', slot: 4 });
    for (const id of [ids[4], ids[5]]) g.as(id, { t: 'pass' });
    snap(g, 'tur-reveal-ratt');
  }
  {
    // Fyra lag med korta linjer, som i början av en kväll. Ingen får låten.
    const { g, ids } = begin(4, false, (k) => nine.slice(2, 4 + (k % 2)), 'Dancing Queen');
    g.admin({ t: 'next' });
    snap(g, 'tur4-listen-tom');
    g.as(ids[0], { t: 'place', slot: 0 });
    snap(g, 'tur4-listen');
    // Låten hörs inte: titel och artist står på skärmen resten av låten.
    g.admin({ t: 'ljud', ok: false });
    snap(g, 'tur4-listen-text');
    g.as(ids[0], { t: 'lock' });
    g.as(ids[1], { t: 'steal', slot: 2 });
    snap(g, 'tur4-steal');
    g.as(ids[3], { t: 'pass' });
    snap(g, 'tur4-reveal-ingen');
    g.admin({ t: 'next' });
    snap(g, 'tur4-nasta');
  }
}

// 12. Två lag, som är det vanligaste: egna startlåtar, sista chansen, lika och en vinst efter förlängning.
for (const long of [false, true]) {
  const g = setup(2, 6);
  if (long) longNames(g);
  const name = long ? 'tva-langa' : 'tva';
  g.admin({ t: 'setGame', game: 'latlinjen' });
  g.admin({ t: 'setMal', n: 10 });
  g.admin({ t: 'setSteal', on: true });
  g.admin({ t: 'setTempo', tempo: 'hets' }); // klockan också vid valet: mest på skärmen
  g.admin({ t: 'start' });
  const s = g.room.latlinjen;
  s.offset = 0;
  const [a, b] = g.room.teams.map((t) => t.id);
  const turn = (right) => {
    const last = insertAt(s.lines[s.spot], s.song);
    g.as(s.spot, { t: 'place', slot: right ? last : 0 });
    g.as(s.spot, { t: 'lock' });
    if (s.step === 'steal') g.as(s.spot === a ? b : a, { t: 'pass' });
  };
  snap(g, `${name}-intro`);
  // Fortsätt eller lås, och ett fel som kostar allt olåst.
  s.lines[a] = [...LATAR.keys()].sort((x, y) => LATAR[x].year - LATAR[y].year).slice(0, 5);
  s.deck = s.deck.filter((i) => LATAR[i].year > 1990 && !s.lines[a].includes(i));
  g.admin({ t: 'next' });
  turn(true);
  snap(g, `${name}-val`);
  g.admin({ t: 'more' });
  turn(true);
  g.admin({ t: 'more' });
  snap(g, `${name}-olast`);
  turn(false);
  snap(g, `${name}-forlorat`);
  g.admin({ t: 'next' });
  turn(false);
  const years = [...LATAR.keys()].sort((x, y) => LATAR[x].year - LATAR[y].year);
  s.lines[a] = years.slice(0, 9);
  s.lines[b] = years.slice(0, 9);
  s.deck = s.deck.filter((i) => LATAR[i].year > 1990 && !s.lines[a].includes(i));
  g.admin({ t: 'next' });
  turn(true);
  snap(g, `${name}-sista`);
  g.admin({ t: 'next' });
  snap(g, `${name}-sista-tur`);
  turn(true);
  snap(g, `${name}-lika`);
  for (let k = 0; k < 4; k++) { g.admin({ t: 'next' }); turn(true); }
  g.admin({ t: 'next' });
  snap(g, `${name}-lang-linje`);
  turn(true);
  g.admin({ t: 'next' });
  turn(false);
  snap(g, `${name}-vinst`);
}

const lobby = setup(6, 5);
longNames(lobby);

// Foajén: två till sex lag, tom och full, med röster, medan röstningen stänger, när lotten avgör och när spelet är valt.
const foajeer = [];
for (let n = 2; n <= 6; n++) {
  const g = setup(n, 5);
  if (n > 2) longNames(g);
  const online = new Set(Object.keys(g.room.devices));
  const look = (name, who = online) => foajeer.push({ name: `foajén-${n}-${name}`, now: g.clock.now, stage: viewFor(g.room, null, 'stage', who), phones: { lag: viewFor(g.room, `tok-${g.room.teams[0].id}`, 'player', who), publik: viewFor(g.room, 'tok-aud', 'player', who), ny: { ...viewFor(g.room, 'tok-ny', 'player', who), me: { id: 'ny', role: null, team: null, name: '' } } } });
  look('tom', new Set());
  look('full');
  const games = ['kludd', 'latlinjen', 'syna', 'grottan', 'rummet', 'slutstation'];
  g.room.teams.forEach((t, i) => g.as(t.id, { t: 'vote', game: games[i % 2] }));
  g.as('aud', { t: 'vote', game: games[n % 2 ? 1 : 0] });
  look('röster');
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
