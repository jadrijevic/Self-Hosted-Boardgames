// Frågorna på plats i Slutstation: hela kvällar med kvällens program genom den riktiga spellogiken,
// med en fråga per resa (före) och med tre (efter: en bild, ett tal och kartan).
//
// Frågorna: hur stor del av poängen kommer från frågorna på plats? Hur ofta avgör de vem som vinner
// kvällen? Hur ofta går ett lag hem med noll poäng? Hur långt efter är det svagaste laget? Hur lång tid
// tar frågorna?
//
// Lagens kunnande och fart är antaganden, inte mätningar:
//   - Resan: vid varje station kommer ett lag på svaret med en viss sannolikhet (10, 20, 35, 55 och 85 %
//     i vuxenresan, 15, 30, 50, 70 och 95 % i barnresan), gånger lagets nivå. Laget bromsar då 2 till 12 s
//     in på stationen och svarar på 4 till 10 s. Ett lag som bromsar har fel en gång av sju. Ett lag som
//     aldrig kommer på svaret gissar i sista chansen (rätt en gång av tre i barnresan, en av tio annars).
//     Det är samma antaganden som i tools/storm/slutstation.js.
//   - Bildfrågan: laget väljer rätt bild 80 % av gångerna, gånger lagets nivå (högst 97 %).
//   - Talfrågan: laget gissar fel med en spridning på 15 % av knapparnas omfång, delat med lagets nivå.
//   - Kartfrågan: laget pekar i snitt 500 km fel, delat med lagets nivå. På en världskarta 3 000 km.
//   - Årtalsfrågan (bara före): en spridning på 15 år, delat med lagets nivå.
//   - Nitton gånger av tjugo svarar laget på en fråga på plats. Det tar 2 till 8 s för bilden och
//     4 till 14 s annars. Lokföraren trycker 1 till 4 s efter att knappen har kommit fram.
//
//   node tools/storm/platsfragor.js [kvällar per uppställning]      (standard 1000)

import { newRoom, apply, tick } from '../../server/room.js';
import { rng32 } from './scenarios.js';
import { STATIONS, lokReady } from '../../games/slutstation/game.js';
import { PROGRAM } from '../../games/slutstation/program.js';

const N = Number(process.argv[2]) || 1000;
const KNOW = { vuxen: [0.10, 0.20, 0.35, 0.55, 0.85], barn: [0.15, 0.30, 0.50, 0.70, 0.95] };
const WRONG = 1 / 7;
const GUESS = { vuxen: 0.1, barn: 1 / 3 };
const BILD = 0.8;
const TAL = 0.15;
const KARTA_KM = 500;
const VARLDEN_KM = 3000;
const AR = 15;
const ANSWERS = 0.95;
const STEP = 200;

const mean = (list) => (list.length ? list.reduce((a, b) => a + b, 0) / list.length : 0);
const fix = (x, d = 1) => x.toFixed(d).replace('.', ',');
const share = (x) => `${(100 * x).toFixed(0)} %`;
const gauss = (rnd) => Math.sqrt(-2 * Math.log(1 - rnd())) * Math.cos(2 * Math.PI * rnd());

// Lagets svar på en fråga på plats, som ett meddelande till spelet.
function answer(q, level, rnd) {
  if (q.input === 'pick') {
    const others = q.options.map((_, i) => i).filter((i) => i !== q.answer.i);
    return { t: 'svar', pick: rnd() < Math.min(0.97, BILD * level) ? q.answer.i : others[Math.floor(rnd() * others.length)] };
  }
  if (q.input === 'number') {
    const target = Array.isArray(q.answer.n) ? (q.answer.n[0] + q.answer.n[1]) / 2 : q.answer.n;
    const n = Math.round(target + (gauss(rnd) * TAL * (q.max - q.min)) / level);
    return { t: 'svar', n: Math.min(q.max, Math.max(q.min, n)) };
  }
  if (q.input === 'year') return { t: 'svar', year: Math.round(q.answer.year + (gauss(rnd) * AR) / level) };
  // En nål på kartan: ett avstånd åt ett slumpat håll.
  const wide = q.box[2] > 400; // världskartan för melodin och låten
  const km = (-Math.log(1 - rnd()) * (wide ? VARLDEN_KM : KARTA_KM)) / level;
  const dir = rnd() * 2 * Math.PI;
  const lat = Math.max(-85, Math.min(85, q.answer.lat + (km * Math.cos(dir)) / 111));
  const lon = q.answer.lon + (km * Math.sin(dir)) / (111 * Math.max(0.2, Math.cos((q.answer.lat * Math.PI) / 180)));
  return { t: 'svar', lat, lon: ((lon + 540) % 360) - 180 };
}

