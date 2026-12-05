// Nödbromsen i Slutstation: tusentals resor genom den riktiga spellogiken, jämförda med hur resan gick
// när laget valde resmål först och bromsade sedan.
//
// Frågorna: hur lång blir en resa när tåget stannar för varje svar? Hur länge står tåget stilla? Hur ofta
// tappar ett lag poäng för att det tar tid att knappa in svaret? Hur länge tittar ett lag i mobilen medan
// ledtrådar pågår? Hur ofta behövs sista chansen?
//
// Lagens kunnande och fart är antaganden, inte mätningar:
//   - Vid varje station kommer ett lag på svaret med en viss sannolikhet (10, 20, 35, 55 och 85 % för
//     vuxenresan, 15, 30, 50, 70 och 95 % för barnresan), gånger lagets nivå.
//   - Det tar tid att komma på det: ledtråden ska läsas upp (1,5 s och 0,42 s per ord) och laget ska prata
//     ihop sig (6 s i snitt).
//   - Att välja resmål på mobilen tar 6 till 14 s i vuxenresan (bokstav, ort) och 3 till 8 s i barnresan
//     (en biljett). Var tjugonde gång tar det dubbelt så lång tid.
//   - Spaken hålls in i 1,2 s. Ett lag som bromsar har fel en gång av sju.
//   - Ett lag som aldrig kommer på svaret gissar när resan är slut.
// "Före" är en modell av den gamla ordningen på samma antaganden: laget börjar välja när det vet, klockan
// går under tiden, och stationen som gäller är den där spaken släpps. "Efter" körs i spellogiken som den är.
//
//   node tools/storm/slutstation.js [resor per uppställning]      (standard 2000)

import { newRoom, apply, tick } from '../../server/room.js';
import { rng32 } from './scenarios.js';
import { STATION_MS, STATIONS, RUSH_MS, POINTS } from '../../games/slutstation/game.js';
import { readMs } from '../../public/slutstation-repliker.js';

const N = Number(process.argv[2]) || 2000;
const KNOW = { vuxen: [0.10, 0.20, 0.35, 0.55, 0.85], barn: [0.15, 0.30, 0.50, 0.70, 0.95] };
const TALK_MS = 6000; // så länge pratar laget ihop sig, i snitt
const PICK_MS = { vuxen: [6000, 14_000], barn: [3000, 8000] };
const FUMBLE = 0.05; // så ofta tar valet dubbelt så lång tid
const HOLD_MS = 1200;
const WRONG = 1 / 7;
const STEP = 200; // så ofta går klockan i provet, i ms

const mean = (list) => (list.length ? list.reduce((a, b) => a + b, 0) / list.length : 0);
const pct = (list, p) => [...list].sort((a, b) => a - b)[Math.min(list.length - 1, Math.floor(list.length * p))] ?? 0;
const sec = (ms) => (ms / 1000).toFixed(0).padStart(4);
const share = (x) => `${(100 * x).toFixed(0)} %`.padStart(5);

// När varje lag kommer på svaret: stationen, och hur långt efter att ledtråden kom.
function plan(kind, teams, clues, levels, rnd) {
  return teams.map((id, i) => {
    let station = null;
    for (let k = 0; k < STATIONS && station == null; k++) if (rnd() < Math.min(0.98, KNOW[kind][k] * levels[i])) station = k;
    const read = station == null ? 0 : readMs(clues[station]);
    const talk = -Math.log(1 - rnd()) * TALK_MS;
    const [lo, hi] = PICK_MS[kind];
    const pick = (lo + rnd() * (hi - lo)) * (rnd() < FUMBLE ? 2 : 1);
    return { id, station, delay: Math.min(STATION_MS[kind] - 500, read + talk), pick, right: rnd() >= WRONG };
  });
}

