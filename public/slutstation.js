// Vyerna för Slutstation: storbild, mobil och värd. Varje funktion tar hela läget och ger tillbaka HTML.
// Mobilen visar allt som storbilden visar. Storbilden är oftast en laptop på några meters håll, så den
// bär linjen, flaggorna, fönstret och kartan i stora former; ledtrådens text läses också upp.
import { esc } from './common.js';
import { lag, col, fmt, winners, others, endButton, team } from './vy.js';
import { PLACES, PLACE, LETTERS, letterOf } from './slutstation-platser.js';
import { LAND, LAKES } from './slutstation-karta.js';
import { project, kmToUnits } from './slutstation-projektion.js';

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
    const flags = Object.entries(g.braked).filter(([, st]) => st === i).map(([id]) => `<span class="ss-flag" style="--c:${col(s, id)}">${small ? '' : esc(team(s, id)?.name)}</span>`).join('');
    const state = g.step !== 'ride' ? (g.step === 'intro' ? '' : 'past') : i < g.station ? 'past' : i === g.station ? 'now' : '';
    return `<div class="ss-node ${state}${i === 0 ? ' i0' : ''}" style="--i:${i}"><div class="ss-flags">${flags}</div><b>${p}</b>${state === 'now' && !small ? '<small>poäng</small>' : ''}</div>`;
  }).join('');
  const last = `<div class="ss-node end" style="--i:${g.points.length}"><div class="ss-flags"></div><b>?</b><small>framme</small></div>`;
  let train = '';
  if (g.step === 'ride') {
    const left = g.paused || !g.endsAt ? 0 : Math.max(0, g.endsAt - (g.now ?? 0));
    const elapsed = g.stationMs - left;
    train = `<div class="ss-train${g.paused ? ' paused' : ''}" style="--a:${g.station};--d:${g.stationMs}ms;--e:${-elapsed}ms" aria-hidden="true">${TRAIN}</div>`;
  }
  return `<div class="ss-line${small ? ' small' : ''}"><div class="ss-rail"></div>${nodes}${last}${train}</div>`;
}

const TRAIN = '<svg viewBox="0 0 120 44"><rect x="2" y="6" width="104" height="30" rx="10" fill="#F5C342"/><path d="M96 6h6c8 0 14 7 16 15l1 7c0 4-3 8-7 8H96Z" fill="#E4572E"/><rect x="12" y="13" width="18" height="11" rx="3" fill="#2D7DD2"/><rect x="36" y="13" width="18" height="11" rx="3" fill="#3FA773"/><rect x="60" y="13" width="18" height="11" rx="3" fill="#2D7DD2"/><circle cx="24" cy="38" r="5" fill="#1B2430"/><circle cx="80" cy="38" r="5" fill="#1B2430"/></svg>';

