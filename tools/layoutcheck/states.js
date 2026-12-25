// Skriver ut spellägen att prova layouten med, som JSON: varje uppdrag i varje steg med fyra lag,
// och de trängsta fallen med sex lag, långa lagnamn och syn från alla lag som tittar.
// Lägena kommer ur den riktiga spellogiken, så sidorna ritar exakt det servern skulle skicka.

import { viewFor } from '../../server/room.js';
import { beginRound } from '../../games/syna/game.js';
import { TASKS, taskById } from '../../games/syna/tasks.js';
import { setup, playRound, seeded } from '../../test/helpers.js';
import { platsQuestion, adultLadder, drawable } from '../../games/slutstation/game.js';
import { RESMAL } from '../../games/slutstation/resmal.js';
import { insertAt } from '../../games/latlinjen/game.js';
import { LATAR } from '../../games/latlinjen/latar.js';
import { PROGRAM } from '../../games/slutstation/program.js';
import { STEG } from '../../public/foto.js';

const LONG = ['Mormors gänget', 'Kusinerna Berg', 'Farfars pojkar', 'Tomtenissarna', 'Glöggmästarna', 'Pepparkakorna'];
const cases = [];

function snap(g, name) {
  const { room, clock } = g;
  if (room.game !== 'syna') {
    // De andra spelen: storbild, värd, ett lag och publiken.
    const phones = { publik: viewFor(room, 'tok-aud', 'player'), lag: viewFor(room, `tok-${room.teams[0].id}`, 'player') };
    // Låtlinjen en i taget: också ett lag som inte står i tur, och ett som står utan pollett.
    if (room.latlinjen?.steal) { phones.rival = viewFor(room, `tok-${room.teams[1].id}`, 'player'); if (room.teams[2]) phones.pank = viewFor(room, `tok-${room.teams[2].id}`, 'player'); }
    // Slutstation vid en nödbroms: också ett lag som svarar medan tåget står stilla.
    const answering = room.slutstation?.stop ? room.teams.map((t) => t.id).find((id) => room.slutstation.locked[id]?.done === false) : null;
    if (answering) phones.svarar = viewFor(room, `tok-${answering}`, 'player');
    cases.push({ name: `${room.game}-${name}`, now: clock.now, stage: viewFor(room, null, 'stage'), phones, admin: viewFor(room, null, 'admin') });
    return;
  }
  const s = room.syna;
  const duel = s ? s.practice?.duel ?? s.schedule[s.round] : [];
  const watcher = room.teams.map((t) => t.id).find((id) => !duel.includes(id));
  const phones = { publik: viewFor(room, 'tok-aud', 'player'), kontrollant: viewFor(room, 'tok-judge', 'player') };
  if (duel[0]) phones.tavlar = viewFor(room, `tok-${duel[0]}`, 'player');
  if (watcher) phones.tittar = viewFor(room, `tok-${watcher}`, 'player');
  cases.push({ name, now: clock.now, stage: viewFor(room, null, 'stage'), phones, admin: viewFor(room, null, 'admin') });
}

// Bud och resultat som ger de bredaste siffrorna. Lag a klarar sitt bud, lag b missar.
function wide(g, r) {
  const s = g.room.syna;
  const task = taskById(s.tasks[r]);
  const [a, b] = s.schedule[r];
  const watchers = g.room.teams.map((t) => t.id).filter((id) => id !== a && id !== b);
  const low = task.direction === 'low';
  return {
    a, b, watchers,
    bids: { [a]: low ? task.bid.max : task.bid.max - task.bid.step, [b]: low ? task.bid.min : task.bid.max },
    results: low ? { [a]: task.bid.max - 1, [b]: null } : { [a]: task.bid.max - task.bid.step, [b]: task.bid.min },
  };
}

function longNames(g) {
  g.room.teams.forEach((t, i) => g.admin({ t: 'renameTeam', team: t.id, name: LONG[i] }));
}

