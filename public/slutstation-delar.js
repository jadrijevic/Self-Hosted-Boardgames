// Byggklossarna i Slutstation: landskapet utanför fönstret, linjen, resväskan, biljetterna, kartan och skyltarna.
// Plattan (slutstation-scen.js) och mobilen (slutstation-mobil.js) bygger sina vyer av dem.
import { esc } from './common.js';
import { face, faces, names, person } from './ansikten.js';
import { col, initial, longName, team } from './vy.js';
import { LAND, LAKES } from './slutstation-karta.js';
import { project, kmToUnits } from './slutstation-projektion.js';
import { GLIDE_MS, NEAR_MS, scene } from './slutstation-landskap.js';
import { threadPlan } from './slutstation-tider.js';

export const HOME = { name: 'Säffle', lat: 59.133, lon: 12.933 };

// ---- rörelsen när sidan ritas om ----

// En rörelse får sin fördröjning en gång och behåller den, hur ofta sidan än ritas om. Annars hoppar den.
const delays = new Map();
export function steady(key, ms) {
  if (!delays.has(key)) {
    delays.set(key, `${Math.round(ms)}ms`);
    if (delays.size > 600) delays.delete(delays.keys().next().value);
  }
  return delays.get(key);
}

// En tung bild, som landskapet eller kartan, ritas en gång per nyckel. Står den redan på sidan räcker en tom ruta med
// samma nyckel, eftersom paint (kit.js) lämnar eller flyttar den. Allt som bilden beror på ska stå i nyckeln.
export function standing(key, cls, draw) {
  const there = typeof document !== 'undefined' && document.querySelector(`[data-fix="${key}"]`);
  return `<div class="${cls}" data-fix="${key}"${there ? ' data-tom' : ''}>${there ? '' : draw()}</div>`;
}

// ---- lagen ----

export const teamName = (s, id) => esc(team(s, id)?.name ?? '');
export const chip = (s, id, cls = '') => `<b class="tg-lag ${cls}${longName(s, id) ? ' lang' : ''}" style="--c:${col(s, id)}">${teamName(s, id)}</b>`;
export const chips = (s, ids, cls = '') => ids.map((id) => chip(s, id, cls)).join(' ');
export const saker = (id, cls = '') => `<img class="tg-sak ${cls}" src="/saker/${esc(id)}.webp" alt="" draggable="false">`;
export { initial };
// Lagets namn där det är ont om plats: hela namnet när alla lagens är korta (Röd, Blå, Grön, Gul), annars märket.
export const brief = (s, id) => (s.teams.every((t) => t.name.length <= 5) ? teamName(s, id) : initial(s, id));

// ---- tåget på linjen ----

// Hur långt in i stationen tåget är, i ms. Stationens klocka går bara medan tåget rullar.
export function stationDone(g) {
  const left = g.stop ? g.stop.left : g.endsAt ? g.endsAt - g.now : 0;
  return Math.min(g.stationMs, Math.max(0, g.stationMs - left));
}
// Var på sträckan till nästa station tåget är, 0 till 1. När lagen vill ha nästa ledtråd eller någon tutar kortas
// stationen, och då gasar tåget från platsen där det är.
function along(g) {
  if (g.stop) return g.stop.x ?? stationDone(g) / g.stationMs;
  const { x, at } = g.run ?? { x: 0, at: g.since };
  return Math.min(1, x + ((1 - x) * (g.now - at)) / Math.max(1, (g.endsAt ?? g.now) - at));
}

