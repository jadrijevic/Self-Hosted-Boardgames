// Vyerna för Slutstation: storbild, mobil och värd. Varje funktion tar hela läget och ger tillbaka HTML.
// Mobilen visar allt som storbilden visar. Storbilden är oftast en laptop på några meters håll, så den
// bär linjen, flaggorna, fönstret och kartan i stora former; ledtrådens text läses också upp.
import { esc } from './common.js';
import { lag, col, fmt, winners, others, endButton, team } from './vy.js';
import { PLACES, PLACE, LETTERS, letterOf } from './slutstation-platser.js';
import { LAND, LAKES } from './slutstation-karta.js';
import { project, kmToUnits, unproject, boxAround } from './slutstation-projektion.js';
import * as SFX from './slutstation-ljud.js';
import { speechLine, platsAnswerText } from './slutstation-repliker.js';
import { clock } from './vy.js';

export const judge = true; // kontrollanten är konduktör: läser ledtrådarna högt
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
function line(s, g, small) {
  const nodes = g.points.map((p, i) => {
    // Flaggorna för de lag som svarar just nu blinkar, så att rummet ser vilka tåget väntar på.
    const flags = Object.entries(g.braked).filter(([, st]) => st === i).map(([id]) => `<span class="ss-flag${g.stop?.teams.includes(id) ? ' answering' : ''}" style="--c:${col(s, id)}">${small ? '' : esc(team(s, id)?.name)}</span>`).join('');
    const state = g.step !== 'ride' ? (g.step === 'intro' ? '' : 'past') : i < g.station ? 'past' : i === g.station ? 'now' : '';
    return `<div class="ss-node ${state}${i === 0 ? ' i0' : ''}" style="--i:${i}"><div class="ss-flags">${flags}</div><b>${p}</b>${state === 'now' && !small ? '<small>poäng</small>' : ''}</div>`;
  }).join('');
  const last = `<div class="ss-node end" style="--i:${g.points.length}"><div class="ss-flags"></div><b>?</b><small>framme</small></div>`;
  let train = '';
  if (g.step === 'ride') {
    // Vid en nödbroms står tåget kvar där det var, och rullar vidare därifrån.
    const left = g.stop ? g.stop.left : g.paused || !g.endsAt ? 0 : Math.max(0, g.endsAt - (g.now ?? 0));
    const elapsed = Math.max(0, g.stationMs - left);
    train = `<div class="ss-train${g.stop ? ' held' : g.paused ? ' paused' : ''}" style="--a:${g.station};--d:${g.stationMs}ms;--e:${-elapsed}ms" aria-hidden="true">${TRAIN}</div>`;
  }
  return `<div class="ss-line${small ? ' small' : ''}"><div class="ss-rail"></div>${nodes}${last}${train}</div>`;
}

const TRAIN = '<svg viewBox="0 0 120 44"><rect x="2" y="6" width="104" height="30" rx="10" fill="#F5C342"/><path d="M96 6h6c8 0 14 7 16 15l1 7c0 4-3 8-7 8H96Z" fill="#E4572E"/><rect x="12" y="13" width="18" height="11" rx="3" fill="#2D7DD2"/><rect x="36" y="13" width="18" height="11" rx="3" fill="#3FA773"/><rect x="60" y="13" width="18" height="11" rx="3" fill="#2D7DD2"/><circle cx="24" cy="38" r="5" fill="#1B2430"/><circle cx="80" cy="38" r="5" fill="#1B2430"/></svg>';

