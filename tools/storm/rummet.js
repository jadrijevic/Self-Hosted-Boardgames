// Hur reglerna i Rummet svarar beter sig: tusentals kvällar genom den riktiga spellogiken.
//
// Frågorna är de som avgör om poängen håller ihop kvällen, och om alla får vara med:
//   - Är kvällen öppen när den sista frågan kommer, och hur ofta slutar den lika?
//   - Hur ofta skiljer en fråga lagen åt?
//   - Vinner ett lag som gissar bättre oftare, men inte alltid?
//   - Hur många av dem som har en mobil får sin egen gissning räknad?
//   - Hur länge väntar rummet på den sista, och hur lång blir kvällen?
//
// Antagandena: hur stor andel av rummet som svarar ja är vad som helst mellan 5 och 95 procent, och var och en gissar i
// snitt 20 procentenheter fel åt något håll. I Peka gissar var och en rätt lag i fyra fall av tio när lagen är två, om
// det inte är självklart. Var och en låser efter i mitten 13 sekunder, hälften mellan 11 och 16, och i en fråga av tolv
// har mobilen blivit liggande. Det är antaganden, inte mätningar. Hur roliga frågorna är går inte att räkna fram.
//
//   node tools/storm/rummet.js [kvällar per uppställning]      (standard 2000)

import { newRoom, addDevice, apply, tick } from '../../server/room.js';
import { questionById } from '../../games/rummet/questions.js';
import { CARD_MS, COUNTDOWN_MS, POINTS, PROGRAM, TRY_MS } from '../../games/rummet/game.js';
import { rng32 } from './scenarios.js';

const N = Number(process.argv[2]) || 2000;
const MISS = 0.2; // hur fel en person gissar, som andel av rummet
const AWAY = 1 / 12; // så ofta blir en mobil liggande en hel fråga
const TELL = 35; // sekunder av berättande efter varje svar
const gauss = (rnd) => Math.sqrt(-2 * Math.log(1 - rnd())) * Math.cos(2 * Math.PI * rnd());
const think = (rnd) => 5_000 + 8_000 * Math.exp(0.5 * gauss(rnd));

function evening(skills, people, rnd, each) {
  const room = newRoom(skills.length);
  let now = Date.UTC(2026, 11, 26, 19);
  const admin = (msg) => apply(room, null, msg, true, now, rnd);
  const ids = room.teams.map((t) => t.id);
  const phones = ids.flatMap((team, i) => Array.from({ length: each }, (_, k) => {
    addDevice(room, `tok-${team}${k}`, `dev-${team}${k}`);
    apply(room, `tok-${team}${k}`, { t: 'choose', role: 'team', team }, false, now, rnd);
    return { tok: `tok-${team}${k}`, team, skill: skills[i] };
  }));
  admin({ t: 'setGame', game: 'rummet' });
  admin({ t: 'start' });
  admin({ t: 'people', value: people });
  admin({ t: 'next' });
  const s = room.rummet;
  const out = { seconds: 20, split: 0, open: false, own: 0, guess: 0, last: 0 };
  for (let round = 0; round < PROGRAM.length; round++) {
    if (round === PROGRAM.length - 1) {
      const sorted = Object.values(s.scores).sort((a, b) => b - a);
      out.lead = ids.filter((id) => s.scores[id] === sorted[0]);
      out.open = sorted[0] - sorted[1] <= POINTS.exact * 2;
    }
    const kind = questionById(s.questions[s.round]).kind;
    now = s.endsAt;
    tick(room, now); // kortet
    const share = 0.05 + 0.9 * rnd();
    const who = ids[Math.floor(rnd() * ids.length)];
    const from = now;
    const acts = phones.filter(() => rnd() >= AWAY).map((p) => {
      const right = rnd() < 1 - (1 - 1.2 / ids.length) * p.skill;
      const value = kind === 'point' ? (right ? who : ids.filter((x) => x !== who)[Math.floor(rnd() * (ids.length - 1))])
        : Math.min(people, Math.max(0, Math.round(people * (share + gauss(rnd) * MISS * 1.25 * p.skill))));
      return { ...p, value, at: from + think(rnd) };
    }).sort((a, b) => a.at - b.at);
    let own = 0;
    let latest = from;
    // Klockan slår två gånger i sekunden, som på servern, och var och en låser när den är klar.
    while (s.step === 'guess') {
      now += 500;
      while (acts.length && acts[0].at <= now && s.step === 'guess') {
        const a = acts.shift();
        if (apply(room, a.tok, { t: 'guess', value: a.value }, false, now, rnd)) continue;
        latest = now;
        if (kind !== 'point') apply(room, a.tok, { t: 'lock' }, false, now, rnd);
        own = s.marks ? Object.keys(s.marks).length : Object.keys(s.guesses).length;
      }
      tick(room, now);
    }
    out.own += own / phones.length;
    out.guess += (now - from) / 1000;
    out.last += (now - latest) / 1000;
    out.seconds += (now - from) / 1000;
    for (let i = 0; i < 4 && s.endsAt; i++) { now = s.endsAt; tick(room, now); }
    if (kind === 'point') admin({ t: 'who', id: who });
    else {
      const yes = Array.from({ length: people }, () => rnd() < share).filter(Boolean).length;
      for (let i = 0; i < yes; i++) admin({ t: 'count', d: 1 });
      admin({ t: 'next' });
    }
    if (new Set(ids.map((id) => s.points[id] ?? 0)).size > 1) out.split += 1;
    out.seconds += (CARD_MS + COUNTDOWN_MS + (kind === 'try' ? TRY_MS : 0)) / 1000 + (kind === 'point' ? 6 : 12) + TELL;
    admin({ t: 'next' });
  }
  out.winners = s.standings.filter((x) => x.place === 1).map((x) => x.team);
  out.ids = ids;
  return out;
}