// Linjen: stationerna med sina poäng, en flagga för varje lag som har dragit i bromsen, och tåget som klocka.
export function track(s, g) {
  const nodes = g.points.map((p, i) => {
    const flags = s.teams.filter((t) => g.tickets?.[t.id]?.station === i);
    const on = g.step === 'ride' && i === g.station;
    return `<li class="${i < g.station ? 'forbi' : on ? 'nu' : ''}" style="--i:${i}" data-k="st:${i}"><span class="tg-flaggor n${flags.length}" data-over>${flags.map((t) => `<i data-k="fl:${esc(t.id)}" class="${g.tickets[t.id].done ? '' : 'valjer'}" style="--c:${esc(t.color)}">${initial(s, t.id)}</i>`).join('')}</span><b>${p}</b></li>`;
  }).join('');
  const at = g.station + along(g);
  const left = Math.max(0, (g.endsAt ?? g.now) - g.now);
  const run = g.stop ? `--x0:${at};--x1:${at};--ms:1ms` : `--x0:${at.toFixed(4)};--x1:${g.rush ? 5 : g.station + 1};--ms:${Math.round(left)}ms`;
  const key = `tag:${g.journey}:${g.station}:${g.stop ? `s${g.stop.at}` : g.endsAt}`;
  return `<ol class="tg-linje">${nodes}<li class="mal" style="--i:${g.points.length}" data-k="st:mal"><b>?</b></li><li class="tg-bana" data-k="bana" data-clip data-over><i class="tg-loket" data-fix="${key}" style="${run}"><img src="/saker/lok.webp" alt=""></i></li></ol>`;
}

// Någon har just tutat i ångvisslan: ångan bolmar över tavlan, med lagets namn. Den första tutningen får tåget att gasa.
const TOOT_SHOWN = 2600;
const PUFFS = [[6, 58, 14], [15, 24, 17], [27, 78, 16], [39, 12, 19], [52, 88, 18], [64, 14, 19], [75, 80, 16], [86, 26, 17], [95, 60, 14]]; // var ångan bolmar: från vänster och uppifrån i procent, och hur stort
export function toot(s, g) {
  const [id, at] = Object.entries(g.tooted ?? {}).sort((a, b) => b[1] - a[1])[0] ?? [];
  if (!id || g.stop || g.now - at > TOOT_SHOWN) return '';
  const first = Object.keys(g.tooted).length === 1;
  return `<div class="tg-tut" data-k="tut:${at}" data-over style="--c:${col(s, id)};--d:${steady(`tut:${at}`, at - g.now)}"><span class="tg-anga" data-clip>${PUFFS.map(([x, y, size], i) => `<i style="--x:${x}%;--y:${y}%;--s:${size};--v:${i}"></i>`).join('')}</span><p><b>Tuuut!</b><span>${chip(s, id)} ${first ? 'Tåget gasar!' : 'tutar också!'}</span></p></div>`;
}

// ---- landskapet utanför fönstret ----

const TUNNEL_MS = 1600; // tunneln vid varje ny station: mörkt en stund, sedan öppnar sig landskapet
const SIGN_AT = 1500; // så långt in i stationen kommer stationsskylten in från höger
const SIGN_PASS = NEAR_MS * 1.4; // så länge tar skylten på sig att passera, i samma fart som marken närmast spåret

// Stationsskylten står vid spåret och passerar i markens fart. Vid avgången står den redan i bilden: tåget lämnar
// Säffle. Under en inbromsning glider den med marken och stannar.
export function sign(g, done, moving, glide) {
  const first = g.station === 0;
  const enter = first ? -SIGN_PASS * 0.3 : SIGN_AT;
  if (done - enter > SIGN_PASS) return '';
  const text = first ? '<b>Säffle</b>' : `<b>Station ${g.station + 1}</b>`;
  return `<div class="tg-skylt${moving ? '' : ' still'}" style="--d:${Math.round(SIGN_PASS)}ms;--p:${Math.round(enter - done)}ms"><div class="tg-skylt-in${glide ? ` ${glide.kind}` : ''}" style="--pg:${glide ? -Math.round(Math.max(0, glide.tau)) : 0}ms">${text}</div></div>`;
}

