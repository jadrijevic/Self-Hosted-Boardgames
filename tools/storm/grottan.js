// Balans och tid för Grottan: tusentals kvällar genom den riktiga spellogiken, med personer som väljer var för sig.
//
// Frågorna: hur ofta rasar det, hur många val får var och en, hur länge väntar den som har gått hem, är det avgjort
// före den sista grottan, och lönar det sig att alltid vara försiktig eller alltid modig?
//
// Hur en person väljer är ett antagande: var och en jämför risken att tappa det den bär med det nästa fynd kan ge, och
// har ett eget mod för kvällen. Den som har en lagkamrat hemma lyssnar på den. De andra lagens prat räknas inte med.
// Tiderna är spelets egna, och betänketiden är gissad till 2–9 sekunder.
//
//   node tools/storm/grottan.js [kvällar per uppställning]      (standard 1000)

import { newRoom, addDevice, apply, tick } from '../../server/room.js';
import { rng32 } from './scenarios.js';
import { CAVES, LAST, LOOT, TREASURES } from '../../games/grottan/game.js';

const N = Number(process.argv[2]) || 1000;

// Vill personen gå hem nu? nerve är modet: 1 väger risken mot nästa fynd och inget mer, mer än 1 räknar med fynden efter det.
export function wantsHome(g, e, nerve, rnd) {
  const mates = g.inside.filter((id) => g.crew.find((x) => x.id === id).team === e.team).length;
  const carry = g.pack[e.team] / mates;
  let danger = g.deck.filter((c) => c.kind === 'hazard' && g.path.some((p) => p.hazard === c.hazard)).length / Math.max(1, g.deck.length);
  // En lagkamrat som gick hem såg en vaken fara snart: då är det bråttom.
  const told = g.crew.some((x) => x.team === e.team && g.saw[x.id]?.card.kind === 'hazard' && g.saw[x.id].n >= g.path.length && g.path.some((p) => p.hazard === g.saw[x.id].card.hazard));
  if (told) danger = Math.max(danger, 0.4);
  const next = LOOT[Math.min(g.path.length, LOOT.length - 1)] * (g.cave === CAVES - 1 ? LAST : 1) * (g.deck.filter((c) => c.kind === 'gems').length / Math.max(1, g.deck.length));
  // Personens del av nästa skatt: ett litet lag har lika stor del som ett stort, delat på färre.
  const size = (team) => g.crew.filter((x) => x.team === team).length;
  const gain = next / size(e.team) / g.inside.reduce((sum, id) => sum + 1 / size(g.crew.find((x) => x.id === id).team), 0);
  const statue = g.path.some((c) => c.kind === 'statue' && !c.taken) && carry > 0 && rnd() < 0.12; // någon försöker smita med statyn
  return statue || (carry > 0 && danger * carry > (1 - danger) * gain * nerve);
}

// En kväll. sizes är lagens storlek och nerves en funktion som ger var och en sitt mod.
function evening(sizes, nerveOf, rnd) {
  const room = newRoom(sizes.length);
  let now = 1e12;
  const admin = (m) => apply(room, null, m, true, now, rnd);
  admin({ t: 'setGame', game: 'grottan' });
  room.teams.forEach((t, k) => Array.from({ length: sizes[k] }, (_, i) => {
    addDevice(room, `tok-${t.id}-${i}`, `d-${t.id}-${i}`);
    apply(room, `tok-${t.id}-${i}`, { t: 'choose', role: 'team', team: t.id }, false, now, rnd);
  }));
  admin({ t: 'start' });
  const g = room.grottan;
  const from = now;
  const ids = room.teams.map((t) => t.id);
  const nerve = {};
  const out = { busts: 0, cards: 0, picks: {}, idle: {}, before: null, statues: 0, crowds: 0, solo: 0, scores: null };
  now += 45_000; // uppläsningen, och alla hittar sina mobiler
  admin({ t: 'lok' });
  for (const e of g.crew) { nerve[e.id] = nerveOf(ids.indexOf(e.team), rnd); out.picks[e.id] = 0; out.idle[e.id] = 0; }
  const wait = (ms) => { for (const e of g.crew) if (!g.inside.includes(e.id)) out.idle[e.id] += ms; now += ms; };
  for (let guard = 0; guard < 3000 && g.step !== 'end'; guard++) {
    if (g.step === 'choose') {
      const inside = [...g.inside];
      const homes = inside.map((id) => wantsHome(g, g.crew.find((e) => e.id === id), nerve[id], rnd));
      const think = Math.min(g.endsAt - g.opens, ...[Math.max(...inside.map(() => 2_000 + 7_000 * rnd() ** 1.6))]);
      wait(g.opens - now + think);
      if (inside.length === 1) out.solo += 1;
      inside.forEach((id, k) => { if (g.step === 'choose') { out.picks[id] += 1; admin({ t: homes[k] ? 'home' : 'deep', who: id }); } });
      wait(Math.max(0, g.endsAt - now));
    } else {
      if (g.step === 'bust') out.busts += 1;
      if (g.step === 'turn' && g.left.gold) out.statues += 1;
      if (g.step === 'turn' && g.left.crowd) out.crowds += 1;
      if (g.step === 'camp' && g.cave === CAVES - 2) out.before = { ...g.tent };
      if (['turn', 'bust', 'walk', 'enter'].includes(g.step)) wait(g.endsAt - now); else { now += 14_000; admin({ t: 'lok' }); continue; }
    }
    if (g.step !== 'choose') out.cards += ['enter', 'walk'].includes(g.step) || (g.step === 'turn' && g.inside.length) ? 1 : 0;
    tick(room, now, rnd);
    if (g.step === 'choose' && g.endsAt <= now) tick(room, now, rnd);
  }
  out.scores = ids.map((id) => g.tent[id] + g.best[id] / 1e4);
  out.minutes = (now - from) / 60_000;
  out.ids = ids;
  return out;
}

