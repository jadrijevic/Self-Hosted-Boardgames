// Vyerna för Slutstation: storbild, mobil och värd. Varje funktion tar hela läget och ger tillbaka HTML.
// Mobilen visar allt som storbilden visar. Storbilden är oftast en laptop på några meters håll, så den
// bär linjen, flaggorna, fönstret och kartan i stora former; ledtrådens text läses också upp.
import { esc, store } from './common.js';
import { fetchAll } from './foto.js';
import { lag, col, fmt, winners, others, endButton, team } from './vy.js';
import { PLACES, PLACE, LETTERS, letterOf } from './slutstation-platser.js';
import { LAND, LAKES } from './slutstation-karta.js';
import { project, kmToUnits, unproject, boxAround } from './slutstation-projektion.js';
import * as SFX from './slutstation-ljud.js';
import { speechLine, platsAnswerText } from './slutstation-repliker.js';
import { scene, GLIDE_MS, NEAR_MS } from './slutstation-landskap.js';
import { revealOrder, revealEnd, whyPlan, threadPlan } from './slutstation-tider.js';
import { clock } from './vy.js';

export const judge = true; // kontrollanten är konduktör: läser ledtrådarna högt
// Kvällens program som går att välja i lobbyn. Bara namnen står här: resmålen finns bara på servern.
export const PROGRAMS = { jul2026: 'Julafton 2026' };
const HOME = { name: 'Säffle', lat: 59.133, lon: 12.933 };
const HOLD_MS = 1200;

// ---- delar ----

const head = (g) => `Resa ${g.journey + 1} av ${g.journeys}`;
const kindName = (k) => (k === 'barn' ? 'Barnresa' : 'Vuxenresa');
const milText = (km) => {
  const m = km / 10;
  const r = m < 10 ? Math.max(1, Math.round(m)) : m < 100 ? Math.round(m) : m < 1000 ? Math.round(m / 10) * 10 : Math.round(m / 100) * 100;
  return `${String(r).replace(/\B(?=(\d{3})+(?!\d))/g, ' ')} mil`;
};

// Linjen: stationerna med poäng, tåget som klocka och flaggor där lagen har dragit i spaken.
// Flaggorna på storbildens linje läggs i rader, så att ingen flagga täcker en annan: varje flagga tar
// den lägsta rad där den får plats bredvid dem som redan ligger där. Måtten är i procent av bildhöjden
// och räknas på den smalaste bilden (16:10), där stationerna står tätast. En flagga står mitt över sin
// station, utom vid den första stationen där den börjar vid linjens början.
const FLAG = { step: (92 * 1.6 - 14) / 5, char: 0.62 * 3.5, pad: 2 * 1.6 + 1.2, lead: 5 };
export function flagRows(g, names) {
  const rows = []; // per rad: var den senast lagda flaggan slutar
  const out = {};
  for (const [id, st] of Object.entries(g.braked ?? {}).filter(([, st]) => st != null).sort((a, b) => a[1] - b[1])) {
    const w = String(names[id] ?? '').length * FLAG.char + FLAG.pad;
    const from = st === 0 ? -FLAG.lead : st * FLAG.step - w / 2;
    let r = 0;
    while (rows[r] != null && rows[r] > from) r++;
    rows[r] = from + w;
    out[id] = r;
  }
  return out;
}

function line(s, g, small) {
  const row = small ? {} : flagRows(g, Object.fromEntries(s.teams.map((t) => [t.id, t.name])));
  const nodes = g.points.map((p, i) => {
    // Flaggorna för de lag som svarar just nu blinkar, så att rummet ser vilka tåget väntar på.
    const flags = Object.entries(g.braked).filter(([, st]) => st === i).map(([id]) => `<span class="ss-flag${g.stop?.teams.includes(id) ? ' answering' : ''}" style="--c:${col(s, id)}${small ? '' : `;--row:${row[id] ?? 0}`}">${small ? '' : esc(team(s, id)?.name)}</span>`).join('');
    const state = g.step !== 'ride' ? (g.step === 'intro' ? '' : 'past') : i < g.station ? 'past' : i === g.station ? 'now' : '';
    return `<div class="ss-node ${state}${i === 0 ? ' i0' : ''}" style="--i:${i}"><div class="ss-flags">${flags}</div><b>${p}</b>${state === 'now' && !small ? '<small>poäng</small>' : ''}</div>`;
  }).join('');
  const last = `<div class="ss-node end" style="--i:${g.points.length}"><div class="ss-flags"></div><b>?</b><small>framme</small></div>`;
  let train = '';
  if (g.step === 'ride') {
    // Vid en nödbroms, och när värden har stoppat tåget, står tåget kvar där det var och rullar vidare därifrån.
    train = `<div class="ss-train${g.stop || g.paused ? ' held' : ''}" style="--a:${g.station};--d:${g.stationMs}ms;--e:${-Math.round(stationDone(g))}ms" aria-hidden="true">${TRAIN}</div>`;
  }
  return `<div class="ss-line${small ? ' small' : ''}"><div class="ss-rail"></div>${nodes}${last}${train}</div>`;
}

const TRAIN = '<svg viewBox="0 0 120 44"><rect x="2" y="6" width="104" height="30" rx="10" fill="#F5C342"/><path d="M96 6h6c8 0 14 7 16 15l1 7c0 4-3 8-7 8H96Z" fill="#E4572E"/><rect x="12" y="13" width="18" height="11" rx="3" fill="#2D7DD2"/><rect x="36" y="13" width="18" height="11" rx="3" fill="#3FA773"/><rect x="60" y="13" width="18" height="11" rx="3" fill="#2D7DD2"/><circle cx="24" cy="38" r="5" fill="#1B2430"/><circle cx="80" cy="38" r="5" fill="#1B2430"/></svg>';

// Fönstret: himlen som den är just nu på resmålet, och landskapet när det har visats.
// Fotot ur Wikipedia (via servern och Kiwix) när det får visas. Nyckeln byts varje resa. Ett foto som
// inte finns tas bort och efterfrågas inte igen, och då syns det som ligger under: fönstret eller kartan.
const photoState = new Map(); // nyckel -> true när fotot har laddats, false när det inte finns
function photo(g, cls = '') {
  // Värdens eget foto av resmålet, i den version som får visas nu. Den förra versionen ligger kvar
  // under medan den nya tonar in, så att bilden klarnar utan att blinka till.
  if (g.foto) {
    const img = (n) => {
      const key = `foto:${g.foto.k}:${n}`;
      if (photoState.get(key) === false) return '';
      return `<img class="ss-photo ${cls}${photoState.get(key) ? ' ok' : ''}" src="/foto/nu/${n}?k=${encodeURIComponent(g.foto.k)}" data-photo="${esc(key)}" alt="">`;
    };
    return `${g.foto.n > 0 && g.foto.n < 5 ? img(g.foto.n - 1) : ''}${img(g.foto.n)}`;
  }
  const k = g.photo;
  if (!k || photoState.get(k) === false) return '';
  return `<img class="ss-photo ${cls}${photoState.get(k) ? ' ok' : ''}" src="/bild/nu?k=${encodeURIComponent(k)}" data-photo="${esc(k)}" alt="">`;
}
if (typeof document !== 'undefined') {
  document.addEventListener('load', (e) => {
    const k = e.target?.dataset?.photo;
    if (k) { photoState.set(k, true); e.target.classList.add('ok'); }
  }, true);
  document.addEventListener('error', (e) => {
    const k = e.target?.dataset?.photo;
    if (k) { photoState.set(k, false); e.target.remove(); }
  }, true);
}

// Vykortet läggs i det hörn av kartan som ligger längst från det viktiga (resmålet eller cirkeln).
// Kartan är centrerad på mitten av sina punkter, så det räcker att jämföra med den mitten.
function awayFrom(points, focus) {
  const xy = points.map((p) => project(p.lat, p.lon));
  const mid = (i) => (Math.min(...xy.map((q) => q[i])) + Math.max(...xy.map((q) => q[i]))) / 2;
  const [fx, fy] = project(focus.lat, focus.lon);
  return `${fx > mid(0) ? 'l' : 'r'} ${fy < mid(1) ? 'b' : 't'}`;
}

// ---- landskapet under resan ----
// Själva bilden ritas i slutstation-landskap.js. Här bestäms vad den ska visa: hur långt tåget har
// kommit, om det rullar, bromsar in eller står, och tunneln och skylten vid varje ny station.

const TUNNEL_MS = 1600; // tunneln vid varje ny station: mörkt en stund, sedan öppnar sig landskapet
const SIGN_AT = 1500; // så långt in i stationen kommer stationsskylten in från höger
const SIGN_PASS = NEAR_MS * 1.4; // så länge tar skylten på sig att passera, i samma fart som marken närmast spåret

// Hur långt in i stationen tåget är, i ms. Stationens klocka går bara medan tåget rullar.
function stationDone(g) {
  const left = g.stop ? g.stop.left : g.paused ? g.pauseLeft ?? 0 : g.endsAt ? g.endsAt - (g.now ?? 0) : 0;
  return Math.min(g.stationMs, Math.max(0, g.stationMs - left));
}

// Ledtrådens text. Har den flera meningar kommer de en i taget, i den takt rösten läser. Alla ligger
// på sin plats från början, så att rutan inte växer: de som inte har kommit än är osynliga. Medan tåget
// står stilla står också stationens klocka, och då kommer ingen ny tråd.
function clueText(g, text) {
  const plan = threadPlan(text, g.station);
  if (plan.length < 2) return esc(text);
  const done = stationDone(g);
  const moving = !g.paused && !g.stop;
  return plan.map((p) => {
    const left = Math.round(p.at - done);
    const cls = left <= -400 ? '' : moving ? ' in' : left > 0 ? ' soon' : '';
    return `<span class="ss-tr${cls}"${cls === ' in' ? ` style="--d:${left}ms"` : ''}>${esc(p.text)}</span>`;
  }).join(' ');
}

// Stationsskylten står vid spåret och passerar i markens fart. Vid avgången står den redan mitt i bilden:
// tåget lämnar Säffle. Under en inbromsning glider den med marken och stannar.
function stationSign(g, done, moving, glide) {
  const first = g.station === 0;
  const enter = first ? -SIGN_PASS * 0.3 : SIGN_AT;
  if (done - enter > SIGN_PASS) return '';
  const text = first ? '<b>Säffle</b><span>Avgång</span>' : `<b>Station ${g.station + 1}</b><span>${g.points[g.station]} poäng</span>`;
  return `<div class="ss-skylt${moving ? '' : ' still'}" style="--d:${Math.round(SIGN_PASS)}ms;--p:${Math.round(enter - done)}ms"><div class="ss-skylt-in${glide ? ` ${glide.kind}` : ''}" style="--pg:${glide ? -Math.round(Math.max(0, glide.tau)) : 0}ms">${text}</div></div>`;
}

// Landskapet under resan: hela storbilden, och fönstret på mobilen. Före stationen där landskapet
// visas rullar tåget genom skog. id skiljer bilderna åt när det finns fler än en på sidan.
function rideScene(g, { id = 'ss', withSign = true } = {}) {
  const done = stationDone(g);
  // Tiden tåget har stått stilla, och när det gick: tiden det har rullat räknas från avgången.
  const stopped = (g.stopped ?? 0) + (g.departed ?? 0);
  const rolled = (g.stop ? g.stop.at : g.paused && g.pausedAt ? g.pausedAt : g.now) - stopped;
  const moving = !g.paused && !g.stop;
  const fresh = moving && !g.resumed; // tåget har inte stått vid den här stationen
  let glide = null;
  if (g.stop) glide = { kind: 'brake', from: g.stop.at - stopped, tau: g.now - g.stop.at };
  else if (moving && g.resumed && g.now - g.resumed.at < GLIDE_MS) glide = { kind: 'start', from: g.resumed.at - stopped, tau: g.now - g.resumed.at };
  else if (fresh && g.station === 0 && done < GLIDE_MS) glide = { kind: 'start', from: rolled - done, tau: done };
  const tunnel = fresh && g.station > 0 && done < TUNNEL_MS ? `<div class="ss-tunnel" style="--p:${-Math.round(done)}ms"></div>` : '';
  return scene({
    land: g.trip.landskap ?? 'skog', progress: g.station + done / g.stationMs, rolled, moving, glide, id,
    sun: { from: g.station, to: g.station + 1, ms: g.stationMs, done },
    extra: `${withSign ? stationSign(g, done, moving, glide) : ''}${tunnel}`,
  });
}
const skyText = (sky) => ({ dag: 'Där är det dag nu', skymning: 'Där skymmer det nu', natt: 'Där är det natt nu' }[sky] ?? '');