// Landskapet under resan. id skiljer bilderna åt när det finns fler än en på sidan.
export function rideView(g, { id = 'tg', withSign = true } = {}) {
  const done = stationDone(g);
  const stopped = (g.stopped ?? 0) + (g.departed ?? 0); // tiden tåget har stått stilla, och när det gick
  const run = (g.stop ? g.stop.at : g.now) - stopped;
  const moving = !g.stop;
  const fresh = moving && !g.resumed; // tåget har inte stått vid den här stationen
  let glide = null;
  if (g.stop) glide = { kind: 'brake', from: g.stop.at - stopped, tau: g.now - g.stop.at };
  else if (g.resumed && g.now - g.resumed.at < GLIDE_MS) glide = { kind: 'start', from: g.resumed.at - stopped, tau: g.now - g.resumed.at };
  else if (fresh && g.station === 0 && done < GLIDE_MS) glide = { kind: 'start', from: run - done, tau: done };
  const land = g.trip.landskap ?? 'skog';
  const tunnel = fresh && g.station > 0 && done < TUNNEL_MS ? `<div class="tg-tunnel" style="--p:${-Math.round(done)}ms"></div>` : '';
  const key = `land:${id}:${g.departed}:${g.station}:${land}:${g.stop ? `s${g.stop.at}` : `r${g.resumed?.n ?? ''}`}`;
  return standing(key, 'tg-utsikt', () => scene({
    land, progress: g.station + done / g.stationMs, rolled: run, moving, glide, id, clock: g.trip.sky,
    sun: { from: g.station, to: g.station + 1, ms: g.stationMs, done },
    extra: `${withSign ? sign(g, done, moving, glide) : ''}${tunnel}`,
  }));
}
// En utsikt som står still, eller som bromsar in: på perrongen och när tåget är framme.
export const stillView = (key, land, progress, more = {}) => standing(`land:${key}:${land}`, 'tg-utsikt', () => scene({ land, progress, moving: false, id: 'tgs', ...more }));

// ---- fotot ----

// Fotot ur Wikipedia (via servern och Kiwix) när det får visas, eller värdens eget foto i den version som får visas nu.
// Ett foto som inte finns tas bort och efterfrågas inte igen, och då syns det som ligger under.
const loaded = new Map(); // nyckel -> true när fotot har laddats, false när det inte finns
export function photo(g, cls = '') {
  const img = (key, src) => (loaded.get(key) === false ? '' : `<img class="tg-foto ${cls}${loaded.get(key) ? ' ok' : ''}" src="${src}" data-k="${esc(key)}" data-photo="${esc(key)}" alt="">`);
  if (g.foto) {
    // Den förra versionen ligger kvar under medan den nya tonar in, så att bilden klarnar utan att blinka till.
    const one = (n) => img(`foto:${g.foto.k}:${n}`, `/foto/nu/${n}?k=${encodeURIComponent(g.foto.k)}`);
    return `${g.foto.n > 0 && g.foto.n < 5 ? one(g.foto.n - 1) : ''}${one(g.foto.n)}`;
  }
  return g.photo ? img(g.photo, `/bild/nu?k=${encodeURIComponent(g.photo)}`) : '';
}
if (typeof document !== 'undefined') {
  const done = (ok) => (e) => {
    const key = e.target?.dataset?.photo;
    if (!key) return;
    loaded.set(key, ok);
    if (ok) e.target.classList.add('ok'); else e.target.remove();
  };
  document.addEventListener('load', done(true), true);
  document.addEventListener('error', done(false), true);
}
export const photoBy = (g) => (g.foto?.by ? `Foto: ${esc([g.foto.by, g.foto.licens].filter(Boolean).join(', '))}` : '');

// ---- telegrammet ----

// Ledtrådens text. Har den flera meningar kommer de en i taget, i den takt rösten läser. Alla ligger på sin plats från
// början, så att telegrammet inte växer. Medan tåget står står också stationens klocka, och då kommer ingen ny mening.
export function clueText(g) {
  const { text } = g.trip.clues.at(-1);
  const done = stationDone(g);
  return threadPlan(text, g.station).map((p, i) => {
    const left = p.at - done;
    const cls = left <= -400 ? '' : !g.stop ? 'in' : left > 0 ? 'sen' : '';
    return `<span${cls ? ` class="${cls}"` : ''}${cls === 'in' ? ` style="--d:${steady(`mening:${g.since}:${i}:${g.resumed?.n ?? ''}`, left)}"` : ''}>${esc(p.text)}</span>`;
  }).join(' ');
}
// Ju längre text, desto mindre bokstäver.
export const sizeOf = (text) => ['xl', 'l', 'm', 's', 'xs'][[30, 50, 80, 112].filter((n) => text.trim().length > n).length] + (text.trim().length > 165 ? ' xxs' : '');

