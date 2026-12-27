// Spelteori för Syna: tusentals kvällar genom den riktiga spellogiken, med lag som bjuder och synar på olika sätt.
//
// Frågorna är de som avgör om auktionen håller som spel:
//   - Händer det något: hur ofta synar någon, hur många bud läggs, och hur ofta går det vägen?
//   - Lönar det sig att alltid syna, aldrig syna, bjuda fegt eller bjuda vilt? Då faller auktionen ihop.
//   - Vinner det bästa laget oftare än de andra, men inte alltid?
//   - Är kvällen öppen när sista numret börjar, och hur ofta slutar den lika?
//   - Får alla lag välja nummer, och vad är valet värt?
//   - Hur lång blir kvällen?
//
// Lagens prestationer är antaganden, inte mätningar. Ett lag klarar i snitt det geometriska medlet av numrets
// lägsta och högsta bud (grodhopp: 15), gånger lagets förmåga, med en spridning på 25 % från gång till gång.
// Det känner sin egen nivå på 15 % när och de andras på 30 % när. Varje lag är dessutom bättre på en sorts nummer än på
// en annan (kropp, röst, huvud, med en spridning på 20 %), och laget som väljer tar det kort där det har störst övertag. Resultaten visar hur reglerna beter sig
// under de antagandena, inte hur svåra numren är eller om de är roliga.
//
//   node tools/storm/balance.js [kvällar per uppställning]      (standard 1500)

import { newRoom, apply, tick } from '../../server/room.js';
import { taskById } from '../../games/syna/tasks.js';
import { POINTS, raises } from '../../games/syna/game.js';
import { rng32 } from './scenarios.js';

const N = Number(process.argv[2]) || 1500;
const SPREAD = 0.25; // från gång till gång
const SELF = 0.15; // hur fel ett lag har om sin egen nivå
const OTHER = 0.3; // och om de andras
const GIFT = 0.2; // hur olika bra lagen är på kropp, röst och huvud
const SECONDS = { choose: 8, lot: 6, sold: 4, vote: 7, ready: 15, countdown: 4, look: 8, verdict: 12, bid: 4, hammer: 8, intro: 20 };

const gauss = (rnd) => Math.sqrt(-2 * Math.log(1 - rnd())) * Math.cos(2 * Math.PI * rnd());
const phi = (x) => 0.5 * (1 + Math.sign(x) * Math.sqrt(1 - Math.exp((-2 * x * x) / Math.PI)));
// Hur troligt det är att nivån räcker till budet, som någon med felet noise bedömer det.
const chance = (level, bid, noise) => phi(Math.log(level / bid) / Math.hypot(SPREAD, noise));

// Sätten att spela. raise(p): höjer laget när det självt klarar nästa bud med sannolikheten p och tror att
// budet som ligger klaras med sannolikheten q? call(q): synar det hellre än att låta budet gå?
const STYLES = {
  // Räknar på det: vad ett eget bud ger mot vad det kostar när det missas, jämfört med att syna i stället.
  klok: { raise: (p, q) => POINTS.made * p - POINTS.caller * (1 - p) > POINTS.caller * (1 - q) - POINTS.made * q, call: (q) => q < 0.95 },
  feg: { raise: (p) => p > 0.85, call: (q) => q < 0.5 },
  vild: { raise: (p) => p > 0.2, call: (q) => q < 0.3 },
  'synar alltid': { raise: (p, q, bids) => bids === 0 && p > 0.5, call: () => true },
  'synar aldrig': { raise: (p) => p > 0.5, call: () => false },
};