// Kartan. points: orter att få med i bilden. Rutan anpassas efter dem och efter bildens form.
// frame är formen (bredd genom höjd, minst och störst) på rutan som kartan visas i, när den inte är
// kartans egen form: ankomstkartans ruta är bredare med två rader svarskort än med en, och olika på en
// 16:9- och en 16:10-skärm. Kartan fyller rutan och klipps där den inte ryms. Punkterna, nålarna och
// namnen hålls därför inom den del av kartan som syns i alla de formerna.
// grow förstorar en given ruta (frågan på plats) något och tar med lagens nålar, så att alla syns hela.
function mapSvg({ points = [], pins = [], circle = null, ring = null, lines = [], aspect = 1.6, minKm = 1600, labels = [], box = null, tap = false, thick = 1, frame = null, grow = 1 }) {
  const all = [...points, ...pins, ...(circle ? [circle] : [])].map((p) => project(p.lat, p.lon));
  if (circle) {
    const [cx, cy] = project(circle.lat, circle.lon);
    const r = kmToUnits(circle.km, circle.lat);
    all.push([cx - r, cy - r], [cx + r, cy + r]);
  }
  let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const [x, y] of all) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  // Den del av kartans bredd och höjd som syns i rutans alla former.
  const fx = frame ? Math.min(1, frame[0] / aspect) : 1;
  const fy = frame ? Math.min(1, aspect / frame[1]) : 1;
  const minW = kmToUnits(minKm, 50);
  let w = Math.max((x1 - x0) / fx, minW) * 1.35;
  let h = Math.max((y1 - y0) / fy, minW / aspect) * 1.35;
  if (w / h > aspect) h = w / aspect; else w = h * aspect;
  // En given ruta (frågan på plats) går före rutan som räknas fram ur punkterna. När svaren visas (grow)
  // tas också lagens nålar med: mobilens karta visar lite mer än rutan, så en nål kan ligga strax utanför.
  if (box) {
    let [bx0, by0, bx1, by1] = [box[0], box[1], box[0] + box[2], box[1] + box[3]];
    if (grow > 1) for (const [x, y] of all) { bx0 = Math.min(bx0, x); bx1 = Math.max(bx1, x); by0 = Math.min(by0, y); by1 = Math.max(by1, y); }
    w = (bx1 - bx0) * grow;
    h = (by1 - by0) * grow + (grow > 1 ? w * 0.1 : 0); // plats för nålens huvud ovanför dess spets
    [x0, y0] = [(bx0 + bx1) / 2, (by0 + by1) / 2];
  }
  const cx = box ? x0 : (x0 + x1) / 2;
  const cy = box ? y0 : (y0 + y1) / 2;
  const vb = [cx - w / 2, cy - h / 2, w, h];
  const u = w / 100; // en hundradel av bildens bredd
  const safe = { x0: cx - (fx * w) / 2 + u, x1: cx + (fx * w) / 2 - u, y0: cy - (fy * h) / 2 + u, y1: cy + (fy * h) / 2 - u };
  const P = (p) => project(p.lat, p.lon);
  let extra = '';
  if (ring) {
    const [hx, hy] = P(HOME);
    extra += `<circle cx="${hx}" cy="${hy}" r="${kmToUnits(ring.km, HOME.lat)}" class="ss-ring" style="stroke-width:${u * 0.5 * thick}"/>`;
  }
  if (circle) {
    const [x, y] = P(circle);
    extra += `<circle cx="${x}" cy="${y}" r="${kmToUnits(circle.km, circle.lat)}" class="ss-circle" style="stroke-width:${u * 0.6 * thick}"/>`;
  }
  for (const l of lines) {
    const [ax, ay] = P(l.from);
    const [bx, by] = P(l.to);
    extra += l.draw
      ? `<line x1="${ax}" y1="${ay}" x2="${bx}" y2="${by}" pathLength="1" class="ss-route draw" style="stroke-width:${u * 0.45}"/>`
      : `<line x1="${ax}" y1="${ay}" x2="${bx}" y2="${by}" class="ss-route${l.dotted ? ' dotted' : ''}" style="stroke-width:${u * 0.45};stroke-dasharray:${l.dotted ? `${u * 0.6} ${u * 0.9}` : 'none'}"/>`;
  }
  for (const p of pins) {
    const [x, y] = P(p);
    extra += p.target
      ? `<circle cx="${x}" cy="${y}" r="${u * 1.6}" class="ss-target" style="stroke-width:${u * 0.5}"/>`
      : `<path class="ss-pin" d="M${x} ${y} l${-u * 1.1} ${-u * 2.2} a${u * 1.25} ${u * 1.25} 0 1 1 ${u * 2.2} 0Z" fill="${p.color}" stroke="#fff" stroke-width="${u * 0.25}"/>`;
  }
  const [hx, hy] = P(HOME);
  extra += `<circle cx="${hx}" cy="${hy}" r="${u * 0.9 * thick}" class="ss-home" style="stroke-width:${u * 0.35 * thick}"/>`;
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const placed = [];
  for (const l of labels) {
    const [x, y] = P(l);
    const size = u * (l.big ? 5 : 4);
    const len = String(l.text).length * size * 0.62; // textens bredd, hellre för lång än för kort
    // Etiketten står till vänster om punkten när punkten ligger i bildens högra halva, om den ryms där.
    // Annars på andra sidan, och ryms den inte där heller står den mitt under eller över punkten.
    const roomLeft = x - u * 2 - safe.x0;
    const roomRight = safe.x1 - (x + u * 2);
    let left = x > cx;
    if (left ? len > roomLeft && len <= roomRight : len > roomRight && len <= roomLeft) left = !left;
    const beside = left ? len <= roomLeft : len <= roomRight;
    const below = y < cy - h * 0.3;
    let tx = x + (left ? -u * 2 : u * 2);
    let ty = y + (below ? u * 5.5 : u * 1.4);
    let anchor = left ? 'end' : 'start';
    if (!beside) {
      anchor = 'middle';
      tx = clamp(x, safe.x0 + len / 2, safe.x1 - len / 2);
      const under = y + u * 2.6 + size * 0.8; // under punkten, fri från den
      ty = under + size * 0.3 <= safe.y1 ? under : y - u * 2.8;
    }
    ty = clamp(ty, safe.y0 + size * 0.8, safe.y1 - size * 0.3);
    // Två resmål nära varandra: namnet flyttas under eller över det namn som redan står där.
    const x0 = anchor === 'start' ? tx : anchor === 'end' ? tx - len : tx - len / 2;
    const box = (yy) => ({ x0, x1: x0 + len, y0: yy - size * 0.85, y1: yy + size * 0.3 });
    const hit = (b) => placed.find((o) => b.x0 < o.x1 && o.x0 < b.x1 && b.y0 < o.y1 && o.y0 < b.y1);
    for (let k = 0, o = hit(box(ty)); o && k < placed.length; k++, o = hit(box(ty))) {
      const down = o.y1 + size * 0.85 + u * 0.5;
      const up = o.y0 - size * 0.3 - u * 0.5;
      ty = down <= safe.y1 - size * 0.3 && (ty >= (o.y0 + o.y1) / 2 || up < safe.y0 + size * 0.8) ? down : up;
    }
    placed.push(box(ty));
    extra += `<text x="${tx}" y="${ty}" text-anchor="${anchor}" style="font-size:${size}px" class="ss-mlabel${l.big ? ' big' : ''}">${esc(l.text)}</text>`;
  }
  return `<svg class="ss-map${tap ? ' ss-tap' : ''}" ${tap ? 'data-tap="1"' : ''} viewBox="${vb.map((n) => n.toFixed(2)).join(' ')}" preserveAspectRatio="xMidYMid ${box ? 'meet' : 'slice'}" aria-hidden="true">
    <rect x="${vb[0]}" y="${vb[1]}" width="${vb[2]}" height="${vb[3]}" class="ss-sea"/>
    <g transform="scale(.1)"><path d="${LAND}" class="ss-land" style="stroke-width:${u * 1.5}"/><path d="${LAKES}" class="ss-lake"/></g>${extra}</svg>`;
}

// Biljetterna i barnresan.
function tickets(trip, mine, canPick, proxy = '') {
  return `<div class="ss-tix">${trip.tickets.map((t) => {
    const on = mine?.locked?.id === t.id;
    const attrs = canPick && !t.crossed ? `data-do="pick" data-id="${esc(t.id)}"${proxy ? ` data-team="${esc(proxy)}"` : ''}` : 'disabled';
    return `<button class="ss-tix1${t.crossed ? ' crossed' : ''}${on ? ' on' : ''}" ${attrs} style="--bg:${esc(t.bg)}"><span class="pic">${t.pic}</span><b>${esc(t.name)}</b></button>`;
  }).join('')}</div>`;
}

// ---- röst ----

export function speech(g, s) {
  // Med konduktören på läser Home Assistant upp samma sak i högtalaren, och då tiger storbilden.
  return g.konduktor ? null : speechLine(g, s?.teams ?? []);
}

// ---- storbild ----

export function stage(s, now) {
  const g = { ...s.slutstation, now };
  if (g.step === 'intro') {
    // Tåget står på stationen i Säffle i gryningen. När det går börjar samma landskap rulla.
    const still = scene({ land: 'skog', progress: 0, rolled: 0, moving: false, extra: stationSign({ station: 0, points: g.points }, 0, false, null) });
    return `<div class="ss ss-dark ss-intro">${still}<div class="ss-ipanel"><div class="ss-big">Slutstation</div><p class="ss-sub">Vart är vi på väg?</p>
      <ol class="ss-rules"><li>Vid varje station kommer en ledtråd. Den blir lättare och lättare.</li>
      <li>Håll in nödbromsen på mobilen när ni tror att ni vet. Tåget stannar, och ni svarar.</li>
      <li>Ju tidigare, desto fler poäng. Fel svar ger noll, aldrig minus.</li>
      <li>${{ blandat: 'Varannan resa är en barnresa. Då svarar barnen.', vuxen: 'Alla resor är vuxenresor.', barn: 'Alla resor är barnresor. Barnen svarar.' }[g.lage ?? 'blandat']}</li></ol>
      <p class="ss-sub">Första tåget går om <span data-ends="${g.endsAt ?? ''}">${g.endsAt ? Math.max(0, Math.ceil((g.endsAt - now) / 1000)) : '–'}</span> sekunder${g.paused ? ' (stoppat)' : ''}</p></div>${lokButton(g)}</div>`;
  }
  if (g.step === 'end') {
    const lines = g.history.map((h) => ({ from: HOME, to: h, dotted: h.kind === 'barn' }));
    return `<div class="ss ss-dark ss-end"><div class="ss-endmap">${mapSvg({ points: [HOME, ...g.history], lines, labels: g.history.map((h) => ({ ...h, text: h.name })), aspect: 1.85, frame: [1.6, 2.1], minKm: 2500 })}</div>
      <div class="ss-endtext"><p class="ss-kicker">Slutstation</p><div class="ss-winner">${winners(s, g.standings)}</div></div>${stamps(s, g)}</div>`;
  }
  if (g.step === 'hem') return hemStage(s, g);
  if (g.step === 'hemma') return hemmaStage(s, g);
  if (g.step === 'arrive') return arriveStage(s, g);
  if (g.step === 'plats' || g.step === 'platssvar') return platsStage(s, g);
  return rideStage(s, g);
}

// Kortet för ett lags svar. delay: när kortet visas, räknat från nu. Domen kommer strax efter svaret.
function guessCard(s, g, id, delay = '0ms') {
  const x = g.arrived.guesses[id];
  const res = !x ? '<span class="ss-none ss-dom">Inget svar</span>'
    : x.right ? (x.first ? `<span class="ss-firstpts ss-dom"><small>först</small><b class="ss-pts">+${x.points}</b></span>` : `<span class="ss-pts ss-dom">+${x.points}</span>`)
      : `<span class="ss-far ss-dom">${x.km != null ? `${milText(x.km)} bort` : 'Fel'}</span>`;
  // Ortens namn bryts mellan orden, aldrig mitt i ett ord: ett långt ord får mindre text i stället.
  const longest = x ? Math.max(...x.name.split(/[\s-]+/).map((w) => w.length)) : 1;
  return `<div class="ss-card" style="--c:${col(s, id)};--d:${delay};--w:${Math.max(8, longest)}"><div class="ss-cn">${lag(s, id)}</div><div class="ss-cg">${x ? esc(x.name) : '–'}</div>${res}${x?.right ? confetti() : ''}</div>`;
}