// ---- resväskan ----

// Fem platser, en för varje station. Den nyaste saken hoppar upp ur väskan, visar sig och lägger sig till rätta.
// at: när den hoppar, räknat från nu. why: sakernas skäl i stället för namnen, när tåget är framme.
export function suitcase(things, { fresh = null, at = 0, key = '', stickers = [] } = {}) {
  const slots = [0, 1, 2, 3, 4].map((i) => {
    const t = things[i];
    if (!t) return `<li data-k="sak:${i}" class="tom"><i>?</i></li>`;
    const now = i === fresh;
    return `<li data-k="sak:${key}:${i}" class="${now ? 'ny' : ''}"${now ? ` style="--d:${steady(`sak:${key}:${i}`, at)}"` : ''}><span>${saker(t.id)}</span><b class="${t.label.length > 14 ? 'langst' : t.label.length > 11 ? 'lang' : ''}">${esc(t.label)}</b></li>`;
  }).join('');
  return `<div class="tg-lock"></div><ol class="tg-saker" data-bred>${slots}</ol><div class="tg-fram"><i class="tg-spanne v"></i><i class="tg-handtag"></i><i class="tg-spanne h"></i>${stickers.slice(-3).map((name, i) => `<b class="tg-klister k${i}">${esc(name)}</b>`).join('')}</div>`;
}

// Ungefär hur många rader en text tar när det ryms per tecken på en rad. Ett ord som är längre än raden delas, men
// sällan så att raderna blir fulla. Därför räknas det hellre för många rader än för få.
export function rows(text, per) {
  let n = 1, used = 0;
  for (const w of text.split(' ')) {
    if (used && used + 1 + w.length > per) { n++; used = 0; }
    n += Math.floor((w.length - 1) / per);
    used += (used ? 1 : 0) + w.length;
  }
  return n;
}

// ---- rösterna i laget ----

// Vem som håller i mobilen som röstade: ansiktena, och namnen. Servern säger { ids, name } om varje mobil.
export const voters = (s, by) => by.flatMap((b) => b.ids).map((id) => person(s, id)).filter(Boolean).map((p) => face(p)).join('');
export const voterNames = (s, by) => [names(s, by.flatMap((b) => b.ids)), ...by.filter((b) => !b.ids.length).map((b) => b.name)].filter(Boolean).join(', ');
// Rösterna på varje förslag: ansiktena och namnen. Har ingen sagt vilka de är räcker det med hur många (count), om de
// är fler än en.
export function votesOn(s, votes = []) {
  const all = votes.reduce((n, v) => n + v.by.length, 0);
  return Object.fromEntries(votes.map((v) => [v.id, { faces: voters(s, v.by), names: voterNames(s, v.by), count: all > 1 ? v.by.length : 0 }]));
}

// ---- de sex biljetterna ----

