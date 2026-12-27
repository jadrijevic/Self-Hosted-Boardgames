// Spellägen ur Låtlinjen att prova layouten med: varje steg i en tur med två, tre, fyra och sex lag, flera mobiler i
// samma lag som tror olika, de längsta titlarna från varje årtionde, linjer med tretton låtar, familjens foton, och
// sällskapet där ingen har sagt vad de heter.
import { addDevice, tick } from '../../server/room.js';
import { insertAt } from '../../games/latlinjen/game.js';
import { LATAR } from '../../games/latlinjen/latar.js';

const SPEAKER = { id: 'media_player.vardagsrummet', name: 'Vardagsrummets stora högtalare' };
const idx = (title) => LATAR.findIndex((x) => x.title === title);
const byYear = (list) => [...list].sort((a, b) => LATAR[a].year - LATAR[b].year);
const NINE = ['Tutti Frutti', 'Respect', 'Waterloo', 'Sommartider', 'Joyride', 'Wannabe', 'Umbrella', 'Wake Me Up', 'Flowers'].map(idx);
const LONGEST = 'I Wanna Dance with Somebody (Who Loves Me)'; // 1987: hör hemma mellan 1982 och 1991
// Den längsta titeln ihop med artisten, från varje årtionde.
const WORDY = [1950, 1960, 1970, 1980, 1990, 2000, 2010, 2020].map((d) => {
  const size = (s) => s.title.length + s.artist.length * 0.6;
  return LATAR.map((s, i) => i).filter((i) => Math.floor(LATAR[i].year / 10) * 10 === d).sort((a, b) => size(LATAR[b]) - size(LATAR[a]))[0];
});

// Barnlåten med den längsta titeln, ihop med artisterna.
const WORDY_PIC = LATAR.map((s, i) => i).filter((i) => LATAR[i].bild).sort((a, b) => LATAR[b].title.length + LATAR[b].artist.length - LATAR[a].title.length - LATAR[a].artist.length)[0];

// Lagens första låtar är alltid från 1975–1995. Här de längsta titlarna, från olika år och med 80-talet först.
const STARTS = LATAR.map((s, i) => i).filter((i) => LATAR[i].year >= 1975 && LATAR[i].year <= 1995)
  .sort((a, b) => LATAR[b].title.length - LATAR[a].title.length)
  .filter((i, k, all) => all.findIndex((x) => LATAR[x].year === LATAR[i].year) === k)
  .slice(0, 6).sort((a, b) => Math.abs(LATAR[a].year - 1987) - Math.abs(LATAR[b].year - 1987));