// Fönstret: himlen som den är just nu på resmålet, och landskapet när det har visats.
// Fotot ur Wikipedia (via servern och Kiwix) när det får visas. Nyckeln byts varje resa. Ett foto som
// inte finns tas bort och efterfrågas inte igen, och då syns det som ligger under: fönstret eller kartan.
const photoState = new Map(); // nyckel -> true när fotot har laddats, false när det inte finns
function photo(g, cls = '') {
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

// Tågfönstret. Landskapet ligger i lager som glider förbi i olika fart: berg och stad långt bort
// långsamt, närmare fortare, och stolparna vid spåret fortast. Varje lager ritas två gånger i rad,
// så att det går runt utan skarv. Var i rörelsen lagren är räknas från klockan, så att fönstret inte
// hoppar när sidan ritas om. moving: tåget rullar. sign: stationsskylten { title, sub, since }.
const tile = (content, secs, now) => `<g class="ss-par" style="--t:${secs}s;--p:${-(now % (secs * 1000))}ms"><g>${content}</g><g transform="translate(400 0)">${content}</g></g>`;
const FAR = {
  berg: (c) => `<path d="M0 150 L50 112 L95 140 L150 86 L205 132 L260 100 L315 138 L360 108 L400 150 V240 H0Z" fill="${c}"/><path d="M140 98 L150 86 L160 98Z M250 112 L260 100 L270 112Z M352 118 L360 108 L368 118Z" fill="#FFFFFF"/>`,
  hills: (c) => `<path d="M0 160 Q50 135 100 155 T200 150 T300 152 T400 160 V240 H0Z" fill="${c}"/>`,
  dunes: (c) => `<path d="M0 165 Q60 140 130 160 T260 158 T400 165 V240 H0Z" fill="${c}"/>`,
  sky: (c) => [0, 36, 70, 118, 160, 205, 248, 296, 336, 368].map((x, i) => `<rect x="${x}" y="${150 - [40, 70, 52, 88, 60, 76, 46, 92, 58, 66][i]}" width="30" height="${[40, 70, 52, 88, 60, 76, 46, 92, 58, 66][i] + 90}" fill="${c}"/>`).join(''),
  islands: (c) => `<rect x="0" y="162" width="400" height="78" fill="#2A639A"/><path d="M60 163 Q100 146 140 163Z M250 163 Q275 152 300 163Z" fill="${c}"/>`,
};
const MID = {
  sno: () => `<path d="M0 178 Q100 165 200 178 T400 178 V240 H0Z" fill="#FFFFFF"/>${[30, 120, 215, 300, 370].map((x) => `<path d="M${x} 184 l12 -42 l12 42Z" fill="#2F5D4A"/><path d="M${x + 6} 162 l6 -20 l6 20Z" fill="#F4F8FB"/>`).join('')}`,
  skog: () => `<rect x="0" y="176" width="400" height="64" fill="#2F6B3E"/>${[20, 75, 135, 195, 255, 315, 370].map((x, i) => `<circle cx="${x}" cy="${172 - (i % 2) * 10}" r="${28 + (i % 3) * 6}" fill="${i % 2 ? '#3D8A4F' : '#2F7A45'}"/>`).join('')}`,
  berg: () => `<path d="M0 188 Q100 176 200 188 T400 188 V240 H0Z" fill="#4C6B53"/>${[60, 170, 300].map((x) => `<path d="M${x} 190 l9 -30 l9 30Z" fill="#2E4E3A"/>`).join('')}`,
  oken: () => `<path d="M0 184 Q100 168 200 184 T400 184 V240 H0Z" fill="#E3A956"/>${[90, 290].map((x) => `<path d="M${x} 186 q3 -24 -2 -44" stroke="#7A5531" stroke-width="5" fill="none"/><path d="M${x - 2} 142 q-18 -2 -26 10 M${x - 2} 142 q18 -6 28 6 M${x - 2} 142 q-6 -14 -20 -16 M${x - 2} 142 q8 -14 22 -12" stroke="#4F7A35" stroke-width="5" fill="none" stroke-linecap="round"/>`).join('')}`,
  savann: () => `<rect x="0" y="178" width="400" height="62" fill="#D9B45A"/>${[70, 260].map((x) => `<path d="M${x} 180 v-34" stroke="#5B4A2E" stroke-width="5"/><path d="M${x - 34} 150 q34 -22 68 0Z" fill="#6B7A35"/>`).join('')}`,
  hav: () => `<rect x="0" y="176" width="400" height="64" fill="#2E6FA8"/>${[0, 1, 2, 3, 4, 5].map((k) => `<path d="M${10 + k * 66} ${190 + (k % 2) * 16} q11 -6 22 0 t22 0" stroke="#BFE0F5" stroke-width="3" fill="none"/>`).join('')}`,
  stad: (sky) => [10, 58, 100, 150, 205, 250, 298, 345].map((x, i) => {
    const h = [80, 118, 92, 136, 100, 124, 84, 108][i];
    const win = Array.from({ length: Math.floor(h / 22) }, (_, k) => `<rect x="${x + 8}" y="${222 - h + 10 + k * 22}" width="8" height="8" fill="${sky === 'dag' ? '#CFE3F2' : '#FFD86B'}"/><rect x="${x + 24}" y="${222 - h + 10 + k * 22}" width="8" height="8" fill="${sky === 'dag' ? '#CFE3F2' : (k + i) % 3 ? '#FFD86B' : '#2B3950'}"/>`).join('');
    return `<rect x="${x}" y="${222 - h}" width="40" height="${h}" fill="#3A4A63"/>${win}`;
  }).join(''),
  null: () => `<path d="M0 182 Q100 170 200 182 T400 182 V240 H0Z" fill="#4A6A55"/>${[50, 160, 280, 360].map((x) => `<circle cx="${x}" cy="176" r="22" fill="#3B5A47"/>`).join('')}`,
};
const FAR_OF = { sno: ['hills', '#C9D6E3'], skog: ['hills', '#5E8C6A'], berg: ['berg', '#7D8BA1'], oken: ['dunes', '#EBC98F'], savann: ['hills', '#C9A45A'], hav: ['islands', '#4E7A58'], stad: ['sky', '#53637F'], null: ['hills', '#6E8F78'] };
const NEAR = '<rect x="0" y="224" width="400" height="16" fill="#3B3A36"/><path d="M-140 132 Q-40 148 60 132 Q160 148 260 132 Q360 148 460 132" stroke="#1E1E1E" stroke-width="1.3" fill="none"/>'
  + [60, 260].map((x) => `<rect x="${x - 2}" y="126" width="4" height="100" fill="#3A2E25"/><rect x="${x - 10}" y="130" width="20" height="3" fill="#3A2E25"/>`).join('');

function windowSvg(sky, land, { moving = false, now = 0, clock = now, sign = null } = {}) {
  const SKY = { dag: ['#7EC8F2', '#D7EFFB'], skymning: ['#5B4C8A', '#F4A36B'], natt: ['#0B1630', '#22355F'] }[sky] ?? ['#7EC8F2', '#D7EFFB'];
  const dark = sky === 'natt' ? 0.45 : sky === 'skymning' ? 0.2 : 0;
  const stars = sky === 'natt' ? Array.from({ length: 22 }, (_, i) => `<circle cx="${(i * 73) % 400}" cy="${(i * 37) % 110 + 6}" r="${i % 3 ? 1.2 : 1.8}" fill="#fff" opacity=".8"/>`).join('') : '';
  const body = sky === 'natt' ? '<circle cx="320" cy="50" r="18" fill="#F3EBC8"/><circle cx="328" cy="44" r="16" fill="#0E1B38"/>' : sky === 'skymning' ? '<circle cx="300" cy="140" r="26" fill="#FFD27A"/>' : '<circle cx="320" cy="52" r="22" fill="#FFE27A"/>';
  const key = Object.hasOwn(MID, land) ? land : 'null';
  const [far, farColor] = FAR_OF[key];
  const flakes = key === 'sno' ? Array.from({ length: 26 }, (_, k) => {
    const secs = 6 + (k % 5);
    return `<circle cx="${(k * 53) % 420}" cy="-8" r="${k % 3 ? 1.6 : 2.4}" fill="#fff" class="ss-flake" style="--t:${secs}s;--p:${-((clock + k * 997) % (secs * 1000))}ms"/>`;
  }).join('') : '';
  const station = sign ? `<g class="ss-sign" style="--p:${-sign.since}ms"><rect x="122" y="34" width="156" height="62" rx="6" fill="#123E7C" stroke="#FFFFFF" stroke-width="3"/><text x="200" y="62" class="ss-st1">${esc(sign.title)}</text><text x="200" y="86" class="ss-st2">${esc(sign.sub)}</text></g>` : '';
  return `<svg class="ss-win${moving ? ' moving' : ''}" viewBox="0 0 400 240" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <defs><linearGradient id="ssky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${SKY[0]}"/><stop offset="1" stop-color="${SKY[1]}"/></linearGradient></defs>
    <rect width="400" height="240" fill="url(#ssky)"/>${stars}${body}
    ${tile(FAR[far](farColor), 90, now)}${tile(MID[key](sky), 26, now)}${flakes}${station}${tile(NEAR, 4, now)}
    ${dark ? `<rect width="400" height="240" fill="#0B1630" opacity="${dark}"/>` : ''}</svg>`;
}
const skyText = (sky) => ({ dag: 'Där är det dag nu', skymning: 'Där skymmer det nu', natt: 'Där är det natt nu' }[sky] ?? '');

// Kartan. points: orter att få med i bilden. Rutan anpassas efter dem och efter bildens form.
function mapSvg({ points = [], pins = [], circle = null, ring = null, lines = [], aspect = 1.6, minKm = 1600, labels = [], box = null, tap = false }) {
  const all = [...points, ...pins, ...(circle ? [circle] : [])].map((p) => project(p.lat, p.lon));
  if (circle) {
    const [cx, cy] = project(circle.lat, circle.lon);
    const r = kmToUnits(circle.km, circle.lat);
    all.push([cx - r, cy - r], [cx + r, cy + r]);
  }
  let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const [x, y] of all) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const minW = kmToUnits(minKm, 50);
  let w = Math.max(x1 - x0, minW) * 1.35;
  let h = Math.max(y1 - y0, minW / aspect) * 1.35;
  if (w / h > aspect) h = w / aspect; else w = h * aspect;
  // En given ruta (frågan på plats) går före rutan som räknas fram ur punkterna.
  if (box) [x0, y0, w, h] = [box[0] + box[2] / 2, box[1] + box[3] / 2, box[2], box[3]];
  const cx = box ? x0 : (x0 + x1) / 2;
  const cy = box ? y0 : (y0 + y1) / 2;
  const vb = [cx - w / 2, cy - h / 2, w, h];
  const u = w / 100; // en hundradel av bildens bredd
  const P = (p) => project(p.lat, p.lon);
  let extra = '';
  if (ring) {
    const [hx, hy] = P(HOME);
    extra += `<circle cx="${hx}" cy="${hy}" r="${kmToUnits(ring.km, HOME.lat)}" class="ss-ring" style="stroke-width:${u * 0.5}"/>`;
  }
  if (circle) {
    const [x, y] = P(circle);
    extra += `<circle cx="${x}" cy="${y}" r="${kmToUnits(circle.km, circle.lat)}" class="ss-circle" style="stroke-width:${u * 0.6}"/>`;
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
      : `<path d="M${x} ${y} l${-u * 1.1} ${-u * 2.2} a${u * 1.25} ${u * 1.25} 0 1 1 ${u * 2.2} 0Z" fill="${p.color}" stroke="#fff" stroke-width="${u * 0.25}"/>`;
  }
  const [hx, hy] = P(HOME);
  extra += `<circle cx="${hx}" cy="${hy}" r="${u * 0.9}" class="ss-home" style="stroke-width:${u * 0.35}"/>`;
  for (const l of labels) {
    const [x, y] = P(l);
    // Etiketten står till vänster om punkten när punkten ligger i bildens högra halva.
    const right = x > cx;
    const below = y < cy - h * 0.3;
    extra += `<text x="${x + (right ? -u * 2 : u * 2)}" y="${y + (below ? u * 5.5 : u * 1.4)}" text-anchor="${right ? 'end' : 'start'}" style="font-size:${u * (l.big ? 5 : 4)}px" class="ss-mlabel${l.big ? ' big' : ''}">${esc(l.text)}</text>`;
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
    return `<div class="ss ss-intro"><div class="ss-big">Slutstation</div><p class="ss-sub">Vart är vi på väg?</p>
      <ol class="ss-rules"><li>Vid varje station kommer en ledtråd. Den blir lättare och lättare.</li>
      <li>Håll in nödbromsen på mobilen när ni tror att ni vet. Tåget stannar, och ni svarar.</li>
      <li>Ju tidigare, desto fler poäng. Fel svar ger noll, aldrig minus.</li>
      <li>${{ blandat: 'Varannan resa är en barnresa. Då svarar barnen.', vuxen: 'Alla resor är vuxenresor.', barn: 'Alla resor är barnresor. Barnen svarar.' }[g.lage ?? 'blandat']}</li></ol>
      <p class="ss-sub">Första tåget går om <span data-ends="${g.endsAt ?? ''}">${g.endsAt ? Math.max(0, Math.ceil((g.endsAt - now) / 1000)) : '–'}</span> sekunder${g.paused ? ' (stoppat)' : ''}</p>${lokButton(g)}</div>`;
  }
  if (g.step === 'end') {
    const lines = g.history.map((h) => ({ from: HOME, to: h, dotted: h.kind === 'barn' }));
    return `<div class="ss ss-dark ss-end"><div class="ss-endmap">${mapSvg({ points: [HOME, ...g.history], lines, labels: g.history.map((h) => ({ ...h, text: h.name })), aspect: 1.1, minKm: 2500 })}</div>
      <div class="ss-endtext"><p class="ss-kicker">Slutstation</p><div class="ss-winner">${winners(s, g.standings)}</div></div>${stamps(s, g)}</div>`;
  }
  if (g.step === 'hem') return hemStage(s, g);
  if (g.step === 'hemma') return hemmaStage(s, g);
  if (g.step === 'arrive') return arriveStage(s, g);
  if (g.step === 'plats' || g.step === 'platssvar') return platsStage(s, g);
  const t = g.trip;
  const c = t.clues.at(-1);
  const top = stopBar(s, g) || `<div class="ss-top"><span>${head(g)}</span><b>${kindName(t.kind)}</b>${g.double ? '<em>Dubbla poäng</em>' : ''}${g.paused ? '<em>Tåget står still</em>' : ''}</div>`;
  const clue = `<div class="ss-clue"><p class="ss-kicker">${more(s, g) ? `${g.points[g.station]} poäng · <em>fler som bromsar?</em>` : `Ledtråd ${g.station + 1} · ${g.points[g.station]} poäng`}</p><p class="ss-text">${esc(c.text)}</p></div>`;
  const { html: flash, at: flashAt } = brakeFlash(s, g);
  if (t.kind === 'barn') {
    return `<div class="ss ss-kids${flash ? ' shake' : ''}" style="--sp:${flashAt - g.now}ms">${top}
      <div class="ss-kwin"><div class="ss-frame">${rideWin(g, true)}${photo(g, 'win')}</div>${clue}</div>
      <div class="ss-kside"><p class="ss-kicker">Vart åker vi? Barnen svarar.</p>${tickets(t, null, false)}</div>
      ${line(s, g)}${flash}</div>`;
  }
  const side = t.circle
    ? `<div class="ss-frame map">${mapSvg({ points: [HOME], circle: t.circle, ring: t.ring, aspect: 1.25, minKm: 900 })}${photo(g, `card ${awayFrom([HOME, t.circle], t.circle)}`)}</div><p class="ss-cap">${t.ring ? `${milText(t.ring.km)} från Säffle` : 'Någonstans i ringen'}</p>`
    : `<div class="ss-frame">${rideWin(g, true)}</div><p class="ss-cap">${skyText(t.sky)}</p>`;
  return `<div class="ss ss-dark ss-ride${flash ? ' shake' : ''}" style="--sp:${flashAt - g.now}ms">${top}${clue}<div class="ss-side">${side}</div>${line(s, g)}${flash}</div>`;
}