// Resan på storbilden: landskapet över hela bilden, ledtråden stort nere till vänster, kartan eller
// barnens biljetter till höger, och linjen med tåget längst ner.
function rideStage(s, g) {
  const t = g.trip;
  const c = t.clues.at(-1);
  const kids = t.kind === 'barn';
  const done = stationDone(g);
  const fresh = !g.paused && !g.stop && !g.resumed;
  // Textstorleken väljs efter både ord och tecken: få men långa ord tar lika många rader som många korta.
  const words = c.text.trim().split(/\s+/).length;
  const chars = c.text.trim().length;
  const size = words > 24 || chars > 140 ? ' xl' : words > 22 || chars > 115 ? ' long' : words > 12 || chars > 60 ? ' mid' : '';
  const hud = stopBanner(s, g) || `<div class="ss-hud" data-solo><span class="ss-tag"><span>${head(g)}</span><b>${kindName(t.kind)}</b></span>${g.double ? '<em>Dubbla poäng</em>' : ''}${g.paused ? '<em>Tåget står still</em>' : ''}<span class="ss-skytag">${skyText(t.sky)}</span></div>`;
  // Ledtråden kommer in när tunneln har passerat. Efter ett stopp står den kvar.
  const text = clueText(g, c.text);
  const clue = `<div class="ss-cluebox${size}${fresh ? ' in' : ''}" data-solo style="--d:${Math.round((g.station ? 1100 : 500) - done)}ms"><p class="ss-kicker">Ledtråd ${g.station + 1} · ${g.points[g.station]} poäng</p><p class="ss-text${text.includes('class="ss-tr') ? ' tr' : ''}">${text}</p></div>`;
  // Värdens foto av resmålet klarnar för varje station. I vuxenresan står det i en ram bredvid ledtråden,
  // lika stort hela resan: när kartan kommer ligger den som en liten ruta i fotots hörn, så att fotot
  // inte krymper just när det börjar gå att tyda. I barnresan, där biljetterna står till höger, fyller
  // fotot hela bilden bakom dem: barnen tävlar med ögonen.
  // Som liten ruta i fotots hörn ritas ringarna och Säffle med tjockare streck, så att de syns på håll.
  const map = !kids && t.circle ? mapSvg({ points: [HOME], circle: t.circle, ring: t.ring, aspect: 1.25, minKm: 900, thick: g.foto ? 2.2 : 1 }) : '';
  const cap = map ? `<p class="ss-cap">${t.ring ? `${milText(t.ring.km)} från Säffle` : 'Någonstans i ringen'}</p>` : '';
  const fotoFrame = g.foto && !kids ? `<div class="ss-frame foto" data-solo>${photo(g, 'fill')}${map ? `<div class="ss-frame map inset">${map}</div>` : ''}</div>` : '';
  const back = g.foto && kids ? `<div class="ss-fotobg ride" data-clip aria-hidden="true">${photo(g, 'fill')}</div>` : rideScene(g);
  const aside = kids
    ? `<div class="ss-aside"><div class="ss-tixbox" data-solo><p class="ss-kicker">Vart åker vi? Barnen svarar.</p>${tickets(t, null, false)}</div></div>`
    : fotoFrame ? `<div class="ss-aside">${fotoFrame}${cap}</div>`
    : map ? `<div class="ss-aside"><div class="ss-frame map" data-solo>${map}${photo(g, `card ${awayFrom([HOME, t.circle], t.circle)}`)}</div>${cap}</div>` : '';
  const flash = brakeFlash(s, g);
  return `<div class="ss ss-dark ss-resa${kids ? ' ss-kidsride' : ''}${aside ? '' : ' wide'}${g.stop ? ' stopped' : ''}${flash.html ? ' shake' : ''}" style="--sp:${flash.at - g.now}ms">${back}${hud}${kids && !g.foto ? photo(g, 'post') : ''}${clue}${aside}<div class="ss-band">${line(s, g)}</div>${flash.html}</div>`;
}

// Nödbromsen: bilden skakar och blinkar till i lagets färg, och landskapet bromsar in.
const FLASH_MS = 900;
function brakeFlash(s, g) {
  const last = Object.entries(g.brakes ?? {}).sort((a, b) => b[1] - a[1])[0];
  if (!last || g.now - last[1] > FLASH_MS) return { html: '', at: 0 };
  const [team, at] = last;
  return { html: `<div class="ss-blixt" style="--c:${col(s, team)};--p:${at - g.now}ms"></div>`, at };
}

// Medan tåget står stilla ligger en skylt över bildens överkant: att det är nödbroms, vilka lag som
// svarar och hur länge tåget väntar på dem. Svarar fler än två står antalet där, och lagens flaggor
// blinkar på linjen. De lag som inte har bromsat får veta att de också kan göra det nu, för samma poäng.
function stopBanner(s, g) {
  const st = g.stop;
  if (!st) return '';
  const pts = g.points[g.station];
  const who = !st.teams.length ? '<span class="ss-whos">Tåget rullar strax vidare</span>'
    : `<span class="ss-whos">${st.teams.length > 2 ? `<b>${st.teams.length} lag</b>` : st.teams.map((id) => `<span class="ss-who" style="--c:${col(s, id)}">${lag(s, id)}</span>`).join('')}<i>svarar</i></span>`;
  const open = !st.final && st.teams.length && s.teams.some((t) => g.braked[t.id] == null);
  const more = open ? `<span class="ss-more">Fler som bromsar för ${pts} poäng?</span>` : st.final && st.teams.length ? '<span class="ss-more">Svara på mobilen innan tiden är ute.</span>' : '';
  const clock = !st.teams.length ? '' : g.paused ? '<span class="ss-secs">–</span>' : `<span class="ss-secs" data-ends="${st.until}">${Math.max(0, Math.ceil((st.until - g.now) / 1000))}</span>`;
  return `<div class="ss-hud ss-stop${st.final ? ' final' : ''}" data-solo style="--p:${st.at - g.now}ms"><b class="ss-stitle">${st.final ? `Sista chansen · ${pts} poäng` : 'Nödbroms'}</b>${who}${more}${clock}</div>`;
}

// Flipptavlan: varje ruta visar några andra bokstäver innan den stannar på sin egen. De andra
// bokstäverna ligger över rutan som en ::before och är bestämda av namnet, så att tavlan ser likadan
// ut varje gång sidan ritas om. Själva rutan innehåller hela tiden rätt bokstav.
const FLAPS = 'ABDEFGHIJKLNOPRSTUVÅÄÖ';
// Bokstäver som är bredare än tavlans ruta trycks ihop så mycket att de ryms (mätt i Inter med vikt 900).
const WIDE = { M: 0.97, W: 0.85 };
function flapName(name) {
  let i = 0;
  // Ett ord i taget, så att ett långt namn kan brytas mellan orden men aldrig mitt i ett ord.
  return name.split(' ').map((word) => `<span class="ss-fword">${[...word].map((ch) => {
    const k = i++;
    const seed = ch.charCodeAt(0) * 31 + k * 7;
    const [a, b, c, e] = [0, 1, 2, 3].map((n) => FLAPS[(seed + n * 11) % FLAPS.length]);
    const sx = WIDE[ch.toUpperCase()];
    return `<span class="ss-flap" style="--i:${k};--fa:'${a}';--fb:'${b}';--fc:'${c}';--fe:'${e}'">${sx ? `<i style="--sx:${sx}">${esc(ch)}</i>` : esc(ch)}</span>`;
  }).join('')}</span>`).join('<span class="ss-fsp"> </span>');
}

// Konfetti i lagets färg på kortet för ett lag som hade rätt. Bitarna är skuggor av en enda punkt, så
// att de kan flyga utanför kortet utan att kortet eller sidan blir bredare av det.
const confetti = () => '<span class="ss-conf" aria-hidden="true"></span>';

// Ställningen som tågrace: lagen är tåg på var sitt spår och rullar fram från poängen före resan till
// poängen nu. at: när racet visas. small: mobilens variant, utan att täcka något.
const TRAIN_C = '<svg viewBox="0 0 120 44" aria-hidden="true"><rect x="2" y="6" width="104" height="30" rx="10" class="body"/><path d="M96 6h6c8 0 14 7 16 15l1 7c0 4-3 8-7 8H96Z" fill="#1B2430" opacity=".35"/><rect x="12" y="13" width="18" height="11" rx="3" fill="#FFF" opacity=".85"/><rect x="36" y="13" width="18" height="11" rx="3" fill="#FFF" opacity=".85"/><rect x="60" y="13" width="18" height="11" rx="3" fill="#FFF" opacity=".85"/><circle cx="24" cy="38" r="5" fill="#1B2430"/><circle cx="80" cy="38" r="5" fill="#1B2430"/></svg>';
function race(s, g, at, small = false) {
  const before = g.before ?? g.scores;
  const max = Math.max(1, ...Object.values(g.scores));
  const top = Math.max(...Object.values(g.scores));
  const lanes = s.teams.map((t, i) => {
    const b0 = before[t.id] ?? 0;
    const b1 = g.scores[t.id] ?? 0;
    return `<div class="ss-lane" style="--c:${col(s, t.id)};--x0:${b0 / max};--x1:${b1 / max};--n0:${b0};--n1:${b1};--i:${i}">
      <span class="ss-ln">${lag(s, t.id)}</span><div class="ss-track"><div class="ss-rt">${top > 0 && b1 === top ? '<em>👑</em>' : ''}${TRAIN_C}</div></div><b class="ss-rn"></b></div>`;
  }).join('');
  return `<div class="ss-race${small ? ' small' : ''}" style="--p:${small ? 0 : at - g.now}ms"><p class="ss-kicker">Ställningen</p>${lanes}</div>`;
}

// ---- Passet och hemresan ----

// Passet: varje lag får en stämpel med en utmärkelse. big: storbildens variant.
function stamps(s, g) {
  const aw = g.awards ?? {};
  return `<div class="ss-stamps">${g.standings.map((r) => {
    const a = aw[r.team];
    return `<div class="ss-stamp" style="--c:${col(s, r.team)}"><span class="ss-sicon" aria-hidden="true">${a?.icon ?? '🧳'}</span><span class="ss-stext"><b>${lag(s, r.team)} · ${fmt(r.score)}</b><span>${esc(a?.title ?? '')}</span><small>${esc(a?.text ?? '')}</small></span></div>`;
  }).join('')}</div>`;
}

// Hemresan på storbilden: ledtråden stort, fönstret som rullar, och vilka lag som har satt sin nål.
function hemStage(s, g) {
  const h = g.hem;
  const older = h.clues.slice(0, -1).map((c) => `<li>${esc(c)}</li>`).reverse().join('');
  const win = scene({ land: 'skog', progress: 4.4, rolled: g.now, moving: !g.paused, id: 'ssh' });
  return `<div class="ss ss-dark ss-hem"><div class="ss-top"><span>Utan poäng</span><b>Hemresan</b>${g.paused ? '<em>Tåget står still</em>' : ''}</div>
    <div class="ss-clue"><p class="ss-kicker">Ledtråd ${h.clues.length} av ${h.total}</p><p class="ss-text">${esc(h.clues.at(-1))}</p>${older ? `<ul class="ss-older">${older}</ul>` : ''}</div>
    <div class="ss-side"><div class="ss-frame">${win}</div>
    <div class="ss-chips">${s.teams.map((t) => `<span class="ss-chip${h.placed[t.id] ? ' done' : ''}" style="--c:${col(s, t.id)}">${esc(t.name)}${h.placed[t.id] ? ' ✓' : ''}</span>`).join('')}</div>
    <p class="ss-cap">Sätt er nål på kartan i mobilen</p></div></div>`;
}

function hemmaMap(s, g, aspect) {
  const h = g.hemma;
  const pins = Object.entries(h.pins).map(([t, p]) => ({ lat: p.lat, lon: p.lon, color: col(s, t) }));
  return mapSvg({ points: [HOME, h, ...pins], pins: [{ ...h, target: true }, ...pins], labels: [{ ...HOME, text: 'Säffle' }], lines: [{ from: HOME, to: h, draw: true }], aspect, minKm: 300 });
}
function hemmaRows(s, g) {
  const h = g.hemma;
  const rows = s.teams.filter((t) => h.pins[t.id]).sort((a, b) => h.pins[a.id].km - h.pins[b.id].km);
  return `<div class="ss-prows">${rows.map((t) => `<div class="ss-prow" style="--c:${col(s, t.id)}"><span class="ss-pn">${lag(s, t.id)}</span><b>${h.pins[t.id].km < 10 ? 'mitt i prick' : `${milText(h.pins[t.id].km)} bort`}</b>${h.best.includes(t.id) ? '<span class="ss-gold" title="Guldnålen">📍</span>' : '<small></small>'}</div>`).join('')}</div>`;
}