export function latlinjen({ setup, snap, longNames }) {
  // Lagets mobiler: var och en har sin, och den sista delas av dem som är kvar.
  const phones = (g, team, n) => {
    const own = g.room.people.filter((p) => p.team === team);
    for (let k = 0; k < n; k++) {
      const who = `${team}${k ? k + 1 : ''}`;
      if (k) { addDevice(g.room, `tok-${who}`, `dev-${who}`); g.as(who, { t: 'choose', role: 'team', team }); }
      for (const p of k < n - 1 ? own.slice(k, k + 1) : own.slice(k)) p.dev = `dev-${who}`;
    }
  };
  // Ett spel som har kommit en bit: linjerna, polletterna och låten som kommer härnäst. intro är namnet på början,
  // där varje lag har sin första låt.
  const begin = (teams, { intro, long = false, lines = () => NINE, next, tempo = 'lugn', steal = true, seats = 0, anonym = false, tokens = (k) => (k === 2 ? 0 : k === 0 ? 5 : 2) }) => {
    const g = setup(teams, 6);
    if (anonym) g.room.people = [];
    if (long) longNames(g);
    for (const t of g.room.teams) if (seats) phones(g, t.id, seats);
    g.admin({ t: 'setGame', game: 'latlinjen' });
    g.admin({ t: 'setMal', n: 10 });
    g.admin({ t: 'setSteal', on: steal });
    g.admin({ t: 'setTempo', tempo });
    g.room.speakers = [SPEAKER];
    g.admin({ t: 'setHogtalare', id: SPEAKER.id });
    g.admin({ t: 'start' });
    const s = g.room.latlinjen;
    s.offset = 0;
    const ids = g.room.teams.map((t) => t.id);
    if (intro) {
      ids.forEach((id, k) => { s.lines[id] = [STARTS[k]]; });
      snap(g, intro, seats > 1 ? { andra: `${ids[0]}2` } : undefined);
    }
    ids.forEach((id, k) => { s.lines[id] = [...lines(k)]; s.tokens[id] = tokens(k); });
    s.deck = s.deck.filter((i) => !NINE.includes(i));
    if (next != null) s.deck.unshift(typeof next === 'number' ? next : idx(next));
    return { g, s, ids };
  };
  const right = (s) => insertAt(s.lines[s.spot], s.song);

  // Två lag är det vanligaste, med fyra mobiler i varje: korta namn först, sedan de längsta.
  for (const long of [false, true]) {
    const { g, s, ids: [a, b] } = begin(2, { intro: `${long ? 'tva-langa' : 'tva'}-intro`, long, seats: 4, next: LONGEST, lines: (k) => (k ? NINE.slice(1, 4) : [2, 3, 4, 6, 7].map((i) => NINE[i])) });
    const look = (name, ms = 0) => { g.clock.add(ms); tick(g.room, g.clock.now, g.rng); snap(g, `${long ? 'tva-langa' : 'tva'}-${name}`, { andra: `${a}2` }); };
    const all = (team, msg) => { for (const k of ['', '2', '3', '4']) g.as(`${team}${k}`, msg); };
    g.admin({ t: 'next' });
    look('listen-tom', 2000);
    // Laget tror olika, och det andra laget gissar i smyg.
    g.as(a, { t: 'place', slot: 1 }); g.as(`${a}2`, { t: 'place', slot: 2 }); g.as(`${a}3`, { t: 'place', slot: 2 }); g.as(`${a}4`, { t: 'place', slot: 5 });
    g.as(a, { t: 'artist', name: s.options[0] }); g.as(`${a}2`, { t: 'artist', name: s.options[0] }); g.as(`${a}3`, { t: 'artist', name: s.options[2] });
    g.as(b, { t: 'place', slot: 2 }); g.as(`${b}2`, { t: 'place', slot: 3 }); g.as(`${b}3`, { t: 'place', slot: 3 });
    g.as('aud', { t: 'place', slot: 2 });
    look('listen', 5000);
    g.as(`${b}2`, { t: 'rush' });
    look('hets', 600);
    g.as(`${a}2`, { t: 'lock' });
    look('laser', 400);
    g.as(a, { t: 'hold' });
    look('vanta', 300);
    g.as(a, { t: 'place', slot: 2 }); g.as(`${a}4`, { t: 'place', slot: 2 });
    look('enade', 300);
    g.as(a, { t: 'buy', on: true });
    look('listen-kop', 300);
    g.as(a, { t: 'place', slot: long ? 1 : 2 }); // de långa namnen: fel, och låten blir snodd
    if (long) for (const k of ['2', '4']) g.as(`${a}${k}`, { t: 'place', slot: 1 }); // en står kvar på rätt plats, där tjuven lägger sin pollett
    all(a, { t: 'lock' });
    look('steal-tom', long ? 3200 : 200); // står laget inte enigt låses det först när ingen har sagt vänta
    if (long) { g.as(b, { t: 'place', slot: 2 }); g.as(`${b}4`, { t: 'place', slot: 2 }); }
    g.as(b, { t: long ? 'steal' : 'pass' }); g.as(`${b}2`, { t: long ? 'pass' : 'steal' });
    look('steal', 3000);
    if (long) { g.as(`${b}3`, { t: 'steal' }); g.as(`${b}4`, { t: 'steal' }); } else { g.as(`${b}3`, { t: 'pass' }); g.as(`${b}4`, { t: 'pass' }); }
    look('svar');
    g.clock.add(4600);
    if (long) { g.admin({ t: 'next' }); look('nasta-tur', 1000); continue; }
    // Rätt: laget väljer mellan en till och att låsa, står lika, och blir hetsat med en höna.
    g.as(a, { t: 'more' }); g.as(`${a}2`, { t: 'bank' }); g.as(`${a}3`, { t: 'more' });
    look('val');
    g.as(`${a}4`, { t: 'bank' });
    look('lika', 200);
    s.rushed = [];
    g.as(b, { t: 'rush' });
    look('hona', 200);
    g.as(`${a}4`, { t: 'more' });
    look('olast', 1000);
    // Fel: allt olåst är borta.
    s.loose = [s.lines[a][1], s.lines[a][2]];
    all(a, { t: 'place', slot: right(s) === 0 ? s.lines[a].length : 0 });
    g.as(a, { t: 'lock' });
    for (const k of ['', '2', '3']) g.as(`${b}${k}`, { t: 'pass' });
    look('fel');
  }

  // En barnlåt: frågan är vilken bild som hör till låten. Två lag med fyra mobiler i varje, först korta namn, sedan de
  // längsta namnen och den längsta titeln, där det andra laget saknar polletter och gissar med ändå.
  for (const long of [false, true]) {
    const { g, s, ids: [a, b] } = begin(2, { long, seats: 4, next: long ? WORDY_PIC : 'Let It Go', lines: (k) => (k ? NINE.slice(1, 4) : [0, 2, 3, 4, 6, 7].map((i) => NINE[i])), tokens: (k) => (k && long ? 0 : 2) });
    const look = (name, ms = 0) => { g.clock.add(ms); tick(g.room, g.clock.now, g.rng); snap(g, `bild${long ? '-langa' : ''}-${name}`, { andra: `${a}2` }); };
    const other = (n) => s.options.filter((x) => x !== LATAR[s.song].bild)[n];
    g.admin({ t: 'next' });
    look('listen-tom', 2000);
    for (const k of ['', '2', '3']) g.as(`${a}${k}`, { t: 'artist', name: k === '3' ? other(0) : LATAR[s.song].bild });
    for (const k of ['', '2', '3', '4']) g.as(`${b}${k}`, { t: 'artist', name: k === '2' ? other(1) : LATAR[s.song].bild });
    g.as(a, { t: 'place', slot: long ? 0 : right(s) }); g.as(`${a}2`, { t: 'place', slot: long ? 0 : right(s) });
    look('listen', 5000);
    g.as(b, { t: 'rush' });
    g.clock.add(1000);
    if (!long) { g.as(`${b}2`, { t: 'rush' }); g.as('aud', { t: 'rush' }); look('hetsade'); } // taket: två gånger per låt
    g.as(a, { t: 'lock' });
    if (!long) look('steal', 3200); // laget utan polletter kan inte sno, och då kommer svaret direkt
    for (const k of ['', '2', '3', '4']) g.as(`${b}${k}`, { t: 'pass' });
    look('svar', 4600);
    if (long) continue;
    // Slutet: en person har känt igen flest bilder.
    s.over = true;
    s.choice = null;
    s.history = Array.from({ length: 6 }, (_, k) => ({ song: NINE[k], pics: true, results: { [a]: { right: k % 2 === 1, artist: k === 0 }, [b]: { right: false, artist: k < 5 } } }));
    s.rush = null;
    g.admin({ t: 'next' });
    // Så många som hörde rätt på något: från en gles vägg till en full.
    for (const many of [4, 6, 7, 8, 9]) {
      s.folk = Object.fromEntries(g.room.people.slice(0, many).map((q, k) => [q.id, { n: 14, right: 12 - k, dec: { [195 + (k % 8)]: 2 }, lone: k === 2 ? 3 : 0, artist: 0, pics: k === 3 ? 11 : 1, stole: 0, rush: 0, more: 0 }]));
      look(`slutet${many}`);
    }
  }
  // Bildfrågan när alla lägger samtidigt: fyra lag med en mobil var, och sex lag med långa namn.
  for (const n of [4, 6]) {
    const { g, s, ids } = begin(n, { long: n === 6, steal: false, next: n === 6 ? WORDY_PIC : 'Yellow Submarine', lines: () => (n === 6 ? NINE : NINE.slice(2, 6)) });
    g.admin({ t: 'next' });
    ids.slice(0, n - 2).forEach((id, k) => { g.as(id, { t: 'artist', name: k ? LATAR[s.song].bild : s.options.find((x) => x !== LATAR[s.song].bild) }); g.as(id, { t: 'place', slot: 2 }); });
    ids.slice(0, 2).forEach((id) => g.as(id, { t: 'lock' }));
    snap(g, `bild${n}-listen`);
    g.admin({ t: 'next' });
    snap(g, `bild${n}-reveal`);
  }
  {
    // Musiken hörs inte: då står titeln där, och ingen bild behövs.
    const { g } = begin(2, { seats: 2, next: 'Let It Go', lines: () => NINE.slice(1, 5) });
    g.admin({ t: 'next' });
    g.admin({ t: 'ljud', ok: false });
    snap(g, 'bild-text');
  }

  // Slutet av ett spel med två lag: sista chansen, lika i topp, en linje med tretton låtar, vinsten och kvällens öra.
  {
    const { g, s, ids: [a, b] } = begin(2, { long: true, seats: 3, tempo: 'hets', lines: () => byYear(NINE), next: 'Dancing Queen' });
    const look = (name, ms = 0) => { g.clock.add(ms); snap(g, `slut-${name}`); };
    const turn = (ok) => {
      const { spot } = s;
      const slot = ok ? right(s) : right(s) > 3 ? 0 : s.lines[spot].length;
      for (const k of ['', '2', '3']) g.as(`${spot}${k}`, { t: 'place', slot });
      g.as(spot, { t: 'lock' });
      for (const k of ['', '2', '3']) g.as(`${spot === a ? b : a}${k}`, { t: 'pass' });
      g.clock.add(5000);
    };
    g.admin({ t: 'next' });
    turn(true);
    look('chansen');
    g.admin({ t: 'next' });
    look('chansen-tur', 500);
    turn(true);
    look('lika');
    g.admin({ t: 'next' });
    while (s.lines[a].length < 12) s.lines[a] = byYear([...s.lines[a], s.deck.find((i) => LATAR[i].year > 2000 && !s.lines[a].includes(i))]);
    s.target = 13;
    s.loose = s.lines[a].slice(9, 11);
    look('lang-linje', 1000);
    turn(true);
    look('lang-vinst');
    s.over = true;
    s.choice = null;
    // Några har hört rätt hela kvällen, och en har snott och hetsat.
    g.room.people.forEach((p, k) => { s.folk[p.id] = { n: 14, right: 12 - k, dec: { [195 + (k % 8)]: 4, 198: 2 }, lone: k === 1 ? 3 : 0, artist: k === 2 ? 5 : 0, stole: k === 5 ? 2 : 0, rush: k === 6 ? 4 : 0, more: k === 3 ? 6 : 0 }; });
    g.admin({ t: 'next' });
    look('slutet');
    // Titeln kvällens öra delas av två, och sedan av fem.
    for (const many of [2, 5]) {
      g.room.people.slice(0, many).forEach((p) => Object.assign(s.folk[p.id], { n: 14, right: 12, lone: 0, artist: 0 }));
      look(`slutet-delat${many}`);
    }
  }

  // Sex lag med långa namn och nio låtar i linjen: laget lägger, köper, blir utmanat av alla som kan, får rätt, blir
  // bestulet och ingen får låten.
  {
    const { g, s, ids } = begin(6, { intro: 'tur-intro', long: true, lines: (k) => (k === 3 ? NINE.slice(0, 5) : NINE), next: LONGEST });
    g.admin({ t: 'next' });
    snap(g, 'tur-listen-tom');
    g.as(ids[0], { t: 'artist', name: s.options[0] });
    g.as(ids[2], { t: 'artist', name: s.options[1] });
    g.as(ids[0], { t: 'buy', on: true });
    snap(g, 'tur-listen-kop');
    g.as(ids[0], { t: 'place', slot: 9 }); // sist: fel
    for (const id of ids.slice(1, 4)) g.as(id, { t: 'place', slot: 4 });
    g.clock.add(6500);
    g.as('aud', { t: 'rush' });
    snap(g, 'tur-listen');
    g.as(ids[0], { t: 'lock' });
    snap(g, 'tur-steal-tom');
    g.clock.add(3000);
    g.as(ids[1], { t: 'steal', slot: 0 });
    g.clock.add(1500);
    g.as(ids[3], { t: 'steal' }); // platsen laget redan har gissat på, och den är rätt
    g.as(ids[4], { t: 'pass' });
    snap(g, 'tur-steal');
    g.as(ids[5], { t: 'steal', slot: 5 });
    snap(g, 'tur-svar-stold');
    s.over = true;
    s.choice = null;
    g.admin({ t: 'next' });
    snap(g, 'tur-slutet');
    for (const p of g.room.people) s.folk[p.id] = { n: 14, right: 12, dec: { 198: 2 }, lone: 0, artist: 0, stole: 0, rush: 0, more: 0 };
    snap(g, 'tur-slutet-delat');
  }
  {
    // Laget i tur har rätt och når målet. Två utmanare förlorar sina polletter.
    const { g, ids } = begin(6, { long: true, next: 'Dancing Queen' });
    g.admin({ t: 'next' });
    g.as(ids[0], { t: 'place', slot: 3 });
    g.as(ids[0], { t: 'lock' });
    g.as(ids[1], { t: 'steal', slot: 2 });
    g.as(ids[3], { t: 'steal', slot: 4 });
    for (const id of [ids[4], ids[5]]) g.as(id, { t: 'pass' });
    snap(g, 'tur-svar-ratt');
  }
  {
    // Ingen i laget hann rösta, och värden går vidare: linjen öppnar sig ändå där låten hörde hemma.
    const { g } = begin(6, { long: true, next: 'Dancing Queen' });
    g.admin({ t: 'next' });
    g.admin({ t: 'next' });
    snap(g, 'tur-steal-hann-inte');
    g.admin({ t: 'next' });
    snap(g, 'tur-svar-hann-inte');
  }
  {
    // Fyra lag med korta linjer, som i början av en kväll. Låten hörs inte, och ingen får den.
    const { g, ids } = begin(4, { intro: 'fyra-intro', lines: (k) => NINE.slice(2, 4 + (k % 2)), next: 'Dancing Queen' });
    g.admin({ t: 'next' });
    snap(g, 'tur4-listen-tom');
    g.as(ids[0], { t: 'place', slot: 0 });
    snap(g, 'tur4-listen');
    g.admin({ t: 'ljud', ok: false }); // titel och artist står på skärmen resten av låten
    snap(g, 'tur4-listen-text');
    g.as(ids[0], { t: 'lock' });
    g.as(ids[1], { t: 'steal', slot: 2 });
    snap(g, 'tur4-steal');
    g.as(ids[3], { t: 'pass' });
    snap(g, 'tur4-svar-ingen');
    g.admin({ t: 'next' });
    snap(g, 'tur4-nasta');
  }
  {
    // Tre lag med långa namn och två mobiler i varje.
    const { g, ids } = begin(3, { intro: 'tur3-intro', long: true, seats: 2, tempo: 'snabb', lines: () => NINE.slice(1, 7), next: 'Dancing Queen' });
    g.admin({ t: 'next' });
    g.as(ids[0], { t: 'place', slot: 1 }); g.as(`${ids[0]}2`, { t: 'place', slot: 2 });
    for (const id of ids.slice(1)) g.as(id, { t: 'place', slot: 2 });
    snap(g, 'tur3-listen');
    g.admin({ t: 'lock', team: ids[0] });
    snap(g, 'tur3-steal');
    g.admin({ t: 'next' });
    g.clock.add(4600);
    snap(g, 'tur3-svar');
  }

  // Årtiondena: den längsta titeln från vart och ett, över sin egen värld. Ingen har sagt vad de heter.
  WORDY.forEach((song, k) => {
    const decade = 1950 + k * 10;
    const { g, s, ids } = begin(2, { anonym: true, next: song, long: k % 2 === 1, lines: () => byYear(NINE.filter((i) => i !== song)).slice(0, 2 + (k % 4)) });
    g.admin({ t: 'next' });
    if (k === 0) g.as(ids[0], { t: 'place', slot: 1 });
    if (k === 0) snap(g, 'anonym-listen');
    g.as(ids[0], { t: 'place', slot: right(s) });
    g.as(ids[0], { t: 'lock' });
    g.as(ids[1], { t: 'pass' });
    g.clock.add(4600);
    snap(g, `ar-${decade}`);
    if (k === 7) { s.over = true; s.choice = null; g.admin({ t: 'next' }); snap(g, 'anonym-slutet'); }
  });

  // Alla samtidigt, sex lag med långa namn: linjer med nio låtar (en från målet), den längsta titeln som text, ett svar
  // där varje sorts utfall finns med och alla når målet, och slutet med utmärkelser.
  {
    const { g, s, ids } = begin(6, { intro: 'intro', long: true, steal: false, next: LONGEST, tokens: () => 5 });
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
    for (const id of ids) s.lines[id] = byYear([...NINE, idx('Dancing Queen')]);
    s.lines[ids[5]] = s.lines[ids[5]].slice(0, 3);
    g.admin({ t: 'next' });
    s.step = 'end'; s.song = null; s.result = null;
    snap(g, 'end');
  }
  {
    // Fyra lag, bara barnens låtar, utan högtalare: låten står som text från början.
    const g = setup(4, 7);
    g.admin({ t: 'setGame', game: 'latlinjen' });
    g.admin({ t: 'setLage', lage: 'barn' });
    g.admin({ t: 'start' });
    g.admin({ t: 'next' });
    snap(g, 'barn-listen');
    for (const t of g.room.teams) { g.as(t.id, { t: 'place', slot: 1 }); g.as(t.id, { t: 'lock' }); }
    snap(g, 'barn-reveal');
  }
  {
    // Två lag samtidigt, med tre mobiler i varje.
    const { g, s, ids: [a, b] } = begin(2, { intro: 'alla2-intro', steal: false, seats: 3, lines: () => NINE.slice(2, 7), next: LONGEST });
    g.admin({ t: 'next' });
    g.as(a, { t: 'place', slot: 2 }); g.as(`${a}2`, { t: 'place', slot: 3 });
    g.as(b, { t: 'place', slot: 2 }); g.as(`${b}2`, { t: 'place', slot: 2 }); g.as(`${b}3`, { t: 'place', slot: 2 }); g.as(b, { t: 'lock' });
    snap(g, 'alla2-listen');
    g.admin({ t: 'next' });
    snap(g, 'alla2-reveal');
    s.over = true;
    g.admin({ t: 'next' });
    snap(g, 'alla2-slutet');
  }

  // Familjens foton: nio foton i linjen, den längsta platsen, ett stående foto (filnamn med "hog") och ett liggande.
  const PLATSER = ['Mormor och morfars sommarstuga', 'Arnö', 'Åmål', 'Rovinj', 'Göteborg'];
  const foton = Array.from({ length: 24 }, (_, k) => ({ f: `${k % 2 ? 'hog' : 'bred'}foto${String(k).padStart(3, '0')}`, y: 2016 + (k % 11), plats: PLATSER[k % PLATSER.length] }));
  for (const [name, teams, steal] of [['foto', 6, false], ['foto-tur', 6, true], ['foto-tva', 2, true]]) {
    const g = setup(teams, 6);
    longNames(g);
    if (teams === 2) for (const t of g.room.teams) phones(g, t.id, 3);
    g.admin({ t: 'setGame', game: 'latlinjen' });
    g.room.fotokort = foton;
    g.admin({ t: 'setKort', kort: 'foton' });
    g.admin({ t: 'setMal', n: 10 });
    g.admin({ t: 'setSteal', on: steal });
    g.admin({ t: 'start' });
    if (teams === 6) snap(g, `${name}-intro`);
    const s = g.room.latlinjen;
    const ids = g.room.teams.map((t) => t.id);
    s.offset = 0;
    const nine = s.cards.map((c, i) => i).filter((i) => s.cards[i].year !== 2021).slice(0, teams === 6 ? 9 : 5).sort((x, y) => s.cards[x].year - s.cards[y].year);
    for (const id of ids) { s.lines[id] = [...nine]; s.tokens[id] = 2; }
    s.deck.unshift(s.cards.findIndex((c, i) => c.year === 2021 && /^hog/.test(c.file) === (teams === 6) && !nine.includes(i))); // 2021 hör hemma mitt i linjen
    g.admin({ t: 'next' });
    if (!steal) {
      ids.slice(0, 3).forEach((id) => { g.as(id, { t: 'place', slot: 4 }); g.as(id, { t: 'lock' }); });
      g.as(ids[3], { t: 'artist', name: s.options[0] });
      snap(g, `${name}-listen`);
      g.admin({ t: 'next' });
      snap(g, `${name}-reveal`);
      continue;
    }
    g.as(ids[0], { t: 'artist', name: s.options[0] });
    g.as(ids[0], { t: 'place', slot: 2 });
    if (teams === 2) g.as(`${ids[0]}2`, { t: 'place', slot: 3 });
    snap(g, `${name}-listen`);
    g.admin({ t: 'lock', team: ids[0] });
    if (teams === 6) g.as(ids[1], { t: 'steal', slot: 5 });
    snap(g, `${name}-steal`);
    g.admin({ t: 'next' });
    snap(g, `${name}-reveal`);
  }
}