// Fönstret: himlen som den är just nu på resmålet, och landskapet när det har visats.
function windowSvg(sky, land) {
  const SKY = { dag: ['#7EC8F2', '#D7EFFB'], skymning: ['#5B4C8A', '#F4A36B'], natt: ['#0B1630', '#22355F'] }[sky] ?? ['#7EC8F2', '#D7EFFB'];
  const dark = sky === 'natt' ? 0.5 : sky === 'skymning' ? 0.22 : 0;
  const stars = sky === 'natt' ? Array.from({ length: 22 }, (_, i) => `<circle cx="${(i * 73) % 400}" cy="${(i * 37) % 120 + 6}" r="${i % 3 ? 1.2 : 1.8}" fill="#fff" opacity=".8"/>`).join('') : '';
  const body = sky === 'natt' ? '<circle cx="320" cy="50" r="18" fill="#F3EBC8"/><circle cx="328" cy="44" r="16" fill="#0E1B38"/>' : sky === 'skymning' ? '<circle cx="300" cy="150" r="26" fill="#FFD27A"/>' : '<circle cx="320" cy="52" r="22" fill="#FFE27A"/>';
  const L = {
    null: '<path d="M0 170 Q80 140 160 160 T320 150 T400 165 V240 H0Z" fill="#4A6A55"/><path d="M0 200 Q100 180 200 196 T400 190 V240 H0Z" fill="#3B5A47"/>',
    sno: '<path d="M0 160 Q90 120 180 150 T400 140 V240 H0Z" fill="#E9F0F7"/><path d="M0 195 Q120 170 240 190 T400 185 V240 H0Z" fill="#FFFFFF"/>'
      + [40, 90, 300, 350].map((x) => `<path d="M${x} 190 l14 -44 l14 44Z" fill="#2F5D4A"/>`).join(''),
    oken: '<path d="M0 170 Q100 130 200 165 T400 150 V240 H0Z" fill="#E8B86A"/><path d="M0 200 Q140 170 260 198 T400 192 V240 H0Z" fill="#D89A4A"/>',
    hav: '<path d="M0 150 Q60 130 120 148 L120 240 H0Z" fill="#4E7A58"/><rect x="0" y="160" width="400" height="80" fill="#2E6FA8"/>'
      + [0, 1, 2, 3].map((k) => `<path d="M${20 + k * 95} ${185 + (k % 2) * 18} q12 -6 24 0 t24 0" stroke="#BFE0F5" stroke-width="3" fill="none"/>`).join(''),
    stad: [30, 80, 120, 175, 230, 270, 320, 360].map((x, i) => {
      const h = [70, 110, 85, 130, 95, 120, 75, 100][i];
      const win = Array.from({ length: Math.floor(h / 22) }, (_, k) => `<rect x="${x + 8}" y="${240 - h + 10 + k * 22}" width="8" height="8" fill="${sky === 'dag' ? '#CFE3F2' : '#FFD86B'}"/>`).join('');
      return `<rect x="${x}" y="${240 - h}" width="40" height="${h}" fill="#3A4A63"/>${win}`;
    }).join(''),
    skog: '<rect x="0" y="170" width="400" height="70" fill="#2F6B3E"/>' + [20, 70, 130, 190, 250, 310, 360].map((x, i) => `<circle cx="${x}" cy="${168 - (i % 2) * 10}" r="${30 + (i % 3) * 6}" fill="${i % 2 ? '#3D8A4F' : '#2F7A45'}"/>`).join(''),
    berg: '<path d="M0 200 L90 90 L160 170 L240 70 L330 160 L400 110 V240 H0Z" fill="#59677E"/><path d="M75 108 L90 90 L105 108Z M225 88 L240 70 L255 88Z" fill="#FFFFFF"/><rect x="0" y="205" width="400" height="35" fill="#4C6B53"/>',
    savann: '<rect x="0" y="170" width="400" height="70" fill="#D9B45A"/><path d="M270 170 v-40 M240 132 q30 -18 60 0Z" stroke="#5B4A2E" stroke-width="6" fill="#6B7A35"/><path d="M80 175 v-25 M60 152 q20 -12 40 0Z" stroke="#5B4A2E" stroke-width="5" fill="#6B7A35"/>',
  };
  return `<svg class="ss-win" viewBox="0 0 400 240" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <defs><linearGradient id="ssky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${SKY[0]}"/><stop offset="1" stop-color="${SKY[1]}"/></linearGradient></defs>
    <rect width="400" height="240" fill="url(#ssky)"/>${stars}${body}${L[land] ?? L.null}
    ${dark ? `<rect width="400" height="240" fill="#0B1630" opacity="${dark}"/>` : ''}</svg>`;
}
const skyText = (sky) => ({ dag: 'Där är det dag nu', skymning: 'Där skymmer det nu', natt: 'Där är det natt nu' }[sky] ?? '');

// Kartan. points: orter att få med i bilden. Rutan anpassas efter dem och efter bildens form.
function mapSvg({ points = [], pins = [], circle = null, ring = null, lines = [], aspect = 1.6, minKm = 1600, labels = [] }) {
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
  const cx = (x0 + x1) / 2;
  const cy = (y0 + y1) / 2;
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
    extra += `<line x1="${ax}" y1="${ay}" x2="${bx}" y2="${by}" class="ss-route${l.dotted ? ' dotted' : ''}" style="stroke-width:${u * 0.45};stroke-dasharray:${l.dotted ? `${u * 0.6} ${u * 0.9}` : 'none'}"/>`;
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
  return `<svg class="ss-map" viewBox="${vb.map((n) => n.toFixed(2)).join(' ')}" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <rect x="${vb[0]}" y="${vb[1]}" width="${vb[2]}" height="${vb[3]}" class="ss-sea"/>
    <g transform="scale(.1)"><path d="${LAND}" class="ss-land" style="stroke-width:${u * 1.5}"/><path d="${LAKES}" class="ss-lake"/></g>${extra}</svg>`;
}

