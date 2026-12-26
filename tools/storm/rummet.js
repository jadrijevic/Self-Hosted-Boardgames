// Hur reglerna i Rummet svarar beter sig: tusentals kvällar genom den riktiga spellogiken.
//
// Frågorna är de som avgör om poängen håller ihop kvällen:
//   - Är kvällen öppen när den sista frågan kommer, och hur ofta slutar den lika?
//   - Hur ofta skiljer en fråga lagen åt?
//   - Vinner ett lag som gissar bättre oftare, men inte alltid?
//   - Hur lång blir kvällen?
//
// Antagandena: hur stor andel av rummet som svarar ja är vad som helst mellan 5 och 95 procent, och ett lag
// gissar i snitt 20 procentenheter fel åt något håll. I Peka gissar laget rätt lag i sex fall av tio när lagen
// är två. Det är antaganden, inte mätningar. Hur roliga frågorna är går inte att räkna fram.
//
//   node tools/storm/rummet.js [kvällar per uppställning]      (standard 3000)

import { newRoom, apply, tick } from '../../server/room.js';
import { questionById } from '../../games/rummet/questions.js';
import { CARD_MS, COUNTDOWN_MS, POINTS, PROGRAM, TRY_MS } from '../../games/rummet/game.js';
import { rng32 } from './scenarios.js';

const N = Number(process.argv[2]) || 3000;
const MISS = 0.2; // hur fel ett vanligt lag gissar, som andel av rummet
const THINK = 22; // sekunder innan båda lagen har låst
const TELL = 35; // sekunder av berättande efter varje svar
const gauss = (rnd) => Math.sqrt(-2 * Math.log(1 - rnd())) * Math.cos(2 * Math.PI * rnd());

function evening(skills, people, rnd) {
  const room = newRoom(skills.length);
  let now = Date.UTC(2026, 11, 26, 19);
  const admin = (msg) => apply(room, null, msg, true, now, rnd);
  admin({ t: 'setGame', game: 'rummet' });
  admin({ t: 'start' });
  admin({ t: 'people', value: people });
  admin({ t: 'next' });
  const s = room.rummet;
  const ids = room.teams.map((t) => t.id);
  const out = { seconds: 20, split: 0, open: false };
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
    ids.forEach((id, i) => {
      const right = rnd() < 1 - (1 - 1.2 / ids.length) * skills[i];
      const value = kind === 'point' ? (right ? who : ids.filter((x) => x !== who)[Math.floor(rnd() * (ids.length - 1))])
        : Math.min(people, Math.max(0, Math.round(people * (share + gauss(rnd) * MISS * 1.25 * skills[i]))));
      admin({ t: 'guess', team: id, value });
    });
    now = s.endsAt; // resten av stegen sköter klockan
    for (let i = 0; i < 4 && s.endsAt; i++) { now = s.endsAt; tick(room, now); }
    if (kind === 'point') admin({ t: 'who', id: who });
    else {
      const yes = Array.from({ length: people }, () => rnd() < share).filter(Boolean).length;
      for (let i = 0; i < yes; i++) admin({ t: 'count', d: 1 });
      admin({ t: 'next' });
    }
    if (new Set(ids.map((id) => s.points[id] ?? 0)).size > 1) out.split += 1;
    out.seconds += (CARD_MS + COUNTDOWN_MS + (kind === 'try' ? TRY_MS : 0)) / 1000 + THINK + (kind === 'point' ? 6 : 12) + TELL;
    admin({ t: 'next' });
  }
  out.winners = s.standings.filter((x) => x.place === 1).map((x) => x.team);
  out.ids = ids;
  return out;
}

const pct = (n, of) => `${Math.round((100 * n) / of)} %`;
function run(name, skills, people) {
  const rnd = rng32(20261226 + skills.length * 100 + people);
  const list = Array.from({ length: N }, () => evening(skills, people, rnd));
  const sum = (f) => list.reduce((a, x) => a + f(x), 0);
  console.log([
    name.padEnd(34),
    `öppet inför sista ${pct(sum((x) => x.open), N)}`,
    `ledaren vinner ${pct(sum((x) => x.lead.length === 1 && x.winners.length === 1 && x.lead[0] === x.winners[0]), N)}`,
    `delad seger ${pct(sum((x) => x.winners.length > 1), N)}`,
    `frågor som skiljer lagen åt ${pct(sum((x) => x.split), N * PROGRAM.length)}`,
    `första laget vinner ${pct(sum((x) => x.winners.length === 1 && x.winners[0] === x.ids[0]), N)}`,
    `${(sum((x) => x.seconds) / N / 60).toFixed(0)} min`,
  ].join(' | '));
}

console.log(`${N} kvällar per rad. Närmast ${POINTS.near}, prick ${POINTS.exact}, rätt lag i Peka ${POINTS.who}, dubbelt i sista frågan.\n`);
run('2 jämna lag, 14 i rummet', [1, 1], 14);
run('2 jämna lag, 6 i rummet', [1, 1], 6);
run('3 jämna lag, 14 i rummet', [1, 1, 1], 14);
run('4 jämna lag, 16 i rummet', [1, 1, 1, 1], 16);
run('6 jämna lag, 24 i rummet', [1, 1, 1, 1, 1, 1], 24);
run('2 lag, det första gissar bättre', [0.7, 1], 14);
run('2 lag, det första mycket bättre', [0.4, 1], 14);
