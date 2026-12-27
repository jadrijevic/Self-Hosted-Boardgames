// Tid och delaktighet i Kludd: tusentals kvällar genom den riktiga spellogiken, med personer som tar mobilen, ritar och svarar.
//
// Frågorna: hur lång blir kvällen, hur många är med i varje runda, hur många mobiler ligger tomma medan andra ritar, och
// hur länge väntar rummet på det sista laget när det är dags att svara?
//
// Hur fort en person är är ett antagande: att ta mobilen tar 2–9 sekunder, att rita 14–26, att välja plump 4–12 och att
// svara på en fråga 3–12. Var femte är hälften så snabb. Går mobilen runt i laget kommer 3 sekunder till per fråga.
// Tiderna i övrigt är spelets egna. Vad någon minns och hur roligt det är säger simuleringen inget om.
//
//   node tools/storm/kludd.js [kvällar per uppställning]      (standard 1000)

import { newRoom, addDevice, apply, tick } from '../../server/room.js';
import { rng32 } from './scenarios.js';
import { LOOK_MS, ROUNDS } from '../../games/kludd/game.js';

const N = Number(process.argv[2]) || 1000;
const STROKE = [100, 100, 400, 500, 800, 300];

// En kväll. sizes är lagens storlek och phones hur många mobiler varje lag har.
function evening(sizes, phones, drawers, rnd) {
  const room = newRoom(sizes.length);
  let now = 1e12;
  const from = now;
  const send = (token, m) => apply(room, token, m, false, now, rnd);
  const admin = (m) => apply(room, null, m, true, now, rnd);
  admin({ t: 'setGame', game: 'kludd' });
  const slow = {};
  room.teams.forEach((t, k) => {
    for (let i = 0; i < phones; i++) { addDevice(room, `${t.id}-${i}`, `d-${t.id}-${i}`); send(`${t.id}-${i}`, { t: 'choose', role: 'team', team: t.id }); }
    for (let i = 0; i < sizes[k]; i++) send(`${t.id}-${i % phones}`, { t: 'person', name: `N${k}.${i}` });
  });
  for (const p of room.people) slow[p.id] = rnd() < 0.2;
  const tokenOf = Object.fromEntries(Object.entries(room.devices).map(([token, d]) => [d.id, token]));
  admin({ t: 'start' });
  const s = room.kludd;
  admin({ t: 'drawers', value: drawers });
  const run = (ms) => { const end = now + Math.max(0, ms); while (now < end) { now = Math.min(end, now + 500); tick(room, now, rnd); } };
  now += 30_000; // uppläsningen, och alla hittar sina mobiler
  admin({ t: 'lok' });
  const took = (a, b, p) => (a + (b - a) * rnd()) * (p && slow[p] ? 2 : 1) * 1000;
  const out = { active: [], silent: 0, dead: 0, wait: [], guess: [], right: 0, questions: 0 };
  let busy = new Set(); // de som har ritat eller svarat i rundan
  let round = 0;
  for (let guard = 0; guard < 400 && s.step !== 'end'; guard++) {
    if (s.round !== round) { out.active.push(busy.size / room.people.length); busy = new Set(); round = s.round; }
    const step = s.step;
    if (step === 'card' || step === 'splat') run(s.endsAt - now);
    else if (step === 'draw') {
      const link = s.link;
      const began = now;
      // Var och en som ska rita: den i laget som har ritat minst och inte har sett bilden.
      const jobs = [];
      for (const t of room.teams) {
        const taken = new Set();
        for (const p of s.papers.filter((x) => x.team === t.id)) {
          const folk = room.people.filter((x) => x.team === t.id && !taken.has(x.id) && !p.eyes.includes(x.id));
          const who = (folk.length ? folk : room.people.filter((x) => x.team === t.id && !taken.has(x.id))).sort((a, b) => (s.turns[a.id] ?? 0) - (s.turns[b.id] ?? 0) || rnd() - 0.5)[0];
          if (!who) continue;
          taken.add(who.id);
          jobs.push({ who, token: `${t.id}-${jobs.filter((j) => j.who.team === t.id).length % phones}`, at: now + took(2, 9, who.id), draw: Math.min(33_000, took(14, 26, who.id)), state: 'wait' });
        }
      }
      while (s.step === 'draw' && s.link === link) {
        for (const j of jobs) {
          if (j.state === 'wait' && now >= j.at) { if (!send(j.token, { t: 'open', person: j.who.id })) { j.state = 'draw'; j.done = now + LOOK_MS + j.draw; busy.add(j.who.id); } else j.state = 'none'; }
          else if (j.state === 'draw' && now >= j.done) { send(j.token, { t: 'stroke', points: STROKE, c: 0 }); send(j.token, { t: 'done' }); j.state = 'none'; }
        }
        run(500);
      }
      // Mobiler utan bild i handen. Smygtittar de har de något att se, annars bara vem som ritar.
      const free = room.teams.length * phones - s.papers.length;
      out.silent += Math.max(0, free) * (now - began);
      out.dead += room.teams.length * phones * (now - began);
    } else if (step === 'blot') {
      const jobs = Object.keys(tokenOf).map((dev) => ({ dev, at: now + took(4, 12) }));
      const pickOf = Object.fromEntries(Object.entries(s.blots).map(([id, b]) => [id, b.offer[Math.floor(rnd() * 3)]]));
      while (s.step === 'blot') {
        for (const j of jobs) if (!j.done && now >= j.at) { j.done = true; const id = room.devices[tokenOf[j.dev]].team; send(tokenOf[j.dev], { t: 'blot', id: rnd() < 0.6 ? pickOf[id] : s.blots[id].offer[Math.floor(rnd() * 3)] }); }
        run(500);
      }
    } else if (step === 'guess') {
      const began = now;
      // Med egna frågor svarar var och en på sin. Annars svarar lagets snabbaste på allt om en bild, och den näst snabbaste
      // på den andra om laget har två bilder.
      const jobs = [];
      for (const t of room.teams) {
        const folk = room.people.filter((x) => x.team === t.id);
        const order = folk.map((x) => ({ x, r: rnd() + (slow[x.id] ? 1 : 0) })).sort((a, b) => a.r - b.r).map((o) => o.x);
        const at = {};
        for (const [i, p] of s.papers.filter((x) => x.team === t.id && x.drawings.some(Boolean)).entries()) for (const c of Object.keys(p.picture)) {
          const fast = [order[0], order.find((x) => x.dev !== order[0].dev) ?? order[0]][i];
          const who = p.asks ? room.people.find((x) => x.id === p.asks[c]?.person) ?? fast : fast;
          const dev = p.asks ? who.dev : fast.dev;
          at[dev] = (at[dev] ?? now + 3_000) + took(3, 12, who.id) + (phones === 1 && p.asks ? 3_000 : 0);
          jobs.push({ team: t.id, token: tokenOf[dev], who, at: at[dev], m: { t: 'answer', paper: p.id, cat: c, id: rnd() < 2 / 3 ? p.picture[c] : p.options[c].find((o) => o !== p.picture[c]) } });
        }
      }
      out.questions += jobs.length;
      let first = null;
      const left = (id) => jobs.some((j) => j.team === id && !j.done);
      while (s.step === 'guess') {
        for (const j of jobs) if (!j.done && now >= j.at) { j.done = true; if (!send(j.token, j.m)) { busy.add(j.who.id); out.right += 1; } }
        if (first == null && room.teams.some((t) => !left(t.id))) first = now;
        run(500);
      }
      out.guess.push(now - began);
      out.wait.push(first == null ? 0 : now - first);
    } else if (step === 'show') { run(4_000 + 4_000 * rnd()); if (s.step === 'show') admin({ t: 'lok' }); } else { run(9_000); if (s.step === step) admin({ t: 'lok' }); }
  }
  out.active.push(busy.size / room.people.length);
  out.minutes = (now - from) / 60_000;
  return out;
}

