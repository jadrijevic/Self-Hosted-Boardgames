// Längd och jämnhet för Låtlinjen: tusentals kvällar genom den riktiga spellogiken, i båda sätten att spela.
//
// Frågorna: hur många låtar och minuter tar en kväll? Hur ofta tar låtarna slut före målet? Hur ofta
// slutar det lika i topp? Vinner det lag som kan mest oftare än de andra, men inte alltid? Spelar det
// någon roll var i turordningen ett lag står? Hur ofta blir en låt snodd, och räcker polletterna?
//
// Lagens kunnande är antaganden, inte mätningar. Ett lag gissar låtens år med ett fel som har två delar:
// en del som alla lag delar (låten låter äldre eller yngre än den är, 4 år i spridning) och en egen del
// (lagets nivå, 10 år i spridning om inget annat sägs). Laget lägger låten där gissningen hamnar.
// Ett lag som inte står i tur utmanar sju gånger av tio när dess egen gissning hamnar på en annan plats,
// och gissar artisten rätt 55 gånger av 100. Bilden till en barnlåt svarar det rätt på 85 gånger av 100, för där hjälper
// barnen till. Ett lag med tre polletter köper låten var fjärde gång.
// Tiderna är gissade: 40 s per låt när alla lägger samtidigt, 35 s när ett lag lägger, 12 s för stölden,
// 15 s för svaret och 60 s för början.
//
// I del 1–6 svarar en person för varje lag, som före omröstningen. I del 7 har varje person en egen mobil och ett eget
// fel, och rösterna går genom den riktiga omröstningen: flest röster gäller, och lagen som väntar gissar i smyg.
//
//   node tools/storm/latlinjen.js [kvällar per uppställning] [delar]      (standard 2000 och alla delar, annars till exempel 2,7)

import { addDevice, newRoom, apply, tick } from '../../server/room.js';
import { rng32 } from './scenarios.js';
import { LATAR } from '../../games/latlinjen/latar.js';
import { BUY, HOLD_MS, LISTEN_MS, NEXT_AFTER_MS, RUSH, STEAL_MS } from '../../games/latlinjen/game.js';

const N = Number(process.argv[2]) || 2000;
const PARTS = process.argv[3]?.split(',');
const part = (n, run) => { if (!PARTS || PARTS.includes(String(n))) run(); };
const OWN = 10; // spridningen i lagets eget fel, i år
const SHARED = 4; // spridningen i det fel som alla lag delar, i år
const BOLD = 0.7; // hur ofta ett lag utmanar när det tror att laget i tur har fel
const ARTIST = 0.55;
const PICTURE = 0.85;
const BUYS = 0.25;
const gauss = (rnd) => Math.sqrt(-2 * Math.log(1 - rnd())) * Math.cos(2 * Math.PI * rnd());
// Platsen i en linje där ett år hör hemma.
const gap = (line, year) => { let k = 0; while (k < line.length && LATAR[line[k]].year <= year) k++; return k; };

