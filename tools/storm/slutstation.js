// Reglerna i Slutstation: tusentals kvällar genom den riktiga spellogiken, med lag som spelar på olika sätt.
//
// Frågorna är de som avgör om reglerna håller som spel:
//   - Hur lång blir kvällen, och hur länge sitter ett lag och väntar på de andra?
//   - Varifrån kommer poängen: biljetterna, stämplarna, de falska biljetterna, tullen och frågorna?
//   - Lönar det sig att alltid bromsa direkt, eller att aldrig chansa? Då faller spelet ihop.
//   - Har kontrollanterna något att bedöma, eller är nästan varje biljett giltig?
//   - Vinner det bästa laget oftare, men inte alltid, och är kvällen öppen när den sista resan börjar?
//
// Lagens kunnande och fart är antaganden, inte mätningar:
//   - Vid varje station kommer ett lag på svaret med en viss sannolikhet (10, 20, 35, 55 och 85 % i allas resa, 15, 30,
//     50, 70 och 95 % i barnens), gånger lagets nivå. Ett lag som tror att det vet har fel en gång av sju. Det är talen
//     utan de sex biljetterna. Ligger de framme i allas resa är de tre sista 55, 75 och 95 %.
//   - Ledtråden läses upp (1,5 s och 0,42 s per ord) och laget pratar ihop sig i 6 s i snitt. Att välja på mobilen tar
//     4 till 10 s, att stämpla 3 till 9 s, att gömma 4 till 14 s och att välja väska 10 till 22 s.
//   - En chansning är rätt i ett fall av sex vid första saken i barnens resa och i hälften av fallen vid den sista. I
//     allas resa är den rätt i 5, 10, 20, 30 och 40 % av fallen, och bland de sex biljetterna i 30, 45 och 60 %.
//   - Ett lag som har biljett tutar sju gånger av tio, 1 till 8 s efter att tåget har börjat rulla. Ett lag vars ort
//     inte finns bland de sex biljetterna bokar om om det får.
//   - Kontrollanternas känsla för en biljett stämmer 65 gånger av 100. De räknar med att sju biljetter av tio är giltiga
//     och stämplar det som då lönar sig bäst. De hittar den smugglade saken 40 gånger av 100, mot 33 för den som väljer
//     på måfå. På kartan pekar ett lag i snitt 700 km fel, delat med nivån.
//
//   node tools/storm/slutstation.js [kvällar per uppställning]      (standard 300)
//   TUTA=0 stänger av ångvisslan i provet, och SEX=0 de sex biljetterna, så att det går att se vad var och en gör.

import { newRoom, apply, tick } from '../../server/room.js';
import { rng32 } from './scenarios.js';
import { POINTS, STATIONS, TRICK_POINTS, VALID_POINTS, lokAt } from '../../games/slutstation/game.js';
import { SIX_STATION, crossedAt, sixAt } from '../../games/slutstation/ledtradar.js';
import { readMs } from '../../public/slutstation-repliker.js';

const N = Number(process.argv[2]) || 300;
const SIX = process.env.SEX !== '0';
const TOOT = process.env.TUTA === '0' ? 0 : 0.7;
const six = (without, along) => without.map((p, k) => (SIX && k >= SIX_STATION ? along[k] : p));
const KNOW = { vuxen: six([0.10, 0.20, 0.35, 0.55, 0.85], [0.10, 0.20, 0.55, 0.75, 0.95]), barn: [0.15, 0.30, 0.50, 0.70, 0.95] };
const HUNCH = { vuxen: six([0.05, 0.10, 0.20, 0.30, 0.40], [0.05, 0.10, 0.30, 0.45, 0.6]), barn: [1 / 6, 1 / 5, 1 / 4, 1 / 3, 1 / 2] };
const WRONG = 1 / 7;
const CHECK = 0.65;
const VALID = 0.7;
const FIND = 0.4;
const MAP_KM = 700;
const STEP = 500; // så ofta går klockan i provet, i ms
const BAGS = ['portfolj', 'ryggsack', 'rullvaska'];

// Hur ett lag spelar: hur troligt det är att det bromsar vid station k utan att veta.
const STYLES = {
  väntar: () => 0,
  chansar: (k) => [0.05, 0.15, 0.25, 0.4, 0.6][k],
  'bromsar direkt': () => 1,
};