// Framme i hemresan: platsen, linjen från Säffle och lagens nålar. Närmast får guldnålen.
function hemmaStage(s, g) {
  const h = g.hemma;
  const since = h.at ? Math.max(0, g.now - h.at) : 1e9;
  // Långa namn bryts mellan orden, så texten behöver inte krympa under storbildens minsta storlek.
  const longest = Math.max(4, ...h.name.split(' ').map((w) => w.length));
  const size = `font-size:max(5vh, min(11vh, ${34 / Math.max(longest, h.name.length / 2)}vw))`;
  return `<div class="ss ss-dark ss-plats ss-hemma" style="--d:${1500 - since}ms;--dm:${300 - since}ms"><div class="ss-ptext2"><p class="ss-kicker">Hemresan · framme i</p>
    <div class="ss-aname" style="${size}" aria-label="${esc(h.name)}">${flapName(h.name)}</div>
    <p class="ss-sub ss-late" style="--d:${2600 - since}ms">${milText(h.km)} från Säffle</p>${hemmaRows(s, g)}</div>
    <div class="ss-pmap2">${hemmaMap(s, g, 1.2)}</div></div>`;
}

// Ankomsten som en scen, räknad från när tåget kom fram: tåget bromsar in vid perrongen under en
// trumvirvel, namnet klickar fram på tavlan, rutten ritas från Säffle och vykortet faller in. Sedan
// visas lagens svar ett i taget, det djärvaste sist, med konfetti för dem som hade rätt.
function arriveStage(s, g) {
  const a = g.arrived;
  const pins = s.teams.map((t) => t.id).filter((id) => a.guesses[id] && !a.guesses[id].right && a.guesses[id].lat != null).map((id) => ({ lat: a.guesses[id].lat, lon: a.guesses[id].lon, color: col(s, id) }));
  const since = a.at ? Math.max(0, g.now - a.at) : 1e9;
  const d = (ms) => `${Math.round(ms - since)}ms`;
  const order = revealOrder(a.guesses, s.teams, a.why);
  const end = revealEnd(a.guesses, s.teams, a.why);
  // I kvällens program förklaras ledtrådarna före svaren, en i taget, där korten sedan ligger.
  const whys = whyPlan(a.why).map((w) => `<p class="ss-why" style="--d:${d(w.at)};--ms:${w.ms}ms">${w.p ? `<b>${w.p}</b>` : ''}<span>${esc(w.text)}</span></p>`).join('');
  // Rutan är ungefär 1,3 till 1,55 gånger så bred som hög med två rader svarskort, och högre med en rad.
  const map = mapSvg({ points: [a, ...pins], pins: [{ ...a, target: true }, ...pins], labels: [{ ...a, text: a.name, big: true }], lines: [{ from: HOME, to: a, draw: true }], aspect: 1.45, frame: [1.1, 1.7], minKm: a.kind === 'barn' ? 3000 : 1200 });
  const name = `${a.kind === 'barn' ? `<span class="ss-apic" style="--bg:${esc(a.bg)}">${a.pic}</span>` : ''}<span class="ss-fwords">${flapName(a.name)}</span>`;
  // Långa namn bryts mellan orden och krymper så att det längsta ordet ryms, med plats för tavlans rutor.
  const longest = Math.max(4, ...a.name.split(' ').map((w) => w.length));
  // Barnresans namn delar raden med bilden. Golvet är lägre där, så att också Australien ryms på en 16:10-skärm.
  const size = `font-size:max(${a.kind === 'barn' ? 4 : 6}vh, min(13vh, ${(a.kind === 'barn' ? 26 : 39) / longest}vw))`;
  const rolled = (a.at ?? g.now) - (g.stopped ?? 0) - (g.departed ?? 0);
  // Med värdens foto fyller den skarpa bilden hela ankomsten, med namnet på den som tog fotot. Annars
  // står tåget i resmålets landskap.
  const by = g.foto ? [g.foto.by, g.foto.licens].filter(Boolean).join(', ') : '';
  const back = g.foto
    ? `<div class="ss-fotobg" data-clip aria-hidden="true">${photo(g, 'fill')}</div>${by ? `<p class="ss-fotoby" data-solo>Foto: ${esc(by)}</p>` : ''}`
    : scene({ land: a.landskap ?? 'skog', progress: 5, rolled, moving: false, glide: { kind: 'brake', from: rolled, tau: since } });
  const plats = s.settings.plats !== false;
  return `<div class="ss ss-dark ss-arrive${g.foto ? ' hasfoto' : ''}" style="--d:${d(1500)};--dm:${d(300)}">${back}
    <div class="ss-atext" data-solo><p class="ss-kicker">Framme i</p><div class="ss-aname" style="${size}" aria-label="${esc(a.name)}">${name}</div>
      <p class="ss-sub ss-late" style="--d:${d(2600)}">${a.land ? `${esc(a.land)} · ` : ''}${milText(a.km)} från Säffle</p></div>
    <div class="ss-amap">${map}${g.foto ? '' : photo(g, `card drop ${awayFrom([a, ...pins], a)}`).replace('<img ', `<img style="--d:${d(3300)}" `)}</div>
    ${whys ? `<div class="ss-whys">${whys}</div>` : ''}<div class="ss-cards n${order.length}">${order.map(({ team, at }) => guessCard(s, g, team, d(at))).join('')}</div>
    ${plats ? '' : race(s, g, (a.at ?? g.now) + end + 1500)}${lokButton(g)}</div>`;
}

// ---- mobil ----

let letter = '';
let lastState = null;
let hold = null; // { at, timer } medan någon håller in spaken

// Listan över orter: första bokstaven, sedan orten. proxy är laget som värden svarar åt, på värdsidan.
function picker(s, proxy = '') {
  const g = s.slutstation;
  const chosen = proxy ? g.answers?.[proxy]?.locked?.id : g.mine?.locked?.id;
  const team = proxy ? ` data-team="${esc(proxy)}"` : '';
  if (chosen) {
    const p = PLACE[chosen];
    return `<div class="ss-chosen"><span>${proxy ? 'Laget tror' : 'Ni tror'}</span><b>${esc(p?.name)}</b><small>${esc(p?.land)}</small><button class="btn ghost" data-ui="byt"${team}>Byt</button></div>`;
  }
  if (!letter) {
    return `<p class="ss-ask">Vart ska tåget? Välj första bokstaven.</p>
      <div class="ss-letters">${LETTERS.map((l) => `<button data-ui="letter" data-l="${esc(l)}">${esc(l)}</button>`).join('')}</div>`;
  }
  const list = PLACES.filter((p) => letterOf(p.name) === letter).sort((a, b) => a.name.localeCompare(b.name, 'sv'));
  return `<div class="ss-listhead"><button class="btn ghost" data-ui="letter" data-l="">Andra bokstäver</button><b>${esc(letter)}</b></div>
    <div class="ss-list">${list.map((p) => `<button data-do="pick" data-id="${esc(p.id)}"${team}><b>${esc(p.name)}</b><small>${esc(p.land)}</small></button>`).join('')}</div>`;
}

// Nödbromsen: det enda laget gör på mobilen under resan. Svaret kommer efteråt, medan tåget står stilla.
function lever(g) {
  const pts = g.points[g.station];
  if (g.paused) return '<button class="ss-lever off" disabled><span class="ss-handle"></span><span class="ss-lt"><b>Tåget är stoppat</b><small>vänta på värden</small></span></button>';
  return `<button class="ss-lever" data-hold="brake">
    <span class="ss-handle"></span><span class="ss-lt"><b>${g.stop ? 'Bromsa ni också?' : 'Håll in nödbromsen'}</b><small>${g.stop ? `håll in, för ${pts} poäng` : `när ni vet vart tåget ska · ${pts} poäng`}</small></span></button>`;
}

// Efter nödbromsen: laget väljer resmål medan tåget väntar, och trycker klart.
function answer(s, g, mine) {
  const l = g.mine.locked;
  const pts = g.points[l.station];
  const wait = g.paused || !g.stop
    ? '<p class="ss-wait">Värden har stoppat tåget. Ni kan välja under tiden.</p>'
    : `<p class="ss-wait">Tåget väntar på er i <b data-ends="${g.stop.until}">${Math.max(0, Math.ceil((g.stop.until - g.now) / 1000))}</b> s</p>`;
  const body = g.trip.kind === 'barn' ? tickets(g.trip, g.mine, true) : `<div id="ss-picker">${picker(s)}</div>`;
  return `<section class="card2 ss-answer" style="--c:${col(s, mine)}"><p class="lbl">${l.auto ? `Sista chansen: svara för ${pts} poäng` : `Ni bromsade vid ${pts} poäng`}</p>${wait}${body}
    <button class="go ss-klar" data-do="klar"${l.id ? '' : ' disabled'}>${l.id ? 'Klart, vi svarar så' : g.trip.kind === 'barn' ? 'Välj en biljett' : 'Välj först'}</button></section>`;
}

// Uppläsningen på mobilen tar bara meningarna som har visats när någon trycker. Sidan ritas inte om för
// varje mening, så tiden sedan den ritades räknas med, om tåget rullar.
let reading = null;
export function shownText({ parts, moving, at }, now) {
  const since = moving ? now - at : 0;
  return parts.filter((p) => p.left <= since).map((p) => p.text).join(' ');
}
export function readable(g, text, at = Date.now()) {
  const done = stationDone(g);
  const parts = threadPlan(text, g.station).map((p, i) => ({ text: p.text, left: i === 0 ? 0 : p.at - done }));
  return { parts, moving: !g.paused && !g.stop, at };
}

function clueCards(g) {
  const cs = g.trip.clues;
  const now = cs.at(-1);
  reading = readable(g, now.text);
  const older = cs.slice(0, -1).map((c, i) => `<li><b>${g.points[i]}</b>${esc(c.text)}</li>`).reverse().join('');
  return `<section class="card2 ss-pclue"><p class="ss-kicker">Ledtråd ${g.station + 1} · ${g.points[g.station]} poäng</p><p class="ss-ptext${now.text.trim().split(/\s+/).length > 22 ? ' long' : ''}">${clueText(g, now.text)}</p>
    <button class="btn ghost ss-say" data-do="say" data-clue="1">Läs upp</button></section>
    ${older ? `<ul class="ss-older">${older}</ul>` : ''}`;
}