// 1. Varje uppdrag, fyra lag, båda lagen som tittar synar samma lag.
for (const task of TASKS) {
  const g = setup(4, 11);
  g.room.settings.material = true;
  g.admin({ t: 'start' });
  g.room.syna.tasks[0] = task.id;
  beginRound(g.room, g.rng);
  const { b, watchers, bids, results } = wide(g, 0);
  const seen = new Set();
  playRound(g, { bids, results, calls: Object.fromEntries(watchers.map((w) => [w, b])) }, (step) => {
    if (seen.has(step)) return;
    seen.add(step);
    snap(g, `${task.id}-${step}`);
  });
}

// 2. Sex lag med långa namn. Alla fyra lag som tittar synar samma lag.
for (const id of ['viskningen', 'alfabetet', 'tystnaden']) {
  const g = setup(6, 5);
  longNames(g);
  g.admin({ t: 'start' });
  g.room.syna.tasks[0] = id;
  beginRound(g.room, g.rng);
  const { b, watchers, bids, results } = wide(g, 0);
  const seen = new Set();
  playRound(g, { bids, results, calls: Object.fromEntries(watchers.map((w) => [w, b])) }, (step) => {
    if (seen.has(step)) return;
    seen.add(step);
    snap(g, `sex-lag-${id}-${step}`);
  });
}

// 3. Sex lag: sista varvet med dubbla poäng och dold ställning, finalen och ett slut med delad seger.
{
  const g = setup(6, 5);
  longNames(g);
  g.admin({ t: 'start' });
  const s = g.room.syna;
  for (let r = 0; r < s.schedule.length; r++) {
    const { b, watchers, bids, results } = wide(g, r);
    const seen = new Set();
    const look = r === s.doubleFrom ? (step) => {
      if (seen.has(step) || !['intro', 'ready', 'score'].includes(step)) return;
      seen.add(step);
      snap(g, `sex-lag-dubbelt-${step}`);
    } : undefined;
    playRound(g, { bids, results, calls: Object.fromEntries(watchers.map((w) => [w, b])) }, look);
    g.admin({ t: 'next' });
  }
  snap(g, 'sex-lag-final');
  g.admin({ t: 'finalResult', success: false });
  snap(g, 'sex-lag-final-igen');
  const top = Math.max(...Object.values(s.scores));
  const ids = g.room.teams.map((t) => t.id);
  s.scores[ids[0]] = top;
  s.scores[ids[1]] = top;
  s.recordsSet[ids[0]] = 0;
  s.recordsSet[ids[1]] = 0;
  g.admin({ t: 'finalResult', success: true });
  snap(g, 'sex-lag-slut-delad-seger');
}