// Stämpeln: känslan stämmer oftast, och laget väger den mot hur vanliga giltiga biljetter är och vad stämplarna ger.
function stamp(valid, rnd) {
  const feels = rnd() < CHECK ? valid : !valid;
  const [yes, no] = feels ? [VALID * CHECK, (1 - VALID) * (1 - CHECK)] : [VALID * (1 - CHECK), (1 - VALID) * CHECK];
  return yes * VALID_POINTS >= no * TRICK_POINTS;
}

const mean = (list) => (list.length ? list.reduce((a, b) => a + b, 0) / list.length : 0);
const fix = (x, d = 1) => x.toFixed(d).replace('.', ',');
const share = (x) => `${(100 * x).toFixed(0)} %`;
const top = (scores) => { const m = Math.max(...Object.values(scores)); return Object.keys(scores).filter((id) => scores[id] === m); };

function evening({ styles, levels, lage = 'blandat', resor = 4 }, rnd) {
  const room = newRoom(styles.length);
  const clock = { now: 1_800_000_000_000 };
  const from = clock.now;
  const admin = (m) => apply(room, null, m, true, clock.now, rnd);
  const send = (team, m) => apply(room, null, { ...m, team }, true, clock.now, rnd);
  const between = (lo, hi) => clock.now + lo + rnd() * (hi - lo);
  admin({ t: 'setGame', game: 'slutstation' });
  admin({ t: 'setLage', lage });
  admin({ t: 'setResor', n: resor });
  admin({ t: 'start' });
  const g = room.slutstation;
  const ids = Object.keys(g.scores);
  const out = { idle: 0, toots: 0, from: { biljett: 0, stämpel: 0, 'falsk biljett': 0, tull: 0, fråga: 0 }, tickets: [], stamps: [], lead: null, stops: 0 };
  let here = '';
  let mind = {}; // vad varje lag vet och när det gör något härnäst
  let act = {};
  let lok = null;
  let before = { ...g.scores };
  while (g.step !== 'end') {
    if (!SIX && g.trip) g.trip.six = null;
    const key = `${g.journey}|${g.step}|${g.station}`;
    if (key !== here) {
      const [, was] = here.split('|');
      here = key;
      lok = null;
      if (was !== g.step) {
        act = {};
        if (g.step === 'arrive') {
          const r = g.results.at(-1);
          for (const x of Object.values(r.guesses)) { out.from[x?.right ? 'biljett' : 'falsk biljett'] += x?.points ?? 0; if (x && !x.auto) out.tickets.push(x); }
          for (const x of Object.values(r.stamps)) { out.from.stämpel += x.points; out.stamps.push(x); }
        }
        if (g.step === 'bags' || g.step === 'quizend') for (const id of ids) out.from[g.step === 'bags' ? 'tull' : 'fråga'] += g.scores[id] - before[id];
        if (g.step === 'platform' && g.journey === g.journeys - 1) out.lead = { ...g.scores };
        before = { ...g.scores };
      }
      if (g.step === 'ride') {
        const { kind } = g.trip;
        if (g.station === 0) mind = Object.fromEntries(ids.map((id) => [id, { knows: false }]));
        for (const id of ids) mind[id].toot = rnd() < TOOT ? 1000 + rnd() * 7000 : null; // så långt efter att tåget rullar
        const read = readMs(g.trip.clues[g.station].text);
        ids.forEach((id, i) => {
          const m = mind[id];
          const learned = !m.knows && rnd() < Math.min(0.98, KNOW[kind][g.station] * levels[i]);
          if (learned) Object.assign(m, { knows: true, right: rnd() >= WRONG });
          m.go = m.knows || rnd() < STYLES[styles[i]](g.station) ? clock.now + read - Math.log(1 - rnd()) * 6000 : null;
          m.learned = learned;
          // Laget ser att dess ort inte finns bland de sex biljetterna, och vet att den är fel.
          m.lost = Boolean(sixAt(g.trip, g.station)) && Boolean(g.tickets[id]?.id) && !g.trip.six.includes(g.tickets[id].id);
          if (m.lost) m.go ??= clock.now + read - Math.log(1 - rnd()) * 6000;
        });
      }
    }
    if (g.step === 'ride') {
      const { kind } = g.trip;
      const crossed = (id) => crossedAt(g.trip, g.tickets[id].station);
      const wrong = (id) => (sixAt(g.trip, g.tickets[id].station) ? g.trip.six.find((x) => x !== g.trip.id) : kind === 'barn' ? g.trip.tickets.find((x) => x !== g.trip.id && !crossed(id).has(x)) ?? g.trip.id : g.trip.id === 'rom' ? 'paris' : 'rom');
      ids.forEach((id) => {
        const m = mind[id];
        const k = g.tickets[id];
        if (!k && m.go != null && clock.now >= m.go) { if (send(id, { t: 'brake' }) === null) { if (g.stop?.at === clock.now) out.stops += 1; m.pickAt = null; } }
        // Laget chansade tidigare och har nu kommit på svaret: det bokar om, om det inte redan har gjort det i kväll.
        else if (k?.done && ((m.learned && m.right) || m.lost) && k.id !== g.trip.id && !g.rebooked[id] && clock.now >= m.go && POINTS[g.station] > 2 && send(id, { t: 'brake', re: true }) === null) { m.learned = m.lost = false; m.pickAt = null; }
        // Laget är klart och vill komma fram: det tutar en stund efter att tåget har börjat rulla.
        else if (k?.done && m.toot != null && !g.stop && !g.rush && clock.now >= (g.resumed?.station === g.station ? g.resumed.at : g.since) + m.toot) { if (send(id, { t: 'toot' }) === null) out.toots += 1; m.toot = null; }
        else if (k && !k.done) {
          m.pickAt ??= between(4000, 10_000);
          if (clock.now >= m.pickAt) {
            const ok = m.knows ? m.right : rnd() < HUNCH[kind][k.station];
            send(id, { t: 'pick', id: ok ? g.trip.id : wrong(id) });
            send(id, { t: 'done' });
          }
        }
        // Kontrollanterna: laget tittar på dem som bromsade och bestämmer sig.
        const onto = g.stop && !g.stamps[id] && (!k || k.done) ? ids.find((x) => x !== id && g.tickets[x]?.done && !g.tickets[x].auto && g.tickets[x].at >= g.stop.at) : null;
        if (onto) {
          m.stampAt ??= between(3000, 9000);
          if (clock.now >= m.stampAt) { send(id, { t: 'stamp', on: onto, ok: stamp(g.tickets[onto].id === g.trip.id, rnd) }); m.stampAt = null; }
        } else m.stampAt = null;
        if (k?.done && !onto) out.idle += STEP / ids.length; // laget är klart och väntar på de andra
      });
    } else if (['hide', 'search', 'quiz'].includes(g.step)) {
      ids.forEach((id, i) => {
        act[id] ??= between(...{ hide: [4000, 14_000], search: [10_000, 22_000], quiz: [5000, 15_000] }[g.step]);
        if (act[id] === true) { if (g.step === 'quiz') out.idle += STEP / ids.length; return; }
        if (clock.now < act[id]) return;
        act[id] = true;
        if (g.step === 'hide') send(id, { t: 'hide', bag: BAGS[Math.floor(rnd() * 3)] });
        else if (g.step === 'search') {
          const { hid } = Object.values(g.bags).find((b) => b.by === id);
          const others = BAGS.filter((b) => b !== hid);
          send(id, { t: 'open', bag: rnd() < FIND ? hid : others[Math.floor(rnd() * 2)] });
        } else {
          const km = (-Math.log(1 - rnd()) * MAP_KM * (g.q.kind === 'karta' ? 1 : 4)) / levels[i];
          const dir = rnd() * 2 * Math.PI;
          const lat = Math.max(-85, Math.min(85, g.q.answer.lat + (km * Math.cos(dir)) / 111));
          const lon = g.q.answer.lon + (km * Math.sin(dir)) / (111 * Math.max(0.2, Math.cos((g.q.answer.lat * Math.PI) / 180)));
          send(id, { t: 'answer', lat, lon: ((lon + 540) % 360) - 180 });
          send(id, { t: 'done' });
        }
      });
    }
    // Lokföraren trycker en stund efter att knappen har kommit fram. På perrongen och i början pratar alla en stund till.
    const at = lokAt(g);
    if (at != null) { lok ??= at + (['intro', 'platform'].includes(g.step) ? 8000 : 2000) + rnd() * 4000; if (clock.now >= lok) admin({ t: 'lok' }); }
    clock.now += STEP;
    tick(room, clock.now, rnd);
  }
  return { ...out, ids, scores: g.scores, minutes: (clock.now - from) / 60_000 };
}