export function player(s, now) {
  lastState = s;
  const g = { ...s.slutstation, now };
  const me = s.me;
  const mine = me.role === 'team' ? me.team : null;
  const role = mine ? lag(s, mine) : me.role === 'judge' ? 'Konduktör' : 'Publik';
  const sub = g.step === 'intro' ? 'snart går tåget' : g.step === 'end' ? 'slutstation' : g.step === 'hem' || g.step === 'hemma' ? 'hemresan' : `${head(g)} · ${kindName(g.kind)}`;
  const top = `<div class="phead" style="--c:${mine ? col(s, mine) : '#1B2430'}"><b>${role}</b><span>Slutstation · ${sub}</span></div>`;
  if (g.step === 'intro') {
    return `${top}<section class="card2"><p class="lbl">Vart är vi på väg?</p><p class="txt">Vid varje station kommer en ledtråd, och den blir lättare och lättare. Håll in nödbromsen när ni tror att ni vet. Då stannar tåget, och ni väljer resmål. Ju tidigare, desto fler poäng. Fel svar ger noll.</p><p class="txt">${{ blandat: 'Varannan resa är en barnresa. Då svarar barnen, och de vuxna får bara peka.', vuxen: 'Alla resor är vuxenresor.', barn: 'Alla resor är barnresor. Barnen svarar, och de vuxna får bara peka.' }[g.lage ?? 'blandat']}</p></section>
      ${me.role === 'judge' ? '<section class="card2"><p class="lbl">Du är konduktör</p><p class="txt">Läs varje ledtråd högt för alla. Du tävlar inte.</p></section>' : ''}`;
  }
  if (g.step === 'end') {
    const row = mine ? g.standings.find((r) => r.team === mine) : null;
    const aw = mine ? g.awards?.[mine] : null;
    return `${top}<section class="card2"><p class="lbl">${winners(s, g.standings)}</p>${row?.score ? `<p class="txt">Ni fick ${fmt(row.score)} poäng.</p>` : ''}</section>
      ${aw ? `<section class="card2 ss-mystamp" style="--c:${col(s, mine)}"><span class="ss-sicon" aria-hidden="true">${aw.icon}</span><p class="lbl">Ert pass</p><p class="ss-pname">${esc(aw.title)}</p><p class="txt">${esc(aw.text)}</p></section>` : ''}
      ${stamps(s, g)}${g.hemNext ? '<p class="ss-note">Snart: hemresan, utan poäng.</p>' : ''}`;
  }
  if (g.step === 'hem') {
    const h = g.hem;
    const pins = h.mine ? [{ ...h.mine, color: mine ? col(s, mine) : '#E9B63A' }] : [];
    const older = h.clues.slice(0, -1).map((c) => `<li>${esc(c)}</li>`).reverse().join('');
    return `${top}<section class="card2 ss-pclue"><p class="ss-kicker">Hemresan · ledtråd ${h.clues.length} av ${h.total}</p><p class="ss-ptext">${esc(h.clues.at(-1))}</p>
      <button class="btn ghost ss-say" data-do="say" data-text="${esc(h.clues.at(-1))}">Läs upp</button></section>
      <div class="ss-pmap${mine ? ' tap' : ''}">${mapSvg({ box: h.box, pins, aspect: 1.1, tap: Boolean(mine) })}</div>
      <section class="card2"><p class="txt">${mine ? (h.mine ? 'Er nål sitter. Ni kan flytta den tills tåget är framme.' : 'Tryck på kartan där ni tror att resmålet ligger.') : 'Lagen sätter sina nålar. Inga poäng, bara äran.'}</p></section>
      ${older ? `<ul class="ss-older">${older}</ul>` : ''}`;
  }
  if (g.step === 'hemma') {
    const h = g.hemma;
    const p = mine ? h.pins[mine] : null;
    return `${top}<section class="card2"><p class="ss-kicker">Hemresan · framme i</p><p class="ss-pname">${esc(h.name)}</p>
      ${!mine ? '' : !p ? '<p class="txt">Ni satte ingen nål.</p>' : h.best.includes(mine) ? '<p class="ss-good">Närmast! Guldnålen är er.</p>' : `<p class="txt">Ni var ${milText(p.km)} bort.</p>`}</section>
      <div class="ss-pmap">${hemmaMap(s, g, 1.3)}</div>${hemmaRows(s, g)}`;
  }
  if (g.step === 'arrive') {
    const a = g.arrived;
    const x = mine ? a.guesses[mine] : null;
    // Lagens svar visas ett i taget, i samma ordning och vid samma tid som på storbilden. Lagets egen
    // dom kommer när dess kort visas, inte före.
    const since = a.at ? Math.max(0, g.now - a.at) : 1e9;
    const d = (ms) => `${Math.round(ms - since)}ms`;
    const order = revealOrder(a.guesses, s.teams, a.why);
    const own = order.find((o) => o.team === mine);
    const whys = whyPlan(a.why).map((w) => `<li class="ss-late" style="--d:${d(w.at)}">${w.p ? `<b>${w.p}</b>` : ''}<span>${esc(w.text)}</span></li>`).join('');
    const res = !mine ? '' : `<div class="ss-late" style="--d:${d((own?.at ?? 0) + 450)}">${!x ? '<p class="txt">Ni svarade inte den här gången.</p>' : x.right ? `<p class="ss-good">Rätt! +${x.points} poäng${x.first ? ', med en extra för att ni drog först' : ''}</p>` : `<p class="txt">Ni gissade ${esc(x.name)}, ${x.km != null ? `${milText(x.km)} bort` : 'fel'}.</p>`}</div>`;
    const pins = s.teams.filter((t) => a.guesses[t.id] && !a.guesses[t.id].right && a.guesses[t.id].lat != null).map((t) => ({ lat: a.guesses[t.id].lat, lon: a.guesses[t.id].lon, color: col(s, t.id) }));
    // Det som kommer i tur och ordning ligger överst, så att det syns utan att rulla: förklaringarna
    // och sedan svaren. Fotot och kartan ligger under.
    return `${top}<section class="card2"><p class="ss-kicker">Framme i</p><p class="ss-pname">${a.pic ? `${a.pic} ` : ''}${esc(a.name)}</p>${res}</section>
      ${whys ? `<ul class="ss-whylist">${whys}</ul>` : ''}<div class="ss-cards timed">${order.map(({ team, at }) => guessCard(s, g, team, d(at))).join('')}</div>${s.settings.plats === false ? `<div class="ss-late" style="--d:${d(revealEnd(a.guesses, s.teams, a.why) + 1500)}">${race(s, g, 0, true)}</div>` : ''}
      ${g.photo || g.foto ? `<div class="ss-pphoto">${photo(g)}${g.foto?.by ? `<span>Foto: ${esc([g.foto.by, g.foto.licens].filter(Boolean).join(', '))}</span>` : ''}</div>` : ''}<div class="ss-pmap">${mapSvg({ points: [a, ...pins], pins: [{ ...a, target: true }, ...pins], lines: [{ from: HOME, to: a }], labels: [{ ...a, text: a.name, big: true }], aspect: 1.3, minKm: a.kind === 'barn' ? 3000 : 1200 })}</div>`;
  }
  if (g.step === 'plats' || g.step === 'platssvar') return `${top}${platsPlayer(s, g, mine, me.role)}`;
  // Under resan.
  const t = g.trip;
  const status = line(s, g, true);
  // Vilka som svarar just nu, för alla som inte själva gör det.
  const others = (g.stop?.teams ?? []).filter((id) => id !== mine);
  const stopped = !g.stop ? '' : `<p class="ss-note">${others.length ? `Tåget står stilla. ${others.map((id) => lag(s, id)).join(', ')} svarar.` : g.stop.teams.length ? '' : 'Tåget rullar strax vidare.'}</p>`.replace('<p class="ss-note"></p>', '');
  const l = mine ? g.mine.locked : null;
  let act = '';
  let brake = ''; // nödbromsen ligger direkt under ledtråden, och följer med när sidan rullas
  let first = ''; // det som ska ligga överst, före ledtråden
  if (mine && l && !l.done) {
    first = answer(s, g, mine);
  } else if (mine && l) {
    const name = t.kind === 'barn' ? t.tickets.find((x) => x.id === l.id)?.name : PLACE[l.id]?.name;
    act = `<section class="card2 ss-done" style="--c:${col(s, mine)}"><p class="lbl">${l.auto ? `Ni svarade i sista chansen, för ${g.points[l.station]} poäng` : `Ni bromsade vid ${g.points[l.station]} poäng`}</p>${l.id
      ? `<p class="ss-pname">${esc(name)}</p><p class="txt">Svaret syns när tåget är framme.</p>`
      : '<p class="txt">Ni hann inte svara. Det blir inga poäng den här resan.</p>'}</section>`;
  } else if (mine) {
    brake = lever(g);
    act = t.kind === 'barn' ? `<section class="card2"><p class="lbl">Vart åker vi? Barnen svarar.</p>${tickets(t, null, false)}</section>` : '';
  } else if (t.kind === 'barn') {
    act = `<section class="card2">${tickets(t, null, false)}</section>`;
  }
  const win = `<div class="ss-pwin">${t.circle ? mapSvg({ points: [HOME], circle: t.circle, ring: t.ring, aspect: 1.6, minKm: 900 }) : rideScene(g, { id: 'ssp', withSign: false })}${photo(g, t.circle ? `card ${awayFrom([HOME, t.circle], t.circle)}` : 'win')}<span>${t.circle ? (t.ring ? `${milText(t.ring.km)} från Säffle` : 'Någonstans i ringen') : skyText(t.sky)}</span></div>`;
  const konduktor = me.role === 'judge' ? '<p class="ss-note">Läs ledtråden högt för alla.</p>' : '';
  // Ledtråden först och nödbromsen direkt under, så att den syns utan att rulla också när ledtråden
  // är lång. Sedan fönstret (eller kartan), och äldre ledtrådar sist.
  // Laget som svarar har sitt svar överst, så att det inte behöver leta medan tåget väntar.
  const cs = clueCards(g).split('<ul class="ss-older">');
  return `${top}${status}${konduktor}${first}${stopped}${cs[0]}${brake}${first ? '' : win}${act}${cs[1] ? `<ul class="ss-older">${cs[1]}` : ''}`;
}

// Lokföraren: ett barn trycker på mellanslag, eller på knappen på storbilden, så tutar tåget och går.
// Knappen syns i introt och när ankomsten och svaren på plats har hunnit visas en stund (servern avgör).
const LOK_AFTER = { platssvar: 6000 }; // vid ankomsten: när alla lags svar har visats (lokAt)
function lokButton(g) {
  const lastQ = g.q ? g.q.n + 1 >= g.q.of : true; // mellan två frågor på plats kör ingen lokförare
  const from = g.step === 'intro' ? 0 : g.step === 'arrive' ? (g.arrived?.at ?? g.now) + (g.arrived?.lokAt ?? 7000) : g.step === 'platssvar' && lastQ ? (g.q?.result?.at ?? g.now) + LOK_AFTER.platssvar : null;
  if (from == null || g.paused) return ''; // har värden stoppat tåget väntar lokföraren
  return `<button class="ss-lok" data-stage="lok" style="--p:${from - g.now}ms">🚂 Lokföraren: tryck här eller på mellanslag</button>`;
}
export function stageKey(key, s) {
  const g = s.slutstation;
  if (!g || ![' ', 'Enter', 'lok'].includes(key) || !['intro', 'arrive', 'platssvar'].includes(g.step) || g.paused) return null;
  if (g.step === 'platssvar' && g.q && g.q.n + 1 < g.q.of) return null; // en fråga till väntar: ingen lokförare än
  SFX.whistle();
  return { t: 'lok' };
}

// Platsen på kartan där någon tryckte.
function tapped(svg, e) {
  const pt = svg.createSVGPoint();
  pt.x = e.clientX;
  pt.y = e.clientY;
  const u = pt.matrixTransform(svg.getScreenCTM().inverse());
  return unproject(u.x, u.y);
}

// Det som bara händer på mobilen: bokstäverna i listan och spaken som hålls in.
export function after(app, state, link) {
  if (!app.dataset.ss) {
    app.dataset.ss = '1';
    app.addEventListener('click', (e) => {
      const b = e.target.closest('[data-ui]');
      if (!b) return;
      if (b.dataset.ui === 'letter') letter = b.dataset.l;
      if (b.dataset.ui === 'byt') { letter = ''; link.send({ t: 'pick', id: '' }); return; }
      if (b.dataset.ui === 'year') { link.send({ t: 'svar', year: Number(b.dataset.n) }); return; }
      if (b.dataset.ui === 'tal') { link.send({ t: 'svar', n: Number(b.dataset.n) }); return; }
      if (b.dataset.ui === 'bild') { link.send({ t: 'svar', pick: Number(b.dataset.i) }); return; }
      if (b.dataset.ui === 'play') { const q = lastState?.slutstation?.q; if (q?.notes) playMelody(q.notes, q.tempo); return; }
      const box = app.querySelector('#ss-picker');
      if (box && lastState) box.innerHTML = picker(lastState);
    });
    // Ett tryck på kartan på plats blir lagets nål.
    app.addEventListener('click', (e) => {
      const svg = e.target.closest('svg[data-tap]');
      if (!svg) return;
      const [lat, lon] = tapped(svg, e);
      link.send(lastState?.slutstation?.step === 'hem' ? { t: 'hemsvar', lat, lon } : { t: 'svar', lat, lon });
    });
    const stop = () => { if (hold) { clearTimeout(hold.timer); hold = null; app.querySelector('.ss-lever')?.classList.remove('holding'); } };
    app.addEventListener('pointerdown', (e) => {
      const b = e.target.closest('[data-hold]');
      if (!b) return;
      e.preventDefault();
      stop();
      hold = { at: Date.now(), timer: setTimeout(() => { hold = null; link.send({ t: 'brake' }); }, HOLD_MS) };
      b.classList.add('holding');
    });
    for (const ev of ['pointerup', 'pointercancel']) window.addEventListener(ev, stop);
    app.addEventListener('pointerleave', stop);
  }
  // Ritades sidan om medan spaken hålls in fortsätter animationen där den var.
  const lv = app.querySelector('.ss-lever');
  if (hold && lv) { lv.classList.add('holding'); lv.style.setProperty('--held', `${-(Date.now() - hold.at)}ms`); }
  // En ny resa: listan börjar om från bokstäverna.
  const key = `${state.slutstation?.journey}:${state.slutstation?.step}`;
  if (key !== journeyKey) { journeyKey = key; letter = ''; }
}
let journeyKey = '';