// Ett lag låser när det har så här många olåsta låtar.
const LOCK_AT = 2;
function evening({ teams, target, steal, levels, lockAt = Array(teams).fill(LOCK_AT) }, rnd) {
  const room = newRoom(teams);
  let now = 0;
  const admin = (m) => apply(room, null, m, true, now, rnd);
  admin({ t: 'setGame', game: 'latlinjen' });
  admin({ t: 'setMal', n: target });
  admin({ t: 'setSteal', on: steal });
  room.speakers = [{ id: 'media_player.rummet', name: 'Rummet', area: null, lights: [] }];
  admin({ t: 'setHogtalare', id: 'media_player.rummet' });
  admin({ t: 'start' });
  const g = room.latlinjen;
  const ids = room.teams.map((t) => t.id);
  const sigma = Object.fromEntries(ids.map((id, k) => [id, levels[k]]));
  const out = { seconds: 60, bought: 0, songs: 0, spotRight: 0, stolen: 0, nobody: 0, chances: 0, broke: 0, challenges: 0, pics: 0, first: null };
  let guess = {};
  for (let guard = 0; guard < 2000 && g.step !== 'end'; guard++) {
    now += 1000;
    if (g.step === 'intro') { admin({ t: 'next' }); continue; }
    if (g.step === 'listen') {
      out.songs += 1;
      if (out.first == null) out.first = g.spot;
      const year = LATAR[g.song].year + SHARED * gauss(rnd);
      guess = Object.fromEntries(ids.map((id) => [id, year + sigma[id] * gauss(rnd)]));
      const right = g.pics ? LATAR[g.song].bild : LATAR[g.song].artist;
      for (const id of ids) if (!steal || g.picks[id].quiz || g.pics) admin({ t: 'artist', team: id, name: rnd() < (g.pics ? PICTURE : ARTIST) ? right : g.options.find((o) => o !== right) });
      if (g.pics) out.pics += 1;
      out.had = { ...g.tokens };
      const turn = steal ? [g.spot] : ids;
      for (const id of turn) {
        if (g.step !== 'listen') break;
        if ((g.tokens[id] ?? 0) >= BUY && rnd() < BUYS) admin({ t: 'buy', on: true, team: id });
        else admin({ t: 'place', slot: gap(g.lines[id], guess[id]), team: id });
        admin({ t: 'lock', team: id });
      }
      out.seconds += steal ? 35 : 40;
      if (g.step === 'listen') admin({ t: 'next' });
      continue;
    }
    if (g.step === 'steal') {
      out.seconds += 12;
      const mine = g.picks[g.spot].slot;
      // Lagen trycker i slumpad ordning: den som är först får platsen.
      for (const id of ids.filter((x) => x !== g.spot).sort(() => rnd() - 0.5)) {
        if (g.step !== 'steal' || g.picks[id].locked) continue;
        const k = gap(g.lines[g.spot], guess[id]);
        const taken = ids.some((x) => g.picks[x].slot === k);
        if (k !== mine && !taken && rnd() < BOLD) { out.challenges += 1; admin({ t: 'steal', slot: k, team: id }); } else admin({ t: 'pass', team: id });
      }
      if (g.step === 'steal') admin({ t: 'next' });
      continue;
    }
    if (g.step === 'reveal') {
      out.seconds += 15;
      if (steal) {
        const r = g.result;
        if (r[g.spot].bought) out.bought += 1; if (r[g.spot].right) out.spotRight += 1; else if (ids.some((id) => r[id].stole)) out.stolen += 1; else out.nobody += 1;
        for (const id of ids) if (id !== g.spot && !r[g.spot].bought) { out.chances += 1; if (out.had?.[id] === 0) out.broke += 1; }
      }
      if (g.choice === 'pick') admin({ t: g.loose.length + 1 >= lockAt[ids.indexOf(g.spot)] ? 'bank' : 'more' });
      else admin({ t: 'next' });
    }
  }
  const counts = ids.map((id) => g.lines[id].length);
  const top = Math.max(...counts);
  out.longest = top;
  const winners = ids.filter((id, k) => counts[k] === top);
  return { ...out, ids, counts, winners, reached: top >= target, tokens: ids.map((id) => g.tokens[id]) };
}

function study(setup, label) {
  const rnd = rng32(label.length * 7919 + setup.teams * 31 + setup.target);
  const r = { minutes: [], bought: 0, songs: 0, out: 0, ties: 0, wins: Array(setup.teams).fill(0), seat: Array(setup.teams).fill(0), spotRight: 0, stolen: 0, nobody: 0, chances: 0, broke: 0, challenges: 0, pics: 0, tokens: 0, longest: 0, extra: 0 };
  for (let i = 0; i < N; i++) {
    const e = evening(setup, rnd);
    r.minutes.push(e.seconds / 60);
    r.songs += e.songs;
    r.longest = Math.max(r.longest, e.longest);
    if (e.longest > setup.target) r.extra += 1;
    if (!e.reached) r.out += 1;
    if (e.winners.length > 1) r.ties += 1;
    for (const id of e.winners) r.wins[e.ids.indexOf(id)] += 1 / e.winners.length;
    // Vinsterna per plats i turordningen, räknat från laget som började.
    const f = e.ids.indexOf(e.first);
    if (f >= 0) for (const id of e.winners) r.seat[(e.ids.indexOf(id) - f + setup.teams) % setup.teams] += 1 / e.winners.length;
    for (const k of ['bought', 'spotRight', 'stolen', 'nobody', 'chances', 'broke', 'challenges', 'pics']) r[k] += e[k];
    r.tokens += e.tokens.reduce((a, b) => a + b, 0) / e.tokens.length;
  }
  r.minutes.sort((a, b) => a - b);
  return r;
}

const pct = (x) => `${Math.round(100 * x)} %`;
const mean = (list) => list.reduce((a, b) => a + b, 0) / list.length;
const even = (teams, own = OWN) => Array(teams).fill(own);
console.log(`${N} kvällar per uppställning genom den riktiga spellogiken. Lagens kunnande är antaganden.\n`);

const stealLine = (r) => `${pct(r.spotRight / r.songs).padEnd(11)}${pct(r.bought / r.songs).padEnd(7)}${pct(r.stolen / r.songs).padEnd(7)}${pct(r.nobody / r.songs).padEnd(7)}${(r.challenges / r.songs).toFixed(2).padEnd(11)}${pct(r.broke / Math.max(1, r.chances)).padEnd(14)}${(r.tokens / N).toFixed(1)}`;
const STEAL_HEAD = 'i tur rätt  köpt   snodd  ingen  utmaningar  utan pollett  polletter kvar';