// Biljetterna i barnresan.
function tickets(trip, mine, canPick) {
  return `<div class="ss-tix">${trip.tickets.map((t) => {
    const on = mine?.draft === t.id || mine?.locked?.id === t.id;
    const attrs = canPick && !t.crossed ? `data-do="pick" data-id="${esc(t.id)}"` : 'disabled';
    return `<button class="ss-tix1${t.crossed ? ' crossed' : ''}${on ? ' on' : ''}" ${attrs} style="--bg:${esc(t.bg)}"><span class="pic">${t.pic}</span><b>${esc(t.name)}</b></button>`;
  }).join('')}</div>`;
}

// ---- röst ----

export function speech(g) {
  if (g.step === 'intro') return { key: 'intro', text: 'Slutstation. Vid varje station kommer en ledtråd. Välj resmål på mobilen och håll in spaken när ni tror att ni vet. Ju tidigare, desto fler poäng. Fel svar ger noll, aldrig minus.' };
  if (g.step === 'ride') {
    const c = g.trip.clues.at(-1);
    const first = g.station === 0 ? `Resa ${g.journey + 1}. ${g.kind === 'barn' ? 'Barnresa. Barnen svarar.' : 'Vuxenresa.'}${g.double ? ' Dubbla poäng.' : ''} ` : '';
    return { key: `${g.journey}:${g.station}`, text: `${first}För ${g.points[g.station]} poäng. ${c.text}` };
  }
  if (g.step === 'arrive') return { key: `${g.journey}:framme`, text: `Framme! Vi är i ${g.arrived.name}. Har någon här varit där?` };
  return { key: 'slut', text: 'Slutstation. Alla av, tack för resan.' };
}

// ---- storbild ----

export function stage(s, now) {
  const g = { ...s.slutstation, now };
  if (g.step === 'intro') {
    return `<div class="ss ss-intro"><div class="ss-big">Slutstation</div><p class="ss-sub">Vart är vi på väg?</p>
      <ol class="ss-rules"><li>Vid varje station kommer en ledtråd. Den blir lättare och lättare.</li>
      <li>Välj resmål på mobilen och håll in spaken när ni tror att ni vet.</li>
      <li>Ju tidigare, desto fler poäng. Fel svar ger noll, aldrig minus.</li>
      <li>Varannan resa är en barnresa. Då svarar barnen.</li></ol>
      <p class="ss-sub">Första tåget går om <span data-ends="${g.endsAt ?? ''}">${g.endsAt ? Math.max(0, Math.ceil((g.endsAt - now) / 1000)) : '–'}</span> sekunder${g.paused ? ' (stoppat)' : ''}</p></div>`;
  }
  if (g.step === 'end') {
    const lines = g.history.map((h) => ({ from: HOME, to: h, dotted: h.kind === 'barn' }));
    return `<div class="ss ss-dark ss-end"><div class="ss-endmap">${mapSvg({ points: [HOME, ...g.history], lines, labels: g.history.map((h) => ({ ...h, text: h.name })), aspect: 1.1, minKm: 2500 })}</div>
      <div class="ss-endtext"><p class="ss-kicker">Slutstation</p><div class="ss-winner">${winners(s, g.standings)}</div>${others(s, g.standings, 'poäng')}</div></div>`;
  }
  if (g.step === 'arrive') return arriveStage(s, g);
  const t = g.trip;
  const c = t.clues.at(-1);
  const top = `<div class="ss-top"><span>${head(g)}</span><b>${kindName(t.kind)}</b>${g.double ? '<em>Dubbla poäng</em>' : ''}${g.paused ? '<em>Tåget står still</em>' : ''}</div>`;
  const clue = `<div class="ss-clue"><p class="ss-kicker">Ledtråd ${g.station + 1} · ${g.points[g.station]} poäng</p><p class="ss-text">${esc(c.text)}</p></div>`;
  if (t.kind === 'barn') {
    return `<div class="ss ss-kids">${top}
      <div class="ss-kwin"><div class="ss-frame">${windowSvg(t.sky, t.landskap)}</div>${clue}</div>
      <div class="ss-kside"><p class="ss-kicker">Vart åker vi? Barnen svarar.</p>${tickets(t, null, false)}</div>
      ${line(s, g)}</div>`;
  }
  const side = t.circle
    ? `<div class="ss-frame map">${mapSvg({ points: [HOME], circle: t.circle, ring: t.ring, aspect: 1.25, minKm: 900 })}</div><p class="ss-cap">${t.ring ? `${milText(t.ring.km)} från Säffle` : 'Någonstans i ringen'}</p>`
    : `<div class="ss-frame">${windowSvg(t.sky, t.landskap)}</div><p class="ss-cap">${skyText(t.sky)}</p>`;
  return `<div class="ss ss-dark ss-ride">${top}${clue}<div class="ss-side">${side}</div>${line(s, g)}</div>`;
}