const avg = (a) => a.reduce((x, y) => x + y, 0) / Math.max(1, a.length);
export function study(sizes, nerveOf, label) {
  const rnd = rng32(label.length * 7919 + sizes.length);
  const wins = sizes.map(() => 0);
  const r = { minutes: [], busts: [], cards: [], picks: [], idle: [], statues: [], crowds: [], solo: [], lead: 0, ties: 0, margin: [], top: [] };
  for (let i = 0; i < N; i++) {
    const e = evening(sizes, nerveOf, rnd);
    const top = Math.max(...e.scores);
    const won = e.scores.map((x, k) => (x === top ? k : -1)).filter((k) => k >= 0);
    for (const k of won) wins[k] += 1 / won.length;
    if (won.length > 1) r.ties += 1;
    const before = e.ids.map((id) => e.before[id]);
    const led = before.map((x, k) => (x === Math.max(...before) ? k : -1)).filter((k) => k >= 0);
    r.lead += led.length === 1 && won.includes(led[0]) ? 1 : led.length > 1 ? 0.5 : 0;
    for (const k of ['minutes', 'busts', 'cards', 'statues', 'crowds', 'solo']) r[k].push(e[k]);
    r.picks.push(avg(Object.values(e.picks)));
    r.idle.push(avg(Object.values(e.idle)) / 60_000);
    r.top.push(top);
    r.margin.push((top - Math.min(...e.scores)) / Math.max(1, top));
  }
  return { ...r, wins };
}

const f1 = (x) => x.toFixed(1).replace('.', ',');
const pct = (x) => `${Math.round(100 * x)} %`;
export const mixed = (team, rnd) => 0.6 + 1.1 * rnd();
if (process.argv[1]?.endsWith('storm/grottan.js')) {
  console.log(`${N} kvällar per uppställning. ${TREASURES} skatter, ${CAVES} grottor, den sista värd ${LAST} gånger mer.\n`);
  console.log('1. Kvällen i stort, när var och en har sitt eget mod');
  console.log('   lag och personer   minuter  fynd per grotta  ras per kväll  egna val  hemma, min  ensam kvar  statyn tagen  trängsel  ledaren före sista vinner  lika');
  for (const [name, sizes] of [['2 och 2', [2, 2]], ['4 och 4', [4, 4]], ['6 och 6', [6, 6]], ['8 och 8', [8, 8]], ['3 x 4', [4, 4, 4]], ['4 x 4', [4, 4, 4, 4]], ['6 x 2', [2, 2, 2, 2, 2, 2]], ['4 och 6', [4, 6]], ['1 och 1', [1, 1]], ['1 och 2', [1, 2]]]) {
    const r = study(sizes, mixed, `stor-${name}`);
    console.log(`   ${name.padEnd(17)}  ${f1(avg(r.minutes)).padEnd(7)}  ${f1(avg(r.cards) / CAVES).padEnd(15)}  ${f1(avg(r.busts)).padEnd(13)}  ${f1(avg(r.picks)).padEnd(8)}  ${f1(avg(r.idle)).padEnd(10)}  ${f1(avg(r.solo)).padEnd(10)}  ${f1(avg(r.statues)).padEnd(12)}  ${f1(avg(r.crowds)).padEnd(8)}  ${pct(r.lead / N).padEnd(26)}  ${pct(r.ties / N)}   ${sizes.length === 2 ? `första laget vinner ${pct(r.wins[0] / N)}, vinnaren har ${Math.round(avg(r.top))}` : ''}`);
  }
  console.log('\n2. Ett lag med ett annat mod mot ett lag med blandat mod, 6 och 6. Andel vinster, 50 % är jämnt');
  for (const [name, a] of [['försiktiga (0,5)', 0.5], ['räknar bara på nästa fynd (1,0)', 1], ['modiga (1,6)', 1.6], ['mycket modiga (2,5)', 2.5], ['dumdristiga (4)', 4], ['går aldrig hem', 1e9]]) {
    const r = study([6, 6], (team, rnd) => (team === 0 ? a : mixed(team, rnd)), `mod-${name}`);
    console.log(`   ${name.padEnd(31)} vinner ${pct(r.wins[0] / N)}, ras per kväll ${f1(avg(r.busts))}`);
  }
}
