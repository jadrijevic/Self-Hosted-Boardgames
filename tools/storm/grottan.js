// Spelteori och längd för Grottan: tusentals kvällar genom den riktiga spellogiken.
//
// Frågorna: lönar det sig att alltid gå hem tidigt, eller att alltid stanna? Vinner ett klokt lag
// oftare än slumpen, men inte alltid? Hur ofta slutar det lika i topp, och hur lång blir kvällen?
//
// Lagens sätt att välja är antaganden. Tiderna är gissade: 15 s per kort när lagen väljer,
// 5 s när storbilden visar vilka som gick hem, 7 s vid ras, 30 s mellan expeditionerna och
// 60 s för uppläsningen i början.
//
//   node tools/storm/grottan.js [kvällar per uppställning]      (standard 2000)

import { newRoom, apply, tick } from '../../server/room.js';
import { rng32 } from './scenarios.js';
import { TREASURES } from '../../games/grottan/game.js';

const N = Number(process.argv[2]) || 2000;
const AVG = TREASURES.reduce((a, b) => a + b, 0) / TREASURES.length;

// Hur ett lag väljer. g är spelets läge, id laget och k lagets egen nivå för kvällen (0,6–1,4).
// Utan k skulle lika lag välja exakt lika och alltid sluta lika, vilket inga riktiga lag gör.
const seenHazards = (g) => new Set(g.path.filter((c) => c.kind === 'fara').map((c) => c.hazard)).size;
const STYLES = {
  trygg: (g, id, rnd, k) => g.pack[id] >= 6 * k,
  lagom: (g, id, rnd, k) => g.pack[id] >= 12 * k || (g.pack[id] > 0 && seenHazards(g) >= 3 && rnd() < 0.6),
  djarv: (g, id, rnd, k) => g.pack[id] >= 22 * k,
  slump: (g, id, rnd) => g.pack[id] > 0 && rnd() < 0.3,
  // Räknar: sannolikheten för ras på nästa kort gånger det laget bär, mot vad nästa kort ger i snitt.
  kalkyl: (g, id) => {
    const seen = new Set(g.path.filter((c) => c.kind === 'fara').map((c) => c.hazard));
    const risky = g.deck.filter((c) => c.kind === 'fara' && seen.has(c.hazard)).length;
    const p = g.deck.length ? risky / g.deck.length : 1;
    const gain = (1 - p) * (AVG / Math.max(1, g.inside.length)) * (g.deck.filter((c) => c.kind === 'skatt').length / Math.max(1, g.deck.length));
    return p * g.pack[id] > gain;
  },
};

function evening(styles, rnd) {
  const room = newRoom(styles.length);
  apply(room, null, { t: 'setGame', game: 'grottan' }, true);
  let now = 0;
  const admin = (m) => apply(room, null, m, true, now, rnd);
  admin({ t: 'start' });
  const g = room.grottan;
  const ids = room.teams.map((t) => t.id);
  const level = ids.map(() => 0.6 + 0.8 * rnd());
  let seconds = 60;
  let busts = 0;
  let cards = 0;
  for (let guard = 0; guard < 2000 && g.step !== 'end'; guard++) {
    if (g.step === 'intro' || g.step === 'camp') { if (g.step === 'camp') seconds += 30; admin({ t: 'next' }); continue; }
    if (g.step === 'choose') {
      cards += 1;
      seconds += 15;
      for (const id of [...g.inside]) {
        if (g.step !== 'choose') break;
        const k = ids.indexOf(id);
        const home = STYLES[styles[k]](g, id, rnd, level[k]);
        admin({ t: home ? 'home' : 'stay', team: id });
      }
      continue;
    }
    if (g.step === 'bust') { busts += 1; seconds += 7; }
    if (g.step === 'turn') seconds += 5;
    now += 60_000;
    tick(room, now);
  }
  // Lika poäng avgörs av största fyndet som burits hem på en gång, som i spelet.
  return { tent: Object.fromEntries(ids.map((id) => [id, g.tent[id] + g.best[id] / 1000])), ids, seconds, busts, cards };
}

function study(styles, label) {
  const rnd = rng32(label.length * 7919 + styles.length);
  const wins = styles.map(() => 0);
  let ties = 0, minutes = [], busts = 0, cards = 0, spread = 0;
  for (let i = 0; i < N; i++) {
    // Lagen byter plats varje kväll, så att sättet att välja inte blandas ihop med platsen.
    const order = styles.map((_, k) => k).sort(() => rnd() - 0.5);
    const e = evening(order.map((k) => styles[k]), rnd);
    const scores = e.ids.map((id) => e.tent[id]);
    const top = Math.max(...scores);
    const winners = scores.map((s, k) => (s === top ? k : -1)).filter((k) => k >= 0);
    if (winners.length > 1) ties += 1;
    for (const k of winners) wins[order[k]] += 1 / winners.length;
    minutes.push(e.seconds / 60);
    busts += e.busts;
    cards += e.cards;
    spread += top - Math.min(...scores);
  }
  minutes.sort((a, b) => a - b);
  return { wins, ties, minutes, busts, cards, spread };
}

const pct = (x) => `${Math.round(100 * x)} %`;
console.log(`${N} kvällar per uppställning, fyra expeditioner, genom den riktiga spellogiken.\n`);

console.log('1. Kvällen i stort när alla lag väljer lagom');
console.log('   lag  minuter (snitt, 90 % under)  kort per expedition  ras per kväll  lika i topp  skillnad etta–sist');
for (const n of [2, 3, 4, 5, 6]) {
  const r = study(Array(n).fill('lagom'), `lika${n}`);
  console.log(`   ${n}    ${(r.minutes.reduce((a, b) => a + b, 0) / N).toFixed(1)}, ${r.minutes[Math.floor(N * 0.9)].toFixed(1)}`.padEnd(37)
    + `${(r.cards / N / 4).toFixed(1)}`.padEnd(21) + `${(r.busts / N).toFixed(1)}`.padEnd(15) + `${pct(r.ties / N)}`.padEnd(13) + (r.spread / N).toFixed(1));
}

console.log('\n2. Ett lag väljer annorlunda än tre som väljer lagom. Andel vinster, 25 % är jämnt');
for (const s of ['trygg', 'djarv', 'slump', 'kalkyl']) {
  const r = study([s, 'lagom', 'lagom', 'lagom'], `en-${s}`);
  console.log(`   ${s.padEnd(8)} vinner ${pct(r.wins[0] / N)}`);
}

console.log('\n3. Fyra lag som väljer på fyra olika sätt. Andel vinster');
const mix = ['trygg', 'lagom', 'djarv', 'kalkyl'];
const r = study(mix, 'blandat');
console.log(`   ${mix.map((s, k) => `${s} ${pct(r.wins[k] / N)}`).join('  ')}   lika i topp ${pct(r.ties / N)}`);