// En kväll genom spellogiken. Returnerar poängen från resorna och från frågorna på plats, per lag.
function evening(room, levels, rnd, clock) {
  const admin = (m) => apply(room, null, m, true, clock.now, rnd);
  const send = (id, m) => apply(room, null, { ...m, team: id }, true, clock.now, rnd);
  admin({ t: 'setGame', game: 'slutstation' });
  admin({ t: 'setProgram', id: 'jul2026' });
  admin({ t: 'start' });
  const g = room.slutstation;
  const ids = room.teams.map((t) => t.id);
  const onSite = Object.fromEntries(ids.map((id) => [id, 0]));
  let siteMs = 0;
  let key = '';
  let plan = {};
  let lokAt = null;
  let counted = null;
  admin({ t: 'next' });
  while (g.step !== 'end') {
    const now = clock.now;
    const here = `${g.journey}|${g.step}|${g.station}|${g.qn ?? 0}`;
    if (here !== key) {
      key = here;
      lokAt = null;
      if (g.step === 'ride') {
        // Vid resans början bestäms vid vilken station varje lag kommer på svaret.
        if (g.station === 0 && !g.stop) {
          plan = Object.fromEntries(ids.map((id, i) => {
            let station = null;
            for (let k = 0; k < STATIONS && station == null; k++) if (rnd() < Math.min(0.98, KNOW[g.trip.kind][k] * levels[i])) station = k;
            return [id, { station, at: null, pick: null, right: rnd() >= WRONG }];
          }));
        }
        for (const p of Object.values(plan)) if (p.station === g.station && p.at == null) p.at = now + 2000 + rnd() * 10_000;
      }
      if (g.step === 'plats') {
        plan = Object.fromEntries(ids.map((id, i) => [id, rnd() < ANSWERS ? { at: now + (g.q.input === 'pick' ? 2000 + rnd() * 6000 : 4000 + rnd() * 10_000), msg: answer(g.q, levels[i], rnd) } : null]));
      }
    }
    if (g.step === 'ride') {
      for (const [id, p] of Object.entries(plan)) {
        const l = g.locked[id];
        if (!l && p.at != null && now >= p.at && !g.stop?.final) send(id, { t: 'brake' });
        if (l && l.done === false) {
          p.pick ??= now + 4000 + rnd() * 6000;
          if (now >= p.pick) {
            const kind = g.trip.kind;
            const wrong = kind === 'barn' ? g.trip.tickets.find((x) => x !== g.trip.id) : g.trip.id === 'rom' ? 'paris' : 'rom';
            const ok = l.auto ? rnd() < GUESS[kind] : p.right;
            send(id, { t: 'pick', id: ok ? g.trip.id : wrong });
            send(id, { t: 'klar' });
          }
        }
      }
    } else if (g.step === 'plats') {
      for (const [id, p] of Object.entries(plan)) {
        if (p && !g.done[id] && now >= p.at) { send(id, p.msg); send(id, { t: 'klar' }); }
      }
      siteMs += STEP;
    } else if (g.step === 'platssvar') {
      // Poängen för frågan räknas en gång, när svaren visas.
      if (counted !== here) { counted = here; for (const id of g.q.result.won) onSite[id] += g.q.result.points; }
      siteMs += STEP;
    }
    // Lokföraren trycker en stund efter att knappen har kommit fram.
    if (['intro', 'arrive', 'platssvar'].includes(g.step) && lokReady(g, now)) {
      lokAt ??= now + 1000 + rnd() * 3000;
      if (now >= lokAt) admin({ t: 'lok' });
    }
    clock.now += STEP;
    tick(room, clock.now, rnd);
  }
  const total = { ...g.scores };
  const journeys = g.journeys;
  admin({ t: 'endGame' });
  return { ids, total, onSite, siteMs: siteMs / journeys };
}