function evening(profile, rnd) {
  const room = newRoom(profile.length);
  const admin = (msg) => apply(room, null, msg, true, now, rnd);
  let now = Date.UTC(2026, 11, 26, 19);
  admin({ t: 'setGame', game: 'syna' });
  room.settings.lage = 'vuxen'; // de yngstas nummer har andra nivåer, och hör inte hit
  admin({ t: 'start' });
  const s = room.syna;
  const ids = room.teams.map((t) => t.id);
  const out = { seconds: SECONDS.intro, lots: 0, called: 0, made: 0, bids: 0, forced: 0, open: true, lead: null, chose: ids.map(() => 0), mine: 0, any: 0, leader: 0, led: 0 };
  const style = Object.fromEntries(ids.map((id, i) => [id, STYLES[profile[i].style]]));
  const skill = Object.fromEntries(ids.map((id, i) => [id, profile[i].skill]));
  const gift = Object.fromEntries(ids.map((id) => [id, Object.fromEntries(['body', 'voice', 'mind'].map((k) => [k, Math.exp(GIFT * gauss(rnd))]))]));
  let level = {};
  let think = {};
  for (let guard = 0; guard < 2000 && s.step !== 'end'; guard++) {
    if (s.step === 'auction') {
      const [low, , max] = taskById(s.task).bid;
      if (!s.bids.length) {
        level = Object.fromEntries(ids.map((id) => [id, Math.sqrt(low * max) * skill[id] * gift[id][taskById(s.task).kind] * Math.exp(0.2 * gauss(rnd))]));
        think = Object.fromEntries(ids.map((id) => [id, Object.fromEntries(ids.map((o) => [o, level[o] * Math.exp((o === id ? SELF : OTHER) * gauss(rnd))]))]));
      }
      // Lagen får ordet i slumpad ordning, och det första som vill något gör det.
      const order = ids.filter((id) => id !== s.bid?.team).sort(() => rnd() - 0.5);
      let acted = false;
      for (const id of order) {
        const [next, jump] = raises(s);
        const q = s.bid ? chance(think[id][s.bid.team], s.bid.value, OTHER) : 1;
        const p = next ? chance(think[id][id], next, SELF) : 0;
        if (next && style[id].raise(p, s.bid ? q : 0.6, s.bids.length)) {
          const far = jump && style[id].raise(chance(think[id][id], jump, SELF) - 0.15, q, s.bids.length) && rnd() < 0.4;
          admin({ t: 'raise', team: id, value: far ? jump : next });
          acted = true;
        } else if (s.bid && style[id].call(q)) { admin({ t: 'call', team: id, value: s.bid.value }); acted = true; }
        if (acted) { out.seconds += SECONDS.bid; break; }
      }
      if (!acted) { if (!s.bid) out.forced += 1; out.seconds += SECONDS.hammer; admin({ t: 'next' }); }
      continue;
    }
    if (s.step === 'choose') {
      if (s.lot === s.lots - 1) {
        // Är det öppet inför sista numret? Då kan den som ligger tvåa åtminstone hinna i kapp.
        const sorted = Object.values(s.scores).sort((a, b) => b - a);
        out.open = sorted[0] - sorted[1] <= POINTS.made * s.finale;
        const top = ids.filter((id) => s.scores[id] === sorted[0]);
        out.lead = top.length === 1 ? top[0] : null;
      }
      out.chose[ids.indexOf(s.chooser)] += 1;
      const high = Math.max(...ids.map((id) => s.scores[id]));
      if (s.lot < s.lots - 1 && ids.filter((id) => s.scores[id] === high).length === 1) { out.led += 1; out.leader += s.scores[s.chooser] === high ? 1 : 0; }
      // Hur mycket bättre är vi än den bästa av de andra på den sortens nummer?
      const edge = (kind) => gift[s.chooser][kind] / Math.max(...ids.filter((id) => id !== s.chooser).map((id) => gift[id][kind]));
      const best = [...s.cards].sort((a, b) => edge(taskById(b).kind) - edge(taskById(a).kind))[0];
      out.seconds += SECONDS.choose;
      now += 1000;
      admin({ t: 'card', id: best });
      continue;
    }
    if (s.step === 'vote') for (const id of ids) if (id !== s.bid.team && id !== s.caller) admin({ t: 'believe', team: id, yes: chance(think[id][s.bid.team], s.bid.value, OTHER) > 0.5 });
    if (s.step === 'play') {
      const task = taskById(s.task);
      const made = level[s.bid.team] * Math.exp(SPREAD * gauss(rnd)) >= s.bid.value;
      out.seconds += (task.mode === 'hold' ? s.bid.value : task.seconds) * (made || task.mode === 'hold' ? 0.8 : 1);
      out.lots += 1; out.bids += s.bids.length; out.called += s.caller ? 1 : 0; out.made += made ? 1 : 0;
      admin({ t: 'verdict', made });
      for (const [id, p] of Object.entries(s.points)) { out.any += p; if (id === s.chooser) out.mine += p; }
      continue;
    }
    out.seconds += SECONDS[s.step] ?? 0;
    now += 1000;
    admin({ t: 'next' });
  }
  tick(room, now, rnd);
  const rank = [...ids].sort((a, b) => s.scores[b] - s.scores[a]);
  const winners = ids.filter((id) => s.scores[id] === s.scores[rank[0]]);
  return { ...out, winners: winners.map((id) => ids.indexOf(id)), scores: ids.map((id) => s.scores[id]), leadWon: out.lead ? winners.length === 1 && winners[0] === out.lead : null };
}