const avg = (a) => a.reduce((x, y) => x + y, 0) / Math.max(1, a.length);
export function study(sizes, phones, drawers, label) {
  const rnd = rng32(label.length * 7919 + sizes.length * 31 + phones);
  const r = { minutes: [], active: [], silent: 0, dead: 0, wait: [], guess: [], right: 0, questions: 0 };
  for (let i = 0; i < N; i++) {
    const e = evening(sizes, phones, drawers, rnd);
    r.minutes.push(e.minutes);
    for (const k of ['active', 'wait', 'guess']) r[k].push(...e[k]);
    for (const k of ['silent', 'dead', 'right', 'questions']) r[k] += e[k];
  }
  return r;
}

const f1 = (x) => x.toFixed(1).replace('.', ',');
const pct = (x) => `${Math.round(100 * x)} %`;
if (process.argv[1]?.endsWith('storm/kludd.js')) {
  console.log(`${N} kvällar per uppställning, ${ROUNDS} rundor och tre tecknare per bild.\n`);
  console.log('lag och personer  mobiler per lag  minuter  med i rundan  mobiler utan bild  svara, s  väntan på det sista laget, s  hann svara');
  for (const [name, sizes, phones] of [['3 och 3', [3, 3], 1], ['6 och 6', [6, 6], 1], ['6 och 6', [6, 6], 2], ['6 och 6', [6, 6], 4], ['8 och 8', [8, 8], 2], ['8 och 8', [8, 8], 8], ['4 x 4', [4, 4, 4, 4], 1], ['4 x 4', [4, 4, 4, 4], 3], ['6 x 3', [3, 3, 3, 3, 3, 3], 1]]) {
    const r = study(sizes, phones, 3, `${name}${phones}`);
    console.log(`${name.padEnd(16)}  ${String(phones).padEnd(15)}  ${f1(avg(r.minutes)).padEnd(7)}  ${pct(avg(r.active)).padEnd(12)}  ${pct(r.silent / r.dead).padEnd(17)}  ${f1(avg(r.guess) / 1000).padEnd(8)}  ${f1(avg(r.wait) / 1000).padEnd(27)}  ${pct(r.right / r.questions)}`);
  }
}