function guessCard(s, g, id, delay = '0ms') {
  const x = g.arrived.guesses[id];
  const res = !x ? '<span class="ss-none">Ingen gissning</span>'
    : x.right ? (x.first ? `<span class="ss-firstpts"><small>först</small><b class="ss-pts">+${x.points}</b></span>` : `<span class="ss-pts">+${x.points}</span>`)
      : `<span class="ss-far">${x.km != null ? `${milText(x.km)} bort` : 'Fel'}</span>`;
  return `<div class="ss-card" style="--c:${col(s, id)};--d:${delay}"><div class="ss-cn">${lag(s, id)}</div><div class="ss-cg">${x ? esc(x.name) : '–'}</div>${res}${x?.right ? confetti() : ''}</div>`;
}

// Fönstret under resan: det rullar när tåget går, och stationsskylten kommer in vid varje ny station.
// Landskapet räknas från den tid tåget har rullat, så att det står stilla under en nödbroms och
// fortsätter därifrån. Skylten visas inte igen vid en station där tåget redan har stått.
function rideWin(g, withSign) {
  const rolling = g.step === 'ride' && !g.paused && !g.stop;
  const since = rolling && g.endsAt && !g.resumed ? g.stationMs - (g.endsAt - g.now) : 1e9;
  const sign = withSign ? { title: `Station ${g.station + 1}`, sub: `${g.points[g.station]} poäng`, since } : null;
  const rolled = (g.stop ? g.stop.at : g.now) - (g.stopped ?? 0);
  return windowSvg(g.trip.sky, g.trip.landskap, { moving: rolling, now: rolled, clock: g.now, sign });
}