function run(setup, n = N) {
  const rnd = rng32(JSON.stringify(setup).split('').reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7));
  return Array.from({ length: n }, () => evening(setup, rnd));
}
// Andelen kvällar som lag nummer i vinner. Lika räknas som en halv.
const wins = (list, i) => mean(list.map((e) => { const t = top(e.scores); return t.includes(e.ids[i]) ? 1 / t.length : 0; }));

console.log(`Slutstation, ${N} kvällar per uppställning. Siffrorna visar hur reglerna beter sig under antagandena överst i filen. De är inga mätningar.`);
console.log('\nHur lång är kvällen, och hur länge väntar ett lag på de andra?');
for (const [teams, resor] of [[2, 2], [2, 4], [2, 6], [4, 4], [6, 4]]) {
  const list = run({ styles: Array(teams).fill('chansar'), levels: Array(teams).fill(1), resor }, Math.ceil(N / 2));
  console.log(`  ${teams} lag, ${resor} resor: ${fix(mean(list.map((e) => e.minutes)))} minuter, varav varje lag väntar ${fix(mean(list.map((e) => e.idle)) / 60_000)}. Nödbroms ${fix(mean(list.map((e) => e.stops)) / resor)} och tuta ${fix(mean(list.map((e) => e.toots)) / resor)} gånger per resa.`);
}
const base = run({ styles: ['chansar', 'chansar'], levels: [1, 1] });
console.log('\nVarifrån kommer poängen? Två lag, fyra resor.');
const sum = Object.keys(base[0].from).map((k) => [k, mean(base.map((e) => e.from[k])) / 2]);
const all = sum.reduce((a, [, v]) => a + v, 0);
console.log(`  ${fix(all)} per lag och kväll: ${sum.map(([k, v]) => `${k} ${fix(v)} (${share(v / all)})`).join(', ')}`);
console.log('\nHar kontrollanterna något att bedöma? Andelen giltiga biljetter efter hur tidigt laget bromsade.');
const tickets = base.flatMap((e) => e.tickets);
console.log(`  ${Array.from({ length: STATIONS }, (_, k) => { const at = tickets.filter((x) => x.station === k); return `${POINTS[k]} poäng: ${share(mean(at.map((x) => Number(x.right))))}`; }).join(', ')}. Alla: ${share(mean(tickets.map((x) => Number(x.right))))}`);
const cries = base.flatMap((e) => e.stamps).filter((x) => !x.ok);
console.log(`  Kontrollanterna ropar tjuvåkare vid ${share(cries.length / Math.max(1, base.flatMap((e) => e.stamps).length))} av stämplarna, och har rätt i ${share(mean(cries.map((x) => Number(x.right))))} av de fallen.`);
console.log('\nVilket sätt att spela lönar sig? Två lika bra lag, och hur ofta det första vinner.');
for (const [a, b] of [['chansar', 'väntar'], ['bromsar direkt', 'väntar'], ['bromsar direkt', 'chansar']]) {
  const list = run({ styles: [a, b], levels: [1, 1] });
  console.log(`  ${a} mot ${b}: ${share(wins(list, 0))}, ${fix(mean(list.map((e) => e.scores[e.ids[0]])), 0)} mot ${fix(mean(list.map((e) => e.scores[e.ids[1]])), 0)} poäng`);
}
console.log('\nVinner det bästa laget, och är kvällen öppen in i det sista?');
for (const levels of [[1, 1], [1.3, 1], [1.5, 0.6], [1.4, 1, 1, 0.7]]) {
  const list = run({ styles: Array(levels.length).fill('chansar'), levels });
  const held = mean(list.filter((e) => top(e.lead).length === 1).map((e) => { const t = top(e.scores); return t.includes(top(e.lead)[0]) ? 1 / t.length : 0; }));
  const gap = mean(list.map((e) => { const s = Object.values(e.lead).sort((a, b) => b - a); return s[0] - s.at(-1); }));
  console.log(`  nivå ${levels.map((x) => fix(x)).join(' mot ')}: det första laget vinner ${share(wins(list, 0))}, det sista ${share(wins(list, levels.length - 1))}. Den som leder före sista resan vinner ${share(held)}. Då skiljer det ${fix(gap, 0)} poäng mellan först och sist.`);
}