function guessCard(s, g, id) {
  const x = g.arrived.guesses[id];
  const res = !x ? '<span class="ss-none">Ingen gissning</span>'
    : x.right ? `<span class="ss-pts">+${x.points}</span>`
      : `<span class="ss-far">${x.km != null ? `${milText(x.km)} bort` : 'Fel'}</span>`;
  return `<div class="ss-card" style="--c:${col(s, id)}"><div class="ss-cn">${lag(s, id)}</div><div class="ss-cg">${x ? esc(x.name) : '–'}</div>${res}</div>`;
}

function arriveStage(s, g) {
  const a = g.arrived;
  const ids = s.teams.map((t) => t.id);
  const pins = ids.filter((id) => a.guesses[id] && !a.guesses[id].right && a.guesses[id].lat != null).map((id) => ({ lat: a.guesses[id].lat, lon: a.guesses[id].lon, color: col(s, id) }));
  const map = mapSvg({ points: [a, ...pins], pins: [{ ...a, target: true }, ...pins], labels: [{ ...a, text: a.name, big: true }], lines: [{ from: HOME, to: a }], aspect: 1.2, minKm: a.kind === 'barn' ? 3000 : 1200 });
  const name = a.kind === 'barn' ? `<span class="ss-apic" style="--bg:${esc(a.bg)}">${a.pic}</span>${esc(a.name)}` : esc(a.name);
  // Långa namn krymper så att de ryms på en rad.
  const size = `font-size:min(14vh, ${(a.kind === 'barn' ? 44 : 60) / Math.max(4, a.name.length)}vw)`;
  return `<div class="ss ${a.kind === 'barn' ? 'ss-kids' : 'ss-dark'} ss-arrive">
    <div class="ss-atext"><p class="ss-kicker">Framme i</p><div class="ss-aname" style="${size}">${name}</div>
      <p class="ss-sub">${a.land ? `${esc(a.land)} · ` : ''}${milText(a.km)} från Säffle</p><p class="ss-sub">Har någon här varit där?</p></div>
    <div class="ss-amap">${map}</div>
    <div class="ss-cards${ids.length > 4 ? ' many' : ''}">${ids.map((id) => guessCard(s, g, id)).join('')}</div></div>`;
}

// ---- mobil ----

let letter = '';
let lastState = null;
let hold = null; // { at, timer } medan någon håller in spaken

function picker(s) {
  const g = s.slutstation;
  const mine = g.mine;
  if (mine.draft) {
    const p = PLACE[mine.draft];
    return `<div class="ss-chosen"><span>Ni tror</span><b>${esc(p?.name)}</b><small>${esc(p?.land)}</small><button class="btn ghost" data-ui="byt">Byt</button></div>`;
  }
  if (!letter) {
    return `<p class="ss-ask">Vart tror ni att tåget ska? Välj första bokstaven.</p>
      <div class="ss-letters">${LETTERS.map((l) => `<button data-ui="letter" data-l="${esc(l)}">${esc(l)}</button>`).join('')}</div>`;
  }
  const list = PLACES.filter((p) => letterOf(p.name) === letter).sort((a, b) => a.name.localeCompare(b.name, 'sv'));
  return `<div class="ss-listhead"><button class="btn ghost" data-ui="letter" data-l="">Andra bokstäver</button><b>${esc(letter)}</b></div>
    <div class="ss-list">${list.map((p) => `<button data-do="pick" data-id="${esc(p.id)}"><b>${esc(p.name)}</b><small>${esc(p.land)}</small></button>`).join('')}</div>`;
}