// Nödbromsen: storbilden skakar och blinkar i lagets färg en kort stund efter att ett lag drog i spaken.
const FLASH_MS = 2600;
function brakeFlash(s, g) {
  const last = Object.entries(g.brakes ?? {}).sort((a, b) => b[1] - a[1])[0];
  if (!last || g.now - last[1] > FLASH_MS) return { html: '', at: 0 };
  const [team, at] = last;
  return { html: `<div class="ss-nod" style="--c:${col(s, team)};--p:${at - g.now}ms"><b>${lag(s, team)} drog i nödbromsen!</b><small>vid ${g.points[g.braked[team]]} poäng</small></div>`, at };
}

// Medan tåget står stilla säger översta raden att det gör det, vem som svarar och hur länge tåget väntar.
// Raden är lika hög som den vanliga, så att inget annat på bilden flyttar sig. Svarar flera lag står
// antalet där, och lagens flaggor på linjen blinkar.
function stopBar(s, g) {
  const st = g.stop;
  if (!st) return '';
  const who = !st.teams.length ? '<span class="ss-whos">Tåget rullar strax vidare</span>'
    : st.teams.length === 1 ? `<span class="ss-whos"><span class="ss-who" style="--c:${col(s, st.teams[0])}">${lag(s, st.teams[0])}</span> svarar</span>`
      : `<span class="ss-whos">${st.teams.length} lag svarar</span>`;
  const clock = !st.teams.length ? '' : g.paused ? '<span class="ss-secs">–</span>' : `<span class="ss-secs" data-ends="${st.until}">${Math.max(0, Math.ceil((st.until - g.now) / 1000))}</span>`;
  return `<div class="ss-top ss-stop${st.final ? ' final' : ''}"><b>${st.final ? 'Sista chansen' : 'Nödbroms'}</b>${who}${clock}</div>`;
}
// De lag som inte har bromsat får veta att de också kan göra det nu, för samma poäng.
const more = (s, g) => Boolean(g.stop && !g.stop.final && g.stop.teams.length && s.teams.some((t) => g.braked[t.id] == null));