part(1, () => {
  console.log('1. Alla samtidigt');
  console.log('   lag  mål  låtar  minuter (snitt, 90 % under)  slut på låtar  lika i topp');
  for (const teams of [2, 3, 4, 5, 6]) for (const target of [6, 8, 10]) {
    const r = study({ teams, target, steal: false, levels: even(teams) }, 'samtidigt');
    console.log(`   ${teams}    ${String(target).padEnd(5)}${(r.songs / N).toFixed(1).padEnd(7)}${`${mean(r.minutes).toFixed(1)}, ${r.minutes[Math.floor(N * 0.9)].toFixed(1)}`.padEnd(29)}${pct(r.out / N).padEnd(15)}${pct(r.ties / N)}`);
  }
});

part(2, () => {
  console.log('\n2. En i taget, med stöld. Per låt: laget i tur hade rätt (köp inräknat), låten köptes, snoddes eller gick till ingen');
  console.log(`   lag  mål  låtar  bilder  minuter (snitt, 90 % under)  slut på låtar  lika i topp  ${STEAL_HEAD}`);
  for (const teams of [2, 3, 4, 5, 6]) for (const target of [6, 8, 10]) {
    const r = study({ teams, target, steal: true, levels: even(teams) }, 'stold');
    console.log(`   ${teams}    ${String(target).padEnd(5)}${(r.songs / N).toFixed(1).padEnd(7)}${(r.pics / N).toFixed(1).padEnd(8)}${`${mean(r.minutes).toFixed(1)}, ${r.minutes[Math.floor(N * 0.9)].toFixed(1)}`.padEnd(29)}${pct(r.out / N).padEnd(15)}${pct(r.ties / N).padEnd(13)}${stealLine(r)}`);
  }
});

part(3, () => {
  console.log('\n3. En i taget, fyra lag, mål 6: hur mycket beror på hur bra lagen är på årtal?');
  console.log(`   eget fel  låtar  minuter  ${STEAL_HEAD}`);
  for (const own of [5, 10, 15, 20]) {
    const r = study({ teams: 4, target: 6, steal: true, levels: even(4, own) }, `fel${own}`);
    console.log(`   ${`${own} år`.padEnd(10)}${(r.songs / N).toFixed(1).padEnd(7)}${mean(r.minutes).toFixed(1).padEnd(9)}${stealLine(r)}`);
  }
});

part(4, () => {
  console.log('\n4. Mål 8: ett lag kan mer (fel 4 år) än de andra (fel 12 år). Andel vinster');
  for (const teams of [2, 4]) for (const steal of [false, true]) {
    const r = study({ teams, target: 8, steal, levels: [4, ...even(teams - 1, 12)] }, `bast${steal}`);
    console.log(`   ${teams} lag, ${steal ? 'en i taget ' : 'samtidigt  '} det kunniga laget vinner ${pct(r.wins[0] / N)}`);
  }
});

part(5, () => {
  console.log('\n5. En i taget: spelar platsen i turordningen någon roll? Lika lag, andel vinster per plats räknat från laget som började');
  for (const [teams, target] of [[2, 6], [2, 8], [2, 10], [3, 6], [3, 8], [4, 6], [4, 8], [5, 6], [5, 8], [6, 6]]) {
    const r = study({ teams, target, steal: true, levels: even(teams) }, `plats${teams}${target}`);
    console.log(`   ${teams} lag, mål ${target}: ${r.seat.map((x) => pct(x / N)).join('  ')}   (jämnt vore ${pct(1 / teams)})   förbi målet ${pct(r.extra / N)} av kvällarna, längsta linjen ${r.longest}`);
  }
});

part(6, () => {
  console.log('\n6. Två lag, mål 8: när lönar det sig att låsa? Lag 1 låser vid så många olåsta, lag 2 vid två. Andel vinster för lag 1');
  for (const at of [1, 2, 3, 4, 99]) {
    const r = study({ teams: 2, target: 8, steal: true, levels: even(2), lockAt: [at, 2] }, `las${at}`);
    console.log(`   ${at === 99 ? 'aldrig' : `vid ${at} `}  ${pct(r.wins[0] / N)}   ${(r.songs / N).toFixed(1)} låtar, ${mean(r.minutes).toFixed(1)} minuter i snitt, ${r.minutes[Math.floor(N * 0.9)].toFixed(1)} för 90 %`);
  }
});