// Barnens biljetter har en bild och en färg. I allas resa har de landets flagga. pick: attributen på en biljett som går
// att trycka på, eller null när de bara visas. chosen: den som laget har valt.
const longest = (name) => Math.max(...name.split(' ').map((w) => w.length));
export function tickets(list, { pick = null, chosen = null, votes = {} } = {}) {
  return `<ul class="tg-sex${list[0]?.pic ? '' : ' flaggor'}">${list.map((t) => {
    const who = votes[t.id];
    const long = t.pic ? (t.name.length > 7 ? 'lang' : '') : longest(t.name) > 9 ? 'langst' : t.name.length > 9 ? 'tva' : longest(t.name) > 7 ? 'lang' : '';
    const inner = `<i class="pic">${t.pic ?? (t.flag ? saker(t.flag) : '')}</i><b${long ? ` class="${long}"` : ''}>${esc(t.name)}</b>${who?.faces || who?.count ? `<span class="tm-rost" data-bred>${who.faces || `<i>${who.count}</i>`}</span>` : ''}`;
    const cls = `${t.crossed ? 'struken' : ''}${chosen === t.id ? ' vald' : ''}`;
    return `<li data-k="b:${esc(t.id)}" class="${cls}"${t.bg ? ` style="--bg:${esc(t.bg)}"` : ''}>${pick && !t.crossed ? `<button ${pick(t.id)}>${inner}</button>` : `<div>${inner}</div>`}</li>`;
  }).join('')}</ul>`;
}

// ---- kartan ----

// points: orter att få med i bilden. Rutan anpassas efter dem och efter bildens form (aspect, bredd genom höjd). box är
// en given ruta (frågan på plats), och grow förstorar den något och tar med lagens nålar när svaren visas. text är
// namnens storlek, i hundradelar av kartans bredd.
// Landet ritas en gång per ruta. Nålarna, ringarna och namnen ligger i en egen bild ovanpå och ritas om fritt.
// cover är det hörn (se corner) där ett vykort ligger, så att namnen inte hamnar under det.
function frame({ points = [], pins = [], circle = null, aspect = 1.6, minKm = 1600, box = null, grow = 1 }) {
  const all = [...points, ...pins, ...(circle ? [circle] : [])].map((p) => project(p.lat, p.lon));
  if (circle) {
    const [cx, cy] = project(circle.lat, circle.lon);
    const r = kmToUnits(circle.km, circle.lat);
    all.push([cx - r, cy - r], [cx + r, cy + r]);
  }
  const span = (list) => list.reduce(([a, b, c, d], [x, y]) => [Math.min(a, x), Math.min(b, y), Math.max(c, x), Math.max(d, y)], [Infinity, Infinity, -Infinity, -Infinity]);
  let x0; let y0; let x1; let y1; let w; let h;
  if (box) {
    [x0, y0, x1, y1] = span([[box[0], box[1]], [box[0] + box[2], box[1] + box[3]], ...(grow > 1 ? all : [])]);
    w = (x1 - x0) * grow;
    h = (y1 - y0) * grow + (grow > 1 ? w * 0.1 : 0); // plats för nålens huvud ovanför dess spets
  } else {
    [x0, y0, x1, y1] = span(all);
    const least = kmToUnits(minKm, 50);
    w = Math.max(x1 - x0, least) * 1.35;
    h = Math.max(y1 - y0, least / aspect) * 1.35;
  }
  if (w / h > aspect) h = w / aspect; else w = h * aspect;
  return { cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, w, h };
}

// Ett vykort på kartan tar så här stor del av den, i ett av hörnen.
const CARD = { wide: 0.36, high: 0.54 };
const CORNERS = { nv: [0, 0], sv: [0, 1], no: [1, 0], so: [1, 1] };
// Det hörn där vykortet varken täcker hemmet eller den röda ringen.
export function corner({ points = [], circle, ...rest }) {
  const { cx, cy, w, h } = frame({ points, circle, ...rest });
  const spots = [...points.map((p) => [project(p.lat, p.lon), w * 0.05]), [project(circle.lat, circle.lon), kmToUnits(circle.km, circle.lat) + w * 0.02]];
  const free = ([right, low]) => spots.every(([[x, y], r]) => {
    const fromSide = right ? cx + w / 2 - x : x - (cx - w / 2);
    const fromEdge = low ? cy + h / 2 - y : y - (cy - h / 2);
    return fromSide - r > w * CARD.wide || fromEdge - r > h * CARD.high;
  });
  return Object.keys(CORNERS).find((k) => free(CORNERS[k])) ?? 'nv';
}