function lever(g) {
  const ready = Boolean(g.mine.draft);
  return `<button class="ss-lever${ready ? '' : ' off'}" ${ready ? 'data-hold="brake"' : 'disabled'}>
    <span class="ss-handle"></span><span class="ss-lt"><b>${ready ? 'Håll in spaken' : 'Välj först'}</b><small>${ready ? `och bromsa vid ${g.points[g.station]} poäng` : 'vart tåget ska'}</small></span></button>`;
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
  const sub = g.step === 'intro' ? 'snart går tåget' : g.step === 'end' ? 'slutstation' : `${head(g)} · ${kindName(g.kind)}`;
  const top = `<div class="phead" style="--c:${mine ? col(s, mine) : '#1B2430'}"><b>${role}</b><span>Slutstation · ${sub}</span></div>`;
  if (g.step === 'intro') {
    return `${top}<section class="card2"><p class="lbl">Vart är vi på väg?</p><p class="txt">Vid varje station kommer en ledtråd, och den blir lättare och lättare. Välj resmål och håll in spaken när ni tror att ni vet. Ju tidigare, desto fler poäng. Fel svar ger noll.</p><p class="txt">Varannan resa är en barnresa. Då svarar barnen, och de vuxna får bara peka.</p></section>
      ${me.role === 'judge' ? '<section class="card2"><p class="lbl">Du är konduktör</p><p class="txt">Läs varje ledtråd högt för alla. Du tävlar inte.</p></section>' : ''}`;
  }
  if (g.step === 'end') {
    const row = mine ? g.standings.find((r) => r.team === mine) : null;
    return `${top}<section class="card2"><p class="lbl">${winners(s, g.standings)}</p>${row?.score ? `<p class="txt">Ni fick ${fmt(row.score)} poäng.</p>` : ''}</section>${others(s, g.standings, 'poäng')}`;
  }
  if (g.step === 'arrive') {
    const a = g.arrived;
    const x = mine ? a.guesses[mine] : null;
    const res = !mine ? '' : !x ? '<p class="txt">Ni gissade inte den här gången.</p>' : x.right ? `<p class="ss-good">Rätt! +${x.points} poäng</p>` : `<p class="txt">Ni gissade ${esc(x.name)}, ${x.km != null ? `${milText(x.km)} bort` : 'fel'}.</p>`;
    const pins = s.teams.filter((t) => a.guesses[t.id] && !a.guesses[t.id].right && a.guesses[t.id].lat != null).map((t) => ({ lat: a.guesses[t.id].lat, lon: a.guesses[t.id].lon, color: col(s, t.id) }));
    return `${top}<section class="card2"><p class="ss-kicker">Framme i</p><p class="ss-pname">${a.pic ? `${a.pic} ` : ''}${esc(a.name)}</p>${res}</section>
      <div class="ss-pmap">${mapSvg({ points: [a, ...pins], pins: [{ ...a, target: true }, ...pins], lines: [{ from: HOME, to: a }], labels: [{ ...a, text: a.name, big: true }], aspect: 1.3, minKm: a.kind === 'barn' ? 3000 : 1200 })}</div>
      <div class="ss-cards">${s.teams.map((t) => guessCard(s, g, t.id)).join('')}</div>`;
  }
  // Under resan.
  const t = g.trip;
  const status = line(s, g, true);
  let act = '';
  if (mine) {
    const l = g.mine.locked;
    if (l) {
      const name = t.kind === 'barn' ? t.tickets.find((x) => x.id === l.id)?.name : PLACE[l.id]?.name;
      act = `<section class="card2 ss-done" style="--c:${col(s, mine)}"><p class="lbl">Ni drog i spaken vid ${g.points[l.station]} poäng</p><p class="ss-pname">${esc(name)}</p><p class="txt">Svaret syns när tåget är framme.</p></section>`;
    } else if (t.kind === 'barn') {
      act = `<section class="card2"><p class="lbl">Barnen väljer en biljett</p>${tickets(t, g.mine, true)}${lever(g)}</section>`;
    } else {
      act = `<section class="card2" id="ss-picker">${picker(s)}</section>${lever(g)}`;
    }
  } else if (t.kind === 'barn') {
    act = `<section class="card2">${tickets(t, null, false)}</section>`;
  }
  const win = `<div class="ss-pwin">${t.circle ? mapSvg({ points: [HOME], circle: t.circle, ring: t.ring, aspect: 1.6, minKm: 900 }) : windowSvg(t.sky, t.landskap)}<span>${t.circle ? (t.ring ? `${milText(t.ring.km)} från Säffle` : 'Någonstans i ringen') : skyText(t.sky)}</span></div>`;
  const konduktor = me.role === 'judge' ? '<p class="ss-note">Läs ledtråden högt för alla.</p>' : '';
  // Ledtråden och fönstret (eller kartan) först, sedan valet och spaken. Äldre ledtrådar sist.
  const cs = clueCards(g).split('<ul class="ss-older">');
  return `${top}${status}${konduktor}${cs[0]}${win}${act}${cs[1] ? `<ul class="ss-older">${cs[1]}` : ''}`;
}