// Före: laget väljer medan klockan går och håller sedan in spaken. Stationen där spaken släpps gäller.
function before(kind, teams) {
  const full = STATION_MS[kind];
  let locked = 0;
  let end = 0;
  const out = teams.map((t) => {
    if (t.station == null) return { ...t, got: null, lost: 0, phone: t.pick }; // väljer en gissning, låses vid sista stationen
    const at = t.station * full + t.delay + t.pick + HOLD_MS;
    const got = Math.min(STATIONS - 1, Math.floor(at / full));
    if (at < STATIONS * full) { locked += 1; end = Math.max(end, at); }
    return { ...t, got, lost: POINTS[t.station] - POINTS[got], phone: t.pick + HOLD_MS };
  });
  const ms = locked === teams.length ? Math.min(STATIONS * full, end + RUSH_MS) : STATIONS * full;
  return { ms, stopped: 0, stops: 0, final: false, teams: out };
}

// Efter: genom spellogiken. Laget håller in spaken när det vet, och väljer medan tåget står stilla.
function after(room, kind, model, rnd, clock) {
  const g = room.slutstation;
  const start = clock.now;
  const clueAt = { 0: clock.now };
  const state = Object.fromEntries(model.map((t) => [t.id, { ...t, phase: 'tänker', due: null, phone: 0 }]));
  const send = (id, msg) => apply(room, null, { ...msg, team: id }, true, clock.now, rnd);
  let station = 0;
  let stops = 0;
  let wasStopped = false;
  let final = false;
  while (g.step === 'ride') {
    if (g.station !== station) { station = g.station; clueAt[station] = clock.now; }
    if (g.stop && !wasStopped) stops += 1;
    wasStopped = Boolean(g.stop);
    if (g.stop?.final) final = true;
    for (const t of Object.values(state)) {
      const l = g.locked[t.id];
      if (t.phase === 'tänker' && t.station != null && (station > t.station || (station === t.station && clock.now - clueAt[station] >= t.delay))) { t.phase = 'håller'; t.due = clock.now + HOLD_MS; }
      else if (t.phase === 'håller' && l) { t.phase = 'väljer'; t.due = clock.now + t.pick; t.got = l.station; } // sista chansen hann före spaken
      else if (t.phase === 'håller' && clock.now >= t.due) {
        if (send(t.id, { t: 'brake' }) === null) { t.phase = 'väljer'; t.due = clock.now + t.pick; t.got = g.station; }
      } else if (t.phase === 'tänker' && l && l.done === false) { t.phase = 'väljer'; t.due = clock.now + t.pick; t.got = null; t.guess = true; } // sista chansen
      if (t.phase === 'väljer') {
        if (g.locked[t.id]?.done !== false) t.phase = 'klar'; // tiden tog slut
        else if (clock.now >= t.due) {
          // Ett fel svar i barnresan är en biljett som inte är struken. Finns ingen sådan kvar svarar laget rätt.
          const crossed = new Set(g.trip.clues.slice(0, g.locked[t.id].station).flatMap((c) => c.rules ?? []));
          const wrong = kind === 'barn' ? g.trip.tickets.find((id) => id !== g.trip.id && !crossed.has(id)) ?? g.trip.id : g.trip.id === 'rom' ? 'paris' : 'rom';
          const guess = t.guess ? (rnd() < (kind === 'barn' ? 1 / 3 : 0.1) ? g.trip.id : wrong) : t.right ? g.trip.id : wrong;
          send(t.id, { t: 'pick', id: guess });
          send(t.id, { t: 'klar' });
          t.phase = 'klar';
        }
      }
      if (t.phase === 'håller' && !g.stop) t.phone += STEP;
    }
    clock.now += STEP;
    tick(room, clock.now, rnd);
  }
  const teams = Object.values(state).map((t) => ({ ...t, lost: t.station != null && t.got != null ? POINTS[t.station] - POINTS[t.got] : 0, late: g.results.at(-1).guesses[t.id] == null && t.station != null }));
  return { ms: clock.now - start, stopped: g.stopped, stops, final, teams };
}