export function action(d) {
  switch (d.do) {
    // Värden kan dra i nödbromsen och svara åt ett lag utan mobil: då följer lagets id med.
    case 'pick': return { t: 'pick', id: d.id, ...(d.team ? { team: d.team } : {}) };
    case 'brake': return d.team ? { t: 'brake', team: d.team } : null;
    case 'say': {
      if ('speechSynthesis' in window) {
        const u = new SpeechSynthesisUtterance(d.clue && reading ? shownText(reading, Date.now()) : d.text);
        u.lang = 'sv-SE';
        u.rate = 0.95;
        speechSynthesis.cancel();
        speechSynthesis.speak(u);
      }
      return null;
    }
    case 'next': case 'pause': case 'endGame': return { t: d.do };
    case 'setResor': return { t: 'setResor', n: Number(d.n) };
    case 'setLage': return { t: 'setLage', lage: d.lage };
    case 'setProgram': return { t: 'setProgram', id: d.id ?? '' };
    case 'setKonduktor': return { t: 'setKonduktor', on: d.on === '1' };
    case 'setLjus': return { t: 'setLjus', on: d.on === '1' };
    case 'setHemresa': return { t: 'setHemresa', on: d.on === '1' };
    case 'hemresaDel': return { t: 'hemresaDel', id: d.id };
    case 'hemresaAdd': return { t: 'hemresaAdd', name: hemForm.name, clues: [hemForm.c1, hemForm.c2, hemForm.c3], lat: hemForm.pin?.lat, lon: hemForm.pin?.lon };
    case 'hemZoom': {
      hemForm.zoom = Number(d.z) || 0;
      const map = typeof document !== 'undefined' && document.getElementById('hem-karta');
      if (map) map.innerHTML = hemMap();
      for (const b of typeof document !== 'undefined' ? document.querySelectorAll('[data-do=hemZoom]') : []) b.classList.toggle('on', b.dataset.z === String(hemForm.zoom));
      return null;
    }
    case 'setPlats': return { t: 'setPlats', on: d.on === '1' };
    case 'klar': return { t: 'klar', ...(d.team ? { team: d.team } : {}) };
    case 'ljud': return { t: 'ljud', ok: false };
    case 'setHogtalare': return { t: 'setHogtalare', id: d.id ?? '' };
    default: return null;
  }
}

// ---- värd ----

// Konduktören och lamporna, när en högtalare är vald. Lamporna är de i högtalarens rum i Home Assistant.
function huset(s, h) {
  if (!h) return '';
  const kond = s.settings.konduktor !== false;
  const ljus = s.settings.ljus === true;
  const n = h.lights?.length ?? 0;
  const color = h.lights?.filter((l) => l.color).length ?? 0;
  const rum = h.area ? `i ${esc(h.area)}` : 'i högtalarens rum';
  return `<button class="btn ghost" data-do="setKonduktor" data-on="${kond ? 0 : 1}">Konduktören i högtalaren: ${kond ? 'på' : 'av'}</button>
    <p class="muted">${kond ? 'Husets röst läser ledtrådarna i högtalaren efter en ding-dong. Storbilden tiger då.' : 'Storbilden läser upp, om husets röst är på.'}</p>
    ${n ? `<button class="btn ghost" data-do="setLjus" data-on="${ljus ? 0 : 1}">Lamporna ${rum}: ${ljus ? 'på' : 'av'}</button>
    <p class="muted">${n} ${n === 1 ? 'lampa' : 'lampor'}${color ? `, ${color} med färg` : ''}. De dimmas när tåget går, lyser upp vid ankomsten${color ? ' och blinkar i lagets färg vid nödbromsen' : ''}. Efter spelet blir de som förut.</p>` : `<p class="muted">Inga lampor att styra ${rum}.</p>`}`;
}

// Hemresans resmål läggs in i lobbyn på värdsidan. Fälten och nålen sparas här medan värden skriver,
// eftersom värdsidan ritas om varje gång läget ändras.
const hemForm = { name: '', c1: '', c2: '', c3: '', pin: null, zoom: 0, count: -1 };
const HEM_ZOOM = [['Norden', 60.5, 14, 1800], ['Europa', 52, 12, 5200], ['Världen', 25, 10, 26000]];
function hemMap() {
  const [, lat, lon, km] = HEM_ZOOM[hemForm.zoom];
  const pins = hemForm.pin ? [{ ...hemForm.pin, color: '#E4572E' }] : [];
  return mapSvg({ box: boxAround(lat, lon, km, 1.1), pins, labels: [{ ...HOME, text: 'Säffle' }], aspect: 1.1, tap: true });
}
function hemLobby(s) {
  const hem = s.hemresor ?? [];
  if (hem.length !== hemForm.count) {
    if (hemForm.count >= 0 && hem.length > hemForm.count) Object.assign(hemForm, { name: '', c1: '', c2: '', c3: '', pin: null });
    hemForm.count = hem.length;
  }
  const on = s.settings.hemresa !== false;
  const list = hem.map((h) => `<div class="rowx"><div class="grow"><b>${esc(h.name)}</b><br><span class="muted">${h.clues.map(esc).join(' · ')}</span></div><button class="btn ghost" data-do="hemresaDel" data-id="${esc(h.id)}">Ta bort</button></div>`).join('');
  const field = (k, ph, max) => `<input data-hem="${k}" maxlength="${max}" value="${esc(hemForm[k])}" placeholder="${esc(ph)}">`;
  const form = hem.length >= 10 ? '' : `<div class="ss-hemform">
    ${field('name', 'Namn, till exempel Mormors stuga', 30)}
    ${field('c1', 'Ledtråd, till exempel Här fyllde mormor 70', 70)}${field('c2', 'Ledtråd två (kan vara tom)', 70)}${field('c3', 'Ledtråd tre (kan vara tom)', 70)}
    <div class="gthree">${HEM_ZOOM.map(([t], i) => `<button class="btn ghost${hemForm.zoom === i ? ' on' : ''}" data-do="hemZoom" data-z="${i}">${t}</button>`).join('')}</div>
    <div class="ss-pmap tap" id="hem-karta">${hemMap()}</div>
    <p class="muted">${hemForm.pin ? 'Nålen sitter. Tryck igen för att flytta den.' : 'Tryck på kartan där resmålet ligger.'}</p>
    <button class="btn" data-do="hemresaAdd">Lägg till resmålet</button></div>`;
  return `<p class="lbl">Hemresan</p>
    <button class="btn ghost" data-do="setHemresa" data-on="${on ? 0 : 1}">Hemresan efter slutställningen: ${on ? 'på' : 'av'}</button>
    <p class="muted">Kvällen slutar med en resa till ett av era egna resmål, efter att vinnaren är korad. Inga poäng: närmast på kartan får guldnålen. Ledtrådarna börjar med riktning och avstånd från Säffle och slutar med era egna. ${hem.length ? `${hem.length} ${hem.length === 1 ? 'resmål' : 'resmål'} sparade. Ett väljs per kväll.` : 'Inga resmål än.'}</p>
    ${list}${form}`;
}

// Värdsidan: fälten sparas medan värden skriver, och ett tryck på kartan sätter nålen.
let adminApp = null;
let lastLobby = null; // det senaste läget på värdsidan: därifrån kommer listan över foton att hämta
// Fotona till kvällens program hämtas ett i taget medan värden väntar. Raden under rubriken säger hur det går.
let fotoBusy = false;
let fotoSay = '';
export function adminAfter(app, state, link) {
  lastLobby = state;
  if (adminApp === app) return;
  adminApp = app;
  app.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-ui=foton]');
    if (!b || fotoBusy) return;
    fotoBusy = true;
    b.disabled = true;
    const say = (text) => { fotoSay = text; const p = app.querySelector('#ss-fotolage'); if (p) p.textContent = text; };
    try {
      await fetchAll(lastLobby?.fotoJobb ?? [], store.get('adminKey') ?? '', say);
    } finally {
      fotoBusy = false;
      const again = app.querySelector('[data-ui=foton]');
      if (again) again.disabled = false;
    }
  });
  app.addEventListener('input', (e) => {
    const k = e.target.dataset?.hem;
    if (k) hemForm[k] = e.target.value;
  });
  // Laget som värden hjälper, och bokstäverna i listan, ritas om direkt utan att fråga servern.
  app.addEventListener('click', (e) => {
    const b = e.target.closest('#ss-proxy [data-ui]');
    if (!b || !lastAdmin) return;
    if (b.dataset.ui === 'proxy') { proxy = b.dataset.team; letter = ''; }
    if (b.dataset.ui === 'letter') letter = b.dataset.l;
    if (b.dataset.ui === 'byt') { letter = ''; link.send({ t: 'pick', id: '', team: b.dataset.team }); return; }
    if (b.dataset.ui === 'year') sendFor({ year: Number(b.dataset.n) });
    if (b.dataset.ui === 'tal') sendFor({ n: Number(b.dataset.n) });
    if (b.dataset.ui === 'bild') sendFor({ pick: Number(b.dataset.i) });
    const card = app.querySelector('#ss-proxy');
    if (card) card.outerHTML = proxyCard(lastAdmin, lastAdmin.slutstation);
  });
  // Svaret värden ger åt laget. Det sparas här, så att värden ser det utan att få se vad andra lag svarar.
  const sendFor = (a) => {
    proxyAnswer = { key: proxyKey(lastAdmin.slutstation, proxy), a };
    link.send({ t: lastAdmin.slutstation.step === 'hem' ? 'hemsvar' : 'svar', ...a, team: proxy });
  };
  app.addEventListener('click', (e) => {
    const svg = e.target.closest('#ss-proxy svg[data-tap]');
    if (!svg || !lastAdmin || !proxy) return;
    const [lat, lon] = tapped(svg, e);
    sendFor({ lat, lon });
    const card = app.querySelector('#ss-proxy');
    if (card) card.outerHTML = proxyCard(lastAdmin, lastAdmin.slutstation);
  });
  app.addEventListener('click', (e) => {
    const svg = e.target.closest('#hem-karta svg[data-tap]');
    if (!svg) return;
    const [lat, lon] = tapped(svg, e);
    hemForm.pin = { lat, lon };
    document.getElementById('hem-karta').innerHTML = hemMap();
  });
}

export function lobby(s) {
  const n = s.settings.resor ?? 6;
  const plats = s.settings.plats !== false;
  // Högtalarna som Home Assistant har. Utan vald högtalare spelar storbilden de inbyggda melodierna.
  const sp = s.speakers ?? [];
  const valt = s.settings.hogtalare ?? '';
  const ljud = !plats || !sp.length ? '' : `<p class="lbl">Musiken i frågan på plats</p><div class="gtwo">${[{ id: '', name: 'Inbyggda melodier' }, ...sp]
    .map((h) => `<button class="btn ghost${valt === h.id ? ' on' : ''}" data-do="setHogtalare" data-id="${esc(h.id)}">${esc(h.name)}</button>`).join('')}</div>
    <p class="muted">${valt ? 'Riktiga låtar spelas på högtalaren. Gissa året eller var artisten kommer ifrån.' : 'Storbilden spelar enkla melodier själv.'}</p>${huset(s, sp.find((h) => h.id === valt))}`;
  const lage = s.settings.lage ?? 'blandat';
  const LAGE = { blandat: 'Blandat', vuxen: 'Bara vuxna', barn: 'Bara barn' };
  const resor = { blandat: 'varannan barnresa', vuxen: 'bara vuxenresor', barn: 'bara barnresor' }[lage];
  const fragor = lage === 'barn' ? 'peka på kartan eller melodin' : 'peka på kartan, gissa året eller melodin';
  // Kvällens program: bestämda resor med skrivna ledtrådar. Då gäller inte valen av sort och antal.
  const program = Object.hasOwn(PROGRAMS, s.settings.program) ? s.settings.program : '';
  const choose = `<p class="lbl">Resorna</p><div class="gtwo"><button class="btn ghost${program ? '' : ' on'}" data-do="setProgram" data-id="">Lottade resmål</button>${Object.entries(PROGRAMS).map(([id, name]) => `<button class="btn ghost${program === id ? ' on' : ''}" data-do="setProgram" data-id="${esc(id)}">${esc(name)}</button>`).join('')}</div>`;
  const platsBtn = `<button class="btn ghost" data-do="setPlats" data-on="${plats ? 0 : 1}">Fråga på plats: ${plats ? 'på' : 'av'}</button>`;
  if (program) {
    // Fotona till resorna hämtas från Wikimedia Commons med värdens webbläsare, och visas aldrig här.
    const jobs = s.fotoJobb ?? [];
    const have = jobs.filter((j) => (s.foton ?? []).includes(j.key)).length;
    const foton = !jobs.length ? '' : `<p class="lbl">Foton till resorna</p>
      <p class="muted" id="ss-fotolage">${fotoSay || `${have} av ${jobs.length} foton finns på servern. De hämtas från Wikimedia Commons med den här datorn, och visas inte här. Under resan klarnar fotot station för station.`}</p>
      <button class="btn ghost" data-ui="foton"${fotoBusy ? ' disabled' : ''}>${have ? 'Hämta fotona igen' : 'Hämta fotona'}</button>`;
    return `${choose}<p class="muted">Fyra bestämda resor, två för barnen och två för de vuxna, med ledtrådar att resonera om och en förklaring när tåget är framme. Efter varje resa kommer tre frågor på plats. Resmålen är hemliga, också för dig. Sista resan ger dubbla poäng.</p>
      ${platsBtn}${foton}${ljud}${hemLobby(s)}`;
  }
  return `${choose}<div class="gthree">${Object.entries(LAGE).map(([k, t]) => `<button class="btn ghost${lage === k ? ' on' : ''}" data-do="setLage" data-lage="${k}">${t}</button>`).join('')}</div>
    <div class="gtwo">${[4, 6].map((k) => `<button class="btn ghost${n === k ? ' on' : ''}" data-do="setResor" data-n="${k}">${k} resor</button>`).join('')}</div>
    ${platsBtn}
    <p class="muted">${n} resor, ${resor}${plats ? `, och efter varje resa en fråga där närmast vinner: ${fragor}` : ''}. Räkna med ${n === 4 ? (plats ? '30' : '25') : (plats ? '40–45' : '35–40')} minuter. Sista resan ger dubbla poäng.</p>${ljud}${hemLobby(s)}`;
}