// Flipptavlan: varje ruta visar några andra bokstäver innan den stannar på sin egen. De andra
// bokstäverna ligger över rutan som en ::before och är bestämda av namnet, så att tavlan ser likadan
// ut varje gång sidan ritas om. Själva rutan innehåller hela tiden rätt bokstav.
const FLAPS = 'ABDEFGHIJKLMNOPRSTUVÅÄÖ';
function flapName(name) {
  let i = 0;
  // Ett ord i taget, så att ett långt namn kan brytas mellan orden men aldrig mitt i ett ord.
  return name.split(' ').map((word) => `<span class="ss-fword">${[...word].map((ch) => {
    const k = i++;
    const seed = ch.charCodeAt(0) * 31 + k * 7;
    const [a, b, c, e] = [0, 1, 2, 3].map((n) => FLAPS[(seed + n * 11) % FLAPS.length]);
    return `<span class="ss-flap" style="--i:${k};--fa:'${a}';--fb:'${b}';--fc:'${c}';--fe:'${e}'">${esc(ch)}</span>`;
  }).join('')}</span>`).join('<span class="ss-fsp"> </span>');
}

// Konfetti i lagets färg på kortet för ett lag som hade rätt.
const confetti = () => `<span class="ss-conf" aria-hidden="true">${Array.from({ length: 14 }, (_, k) => `<i style="--k:${k}"></i>`).join('')}</span>`;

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
  const since = g.endsAt && !g.paused ? h.stationMs - (g.endsAt - g.now) : 1e9;
  const older = h.clues.slice(0, -1).map((c) => `<li>${esc(c)}</li>`).reverse().join('');
  const win = windowSvg('dag', 'skog', { moving: !g.paused, now: g.now, sign: { title: 'Hemresan', sub: `Ledtråd ${h.clues.length} av ${h.total}`, since } });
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