function run({ teams, kind, levels }) {
  const rnd = rng32(teams * 7919 + (kind === 'barn' ? 3 : 5) + Math.round(levels[0] * 100));
  const room = newRoom(teams);
  const clock = { now: 1_800_000_000_000 };
  const admin = (m) => apply(room, null, m, true, clock.now, rnd);
  const A = { ms: [], lost: [], phone: [], n: 0, lostN: 0, knew: 0 };
  const B = { ms: [], lost: [], phone: [], stopped: [], stops: [], final: 0, late: 0, n: 0, lostN: 0, knew: 0 };
  let done = 0;
  while (done < N) {
    admin({ t: 'setGame', game: 'slutstation' });
    admin({ t: 'setLage', lage: kind });
    admin({ t: 'setPlats', on: false });
    admin({ t: 'start' });
    const g = room.slutstation;
    admin({ t: 'next' });
    while (g.step !== 'end' && done < N) {
      const ids = room.teams.map((t) => t.id);
      const model = plan(kind, ids, g.trip.clues.map((c) => c.text), levels, rnd);
      const a = before(kind, model);
      A.ms.push(a.ms);
      for (const t of a.teams) { A.phone.push(t.phone); if (t.station != null) { A.knew += 1; if (t.lost > 0) { A.lostN += 1; A.lost.push(t.lost); } } }
      const b = after(room, kind, model, rnd, clock);
      B.ms.push(b.ms);
      B.stopped.push(b.stopped);
      B.stops.push(b.stops);
      if (b.final) B.final += 1;
      for (const t of b.teams) { B.phone.push(t.phone); if (t.late) B.late += 1; if (t.station != null) { B.knew += 1; if (t.lost > 0) { B.lostN += 1; B.lost.push(t.lost); } } }
      done += 1;
      admin({ t: 'next' }); // nästa resa
    }
    admin({ t: 'endGame' });
  }
  return { A, B };
}

console.log(`Slutstation, ${N} resor per uppställning. Tider i sekunder.`);
console.log('');
console.log('                              resans längd        tåget står   stopp per   tappar poäng på    i mobilen medan     sista     hann inte');
console.log('uppställning                  snitt  90 %   max  stilla snitt  resa        knappandet         ledtrådar pågår     chansen   svara');
const rows = [];
for (const kind of ['vuxen', 'barn']) {
  for (const teams of [3, 4, 6]) rows.push({ teams, kind, levels: Array(teams).fill(1) });
}
rows.push({ teams: 4, kind: 'vuxen', levels: [1.5, 1, 1, 0.6] });
rows.push({ teams: 4, kind: 'vuxen', levels: [0.5, 0.5, 0.5, 0.5] });
for (const row of rows) {
  const { A, B } = run(row);
  const name = `${row.teams} lag, ${row.kind}${row.levels.some((x) => x !== 1) ? ` (nivå ${row.levels.join(' ')})` : ''}`;
  console.log(`${name.padEnd(28)}`);
  console.log(`  före: välj, sedan broms   ${sec(mean(A.ms))}  ${sec(pct(A.ms, 0.9))}  ${sec(Math.max(...A.ms))}  ${sec(0)}         ${'0,0'.padStart(4)}        ${share(A.lostN / Math.max(1, A.knew))} av lagen     ${sec(mean(A.phone))} s per lag        –          –`);
  console.log(`  efter: broms, sedan svar  ${sec(mean(B.ms))}  ${sec(pct(B.ms, 0.9))}  ${sec(Math.max(...B.ms))}  ${sec(mean(B.stopped))}         ${mean(B.stops).toFixed(1).replace('.', ',').padStart(4)}        ${share(B.lostN / Math.max(1, B.knew))} av lagen     ${sec(mean(B.phone))} s per lag     ${share(B.final / N)}    ${share(B.late / Math.max(1, B.knew))}`);
}
console.log('');
console.log('Tappar poäng på knappandet: lag som kom på svaret vid en station men fick en senare stations poäng.');
console.log('I mobilen medan ledtrådar pågår: tiden laget väljer eller håller in spaken medan tåget rullar.');
console.log('Siffrorna visar hur reglerna beter sig under antagandena överst i filen. De är inga mätningar.');