export function admin(s, now, armed) {
  const g = { ...s.slutstation, now };
  const NEXT = { intro: 'Låt tåget gå nu', ride: g.stop ? 'Låt tåget rulla nu' : 'Nästa station', arrive: g.q || s.settings.plats !== false ? 'Fråga på plats' : 'Nästa resa', plats: 'Visa svaren', platssvar: g.q && g.q.n + 1 < g.q.of ? 'Nästa fråga' : 'Nästa resa', hem: 'Nästa ledtråd', end: g.hemNext ? 'Starta hemresan' : null };
  const main = NEXT[g.step] ? `<button class="btn big2" data-do="next">${NEXT[g.step]}</button>` : '';
  const pause = !['end', 'hemma'].includes(g.step) ? `<button class="btn ghost" data-do="pause">${g.paused ? 'Låt tåget gå vidare' : 'Stoppa tåget'}</button>` : '';
  let what = '';
  if (g.step === 'intro') what = 'Tåget går av sig självt. Du behöver inte göra något.';
  else if (g.step === 'ride') what = `${g.stop ? 'Nödbroms: tåget står stilla medan lagen svarar. ' : ''}${kindName(g.trip.kind)}, ledtråd ${g.station + 1} för ${g.points[g.station]} poäng: ${esc(g.trip.clues.at(-1).text)}`;
  else if (g.step === 'arrive') what = `Framme i ${esc(g.arrived.name)}. Det går vidare av sig självt.`;
  else if (g.step === 'plats') what = `${esc(g.q.text)} Svar: ${esc(platsAnswerText({ ...g.q, answer: g.q.answer ?? null }) || 'visas sedan')}`;
  else if (g.step === 'platssvar') what = esc(platsAnswerText(g.q));
  else if (g.step === 'hem') what = `Hemresan, ledtråd ${g.hem.clues.length} av ${g.hem.total}: ${esc(g.hem.clues.at(-1))}`;
  else if (g.step === 'hemma') what = `Hemresan är framme i ${esc(g.hemma.name)}. Avsluta spelet när ni har pratat klart.`;
  else what = `${winners(s, g.standings)}${g.hemNext ? ' Starta hemresan när ni är redo.' : ''}`;
  // Värden ser att ett lag har svarat men inte vad, så att värden själv kan spela med.
  const rows = s.teams.map((t) => {
    const l = g.answers?.[t.id]?.locked;
    const st = !l ? 'har inte bromsat' : !l.done ? `svarar för ${g.points[l.station]} poäng` : `bromsade vid ${g.points[l.station]} poäng${l.id ? '' : ', utan svar'}`;
    return `<div class="rrow" style="--c:${col(s, t.id)}"><div class="rn">${lag(s, t.id)}</div><div class="rd">${g.step === 'ride' ? st : ''}</div><b>${fmt(g.scores[t.id])}</b></div>`;
  }).join('');
  const tyst = g.step === 'plats' && g.q.kind === 'musik' ? '<button class="btn ghost" data-do="ljud">Hörs ingen musik? Ta en melodi i stället</button>' : '';
  return `<section class="card"><h2>${g.step === 'intro' || g.step === 'end' ? 'Slutstation' : g.step === 'hem' || g.step === 'hemma' ? 'Hemresan' : head(g)}</h2>
      <p class="muted">${what}</p>${main}${tyst}${pause}</section>
    <section class="card"><h2>Lagen</h2><div class="rrows">${rows}</div></section>
    ${proxyCard(s, g)}${endButton(armed)}`;
}

// Värden kan svara åt ett lag som inte har någon mobil: nödbromsen under resan, frågorna på plats och
// nålen på hemresan. Laget väljs först, så att inget händer av ett tryck av misstag och så att värden inte
// ser andra lags svar.
let proxy = '';
let proxyAnswer = null; // det värden senast svarade åt laget på plats eller på hemresan, och vilken fråga det gällde
const proxyKey = (g, team) => `${g.journey}:${g.step}:${g.q?.n ?? ''}:${g.q?.text ?? ''}:${team}`;
let lastAdmin = null;
function proxyCard(s, g) {
  lastAdmin = s;
  if (!['ride', 'plats', 'hem'].includes(g.step)) return ''; // laget ligger kvar till nästa fråga
  const open = s.teams.filter((t) => (g.step === 'ride' ? !g.answers?.[t.id]?.locked?.done : g.step === 'plats' ? !g.done[t.id] : true));
  if (!open.some((t) => t.id === proxy)) proxy = '';
  const l = proxy ? g.answers?.[proxy]?.locked : null;
  let body = '';
  if (!proxy) {
    body = open.length ? `<div class="ss-plist">${open.map((t) => `<button class="btn ghost" data-ui="proxy" data-team="${esc(t.id)}">${lag(s, t.id)}</button>`).join('')}</div>` : '<p class="muted">Alla lag har svarat.</p>';
  } else if (g.step === 'plats' || g.step === 'hem') {
    const a = proxyAnswer?.key === proxyKey(g, proxy) ? proxyAnswer.a : null;
    const name = `<p class="lbl">${lag(s, proxy)}</p>`;
    body = g.step === 'plats' ? `${name}${platsAnswer(s, { ...g, svar: a ? { [proxy]: a } : {} }, proxy, proxy)}`
      : `${name}<div class="ss-pmap tap">${mapSvg({ box: g.hem.box, pins: a ? [{ ...a, color: col(s, proxy) }] : [], aspect: 1.1, tap: true })}</div><p class="muted">${a ? 'Nålen sitter. Tryck igen för att flytta den.' : 'Tryck på kartan där laget tror att resmålet ligger.'}</p>`;
  } else if (!l) {
    body = `<button class="btn big2" data-do="brake" data-team="${esc(proxy)}"${g.paused ? ' disabled' : ''}>Dra i nödbromsen åt ${lag(s, proxy)}</button>`;
  } else {
    body = `<p class="lbl">${lag(s, proxy)} svarar för ${g.points[l.station]} poäng</p>
      ${g.trip.kind === 'barn' ? tickets(g.trip, { locked: l }, true, proxy) : `<div id="ss-picker">${picker(s, proxy)}</div>`}
      <button class="btn big2" data-do="klar" data-team="${esc(proxy)}"${l.id ? '' : ' disabled'}>Klart</button>`;
  }
  return `<section class="card" id="ss-proxy"><h2>Ett lag utan mobil</h2>${body}${proxy ? '<button class="btn ghost" data-ui="proxy" data-team="">Tillbaka</button>' : `<p class="muted">Välj laget, ${g.step === 'ride' ? 'så drar du i nödbromsen och svarar åt det' : 'så svarar du åt det'}.</p>`}</section>`;
}

// ---- På plats ----

const PLATS_NAME = { karta: 'Peka på kartan', ar: 'Gissa året', melodi: 'Melodin', musik: 'Låten', bild: 'Välj bilden', tal: 'Gissa talet' };
const PLATS_POINTS = 2;
const YEAR_START = 1950;

// Ett tal som det skrivs på svenska: minustecken och decimalkomma. Med enheten efter om frågan har en.
const num = (n) => String(n).replace('-', '−').replace('.', ',');
const withUnit = (q, n) => `${num(n)}${q.unit ? ` ${q.unit}` : ''}`;
const offText = (q, off) => (q.input === 'year' ? (off === 0 ? 'exakt' : `${off} år fel`)
  : q.input === 'number' ? (off === 0 ? 'exakt' : `${num(off)} ifrån`)
    : q.input === 'pick' ? ''
      : off < 10 ? 'mitt i prick' : `${milText(off)} bort`);
// Det laget svarade, som det står i raden med svaren.
const answerText = (q, a, off) => (q.input === 'year' ? a.year : q.input === 'number' ? withUnit(q, a.n) : q.input === 'pick' ? `${q.options[a.pick].pic} ${esc(q.options[a.pick].name)}` : offText(q, off));
// Rubriken över frågan: vilken fråga det är av resans frågor, och vad som ger poäng.
function platsHead(q, open) {
  const rule = q.input === 'pick' ? `rätt bild ger ${q.points} poäng` : `närmast får ${q.points ?? PLATS_POINTS} poäng`;
  return q.of > 1 ? `På plats · fråga ${q.n + 1} av ${q.of}${open ? '' : ` · ${rule}`}` : `På plats · ${PLATS_NAME[q.kind]}${open ? '' : ` · ${rule}`}`;
}

// Nålarna på kartan: lagens svar, och det rätta svaret när det visas.
function platsMap(s, g, opts = {}) {
  const q = g.q;
  const pins = Object.entries(g.svar ?? {}).filter(([, a]) => a.lat != null).map(([id, a]) => ({ lat: a.lat, lon: a.lon, color: col(s, id) }));
  if (q.answer?.lat != null) pins.unshift({ lat: q.answer.lat, lon: q.answer.lon, target: true });
  // När svaren visas ritas rutan något större, så att en nål som satts vid kartans kant syns hel.
  return mapSvg({ box: q.box, pins, labels: q.answer?.lat != null ? [{ ...q.answer, text: q.answer.name, big: true }] : [], grow: q.answer?.lat != null ? 1.12 : 1, ...opts });
}

function platsResults(s, g) {
  const q = g.q;
  const r = q.result;
  const rows = s.teams.filter((t) => r?.off[t.id] != null).sort((a, b) => r.off[a.id] - r.off[b.id]);
  const none = s.teams.filter((t) => r?.off[t.id] == null);
  return `<div class="ss-prows${rows.length > 3 ? ' many' : ''}">${rows.map((t) => {
    const a = g.svar[t.id];
    const won = r.won.includes(t.id);
    return `<div class="ss-prow" style="--c:${col(s, t.id)}"><span class="ss-pn">${lag(s, t.id)}</span><b>${answerText(q, a, r.off[t.id])}</b>${won ? `<span class="ss-pts">+${r.points ?? PLATS_POINTS}</span>` : `<small>${['year', 'number'].includes(q.input) ? offText(q, r.off[t.id]) : ''}</small>`}</div>`;
  }).join('')}${none.length ? `<p class="ss-sub">Svarade inte: ${none.map((t) => lag(s, t.id)).join(', ')}</p>` : ''}</div>`;
}

function chips(s, g) {
  return `<div class="ss-chips">${s.teams.map((t) => `<span class="ss-chip${g.done[t.id] ? ' done' : g.answered[t.id] ? ' half' : ''}" style="--c:${col(s, t.id)}">${esc(t.name)}${g.done[t.id] ? ' ✓' : ''}</span>`).join('')}</div>`;
}

// Bildfrågans fyra bilder. När svaren visas lyser den rätta och de andra tonas ner.
function options(g, open) {
  const q = g.q;
  return `<div class="ss-opts">${q.options.map((o, i) => `<div class="ss-opt${!open ? '' : q.answer.i === i ? ' right' : ' dim'}"><span class="pic">${o.pic}</span><b>${esc(o.name)}</b></div>`).join('')}</div>`;
}