export function map({ points = [], pins = [], circle = null, ring = null, lines = [], aspect = 1.6, minKm = 1600, labels = [], box = null, tap = '', thick = 1, grow = 1, text = 4.6, cover = '' }) {
  const { cx, cy, w, h } = frame({ points, pins, circle, aspect, minKm, box, grow });
  const u = w / 100; // en hundradel av bildens bredd
  const pin = u * Math.max(1, thick);
  const safe = { x0: cx - w / 2 + u, x1: cx + w / 2 - u, y0: cy - h / 2 + u, y1: cy + h / 2 - u };
  const P = (p) => project(p.lat, p.lon);
  let over = '';
  if (ring) { const [x, y] = P(HOME); over += `<circle cx="${x}" cy="${y}" r="${kmToUnits(ring.km, HOME.lat)}" class="tg-ring" style="stroke-width:${u * 0.5 * thick}"/>`; }
  if (circle) { const [x, y] = P(circle); over += `<circle cx="${x}" cy="${y}" r="${kmToUnits(circle.km, circle.lat)}" class="tg-cirkel" style="stroke-width:${u * 0.7 * thick}"/>`; }
  for (const l of lines) {
    const [ax, ay] = P(l.from);
    const [bx, by] = P(l.to);
    // Resan går i en båge, så som man ritar den på en affisch.
    const bend = Math.hypot(bx - ax, by - ay) * 0.14;
    over += `<path d="M${ax} ${ay} Q${(ax + bx) / 2} ${(ay + by) / 2 - bend} ${bx} ${by}" pathLength="1" class="tg-rutt${l.draw ? ' ritas' : ''}" style="stroke-width:${u * 0.6 * thick}"/>`;
  }
  for (const p of pins) {
    const [x, y] = P(p);
    over += p.target
      ? `<circle cx="${x}" cy="${y}" r="${u * 1.7}" class="tg-malet" style="stroke-width:${u * 0.6}"/>`
      : `<path class="tg-nal" d="M${x} ${y} l${-pin * 1.5} ${-pin * 3} a${pin * 1.7} ${pin * 1.7} 0 1 1 ${pin * 3} 0Z" fill="${p.color}" stroke="#fff" stroke-width="${pin * 0.35}"/>`;
  }
  const [hx, hy] = P(HOME);
  over += `<circle cx="${hx}" cy="${hy}" r="${u * 1.1 * thick}" class="tg-hem" style="stroke-width:${u * 0.4 * thick}"/>`;
  const taken = pins.filter((p) => !p.target).map(P).map(([x, y]) => ({ x0: x - pin * 1.7, x1: x + pin * 1.7, y0: y - pin * 6, y1: y }));
  if (cover) {
    const [right, low] = CORNERS[cover];
    const [x, y] = [right ? cx + w / 2 - w * CARD.wide : cx - w / 2, low ? cy + h / 2 - h * CARD.high : cy - h / 2];
    taken.push({ x0: x, x1: x + w * CARD.wide, y0: y, y1: y + h * CARD.high });
  }
  over += place(labels.map((l) => ({ ...l, xy: P(l) })), { u, safe, cx, cy, h, text, taken });
  const vb = [cx - w / 2, cy - h / 2, w, h].map((n) => n.toFixed(2)).join(' ');
  const land = standing(`karta:${vb.replace(/ /g, '_')}`, 'tg-land', () => `<svg viewBox="${vb}" aria-hidden="true"><g transform="scale(.1)"><path d="${LAND}" style="stroke-width:${u * 2.4}"/><path class="sjo" d="${LAKES}"/></g></svg>`);
  return `<div class="tg-karta" style="--k:${aspect}">${land}<svg class="tg-over" ${tap} viewBox="${vb}" aria-hidden="true">${over}</svg></div>`;
}