// Det som bara händer på mobilen: bokstäverna i listan och spaken som hålls in.
export function after(app, state, link) {
  if (!app.dataset.ss) {
    app.dataset.ss = '1';
    app.addEventListener('click', (e) => {
      const b = e.target.closest('[data-ui]');
      if (!b) return;
      if (b.dataset.ui === 'letter') letter = b.dataset.l;
      if (b.dataset.ui === 'byt') { letter = ''; link.send({ t: 'pick', id: '' }); }
      const box = app.querySelector('#ss-picker');
      if (box && lastState) box.innerHTML = picker(lastState);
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
    case 'pick': return { t: 'pick', id: d.id };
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
    default: return null;
  }
}

// ---- värd ----

export function lobby(s) {
  const n = s.settings.resor ?? 6;
  return `<div class="gtwo">${[4, 6].map((k) => `<button class="btn ghost${n === k ? ' on' : ''}" data-do="setResor" data-n="${k}">${k} resor</button>`).join('')}</div>
    <p class="muted">${n} resor, varannan barnresa. Räkna med ${n === 4 ? '25' : '35–40'} minuter. Sista resan ger dubbla poäng.</p>`;
}

export function admin(s, now, armed) {
  const g = { ...s.slutstation, now };
  const NEXT = { intro: 'Låt tåget gå nu', ride: 'Nästa station', arrive: 'Nästa resa' };
  const main = NEXT[g.step] ? `<button class="btn big2" data-do="next">${NEXT[g.step]}</button>` : '';
  const pause = g.step !== 'end' ? `<button class="btn ghost" data-do="pause">${g.paused ? 'Låt tåget gå vidare' : 'Stoppa tåget'}</button>` : '';
  let what = '';
  if (g.step === 'intro') what = 'Tåget går av sig självt. Du behöver inte göra något.';
  else if (g.step === 'ride') what = `${kindName(g.trip.kind)}, ledtråd ${g.station + 1} för ${g.points[g.station]} poäng: ${esc(g.trip.clues.at(-1).text)}`;
  else if (g.step === 'arrive') what = `Framme i ${esc(g.arrived.name)}. Nästa resa går av sig själv.`;
  else what = winners(s, g.standings);
  const rows = s.teams.map((t) => {
    const a = g.answers?.[t.id];
    const st = a?.locked ? `bromsade vid ${g.points[a.locked.station]}: ${esc(a.name)}` : a?.draft ? `väljer: ${esc(a.name)}` : 'har inte valt';
    return `<div class="rrow" style="--c:${col(s, t.id)}"><div class="rn">${lag(s, t.id)}</div><div class="rd">${g.step === 'ride' ? st : ''}</div><b>${fmt(g.scores[t.id])}</b></div>`;
  }).join('');
  return `<section class="card"><h2>${g.step === 'intro' ? 'Slutstation' : g.step === 'end' ? 'Slutstation' : head(g)}</h2>
      <p class="muted">${what}</p>${main}${pause}</section>
    <section class="card"><h2>Lagen</h2><div class="rrows">${rows}</div></section>
    ${endButton(armed)}`;
}