function platsStage(s, g) {
  const q = g.q;
  const open = g.step === 'platssvar';
  const last = q.n + 1 >= q.of;
  const head = `<p class="ss-kicker">${platsHead(q, open)}</p>`;
  // Tågracet och lokförarens knapp kommer efter resans sista fråga. Däremellan går spelet vidare av sig självt.
  const after = open && last ? race(s, g, (q.result?.at ?? g.now) + 4500) + lokButton(g) : '';
  const song = q.kind === 'musik' ? (open ? `<p class="ss-q small">${esc(q.answer.artist)}: ${esc(q.answer.title)}</p>` : '<p class="ss-notes" aria-hidden="true">♪ ♫ ♪</p>') : '';
  if (q.input === 'pick') {
    return `<div class="ss ss-dark ss-plats bild"><div class="ss-ptext2">${head}<p class="ss-q${open ? ' small' : ''}">${esc(q.text)}</p>${open ? platsResults(s, g) : `${chips(s, g)}${clock(g.endsAt, g.now)}`}</div>${options(g, open)}${after}</div>`;
  }
  if (q.input === 'year' || q.input === 'number') {
    const big = q.input === 'year' ? q.answer?.year : esc(q.answer?.text ?? '');
    const fact = open && q.answer.fact ? `<p class="ss-sub">${esc(q.answer.fact)}</p>` : '';
    return `<div class="ss ss-dark ss-plats ar${q.input === 'number' ? ' tal' : ''}"><div class="ss-ptext2">${head}<p class="ss-q${q.text.length > 60 ? ' small' : ''}">${esc(q.text)}</p>${song}
      ${open ? `<div class="ss-year${String(big).length > 5 ? ' long' : ''}">${big}</div>${fact}` : `<div class="ss-year dim">?</div>${clock(g.endsAt, g.now)}`}</div>
      <div class="ss-pside">${open ? platsResults(s, g) : chips(s, g)}</div>${after}</div>`;
  }
  const big = q.kind === 'musik' ? `<p class="ss-q${open ? ' small' : ''}">${esc(open ? `${q.answer.name}` : q.text)}</p>${song}` : q.kind === 'melodi' ? (open ? `<p class="ss-q small">${esc(q.answer.title)}, ${esc(q.answer.name)}</p>` : '<p class="ss-q">Varifrån kommer melodin?</p><p class="ss-notes" aria-hidden="true">♪ ♫ ♪</p>') : `<p class="ss-q${open ? ' small' : ''}">${esc(q.text)}</p>`;
  return `<div class="ss ss-dark ss-plats"><div class="ss-ptext2">${head}${big}${open ? platsResults(s, g) : `${chips(s, g)}${clock(g.endsAt, g.now)}`}</div>
    <div class="ss-pmap2">${platsMap(s, g, { aspect: 1.2 })}</div>${after}</div>`;
}

function platsPlayer(s, g, mine, role) {
  const q = g.q;
  const open = g.step === 'platssvar';
  const own = mine ? g.svar?.[mine] : null;
  const map = q.input === 'map' || q.input == null;
  const last = q.n + 1 >= q.of;
  const head = `<section class="card2 ss-pclue"><p class="ss-kicker">${platsHead(q, true)}</p><p class="ss-ptext">${esc(q.kind === 'melodi' && !open ? 'Varifrån kommer melodin? Peka på kartan.' : q.text)}</p>
    ${q.kind === 'melodi' ? '<button class="btn ghost ss-say" data-ui="play">Spela melodin</button>' : ''}</section>`;
  if (open) {
    const won = mine && q.result?.won.includes(mine);
    const mineOff = mine ? q.result?.off[mine] : null;
    const pts = q.result?.points ?? PLATS_POINTS;
    const you = !mine ? '' : won ? `<p class="ss-good">${q.input === 'pick' ? 'Rätt!' : 'Närmast!'} +${pts} poäng</p>`
      : mineOff == null ? '<p class="txt">Ni svarade inte.</p>' : q.input === 'pick' ? '<p class="txt">Det var inte rätt bild.</p>' : `<p class="txt">Ni var ${offText(q, mineOff)}.</p>`;
    return `${head}<section class="card2"><p class="lbl">${esc(platsAnswerText(q))}</p>${you}</section>
      ${map ? `<div class="ss-pmap">${platsMap(s, g, { aspect: 1.3 })}</div>` : ''}${platsResults(s, g)}${last ? race(s, g, 0, true) : '<p class="ss-note">Strax kommer nästa fråga.</p>'}`;
  }
  if (!mine) return `${head}${map ? `<div class="ss-pmap">${platsMap(s, g, { aspect: 1.3 })}</div>` : q.input === 'pick' ? `<section class="card2">${tiles(q, null, false)}</section>` : ''}${role === 'judge' ? '<p class="ss-note">Läs frågan högt för alla.</p>' : ''}`;
  return `${head}${platsAnswer(s, g, mine)}`;
}

// Knapparna som ändrar ett år eller ett tal: minus överst och plus under. Hundrasteg när det kan vara långt.
function steps(ui, n, { min, max, wide }) {
  const by = wide ? [-100, -10, -1, 100, 10, 1] : [-10, -1, 1, 10];
  return `<div class="ss-ysteps${wide ? ' wide' : ''}">${by.map((d) => `<button data-ui="${ui}" data-n="${Math.min(max, Math.max(min, n + d))}">${d > 0 ? '+' : '−'}${Math.abs(d)}</button>`).join('')}</div>`;
}
const tiles = (q, pick, canPick) => `<div class="ss-tix two">${q.options.map((o, i) => `<button class="ss-tix1${pick === i ? ' on' : ''}" ${canPick ? `data-ui="bild" data-i="${i}"` : 'disabled'} style="--bg:#F1E9DA"><span class="pic">${o.pic}</span><b>${esc(o.name)}</b></button>`).join('')}</div>`;

// Det laget svarar med: kartan, året, talet eller bilderna. Värden får samma knappar för ett lag utan mobil.
function platsAnswer(s, g, mine, team = '') {
  const q = g.q;
  const own = g.svar?.[mine];
  const done = g.done[mine];
  const klar = own && !done ? `<button class="go" data-do="klar"${team ? ` data-team="${esc(team)}"` : ''}>Klart, vi svarar så</button>` : done ? '<p class="txt">Ni har svarat. Svaren visas när tiden är slut.</p>' : '';
  if (q.input === 'year') {
    const y = own?.year ?? (q.kind === 'musik' ? 1985 : YEAR_START);
    const row = done ? '' : steps('year', y, { min: 0, max: 2100, wide: q.kind !== 'musik' });
    return `<section class="card2"><div class="ss-pyear${own ? '' : ' dim'}">${y}</div>${row}${own ? '' : '<p class="txt">Ändra året med knapparna.</p>'}${klar}</section>`;
  }
  if (q.input === 'pick') {
    return `<section class="card2">${tiles(q, own?.pick ?? null, !done)}${own ? '' : '<p class="txt">Tryck på bilden ni tror på. Ni kan byta tills ni är klara.</p>'}${klar}</section>`;
  }
  if (q.input === 'number') {
    // Talet ändras med knapparna och håller sig inom frågans gränser.
    const n = own?.n ?? q.start;
    const row = done ? '' : steps('tal', n, { min: q.min, max: q.max, wide: q.max - q.min >= 200 });
    return `<section class="card2"><div class="ss-pyear${own ? '' : ' dim'}">${withUnit(q, n)}</div>${row}${own ? '' : '<p class="txt">Ändra talet med knapparna.</p>'}${klar}</section>`;
  }
  return `<div class="ss-pmap tap">${platsMap(s, g, { aspect: 1.1, tap: !done })}</div>
    <section class="card2">${own ? '' : '<p class="txt">Tryck på kartan där ni tror. Ni kan flytta nålen tills ni är klara.</p>'}${klar}</section>`;
}

// Melodin spelas med webbläsarens ljud: en enkel ton per not. Storbilden spelar den en gång när
// frågan kommer (efter rösten), och mobilen kan spela den igen.
let audio = null;
function playMelody(notes, tempo, delay = 0) {
  try {
    audio = SFX.audio(); // samma ljud som resten av storbilden
    if (!audio) return;
    let t = audio.currentTime + delay;
    for (const tok of notes.trim().split(/\s+/)) {
      const [n, len = '1'] = tok.split(':');
      const dur = (Number(len) * 60) / tempo;
      const m = /^([A-G])(#?)(\d)$/.exec(n);
      if (m) {
        const semis = { C: -9, D: -7, E: -5, F: -4, G: -2, A: 0, B: 2 }[m[1]] + (m[2] ? 1 : 0) + (Number(m[3]) - 4) * 12;
        const osc = audio.createOscillator();
        const gain = audio.createGain();
        osc.type = 'triangle';
        osc.frequency.value = 440 * 2 ** (semis / 12);
        gain.gain.setValueAtTime(0, t);
        gain.gain.linearRampToValueAtTime(0.35, t + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.01, t + dur * 0.95);
        osc.connect(gain).connect(audio.destination);
        osc.start(t);
        osc.stop(t + dur);
      }
      t += dur;
    }
  } catch { /* utan ljud går frågan ändå att svara på */ }
}

let played = '';
export function onStage(s, now = Date.now()) {
  const g = s.slutstation;
  if (!g) return;
  sounds(s, g, now);
  if (g.step !== 'plats' || g.q.kind !== 'melodi') return;
  const key = `${g.journey}`;
  if (played === key) return;
  played = key;
  playMelody(g.q.notes, g.q.tempo, 4);
}

// Storbildens ljud, en gång per händelse och i takt med det som syns. Det som hände för mer än
// några sekunder sedan, till exempel när sidan laddas om, spelas inte upp i efterhand.
const heard = new Set();
let rail = null;
function once(key, at, now, play, within = 3000) {
  if (heard.has(key)) return;
  heard.add(key);
  if (at != null && now - at > within) return;
  play((ms = 0) => Math.max(0, ((at ?? now) + ms - now) / 1000));
}
function sounds(s, g, now) {
  if (g.step === 'intro') heard.clear(); // ny kväll
  const j = g.journey;
  // Rälsen dunkar medan tåget rullar, och tystnar när det står stilla.
  const rolling = g.step === 'ride' && !g.paused && !g.stop;
  if (rolling && !rail) { SFX.chug(); rail = setInterval(() => SFX.chug(), 900); }
  if (!rolling && rail) { clearInterval(rail); rail = null; }
  if (g.step === 'ride') {
    // Stationens signal hörs när stationen börjar, inte igen efter ett stopp vid samma station.
    if (g.stop || g.resumed) heard.add(`station:${j}:${g.station}`);
    const start = g.endsAt && !g.paused ? g.endsAt - g.stationMs : null;
    once(`station:${j}:${g.station}`, start, now, (t) => (g.station === 0 ? SFX.whistle(t()) : SFX.dingdong(t())));
    for (const [team, at] of Object.entries(g.brakes ?? {})) once(`brake:${j}:${team}`, at, now, (t) => SFX.screech(t()));
    // Sista chansen ringer in, och tåget visslar när det rullar igen efter ett stopp.
    if (g.stop?.final) once(`sista:${j}`, g.stop.at, now, (t) => SFX.dingdong(t()));
    if (g.resumed) once(`vidare:${j}:${g.resumed.n}`, g.resumed.at, now, (t) => SFX.whistle(t()));
  }
  if (g.step === 'arrive' && g.arrived?.at) {
    const a = g.arrived;
    once(`arrive:${j}`, a.at, now, (t) => {
      SFX.drumroll(t(), 1.5);
      SFX.fanfare(t(1500));
      [...a.name].forEach((ch, i) => { if (ch !== ' ') SFX.clack(t(1950 + i * 70)); });
      // Varje svar klickar fram, och ett rätt svar klingar när domen kommer.
      for (const { team, at } of revealOrder(a.guesses, s.teams, a.why)) {
        if (!a.guesses[team]) continue;
        SFX.clack(t(at));
        if (a.guesses[team].right) SFX.chime(t(at + 450));
      }
    }, 5000);
    if (s.settings.plats === false) once(`race:${j}`, a.at + revealEnd(a.guesses, s.teams, a.why) + 1500, now, (t) => SFX.toot(t(700)));
  }
  if (g.step === 'platssvar' && g.q?.result?.at) {
    // Svaret klingar, och efter resans sista fråga tutar tåget in till tågracet.
    once(`svar:${j}:${g.q.n}`, g.q.result.at, now, (t) => (g.q.result.won.length ? SFX.chime(t(300)) : SFX.clack(t(300))));
    if (g.q.n + 1 >= g.q.of) once(`race:${j}`, g.q.result.at + 4500, now, (t) => SFX.toot(t(700)));
  }
  if (g.step === 'end') once('end', null, now, (t) => SFX.fanfare(t()));
}