function arriveStage(s, g) {
  const a = g.arrived;
  const ids = s.teams.map((t) => t.id);
  const pins = ids.filter((id) => a.guesses[id] && !a.guesses[id].right && a.guesses[id].lat != null).map((id) => ({ lat: a.guesses[id].lat, lon: a.guesses[id].lon, color: col(s, id) }));
  // Ankomsten som en filmscen, räknad från när tåget kom fram: trumvirvel och flipptavla, rutten som
  // ritas från Säffle, vykortet som faller in, och sist lagens kort, med konfetti för dem som hade rätt.
  const since = a.at ? Math.max(0, g.now - a.at) : 1e9;
  const d = (ms) => `${ms - since}ms`;
  const map = mapSvg({ points: [a, ...pins], pins: [{ ...a, target: true }, ...pins], labels: [{ ...a, text: a.name, big: true }], lines: [{ from: HOME, to: a, draw: true }], aspect: 1.2, minKm: a.kind === 'barn' ? 3000 : 1200 });
  const name = a.kind === 'barn' ? `<span class="ss-apic" style="--bg:${esc(a.bg)}">${a.pic}</span>${flapName(a.name)}` : flapName(a.name);
  // Långa namn krymper så att de ryms på en rad, med plats för flipptavlans rutor.
  const size = `font-size:min(13vh, ${(a.kind === 'barn' ? 30 : 40) / Math.max(4, a.name.length)}vw)`;
  const plats = s.settings.plats !== false;
  return `<div class="ss ${a.kind === 'barn' ? 'ss-kids' : 'ss-dark'} ss-arrive" style="--d:${d(1500)};--dm:${d(300)}">
    <div class="ss-atext"><p class="ss-kicker">Framme i</p><div class="ss-aname" style="${size}" aria-label="${esc(a.name)}">${name}</div>
      <p class="ss-sub ss-late" style="--d:${d(2600)}">${a.land ? `${esc(a.land)} · ` : ''}${milText(a.km)} från Säffle</p><p class="ss-sub ss-late" style="--d:${d(3000)}">Har någon här varit där?</p></div>
    <div class="ss-amap">${map}${photo(g, `card drop ${awayFrom([a, ...pins], a)}`).replace('<img ', `<img style="--d:${d(3300)}" `)}</div>
    <div class="ss-cards${ids.length > 4 ? ' many' : ''}">${ids.map((id, i) => guessCard(s, g, id, d(3800 + i * 220))).join('')}</div>
    ${plats ? '' : race(s, g, (a.at ?? g.now) + 14_000)}${lokButton(g)}</div>`;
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

function clueCards(g) {
  const cs = g.trip.clues;
  const now = cs.at(-1);
  const older = cs.slice(0, -1).map((c, i) => `<li><b>${g.points[i]}</b>${esc(c.text)}</li>`).reverse().join('');
  return `<section class="card2 ss-pclue"><p class="ss-kicker">Ledtråd ${g.station + 1} · ${g.points[g.station]} poäng</p><p class="ss-ptext">${esc(now.text)}</p>
    <button class="btn ghost ss-say" data-do="say" data-text="${esc(now.text)}">Läs upp</button></section>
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
    const res = !mine ? '' : !x ? '<p class="txt">Ni gissade inte den här gången.</p>' : x.right ? `<p class="ss-good">Rätt! +${x.points} poäng${x.first ? ', med en extra för att ni drog först' : ''}</p>` : `<p class="txt">Ni gissade ${esc(x.name)}, ${x.km != null ? `${milText(x.km)} bort` : 'fel'}.</p>`;
    const pins = s.teams.filter((t) => a.guesses[t.id] && !a.guesses[t.id].right && a.guesses[t.id].lat != null).map((t) => ({ lat: a.guesses[t.id].lat, lon: a.guesses[t.id].lon, color: col(s, t.id) }));
    return `${top}<section class="card2"><p class="ss-kicker">Framme i</p><p class="ss-pname">${a.pic ? `${a.pic} ` : ''}${esc(a.name)}</p>${res}</section>${g.photo ? `<div class="ss-pphoto">${photo(g)}</div>` : ''}
      <div class="ss-pmap">${mapSvg({ points: [a, ...pins], pins: [{ ...a, target: true }, ...pins], lines: [{ from: HOME, to: a }], labels: [{ ...a, text: a.name, big: true }], aspect: 1.3, minKm: a.kind === 'barn' ? 3000 : 1200 })}</div>
      <div class="ss-cards">${s.teams.map((t) => guessCard(s, g, t.id)).join('')}</div>${s.settings.plats === false ? race(s, g, 0, true) : ''}`;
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
  let first = ''; // det som ska ligga överst, före ledtråden
  if (mine && l && !l.done) {
    first = answer(s, g, mine);
  } else if (mine && l) {
    const name = t.kind === 'barn' ? t.tickets.find((x) => x.id === l.id)?.name : PLACE[l.id]?.name;
    act = `<section class="card2 ss-done" style="--c:${col(s, mine)}"><p class="lbl">${l.auto ? `Ni svarade i sista chansen, för ${g.points[l.station]} poäng` : `Ni bromsade vid ${g.points[l.station]} poäng`}</p>${l.id
      ? `<p class="ss-pname">${esc(name)}</p><p class="txt">Svaret syns när tåget är framme.</p>`
      : '<p class="txt">Ni hann inte svara. Det blir inga poäng den här resan.</p>'}</section>`;
  } else if (mine) {
    act = `${t.kind === 'barn' ? `<section class="card2"><p class="lbl">Vart åker vi? Barnen svarar.</p>${tickets(t, null, false)}</section>` : ''}${lever(g)}`;
  } else if (t.kind === 'barn') {
    act = `<section class="card2">${tickets(t, null, false)}</section>`;
  }
  const win = `<div class="ss-pwin">${t.circle ? mapSvg({ points: [HOME], circle: t.circle, ring: t.ring, aspect: 1.6, minKm: 900 }) : rideWin(g, false)}${photo(g, t.circle ? `card ${awayFrom([HOME, t.circle], t.circle)}` : 'win')}<span>${t.circle ? (t.ring ? `${milText(t.ring.km)} från Säffle` : 'Någonstans i ringen') : skyText(t.sky)}</span></div>`;
  const konduktor = me.role === 'judge' ? '<p class="ss-note">Läs ledtråden högt för alla.</p>' : '';
  // Ledtråden och fönstret (eller kartan) först, sedan nödbromsen. Äldre ledtrådar sist.
  // Laget som svarar har sitt svar överst, så att det inte behöver leta medan tåget väntar.
  const cs = clueCards(g).split('<ul class="ss-older">');
  return `${top}${status}${konduktor}${first}${stopped}${cs[0]}${first ? '' : win}${act}${cs[1] ? `<ul class="ss-older">${cs[1]}` : ''}`;
}

// Lokföraren: ett barn trycker på mellanslag, eller på knappen på storbilden, så tutar tåget och går.
// Knappen syns i introt och när ankomsten och svaren på plats har hunnit visas en stund (servern avgör).
const LOK_AFTER = { arrive: 7000, platssvar: 6000 };
function lokButton(g) {
  const from = g.step === 'intro' ? 0 : g.step === 'arrive' ? (g.arrived?.at ?? g.now) + LOK_AFTER.arrive : g.step === 'platssvar' ? (g.q?.result?.at ?? g.now) + LOK_AFTER.platssvar : null;
  if (from == null) return '';
  return `<button class="ss-lok" data-stage="lok" style="--p:${from - g.now}ms">🚂 Lokföraren: tryck här eller på mellanslag</button>`;
}
export function stageKey(key, s) {
  const g = s.slutstation;
  if (!g || ![' ', 'Enter', 'lok'].includes(key) || !['intro', 'arrive', 'platssvar'].includes(g.step)) return null;
  SFX.whistle();
  return { t: 'lok' };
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
      if (b.dataset.ui === 'year') { link.send({ t: 'svar', year: Number(b.dataset.y) }); return; }
      if (b.dataset.ui === 'play') { const q = lastState?.slutstation?.q; if (q?.notes) playMelody(q.notes, q.tempo); return; }
      const box = app.querySelector('#ss-picker');
      if (box && lastState) box.innerHTML = picker(lastState);
    });
    // Ett tryck på kartan på plats blir lagets nål.
    app.addEventListener('click', (e) => {
      const svg = e.target.closest('svg[data-tap]');
      if (!svg) return;
      const pt = svg.createSVGPoint();
      pt.x = e.clientX;
      pt.y = e.clientY;
      const u = pt.matrixTransform(svg.getScreenCTM().inverse());
      const [lat, lon] = unproject(u.x, u.y);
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
        const u = new SpeechSynthesisUtterance(d.text);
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
export function adminAfter(app, state, link) {
  if (adminApp === app) return;
  adminApp = app;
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
    const card = app.querySelector('#ss-proxy');
    if (card) card.outerHTML = proxyCard(lastAdmin, lastAdmin.slutstation);
  });
  app.addEventListener('click', (e) => {
    const svg = e.target.closest('#hem-karta svg[data-tap]');
    if (!svg) return;
    const pt = svg.createSVGPoint();
    pt.x = e.clientX;
    pt.y = e.clientY;
    const u = pt.matrixTransform(svg.getScreenCTM().inverse());
    const [lat, lon] = unproject(u.x, u.y);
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
  return `<div class="gthree">${Object.entries(LAGE).map(([k, t]) => `<button class="btn ghost${lage === k ? ' on' : ''}" data-do="setLage" data-lage="${k}">${t}</button>`).join('')}</div>
    <div class="gtwo">${[4, 6].map((k) => `<button class="btn ghost${n === k ? ' on' : ''}" data-do="setResor" data-n="${k}">${k} resor</button>`).join('')}</div>
    <button class="btn ghost" data-do="setPlats" data-on="${plats ? 0 : 1}">Fråga på plats: ${plats ? 'på' : 'av'}</button>
    <p class="muted">${n} resor, ${resor}${plats ? `, och efter varje resa en fråga där närmast vinner: ${fragor}` : ''}. Räkna med ${n === 4 ? (plats ? '30' : '25') : (plats ? '40–45' : '35–40')} minuter. Sista resan ger dubbla poäng.</p>${ljud}${hemLobby(s)}`;
}

export function admin(s, now, armed) {
  const g = { ...s.slutstation, now };
  const NEXT = { intro: 'Låt tåget gå nu', ride: g.stop ? 'Låt tåget rulla nu' : 'Nästa station', arrive: g.q || s.settings.plats !== false ? 'Fråga på plats' : 'Nästa resa', plats: 'Visa svaren', platssvar: 'Nästa resa', hem: 'Nästa ledtråd', end: g.hemNext ? 'Starta hemresan' : null };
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

// Värden kan dra i nödbromsen och svara åt ett lag som inte har någon mobil. Laget väljs först,
// så att inget händer av ett tryck av misstag och så att värden inte ser andra lags svar.
let proxy = '';
let lastAdmin = null;
function proxyCard(s, g) {
  lastAdmin = s;
  if (g.step !== 'ride') { proxy = ''; return ''; }
  const open = s.teams.filter((t) => !g.answers?.[t.id]?.locked?.done);
  if (!open.some((t) => t.id === proxy)) proxy = '';
  const l = proxy ? g.answers?.[proxy]?.locked : null;
  let body = '';
  if (!proxy) {
    body = open.length ? `<div class="ss-plist">${open.map((t) => `<button class="btn ghost" data-ui="proxy" data-team="${esc(t.id)}">${lag(s, t.id)}</button>`).join('')}</div>` : '<p class="muted">Alla lag har svarat.</p>';
  } else if (!l) {
    body = `<button class="btn big2" data-do="brake" data-team="${esc(proxy)}"${g.paused ? ' disabled' : ''}>Dra i nödbromsen åt ${lag(s, proxy)}</button>`;
  } else {
    body = `<p class="lbl">${lag(s, proxy)} svarar för ${g.points[l.station]} poäng</p>
      ${g.trip.kind === 'barn' ? tickets(g.trip, { locked: l }, true, proxy) : `<div id="ss-picker">${picker(s, proxy)}</div>`}
      <button class="btn big2" data-do="klar" data-team="${esc(proxy)}"${l.id ? '' : ' disabled'}>Klart</button>`;
  }
  return `<section class="card" id="ss-proxy"><h2>Ett lag utan mobil</h2>${body}${proxy ? '<button class="btn ghost" data-ui="proxy" data-team="">Tillbaka</button>' : '<p class="muted">Välj laget, så drar du i nödbromsen och svarar åt det.</p>'}</section>`;
}

// ---- På plats ----

const PLATS_NAME = { karta: 'Peka på kartan', ar: 'Gissa året', melodi: 'Melodin', musik: 'Låten' };
const PLATS_POINTS = 2;
const YEAR_START = 1950;

const offText = (q, off) => (q.input === 'year' ? (off === 0 ? 'exakt' : `${off} år fel`) : off < 10 ? 'mitt i prick' : `${milText(off)} bort`);

// Nålarna på kartan: lagens svar, och det rätta svaret när det visas.
function platsMap(s, g, opts = {}) {
  const q = g.q;
  const pins = Object.entries(g.svar ?? {}).filter(([, a]) => a.lat != null).map(([id, a]) => ({ lat: a.lat, lon: a.lon, color: col(s, id) }));
  if (q.answer?.lat != null) pins.unshift({ lat: q.answer.lat, lon: q.answer.lon, target: true });
  return mapSvg({ box: q.box, pins, labels: q.answer?.lat != null ? [{ ...q.answer, text: q.answer.name, big: true }] : [], ...opts });
}

function platsResults(s, g) {
  const q = g.q;
  const r = q.result;
  const rows = s.teams.filter((t) => r?.off[t.id] != null).sort((a, b) => r.off[a.id] - r.off[b.id]);
  const none = s.teams.filter((t) => r?.off[t.id] == null);
  return `<div class="ss-prows${rows.length > 3 ? ' many' : ''}">${rows.map((t) => {
    const a = g.svar[t.id];
    const won = r.won.includes(t.id);
    return `<div class="ss-prow" style="--c:${col(s, t.id)}"><span class="ss-pn">${lag(s, t.id)}</span><b>${q.input === 'year' ? a.year : offText(q, r.off[t.id])}</b>${won ? `<span class="ss-pts">+${PLATS_POINTS}</span>` : `<small>${q.input === 'year' ? offText(q, r.off[t.id]) : ''}</small>`}</div>`;
  }).join('')}${none.length ? `<p class="ss-sub">Svarade inte: ${none.map((t) => lag(s, t.id)).join(', ')}</p>` : ''}</div>`;
}

function chips(s, g) {
  return `<div class="ss-chips">${s.teams.map((t) => `<span class="ss-chip${g.done[t.id] ? ' done' : g.answered[t.id] ? ' half' : ''}" style="--c:${col(s, t.id)}">${esc(t.name)}${g.done[t.id] ? ' ✓' : ''}</span>`).join('')}</div>`;
}

function platsStage(s, g) {
  const q = g.q;
  const open = g.step === 'platssvar';
  const head = `<p class="ss-kicker">På plats · ${PLATS_NAME[q.kind]}${open ? '' : ' · närmast får 2 poäng'}</p>`;
  const song = q.kind === 'musik' ? (open ? `<p class="ss-q small">${esc(q.answer.artist)}: ${esc(q.answer.title)}</p>` : '<p class="ss-notes" aria-hidden="true">♪ ♫ ♪</p>') : '';
  if (q.input === 'year') {
    return `<div class="ss ss-dark ss-plats ar"><div class="ss-ptext2">${head}<p class="ss-q">${esc(q.text)}</p>${song}
      ${open ? `<div class="ss-year">${q.answer.year}</div>` : `<div class="ss-year dim">?</div>${clock(g.endsAt, g.now)}`}</div>
      <div class="ss-pside">${open ? platsResults(s, g) : chips(s, g)}</div>${open ? race(s, g, (q.result?.at ?? g.now) + 4500) + lokButton(g) : ''}</div>`;
  }
  const big = q.kind === 'musik' ? `<p class="ss-q${open ? ' small' : ''}">${esc(open ? `${q.answer.name}` : q.text)}</p>${song}` : q.kind === 'melodi' ? (open ? `<p class="ss-q small">${esc(q.answer.title)}, ${esc(q.answer.name)}</p>` : '<p class="ss-q">Vart kommer melodin ifrån?</p><p class="ss-notes" aria-hidden="true">♪ ♫ ♪</p>') : `<p class="ss-q${open ? ' small' : ''}">${esc(q.text)}</p>`;
  return `<div class="ss ss-dark ss-plats"><div class="ss-ptext2">${head}${big}${open ? platsResults(s, g) : `${chips(s, g)}${clock(g.endsAt, g.now)}`}</div>
    <div class="ss-pmap2">${platsMap(s, g, { aspect: 1.2 })}</div>${open ? race(s, g, (q.result?.at ?? g.now) + 4500) + lokButton(g) : ''}</div>`;
}

function platsPlayer(s, g, mine, role) {
  const q = g.q;
  const open = g.step === 'platssvar';
  const own = mine ? g.svar?.[mine] : null;
  const head = `<section class="card2 ss-pclue"><p class="ss-kicker">På plats · ${PLATS_NAME[q.kind]}</p><p class="ss-ptext">${esc(q.kind === 'melodi' && !open ? 'Vart kommer melodin ifrån? Peka på kartan.' : q.text)}</p>
    ${q.kind === 'melodi' ? '<button class="btn ghost ss-say" data-ui="play">Spela melodin</button>' : ''}</section>`;
  if (open) {
    const won = mine && q.result?.won.includes(mine);
    const mineOff = mine ? q.result?.off[mine] : null;
    const you = !mine ? '' : won ? `<p class="ss-good">Närmast! +${PLATS_POINTS} poäng</p>` : mineOff != null ? `<p class="txt">Ni var ${offText(q, mineOff)}.</p>` : '<p class="txt">Ni svarade inte.</p>';
    return `${head}<section class="card2"><p class="lbl">${esc(platsAnswerText(q))}</p>${you}</section>
      ${q.input !== 'year' ? `<div class="ss-pmap">${platsMap(s, g, { aspect: 1.3 })}</div>` : ''}${platsResults(s, g)}${race(s, g, 0, true)}`;
  }
  if (!mine) return `${head}${q.input !== 'year' ? `<div class="ss-pmap">${platsMap(s, g, { aspect: 1.3 })}</div>` : ''}${role === 'judge' ? '<p class="ss-note">Läs frågan högt för alla.</p>' : ''}`;
  const done = g.done[mine];
  const klar = own && !done ? '<button class="go" data-do="klar">Klart, vi svarar så</button>' : done ? '<p class="txt">Ni har svarat. Svaren visas när tiden är slut.</p>' : '';
  if (q.input === 'year') {
    const y = own?.year ?? (q.kind === 'musik' ? 1985 : YEAR_START);
    const steps = done ? '' : `<div class="ss-ysteps">${[-10, -1, 1, 10].map((d) => `<button data-ui="year" data-y="${y + d}">${d > 0 ? '+' : '−'}${Math.abs(d)}</button>`).join('')}</div>`;
    return `${head}<section class="card2"><div class="ss-pyear${own ? '' : ' dim'}">${y}</div>${steps}${own ? '' : '<p class="txt">Ändra året med knapparna.</p>'}${klar}</section>`;
  }
  return `${head}<div class="ss-pmap tap">${platsMap(s, g, { aspect: 1.1, tap: !done })}</div>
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
      s.teams.forEach((team, i) => { if (a.guesses[team.id]?.right) SFX.chime(t(4100 + i * 220)); });
    }, 5000);
    if (s.settings.plats === false) once(`race:${j}`, a.at + 14_000, now, (t) => SFX.toot(t(700)));
  }
  if (g.step === 'platssvar' && g.q?.result?.at) once(`race:${j}`, g.q.result.at + 4500, now, (t) => SFX.toot(t(700)));
  if (g.step === 'end') once('end', null, now, (t) => SFX.fanfare(t()));
}