function study(profile, seed) {
  const rnd = rng32(seed);
  const sum = { lots: 0, called: 0, made: 0, bids: 0, forced: 0, open: 0, tie: 0, lead: 0, leadWon: 0, seconds: [], gap: 0, never: 0, mine: 0, any: 0, leader: 0, led: 0, wins: profile.map(() => 0), score: profile.map(() => 0) };
  for (let i = 0; i < N; i++) {
    const order = profile.map((_, k) => k).sort(() => rnd() - 0.5); // platsen i listan ska inte spela roll
    const e = evening(order.map((k) => profile[k]), rnd);
    for (const k of ['lots', 'called', 'made', 'bids', 'forced', 'mine', 'any', 'leader', 'led']) sum[k] += e[k];
    sum.gap += Math.max(...e.chose) - Math.min(...e.chose) > 1 ? 1 : 0;
    sum.never += Math.min(...e.chose) === 0 ? 1 : 0;
    sum.open += e.open ? 1 : 0;
    sum.tie += e.winners.length > 1 ? 1 : 0;
    if (e.leadWon !== null) { sum.lead += 1; sum.leadWon += e.leadWon ? 1 : 0; }
    sum.seconds.push(e.seconds);
    for (const w of e.winners) sum.wins[order[w]] += 1 / e.winners.length;
    e.scores.forEach((p, k) => { sum.score[order[k]] += p; });
  }
  sum.seconds.sort((a, b) => a - b);
  return sum;
}

const pct = (x, n) => `${Math.round((100 * x) / n)} %`;
const num = (x) => x.toFixed(1).replace('.', ',');
const mins = (list, q) => num(list[Math.floor((list.length - 1) * q)] / 60);
const row = (...cells) => console.log(cells.map((c, i) => String(c).padEnd(i ? 13 : 26)).join(''));

console.log(`${N} kvällar per uppställning. Antaganden, inte mätningar: se överst i tools/storm/balance.js\n`);
const even = [2, 3, 4, 6].map((teams) => [teams, study(Array.from({ length: teams }, () => ({ style: 'klok', skill: 1 })), teams * 101)]);
console.log('Jämna lag som räknar på det');
row('lag', 'synas', 'klaras', 'bud/nummer', 'ingen vågar', 'öppet sist', 'ledaren vann', 'delad seger', 'minuter (median, 9 av 10)');
for (const [teams, r] of even) {
  row(teams, pct(r.called, r.lots), pct(r.made, r.lots), num(r.bids / r.lots), pct(r.forced, r.lots), pct(r.open, N), pct(r.leadWon, r.lead), pct(r.tie, N), `${mins(r.seconds, 0.5)}, ${mins(r.seconds, 0.9)}`);
}

console.log('\nVem väljer nummer');
row('lag', 'skevt', 'aldrig', 'ledaren', 'väljaren tar', 'slumpen ger');
for (const [teams, r] of even) row(teams, pct(r.gap, N), pct(r.never, N), pct(r.leader, r.led), `${pct(r.mine, r.any)}`, pct(1, teams));
console.log('skevt: kvällar då ett lag fick välja minst två gånger mer än ett annat. aldrig: kvällar då något lag aldrig fick välja.');
console.log('ledaren: hur ofta laget som ensamt leder får välja, det sista numret oräknat. väljaren tar: andelen av numrets poäng.');

console.log('\nEtt lag som är bättre på allt, mot lag som är lika bra');
row('lag', 'förmåga', 'vinner', 'slumpen ger');
for (const teams of [2, 4]) for (const skill of [1.15, 1.3]) {
  const r = study([{ style: 'klok', skill }, ...Array.from({ length: teams - 1 }, () => ({ style: 'klok', skill: 1 }))], teams * 211 + skill * 100);
  row(teams, `${num(skill * 100 - 100)} % bättre`, pct(r.wins[0], N), pct(1, teams));
}

console.log('\nEtt lag med ett enda knep, mot lag som räknar på det');
row('knep', ...[2, 4].map((t) => `vinner av ${t}`), 'poäng mot snittet (4 lag)');
for (const style of Object.keys(STYLES).filter((k) => k !== 'klok')) {
  const [two, four] = [2, 4].map((teams) => study([{ style, skill: 1 }, ...Array.from({ length: teams - 1 }, () => ({ style: 'klok', skill: 1 }))], teams * 307 + style.length));
  const rest = four.score.slice(1).reduce((a, b) => a + b, 0) / 3;
  row(style, pct(two.wins[0], N), pct(four.wins[0], N), `${num(four.score[0] / N)} mot ${num(rest / N)}`);
}