function run(levels, three) {
  // Före: programmet utan sina egna frågor, så att spelet lottar en fråga per resa som förut.
  const saved = PROGRAM.jul2026.resor.map((r) => r.plats);
  if (!three) for (const r of PROGRAM.jul2026.resor) delete r.plats;
  const rnd = rng32(levels.length * 104_729 + Math.round(levels[0] * 100) + Math.round(levels.at(-1) * 10));
  const room = newRoom(levels.length);
  const clock = { now: 1_800_000_000_000 };
  const out = { ride: [], site: [], decided: 0, zero: 0, teams: 0, weak: [], best: [], siteMs: [] };
  for (let n = 0; n < N; n++) {
    const e = evening(room, levels, rnd, clock);
    const ride = Object.fromEntries(e.ids.map((id) => [id, e.total[id] - e.onSite[id]]));
    for (const id of e.ids) { out.ride.push(ride[id]); out.site.push(e.onSite[id]); out.teams += 1; if (e.total[id] === 0) out.zero += 1; }
    const top = (scores) => { const m = Math.max(...Object.values(scores)); return e.ids.filter((id) => scores[id] === m); };
    // Frågorna avgör kvällen när ingen av dem som vinner hade lett på resornas poäng.
    if (!top(e.total).some((id) => top(ride).includes(id))) out.decided += 1;
    out.weak.push(e.total[e.ids.at(-1)]);
    out.best.push(e.total[e.ids[0]]);
    out.siteMs.push(e.siteMs);
  }
  PROGRAM.jul2026.resor.forEach((r, i) => { if (saved[i]) r.plats = saved[i]; });
  return out;
}

console.log(`Frågorna på plats i kvällens program, ${N} kvällar per uppställning. Fyra resor per kväll.`);
console.log('');
console.log('                                   poäng per lag och kväll     andel     frågorna    lag med      sista laget mot   på plats');
console.log('uppställning                       resorna      på plats       på plats  avgör       noll poäng   första laget      per resa');
const rows = [
  { name: '3 lag, lika', levels: [1, 1, 1] },
  { name: '4 lag, lika', levels: [1, 1, 1, 1] },
  { name: '6 lag, lika', levels: [1, 1, 1, 1, 1, 1] },
  { name: '4 lag, nivå 1,5 1 1 0,6', levels: [1.5, 1, 1, 0.6] },
  { name: '4 lag, nivå 0,5 0,5 0,5 0,5', levels: [0.5, 0.5, 0.5, 0.5] },
];
for (const row of rows) {
  console.log(row.name);
  for (const three of [false, true]) {
    const r = run(row.levels, three);
    const ride = mean(r.ride);
    const site = mean(r.site);
    const uneven = row.levels[0] !== row.levels.at(-1);
    console.log(`  ${(three ? 'efter: tre frågor per resa' : 'före: en fråga per resa').padEnd(33)}${fix(ride).padStart(6)}       ${fix(site).padStart(6)}         ${share(site / (ride + site)).padStart(5)}     ${share(r.decided / N).padStart(5)}       ${share(r.zero / r.teams).padStart(5)}        ${(uneven ? share(mean(r.weak) / mean(r.best)) : '–').padStart(5)}             ${fix(mean(r.siteMs) / 1000, 0).padStart(3)} s`);
  }
}
console.log('');
console.log('Frågorna avgör: kvällar där ingen av vinnarna hade lett om bara resornas poäng räknades.');
console.log('Sista laget mot första laget: det svagaste lagets poäng som andel av det starkaste lagets, i uppställningen med olika nivå.');
console.log('Siffrorna visar hur reglerna beter sig under antagandena överst i filen. De är inga mätningar.');