const pct = (n, of) => `${Math.round((100 * n) / of)} %`;
function run(name, skills, people, each) {
  const rnd = rng32(20261226 + skills.length * 100 + people);
  const list = Array.from({ length: N }, () => evening(skills, people, rnd, each));
  const sum = (f) => list.reduce((a, x) => a + f(x), 0);
  const q = N * PROGRAM.length;
  console.log([
    name.padEnd(42),
    `egen gissning ${pct(sum((x) => x.own), q)}`,
    `gissningen tar ${(sum((x) => x.guess) / q).toFixed(1)} s, varav väntan på den sista ${(sum((x) => x.last) / q).toFixed(1)} s`,
    `öppet inför sista ${pct(sum((x) => x.open), N)}`,
    `ledaren vinner ${pct(sum((x) => x.lead.length === 1 && x.winners.length === 1 && x.lead[0] === x.winners[0]), N)}`,
    `delad seger ${pct(sum((x) => x.winners.length > 1), N)}`,
    `frågor som skiljer lagen åt ${pct(sum((x) => x.split), q)}`,
    `första laget vinner ${pct(sum((x) => x.winners.length === 1 && x.winners[0] === x.ids[0]), N)}`,
    `${(sum((x) => x.seconds) / N / 60).toFixed(1)} min`,
  ].join(' | '));
}

console.log(`${N} kvällar per rad. Närmast ${POINTS.near}, prick ${POINTS.exact}, rätt lag i Peka ${POINTS.who}, dubbelt i sista frågan.\n`);
run('2 lag, en mobil i laget, 14 i rummet', [1, 1], 14, 1);
run('2 lag, tre mobiler i laget, 14 i rummet', [1, 1], 14, 3);
run('2 lag, sex mobiler i laget, 14 i rummet', [1, 1], 14, 6);
run('2 lag, två mobiler i laget, 6 i rummet', [1, 1], 6, 2);
run('3 lag, tre mobiler i laget, 14 i rummet', [1, 1, 1], 14, 3);
run('4 lag, två mobiler i laget, 16 i rummet', [1, 1, 1, 1], 16, 2);
run('6 lag, två mobiler i laget, 24 i rummet', [1, 1, 1, 1, 1, 1], 24, 2);
run('2 lag, tre mobiler, det första gissar bättre', [0.7, 1], 14, 3);
run('2 lag, tre mobiler, det första mycket bättre', [0.4, 1], 14, 3);