// Del 7: samma lag, men var och en röstar på sin egen mobil. Allt går genom mobilernas egna meddelanden.
function voting({ teams, target, people }, rnd) {
  const room = newRoom(teams);
  let now = 1_800_000_000_000;
  const admin = (m) => apply(room, null, m, true, now, rnd);
  const ids = room.teams.map((t) => t.id);
  const phones = Object.fromEntries(ids.map((id) => [id, Array.from({ length: people }, (_, k) => `tok-${id}-${k}`)]));
  room.people = [];
  for (const id of ids) for (const [k, tok] of phones[id].entries()) {
    addDevice(room, tok, `dev-${id}-${k}`);
    apply(room, tok, { t: 'choose', role: 'team', team: id });
    room.people.push({ id: `p-${id}-${k}`, name: `${id} ${k}`, fig: 0, team: id, dev: `dev-${id}-${k}` });
  }
  admin({ t: 'setGame', game: 'latlinjen' });
  admin({ t: 'setMal', n: target });
  admin({ t: 'setSteal', on: true });
  admin({ t: 'start' });
  const g = room.latlinjen;
  const out = { songs: 0, right: 0, stolen: 0, split: 0, alone: 0 };
  for (let guard = 0; guard < 3000 && g.step !== 'end'; guard++) {
    now += 1000;
    if (g.step === 'intro') { admin({ t: 'next' }); continue; }
    if (g.step === 'listen') {
      out.songs += 1;
      const year = LATAR[g.song].year + SHARED * gauss(rnd);
      const line = g.lines[g.spot];
      for (const id of ids) for (const tok of phones[id]) { now += 50; apply(room, tok, { t: 'place', slot: gap(line, year + OWN * gauss(rnd)) }, false, now, rnd); }
      if (new Set(Object.values(g.picks[g.spot].votes).map((v) => v.id)).size > 1) out.split += 1;
      apply(room, phones[g.spot][0], { t: 'lock' }, false, now, rnd);
      if (g.step === 'listen') { now += HOLD_MS; tick(room, now, rnd); }
      continue;
    }
    if (g.step === 'steal') {
      for (const id of ids) if (id !== g.spot) for (const tok of phones[id]) {
        if (g.step !== 'steal' || g.picks[id].locked) break;
        now += 50;
        // Var och en vill sno om hen själv hade gissat på en annan plats än laget i tur.
        const other = g.picks[id].votes[`dev-${tok.slice(4)}`].id !== g.picks[g.spot].slot;
        apply(room, tok, { t: other && g.picks[id].guess != null && rnd() < BOLD ? 'steal' : 'pass' }, false, now, rnd);
      }
      if (g.step === 'steal') { now += STEAL_MS; tick(room, now, rnd); }
      continue;
    }
    if (g.result[g.spot].right) out.right += 1; else if (ids.some((id) => g.result[id].stole)) out.stolen += 1;
    if (!g.result[g.spot].right && g.knew.teams[g.spot].n) out.alone += 1;
    if (g.choice === 'pick') { const more = g.loose.length + 1 < LOCK_AT; for (const tok of phones[g.spot]) { if (g.step !== 'reveal' || g.choice !== 'pick') break; apply(room, tok, { t: more ? 'more' : 'bank' }, false, now, rnd); } } else admin({ t: 'next' });
  }
  out.heard = Object.values(g.folk).filter((f) => f.right > 0).length / (teams * people);
  return out;
}
part(7, () => {
  console.log('\n7. Två lag, mål 8: en svarar för laget, eller var och en röstar på sin mobil');
  console.log('   per lag  låtar  i tur rätt  snodd  oense i laget  någon hade rätt när laget hade fel  personer som hörde rätt på minst en låt');
  for (const people of [1, 3, 5]) {
    const rnd = rng32(people * 104_729);
    const n = Math.ceil(N / 2);
    const t = { songs: 0, right: 0, stolen: 0, split: 0, alone: 0, heard: 0 };
    for (let i = 0; i < n; i++) { const e = voting({ teams: 2, target: 8, people }, rnd); for (const k of Object.keys(t)) t[k] += e[k]; }
    console.log(`   ${String(people).padEnd(9)}${(t.songs / n).toFixed(1).padEnd(7)}${pct(t.right / t.songs).padEnd(12)}${pct(t.stolen / t.songs).padEnd(7)}${pct(t.split / t.songs).padEnd(15)}${pct(t.alone / t.songs).padEnd(36)}${pct(t.heard / n)}`);
  }
});

part(8, () => {
  // Hur länge de andra som mest väntar på laget i tur: utan hets, och när någon hetsar så fort det går.
  const once = Math.max(RUSH.listen, (LISTEN_MS - RUSH.after) / 2);
  const soon = RUSH.after + once;
  const twice = RUSH.after + Math.max(RUSH.again, once / 2);
  console.log(`\n8. Lugnt tempo: så länge kan laget i tur som längst fundera på en låt: ${LISTEN_MS / 1000} s, ${soon / 1000} s om någon hetsar så fort det går och ${twice / 1000} s om två gör det. Stölden tar högst ${STEAL_MS / 1000} s och svaret ${NEXT_AFTER_MS / 1000} s.`);
});