// 4. Lobbyn med sex lag och långa namn. Mobilerna finns men är inte anslutna, vilket ger den längsta statustexten.
// Övningsronden med sex lag och långa namn: den har egna rubriker och en egen rad om poängen.
{
  const g = setup(6, 3);
  g.room.settings.practice = true;
  longNames(g);
  g.admin({ t: 'start' });
  const [a, b] = g.room.syna.practice.duel;
  snap(g, 'övning-intro');
  g.admin({ t: 'next' });
  snap(g, 'övning-bid');
  for (const [t, value] of [[a, 55], [b, 60]]) { g.as(t, { t: 'bid', value }); g.as(t, { t: 'lockBid' }); }
  snap(g, 'övning-call');
  for (const w of g.room.teams.map((t) => t.id).filter((id) => id !== a && id !== b)) g.as(w, { t: 'call', target: b });
  snap(g, 'övning-ready');
  g.as('judge', { t: 'next' });
  snap(g, 'övning-play');
  g.clock.add(58_000);
  g.as('judge', { t: 'stop', team: b });
  g.clock.add(1_000);
  g.as('judge', { t: 'stop', team: a });
  snap(g, 'övning-result');
  g.as('judge', { t: 'next' });
  snap(g, 'övning-score');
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

// 6. Rummet svarar med sex lag och långa namn, och den längsta frågan.
{
  const g = setup(6, 2);
  longNames(g);
  g.admin({ t: 'setGame', game: 'rummet' });
  g.admin({ t: 'start' });
  g.admin({ t: 'setPeople', value: 40 });
  snap(g, 'intro');
  g.admin({ t: 'next' });
  const s = g.room.rummet;
  s.questions[0] = 'ettben';
  g.as(g.room.teams[1].id, { t: 'guess', value: 38 }); g.as(g.room.teams[1].id, { t: 'lockGuess' });
  snap(g, 'guess');
  for (const t of g.room.teams) { g.as(t.id, { t: 'guess', value: 30 + t.id.length }); g.as(t.id, { t: 'lockGuess' }); }
  snap(g, 'hands');
  g.admin({ t: 'count', value: 33 });
  g.admin({ t: 'next' });
  snap(g, 'score');
  s.scores = Object.fromEntries(g.room.teams.map((t, i) => [t.id, [24, 24, 11, 5, 2, 0][i]]));
  s.round = s.questions.length - 1;
  g.admin({ t: 'next' });
  snap(g, 'end');
}

// 7. Gubben med sex lag och långa namn, med teckningar i alla delar och de längsta orden.
{
  const g = setup(6, 2);
  longNames(g);
  g.admin({ t: 'setGame', game: 'gubben' });
  g.admin({ t: 'start' });
  snap(g, 'intro');
  g.admin({ t: 'next' });
  const s = g.room.gubben;
  const ids = g.room.teams.map((t) => t.id);
  const wave = (k) => Array.from({ length: 120 }, (_, i) => (i % 2 ? 300 + Math.round(200 * Math.sin(i / 9 + k)) : 40 + i * 7.5 | 0));
  for (const id of ids) { s.words[id] = ['prinsessa', 'pepparkaka', 'rullskridskor']; s.options[id] = [['prinsessa', 'snögubbe', 'katt', 'drake'], ['pepparkaka', 'sköldpadda', 'astronaut', 'ballerina'], ['rullskridskor', 'dinosaurie', 'sjöjungfru', 'bläckfisk']]; }
  for (let k = 0; k < 3; k++) {
    for (const id of ids) for (let n = 0; n < 4; n++) g.as(id, { t: 'stroke', points: wave(n + k) });
    if (k === 1) snap(g, 'draw');
    for (const id of ids.slice(1)) g.as(id, { t: 'donePart' });
    if (k === 1) snap(g, 'draw-väntar');
    g.as(ids[0], { t: 'donePart' });
  }
  // Det första laget har ritat gubben som visas. Laget som snap visar på mobilen gissar därför på nästa.
  g.admin({ t: 'next' });
  g.admin({ t: 'next' });
  g.as(ids[2], { t: 'answer', part: 0, word: 'drake' });
  snap(g, 'guess');
  for (const id of ids.filter((x) => x !== ids[1])) for (let k = 0; k < 3; k++) g.as(id, { t: 'answer', part: k, word: s.options[ids[1]][k][0] });
  snap(g, 'reveal');
  for (let i = 0; i < 20 && s.step !== 'end'; i++) g.admin({ t: 'next' });
  snap(g, 'end');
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
  for (const n of [2, 3]) g.admin({ t: 'foto', key: `jul2026-${n}`, by: 'Matti&Keti; Lorenz.King at Giessen.university.de och Anna-Karin Andersson-Lindqvist', licens: 'CC BY-SA 4.0' });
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

// Bredderna som fotona till kvällens program ska få i sina fem suddiga versioner, resa för resa.
const fotosteg = PROGRAM.jul2026.resor.map((r) => r.foto?.steg ?? STEG);
process.stdout.write(JSON.stringify({ lobby: lobby.room, cases, fotosteg }));