// Namnen på kartan. Ett namn står bredvid sin punkt om det ryms där, annars under eller över den, och flyttas undan
// för nålar (taken) och namn som redan står där.
function place(labels, { u, safe, cx, cy, h, text, taken = [] }) {
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const placed = [...taken];
  return labels.map((l) => {
    const [x, y] = l.xy;
    const size = u * text * (l.big ? 1.3 : 1);
    const len = String(l.text).length * size * 0.56; // textens bredd, hellre för lång än för kort
    const roomLeft = x - u * 2.6 - safe.x0;
    const roomRight = safe.x1 - (x + u * 2.6);
    // Hellre den sida som är fri från nålar, annars den som vetter mot mitten.
    const busy = (from, to) => taken.some((o) => o.x0 < to && from < o.x1 && o.y0 < y + size * 0.6 && y - size * 0.6 < o.y1);
    const [lb, rb] = [busy(x - u * 2.6 - len, x - u * 2.6), busy(x + u * 2.6, x + u * 2.6 + len)];
    let left = lb === rb ? x > cx : rb;
    if (left ? len > roomLeft && len <= roomRight : len > roomRight && len <= roomLeft) left = !left;
    const beside = left ? len <= roomLeft : len <= roomRight;
    let tx = x + (left ? -u * 2.6 : u * 2.6);
    let ty = y + (y < cy - h * 0.3 ? u * 5.5 : u * 1.8);
    let anchor = left ? 'end' : 'start';
    if (!beside) {
      anchor = 'middle';
      tx = clamp(x, safe.x0 + len / 2, safe.x1 - len / 2);
      const under = y + u * 3 + size * 0.8;
      ty = under + size * 0.3 <= safe.y1 ? under : y - u * 3.2;
    }
    ty = clamp(ty, safe.y0 + size * 0.8, safe.y1 - size * 0.3);
    const from = anchor === 'start' ? tx : anchor === 'end' ? tx - len : tx - len / 2;
    const area = (yy) => ({ x0: from, x1: from + len, y0: yy - size * 0.85, y1: yy + size * 0.3 });
    const hit = (b) => placed.find((o) => b.x0 < o.x1 && o.x0 < b.x1 && b.y0 < o.y1 && o.y0 < b.y1);
    for (let k = 0, o = hit(area(ty)); o && k < placed.length; k++, o = hit(area(ty))) {
      const down = o.y1 + size * 0.85 + u * 0.5;
      const up = o.y0 - size * 0.3 - u * 0.5;
      ty = down <= safe.y1 - size * 0.3 && (ty >= (o.y0 + o.y1) / 2 || up < safe.y0 + size * 0.8) ? down : up;
    }
    placed.push(area(ty));
    return `<text x="${tx}" y="${ty}" text-anchor="${anchor}" style="font-size:${size}px;stroke-width:${size * 0.22}px">${esc(l.text)}</text>`;
  }).join('');
}

// ---- flipptavlan ----

// Varje ruta visar några andra bokstäver innan den stannar på sin egen. De ligger över rutan som en ::before och är
// bestämda av namnet, så att tavlan ser likadan ut varje gång sidan ritas om. Rutan själv har hela tiden rätt bokstav.
const FLAPS = 'ABDEFGHIJKLNOPRSTUVÅÄÖ';
export function flaps(name) {
  let i = 0;
  return name.split(' ').map((word) => `<span class="tg-ord">${[...word].map((ch) => {
    const k = i++;
    const seed = ch.charCodeAt(0) * 31 + k * 7;
    const [a, b, c, e] = [0, 1, 2, 3].map((n) => FLAPS[(seed + n * 11) % FLAPS.length]);
    return `<i style="--i:${k};--fa:'${a}';--fb:'${b}';--fc:'${c}';--fe:'${e}'">${esc(ch)}</i>`;
  }).join('')}</span>`).join(' ');
}

// ---- stämplarna ----

export const stampMark = (ok, cls = '') => `<b class="tg-stampel ${ok ? 'giltig' : 'falsk'} ${cls}">${ok ? 'Giltig' : 'Tjuvåkare'}</b>`;

// Lagens ansikten, eller lagets märke när ingen har sagt vilka de är.
export const crowd = (s, id, max = 4) => faces(s, id, { max }) || `<span class="tg-marke" style="--c:${col(s, id)}">${initial(s, id)}</span>`;
