// Landskapet utanför tåget i Slutstation: hela storbilden under resan, och fönstret på mobilen.
//
// Bilden är 1600 × 900 och består av lager som glider förbi i olika fart: moln och berg långt bort
// långsamt, kullar och hus fortare, och stolparna vid spåret fortast. Varje lager är en egen ruta som
// flyttas i sidled, tre bildbredder lång, så att webbläsaren kan flytta en färdig bild i stället för
// att rita om den. Var i rörelsen ett lager är räknas ur den tid tåget har rullat, så att landskapet
// inte hoppar när sidan ritas om, står stilla när tåget står och fortsätter där det var.
//
// Himlen är den på resmålet just nu: dag, skymning eller natt. Den är en ledtråd, och tavlan säger samma sak i ord.
// Den rör sig under resan, så att det syns att tiden går. På natten lyser månen, och det är ljus i fönstren.
//
// Allt ritas ur fasta frön, så att samma landskap ser likadant ut varje gång.

export const TILE = 1600; // en bildbredd, i bildens egna mått
export const GLIDE_MS = 1500; // så länge bromsar tåget in, och så länge tar det att få upp farten

// Lagren: var i höjdled de ligger (av 900) och hur lång tid en bildbredd tar att passera, i ms.
const LAYERS = {
  moln: { y: 0, h: 420, t: 220_000 },
  fjarran: { y: 220, h: 440, t: 96_000 },
  mitten: { y: 380, h: 400, t: 30_000 },
  nara: { y: 560, h: 340, t: 10_000 },
  stolpar: { y: 280, h: 620, t: 3200 },
};
export const NEAR_MS = LAYERS.nara.t;

const n = (v) => Math.round(v * 10) / 10;
function rng(seed) {
  let s = seed >>> 0;
  return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 2 ** 32; };
}

// ---- himlen ----

// Lägena: gryning, morgon, middag, eftermiddag, kväll och skymning, och sedan början och slutet av en natt.
const SKY = [
  { top: '#27386B', bottom: '#F6AE8C', sun: '#FFD9A0', haze: '#F2B49A', dark: 0.2 },
  { top: '#4C9BE0', bottom: '#CFEBFB', sun: '#FFF3BF', haze: '#DCEFFB', dark: 0 },
  { top: '#2F8FE6', bottom: '#BCE2FA', sun: '#FFF8D6', haze: '#D2EAFA', dark: 0 },
  { top: '#3E8FDD', bottom: '#F6E4BC', sun: '#FFEBAE', haze: '#F1E4C6', dark: 0 },
  { top: '#D9773F', bottom: '#FFD49C', sun: '#FFC76B', haze: '#FFCB96', dark: 0.14 },
  { top: '#232A5C', bottom: '#EE8F70', sun: '#FFB37A', haze: '#C98383', dark: 0.34 },
  { top: '#101A4A', bottom: '#4A5AA6', sun: '#F7F3DC', haze: '#5A6BB4', dark: 0.5 },
  { top: '#0A1138', bottom: '#33428C', sun: '#F7F3DC', haze: '#46569E', dark: 0.56 },
];
// Hur långt himlen hinner under en resa. Utan klocka går den hela vägen från gryning till skymning.
const SPAN = { dag: [1, 3.3], skymning: [4, 5], natt: [6, 7] };
const share = (progress) => Math.min(1, Math.max(0, progress / 5));
const hex = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
const mix = (a, b, u) => `#${hex(a).map((v, i) => Math.round(v + (hex(b)[i] - v) * u).toString(16).padStart(2, '0')).join('')}`;
export function sky(progress, clock) {
  const [from, to] = SPAN[clock] ?? [0, 5];
  const p = from + (to - from) * share(progress);
  const i = Math.min(SKY.length - 2, Math.floor(p));
  const u = p - i;
  const a = SKY[i];
  const b = SKY[i + 1];
  return { top: mix(a.top, b.top, u), bottom: mix(a.bottom, b.bottom, u), sun: mix(a.sun, b.sun, u), haze: mix(a.haze, b.haze, u), dark: n(a.dark + (b.dark - a.dark) * u) };
}
// Solens plats i procent av bilden: upp i öster, högst mitt på resan och ner i väster. I skymningen är den på väg ner,
// och på natten är det månen som går över himlen.
export function sunAt(progress, clock) {
  const u = share(progress);
  if (clock === 'skymning') return [n(58 + 20 * u), n(36 + 20 * u)];
  if (clock === 'natt') return [n(16 + 68 * u), n(30 - 12 * Math.sin(Math.PI * u))];
  return [n(10 + 80 * u), n(56 - 44 * Math.sin(Math.PI * u))];
}

// ---- byggklossar ----

// En mjuk kulle över hela bildbredden. Första och sista punkten ligger lika högt, och kurvan böjer
// likadant i båda ändar, så att kullen går runt utan skarv.
function ridge(pts, bottom, fill) {
  const step = pts[1][0] - pts[0][0];
  let d = `M${pts[0][0]} ${n(pts[0][1])}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] ?? [pts[0][0] - step, pts.at(-2)[1]];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[i + 2] ?? [p2[0] + step, pts[1][1]];
    d += ` C${n(p1[0] + (p2[0] - p0[0]) / 6)} ${n(p1[1] + (p2[1] - p0[1]) / 6)} ${n(p2[0] - (p3[0] - p1[0]) / 6)} ${n(p2[1] - (p3[1] - p1[1]) / 6)} ${p2[0]} ${n(p2[1])}`;
  }
  return `<path d="${d} V${bottom} H0Z" fill="${fill}"/>`;
}
// Punkter för en kulle: count delar över bildbredden, runt höjden y med utslaget amp.
function hill(seed, count, y, amp) {
  const r = rng(seed);
  const pts = Array.from({ length: count }, (_, i) => [Math.round((i * TILE) / count), y + (r() * 2 - 1) * amp]);
  return [...pts, [TILE, pts[0][1]]];
}
const heightAt = (pts, x) => {
  const i = Math.min(pts.length - 2, Math.max(0, pts.findIndex((p) => p[0] > x) - 1));
  const [a, b] = [pts[i], pts[i + 1]];
  return a[1] + ((b[1] - a[1]) * (x - a[0])) / (b[0] - a[0]);
};
// Taggiga toppar med snö överst, för fjäll och alper.
function peaks(seed, count, y, amp, fill, shade, cap) {
  const r = rng(seed);
  const xs = Array.from({ length: count }, (_, i) => Math.round(((i + 0.5 + (r() - 0.5) * 0.5) * TILE) / count));
  const tops = xs.map((x) => [x, y - amp * (0.45 + r() * 0.55)]);
  let d = `M0 ${y}`;
  let snow = '';
  let dark = '';
  tops.forEach(([x, top], i) => {
    const half = TILE / count / 2;
    d += ` L${x - half} ${y + (i ? 0 : 0)} L${x} ${n(top)} L${x + half} ${y}`;
    const h = y - top;
    dark += `<path d="M${x} ${n(top)} L${x + half} ${y} H${n(x + half * 0.15)}Z" fill="${shade}"/>`;
    if (cap) snow += `<path d="M${x} ${n(top)} L${n(x + half * 0.3)} ${n(top + h * 0.3)} L${n(x + half * 0.1)} ${n(top + h * 0.24)} L${x} ${n(top + h * 0.34)} L${n(x - half * 0.14)} ${n(top + h * 0.24)} L${n(x - half * 0.3)} ${n(top + h * 0.3)}Z" fill="${cap}"/>`;
  });
  return `<path d="${d} L${TILE} ${y} V900 H0Z" fill="${fill}"/>${dark}${snow}`;
}

const spruce = (x, y, h, fill, snow = '') => {
  const w = h * 0.5;
  const tier = (top, bot, k) => `M${n(x)} ${n(y - h * top)}L${n(x + w * k)} ${n(y - h * bot)}H${n(x - w * k)}Z`;
  const caps = snow ? `<path d="${tier(1, 0.82, 0.16)} ${tier(0.78, 0.62, 0.2)} ${tier(0.52, 0.38, 0.24)}" fill="${snow}"/>` : '';
  return `<rect x="${n(x - h * 0.03)}" y="${n(y - h * 0.1)}" width="${n(h * 0.06)}" height="${n(h * 0.1)}" fill="#4A3526"/><path d="${tier(1, 0.62, 0.32)} ${tier(0.78, 0.32, 0.42)} ${tier(0.52, 0.06, 0.5)}" fill="${fill}"/>${caps}`;
};
const leafy = (x, y, h, fill, light) => `<rect x="${n(x - h * 0.04)}" y="${n(y - h * 0.45)}" width="${n(h * 0.08)}" height="${n(h * 0.45)}" fill="#5B4230"/><circle cx="${n(x)}" cy="${n(y - h * 0.68)}" r="${n(h * 0.32)}" fill="${fill}"/><circle cx="${n(x - h * 0.2)}" cy="${n(y - h * 0.52)}" r="${n(h * 0.22)}" fill="${fill}"/><circle cx="${n(x + h * 0.2)}" cy="${n(y - h * 0.5)}" r="${n(h * 0.24)}" fill="${fill}"/><circle cx="${n(x - h * 0.08)}" cy="${n(y - h * 0.76)}" r="${n(h * 0.16)}" fill="${light}"/>`;
const palm = (x, y, h, lean = 0.12) => {
  const tx = x + h * lean;
  const ty = y - h;
  const frond = (dx, dy) => `<path d="M${n(tx)} ${n(ty)} Q${n(tx + dx * 0.5)} ${n(ty + dy - h * 0.16)} ${n(tx + dx)} ${n(ty + dy)}" stroke="#3E7A45" stroke-width="${n(h * 0.07)}" fill="none" stroke-linecap="round"/>`;
  return `<path d="M${n(x)} ${n(y)} Q${n(x + h * lean * 0.2)} ${n(y - h * 0.5)} ${n(tx)} ${n(ty)}" stroke="#7A5A3A" stroke-width="${n(h * 0.07)}" fill="none" stroke-linecap="round"/>${frond(-h * 0.42, h * 0.1)}${frond(-h * 0.3, -h * 0.1)}${frond(h * 0.04, -h * 0.2)}${frond(h * 0.34, -h * 0.06)}${frond(h * 0.44, h * 0.14)}`;
};
const acacia = (x, y, h, fill) => `<path d="M${n(x)} ${n(y)} V${n(y - h * 0.55)} M${n(x)} ${n(y - h * 0.5)} L${n(x - h * 0.3)} ${n(y - h * 0.8)} M${n(x)} ${n(y - h * 0.55)} L${n(x + h * 0.32)} ${n(y - h * 0.82)}" stroke="#5B4630" stroke-width="${n(h * 0.06)}" fill="none" stroke-linecap="round"/><ellipse cx="${n(x)}" cy="${n(y - h * 0.9)}" rx="${n(h * 0.62)}" ry="${n(h * 0.14)}" fill="${fill}"/><ellipse cx="${n(x - h * 0.2)}" cy="${n(y - h * 0.98)}" rx="${n(h * 0.3)}" ry="${n(h * 0.08)}" fill="${fill}"/>`;
const house = (x, y, w, wall, roof, lit) => `<rect x="${n(x)}" y="${n(y - w * 0.55)}" width="${n(w)}" height="${n(w * 0.55)}" fill="${wall}"/><path d="M${n(x - w * 0.08)} ${n(y - w * 0.55)} L${n(x + w / 2)} ${n(y - w * 0.95)} L${n(x + w * 1.08)} ${n(y - w * 0.55)}Z" fill="${roof}"/><rect x="${n(x + w * 0.16)}" y="${n(y - w * 0.42)}" width="${n(w * 0.2)}" height="${n(w * 0.2)}" fill="${lit}"/><rect x="${n(x + w * 0.6)}" y="${n(y - w * 0.36)}" width="${n(w * 0.2)}" height="${n(w * 0.36)}" fill="#F4EFE6"/>`;
const boat = (x, y, s) => `<path d="M${n(x - s)} ${n(y)} h${n(s * 2)} l${n(-s * 0.35)} ${n(s * 0.35)} h${n(-s * 1.3)}Z" fill="#F4EFE6"/><path d="M${n(x)} ${n(y - s * 0.1)} V${n(y - s * 2)} L${n(x + s * 0.9)} ${n(y - s * 0.1)}Z" fill="#FFFFFF"/><path d="M${n(x - s * 0.12)} ${n(y - s * 0.1)} V${n(y - s * 1.6)} L${n(x - s * 0.8)} ${n(y - s * 0.1)}Z" fill="#E4572E"/>`;
const rock = (x, y, s, fill) => `<path d="M${n(x - s)} ${n(y)} L${n(x - s * 0.6)} ${n(y - s * 0.7)} L${n(x + s * 0.1)} ${n(y - s)} L${n(x + s * 0.8)} ${n(y - s * 0.5)} L${n(x + s)} ${n(y)}Z" fill="${fill}"/>`;
const cloud = (x, y, s, o) => `<g opacity="${o}"><ellipse cx="${n(x)}" cy="${n(y)}" rx="${n(s)}" ry="${n(s * 0.3)}" fill="#FFFFFF"/><ellipse cx="${n(x - s * 0.35)}" cy="${n(y - s * 0.18)}" rx="${n(s * 0.42)}" ry="${n(s * 0.28)}" fill="#FFFFFF"/><ellipse cx="${n(x + s * 0.2)}" cy="${n(y - s * 0.26)}" rx="${n(s * 0.5)}" ry="${n(s * 0.34)}" fill="#FFFFFF"/></g>`;
// Ett hus i staden: en kropp med fönster i rader, och ibland något på taket.
function tower(x, w, h, base, fill, win, r) {
  const top = base - h;
  let s = `<rect x="${n(x)}" y="${n(top)}" width="${n(w)}" height="${n(h)}" fill="${fill}"/>`;
  const kind = r();
  if (kind < 0.25) s += `<rect x="${n(x + w * 0.44)}" y="${n(top - h * 0.16)}" width="${n(w * 0.12)}" height="${n(h * 0.16)}" fill="${fill}"/>`;
  else if (kind < 0.45) s += `<path d="M${n(x)} ${n(top)} L${n(x + w / 2)} ${n(top - w * 0.5)} L${n(x + w)} ${n(top)}Z" fill="${fill}"/>`;
  else if (kind < 0.6) s += `<rect x="${n(x + w * 0.2)}" y="${n(top - 14)}" width="${n(w * 0.6)}" height="14" fill="${fill}"/>`;
  if (!win) return s;
  const cols = Math.max(2, Math.floor(w / 26));
  const rows = Math.max(2, Math.floor(h / 34));
  const gx = w / (cols + 0.5);
  const gy = h / (rows + 0.5);
  for (let cy = 0; cy < rows; cy++) for (let cx = 0; cx < cols; cx++) if (r() < 0.72) s += `<rect x="${n(x + gx * (cx + 0.45))}" y="${n(top + gy * (cy + 0.4))}" width="${n(gx * 0.5)}" height="${n(gy * 0.5)}" fill="${win}"/>`;
  return s;
}
// Djuren på savannen och i fjällen, som mörka figurer en bit bort.
const giraffe = (x, y, s, fill) => `<g fill="${fill}"><ellipse cx="${n(x)}" cy="${n(y - s * 1.1)}" rx="${n(s * 0.55)}" ry="${n(s * 0.28)}"/><path d="M${n(x + s * 0.3)} ${n(y - s * 1.2)} L${n(x + s * 0.75)} ${n(y - s * 2.5)} l${n(s * 0.34)} ${n(s * 0.1)} l${n(-s * 0.06)} ${n(s * 0.14)} l${n(-s * 0.22)} ${n(-s * 0.02)} L${n(x + s * 0.55)} ${n(y - s * 1.02)}Z"/><rect x="${n(x - s * 0.44)}" y="${n(y - s)}" width="${n(s * 0.1)}" height="${n(s)}"/><rect x="${n(x - s * 0.2)}" y="${n(y - s)}" width="${n(s * 0.1)}" height="${n(s)}"/><rect x="${n(x + s * 0.2)}" y="${n(y - s)}" width="${n(s * 0.1)}" height="${n(s)}"/><rect x="${n(x + s * 0.4)}" y="${n(y - s)}" width="${n(s * 0.1)}" height="${n(s)}"/></g>`;
const elephant = (x, y, s, fill) => `<g fill="${fill}"><ellipse cx="${n(x)}" cy="${n(y - s * 0.9)}" rx="${n(s * 0.8)}" ry="${n(s * 0.52)}"/><circle cx="${n(x + s * 0.8)}" cy="${n(y - s * 1.02)}" r="${n(s * 0.38)}"/><path d="M${n(x + s * 1.08)} ${n(y - s * 0.9)} q${n(s * 0.3)} ${n(s * 0.4)} ${n(s * 0.06)} ${n(s * 0.84)} l${n(-s * 0.12)} ${n(-s * 0.02)} q${n(s * 0.12)} ${n(-s * 0.4)} ${n(-s * 0.16)} ${n(-s * 0.66)}Z"/><rect x="${n(x - s * 0.6)}" y="${n(y - s * 0.6)}" width="${n(s * 0.26)}" height="${n(s * 0.6)}"/><rect x="${n(x - s * 0.1)}" y="${n(y - s * 0.6)}" width="${n(s * 0.26)}" height="${n(s * 0.6)}"/><rect x="${n(x + s * 0.36)}" y="${n(y - s * 0.6)}" width="${n(s * 0.26)}" height="${n(s * 0.6)}"/></g>`;
const reindeer = (x, y, s, fill) => `<g fill="${fill}" stroke="${fill}"><ellipse cx="${n(x)}" cy="${n(y - s * 0.9)}" rx="${n(s * 0.6)}" ry="${n(s * 0.28)}" stroke="none"/><path d="M${n(x + s * 0.4)} ${n(y - s)} L${n(x + s * 0.72)} ${n(y - s * 1.5)} l${n(s * 0.3)} ${n(s * 0.08)} l${n(-s * 0.04)} ${n(s * 0.14)} l${n(-s * 0.2)} ${n(0)} L${n(x + s * 0.56)} ${n(y - s * 0.8)}Z" stroke="none"/><path d="M${n(x + s * 0.78)} ${n(y - s * 1.5)} l${n(-s * 0.1)} ${n(-s * 0.5)} M${n(x + s * 0.74)} ${n(y - s * 1.74)} l${n(-s * 0.22)} ${n(-s * 0.1)} M${n(x + s * 0.72)} ${n(y - s * 1.88)} l${n(s * 0.2)} ${n(-s * 0.14)} M${n(x + s * 0.86)} ${n(y - s * 1.5)} l${n(s * 0.16)} ${n(-s * 0.44)}" stroke-width="${n(s * 0.06)}" fill="none" stroke-linecap="round"/><rect x="${n(x - s * 0.48)}" y="${n(y - s * 0.8)}" width="${n(s * 0.09)}" height="${n(s * 0.8)}" stroke="none"/><rect x="${n(x - s * 0.24)}" y="${n(y - s * 0.8)}" width="${n(s * 0.09)}" height="${n(s * 0.8)}" stroke="none"/><rect x="${n(x + s * 0.2)}" y="${n(y - s * 0.8)}" width="${n(s * 0.09)}" height="${n(s * 0.8)}" stroke="none"/><rect x="${n(x + s * 0.42)}" y="${n(y - s * 0.8)}" width="${n(s * 0.09)}" height="${n(s * 0.8)}" stroke="none"/></g>`;

// Sprider saker över bildbredden: count stycken, med lite slump i avståndet.
const spread = (r, count, pad = 0) => Array.from({ length: count }, (_, i) => pad + ((i + 0.15 + r() * 0.7) * (TILE - 2 * pad)) / count);

// ---- landskapen ----
// Varje landskap ger tre lager: fjarran, mitten och nara. lit är fönsternas färg (tänt i skymningen).

const ART = {
  skog(lit) {
    const back = hill(11, 8, 430, 46);
    const front = hill(12, 10, 480, 34);
    const mid = hill(13, 8, 560, 28);
    const r = rng(14);
    const trees = spread(r, 46).map((x) => spruce(x, heightAt(mid, x) + 6, 56 + r() * 44, r() < 0.5 ? '#2C6548' : '#255A40')).join('');
    const near = hill(15, 6, 690, 18);
    const r2 = rng(16);
    const big = spread(r2, 9, 40).map((x) => (r2() < 0.75 ? spruce(x, heightAt(near, x) + 14, 150 + r2() * 110, r2() < 0.5 ? '#1F4D3A' : '#1A4432') : leafy(x, heightAt(near, x) + 10, 130 + r2() * 40, '#3F8A4F', '#56A463'))).join('');
    return {
      fjarran: `${ridge(back, 900, '#9DBBD0')}${ridge(front, 900, '#7BA39E')}`,
      mitten: `${ridge(mid, 900, '#3F7A56')}${trees}<ellipse cx="980" cy="668" rx="300" ry="30" fill="#8FC4E6"/><ellipse cx="940" cy="662" rx="150" ry="9" fill="#C4E3F6"/>${house(360, 640, 78, '#9B2D20', '#3A2A26', lit)}<rect x="356" y="597" width="6" height="43" fill="#F4EFE6"/><rect x="434" y="597" width="6" height="43" fill="#F4EFE6"/>${house(1380, 646, 56, '#9B2D20', '#3A2A26', lit)}`,
      nara: `${ridge(near, 900, '#5C9A57')}${big}`,
    };
  },
  sno(lit) {
    const mid = hill(23, 8, 560, 30);
    const r = rng(24);
    const trees = spread(r, 26).map((x) => spruce(x, heightAt(mid, x) + 6, 60 + r() * 50, '#2F5D4A', '#F4F8FB')).join('');
    const near = hill(25, 6, 690, 22);
    const r2 = rng(26);
    const big = spread(r2, 6, 60).map((x) => spruce(x, heightAt(near, x) + 14, 160 + r2() * 100, '#274F3F', '#FFFFFF')).join('');
    return {
      fjarran: `${peaks(21, 7, 560, 250, '#C9D9EA', '#AFC4DD', '#FFFFFF')}${ridge(hill(22, 9, 500, 26), 900, '#E4EEF7')}`,
      mitten: `${ridge(mid, 900, '#F4F8FB')}${ridge(hill(27, 7, 640, 16), 900, '#E3EDF6')}${trees}${reindeer(520, 660, 34, '#4A3B32')}${reindeer(610, 668, 30, '#55443A')}${reindeer(1240, 656, 32, '#4A3B32')}${house(1010, 642, 60, '#7A3B2E', '#F4F8FB', lit)}`,
      nara: `${ridge(near, 900, '#FFFFFF')}${ridge(hill(28, 5, 760, 14), 900, '#E6EFF8')}${big}`,
    };
  },
  berg(lit) {
    const mid = hill(33, 7, 570, 40);
    const r = rng(34);
    const trees = spread(r, 34).map((x) => spruce(x, heightAt(mid, x) + 6, 50 + r() * 50, r() < 0.5 ? '#2E5E46' : '#27523D')).join('');
    const near = hill(35, 6, 695, 20);
    const r2 = rng(36);
    const stones = spread(r2, 7, 40).map((x) => rock(x, heightAt(near, x) + 16, 24 + r2() * 30, r2() < 0.5 ? '#8C8F96' : '#A3A6AD')).join('');
    const flowers = spread(rng(37), 40).map((x, i) => `<circle cx="${n(x)}" cy="${n(heightAt(near, x) + 36 + (i % 5) * 16)}" r="4" fill="${['#FFE27A', '#FFFFFF', '#F28FB0'][i % 3]}"/>`).join('');
    return {
      fjarran: `${peaks(31, 6, 580, 300, '#8697B8', '#6F82A6', '#FFFFFF')}${peaks(32, 9, 580, 150, '#9FB0CB', '#8D9FBE', '')}`,
      mitten: `${ridge(mid, 900, '#5C8F5A')}${trees}${house(700, 636, 84, '#7A4E2D', '#4A3526', lit)}${house(1220, 630, 60, '#8A5A36', '#4A3526', lit)}`,
      nara: `${ridge(near, 900, '#6FA85D')}${flowers}${stones}${spruce(180, 720, 210, '#1F4D3A')}${spruce(1120, 716, 180, '#22523D')}`,
    };
  },
  oken() {
    const mid = hill(43, 6, 580, 34);
    const near = hill(45, 5, 700, 22);
    const r = rng(46);
    const bushes = spread(r, 9, 30).map((x) => `<path d="M${n(x - 18)} ${n(heightAt(near, x) + 20)} q6 -26 18 -30 q12 4 18 30Z" fill="#A8873F"/>`).join('');
    return {
      fjarran: `<path d="M0 520 H150 L190 440 H430 L470 520 H820 L850 468 H1090 L1130 520 H1600 V900 H0Z" fill="#E3B48A"/><path d="M430 440 L470 520 H420Z M1090 468 L1130 520 H1080Z" fill="#CF9C73"/>${ridge(hill(42, 6, 520, 22), 900, '#EFCFA0')}`,
      mitten: `${ridge(mid, 900, '#E7A95A')}<path d="M260 ${n(heightAt(mid, 260))} Q420 ${n(heightAt(mid, 420) - 10)} 560 ${n(heightAt(mid, 560) + 40)} Q420 ${n(heightAt(mid, 420) + 40)} 260 ${n(heightAt(mid, 260) + 70)}Z" fill="#D08F45" opacity=".7"/><ellipse cx="1090" cy="668" rx="120" ry="14" fill="#6FC3D6"/>${palm(1000, 664, 120)}${palm(1060, 660, 150, -0.1)}${palm(1150, 664, 130, 0.18)}${palm(1210, 668, 96, -0.06)}`,
      nara: `${ridge(near, 900, '#E9B768')}${ridge(hill(47, 5, 770, 16), 900, '#DDA557')}${bushes}${rock(640, 742, 40, '#B98A52')}${rock(1330, 736, 30, '#C59A61')}`,
    };
  },
  savann() {
    const mid = hill(53, 6, 590, 18);
    const near = hill(55, 5, 705, 14);
    const r = rng(56);
    const tufts = spread(r, 60).map((x, i) => { const y = heightAt(near, x) + 6 + (i % 6) * 22; return `<path d="M${n(x - 10)} ${n(y + 22)} L${n(x - 14)} ${n(y)} M${n(x)} ${n(y + 22)} V${n(y - 8)} M${n(x + 10)} ${n(y + 22)} L${n(x + 16)} ${n(y + 2)}" stroke="#B58A35" stroke-width="4" stroke-linecap="round"/>`; }).join('');
    return {
      fjarran: `${ridge(hill(51, 7, 470, 30), 900, '#C9BE96')}${ridge(hill(52, 8, 515, 14), 900, '#D3BD7A')}`,
      mitten: `${ridge(mid, 900, '#D9B45A')}${acacia(230, 612, 150, '#5E6B2F')}${acacia(760, 606, 190, '#566329')}${acacia(1330, 614, 140, '#5E6B2F')}${giraffe(520, 640, 42, '#5A4630')}${giraffe(600, 646, 34, '#63503A')}${elephant(1050, 652, 46, '#5F564E')}${elephant(1160, 656, 32, '#6A6158')}`,
      nara: `${ridge(near, 900, '#C99F45')}${tufts}${acacia(1480, 730, 230, '#4C5824')}`,
    };
  },
  hav(lit) {
    const coast = hill(63, 7, 600, 26);
    const r = rng(64);
    const pines = spread(r, 12, 40).map((x) => leafy(x, heightAt(coast, x) + 10, 70 + r() * 40, '#3E7A52', '#55936A')).join('');
    const near = hill(65, 5, 712, 12);
    const wall = Array.from({ length: 20 }, (_, i) => `<rect x="${i * 80 + 6}" y="${n(heightAt(near, i * 80 + 40) + 4)}" width="68" height="26" rx="6" fill="${i % 2 ? '#C9C2B6' : '#B9B1A3'}"/>`).join('');
    return {
      fjarran: `<rect x="0" y="500" width="1600" height="400" fill="#3F86C6"/><rect x="0" y="500" width="1600" height="26" fill="#7DB6E4"/>${ridge(hill(61, 8, 508, 0.1), 900, '#3F86C6')}<path d="M180 502 Q300 440 430 502Z M980 502 Q1060 462 1150 502Z" fill="#6C977A"/>${boat(640, 548, 22)}${boat(1320, 570, 30)}${boat(300, 590, 18)}${[120, 520, 900, 1240, 1480].map((x, i) => `<path d="M${x} ${n(540 + (i % 3) * 30)} q14 -8 28 0 t28 0" stroke="#BFE0F5" stroke-width="4" fill="none"/>`).join('')}`,
      mitten: `${ridge(coast, 900, '#7BA36B')}${pines}<path d="M1120 ${n(heightAt(coast, 1135) + 6)} l8 -150 h36 l8 150Z" fill="#F4EFE6"/><rect x="1130" y="${n(heightAt(coast, 1135) - 110)}" width="33" height="26" fill="#E4572E"/><rect x="1127" y="${n(heightAt(coast, 1135) - 56)}" width="38" height="26" fill="#E4572E"/><rect x="1124" y="${n(heightAt(coast, 1135) - 176)}" width="44" height="30" rx="4" fill="#33415C"/><rect x="1132" y="${n(heightAt(coast, 1135) - 170)}" width="28" height="18" fill="${lit}"/>${house(420, 628, 70, '#F4EFE6', '#C2553A', lit)}${house(500, 634, 56, '#F2E3C6', '#B44A32', lit)}${rock(820, 650, 36, '#9A9A93')}${rock(880, 656, 24, '#ADADA6')}`,
      nara: `${ridge(near, 900, '#C9B98A')}${wall}${leafy(240, 726, 170, '#3A7A4E', '#4F9363')}${leafy(1280, 722, 150, '#3E8052', '#55986A')}`,
    };
  },
  stad(lit) {
    const r = rng(71);
    let far = '';
    for (let x = 0; x < TILE - 40;) { const w = 50 + r() * 70; far += tower(x, w, 60 + r() * 190, 560, r() < 0.5 ? '#8FA0C2' : '#9BAACB', '', r); x += w + r() * 14; }
    const r2 = rng(72);
    let mid = '';
    for (let x = 10; x < TILE - 90;) { const w = 80 + r2() * 90; mid += tower(x, w, 90 + r2() * 190, 690, ['#4E5E82', '#5A6B90', '#46557A'][Math.floor(r2() * 3)], lit, r2); x += w + 10 + r2() * 50; }
    const r3 = rng(73);
    const trees = spread(r3, 10, 40).map((x) => leafy(x, 742, 90 + r3() * 40, '#3F6B4F', '#55876A')).join('');
    const lamps = Array.from({ length: 8 }, (_, i) => `<rect x="${i * 200 + 96}" y="640" width="6" height="110" fill="#2B3550"/><circle cx="${i * 200 + 99}" cy="636" r="10" fill="${lit}"/>`).join('');
    return {
      fjarran: `${far}<rect x="0" y="558" width="1600" height="342" fill="#8FA0C2"/>`,
      mitten: `<rect x="0" y="640" width="1600" height="260" fill="#3D4B6B"/>${mid}`,
      nara: `<rect x="0" y="740" width="1600" height="160" fill="#2F3A55"/>${lamps}${trees}`,
    };
  },
};
export const LANDS = Object.keys(ART);

function clouds() {
  const r = rng(91);
  return spread(r, 6, 80).map((x) => cloud(x, 130 + r() * 200, 80 + r() * 80, n(0.5 + r() * 0.35))).join('');
}
// Stolparna vid spåret, med ledningar som hänger mellan dem.
function poles() {
  const xs = [400, 1200];
  const wire = (y, sag) => `<path d="M${xs[0] - 800} ${y} ${xs.map((x) => `Q${x - 400} ${y + sag} ${x} ${y}`).join(' ')} Q${xs.at(-1) + 400} ${y + sag} ${xs.at(-1) + 800} ${y}" stroke="#2A221C" stroke-width="2.5" fill="none"/>`;
  return `${wire(350, 70)}${wire(386, 70)}${xs.map((x) => `<rect x="${x - 6}" y="322" width="12" height="578" fill="#3A2E25"/><rect x="${x - 44}" y="340" width="88" height="8" fill="#3A2E25"/><rect x="${x - 34}" y="376" width="68" height="8" fill="#3A2E25"/>`).join('')}`;
}

// ---- rörelsen ----

// Hur ett lager ska röra sig. rolled är tiden tåget har rullat. glide är en inbromsning eller en start:
// { kind: 'brake' | 'start', from: tiden tåget hade rullat när det hände, tau: tiden sedan dess }.
// Under en inbromsning hinner lagret halva sträckan det annars hade gått, och står sedan stilla. En start
// tar igen den halvan, så att lagret efteråt ligger där det hade legat om tåget aldrig stått.
export function motion(period, rolled, moving, glide) {
  const tile = 100 / 3;
  const at = (r) => -tile * ((((r % period) + period) % period) / period);
  const roll = `--t:${period}ms;--p:${-Math.round(((rolled % period) + period) % period)}ms`;
  if (!glide || (glide.kind === 'start' && glide.tau >= GLIDE_MS)) return { cls: moving ? '' : ' still', style: roll, x: at(rolled) };
  const half = (tile * GLIDE_MS) / 2 / period;
  const u = Math.min(1, Math.max(0, glide.tau / GLIDE_MS));
  if (glide.kind === 'brake') {
    const x0 = at(glide.from);
    return { cls: ' brake', style: `--x0:${x0.toFixed(4)}%;--x1:${(x0 - half).toFixed(4)}%;--pg:${-Math.round(Math.max(0, glide.tau))}ms`, x: x0 - half * (2 * u - u * u) };
  }
  const x0 = at(glide.from) - half;
  return { cls: ' start', style: `${roll};--x0:${x0.toFixed(4)}%;--x1:${(x0 - half).toFixed(4)}%;--pg:${-Math.round(Math.max(0, glide.tau))}ms`, x: x0 - half * u * u };
}

const cache = new Map();
function art(land, lit) {
  const key = `${land}:${lit}`;
  if (!cache.has(key)) cache.set(key, { ...ART[land](lit), moln: clouds(), stolpar: poles() });
  return cache.get(key);
}

// Hela bilden. land: landskapet. progress: var på resan tåget är, 0 till 5. rolled: tiden tåget har
// rullat, i ms. moving: om tåget rullar. glide: en inbromsning eller start (se motion). sun: solens
// väg under stationen, { from, to, ms, done }, eller inget för en sol som står still. clock: dag, skymning eller
// natt, efter klockan på resmålet. extra: det som ska ligga i bilden ovanpå landskapet (stationsskylt, tunnel).
export function scene({ land = 'skog', progress = 0, rolled = 0, moving = true, glide = null, sun = null, clock = null, extra = '', id = 'tg' } = {}) {
  const key = Object.hasOwn(ART, land) ? land : 'skog';
  const c = sky(progress, clock);
  const night = clock === 'natt';
  const lit = night ? '#FFF1A8' : clock === 'skymning' || c.dark >= 0.12 ? '#FFD86B' : '#CFE0F0';
  const a = art(key, lit);
  const layer = (name) => {
    const { y, h, t } = LAYERS[name];
    const m = motion(t, rolled, moving, glide);
    const ref = `${id}-${name}`;
    return `<div class="tg-lay${m.cls}" style="top:${n(y / 9)}%;height:${n(h / 9)}%;${m.style}"><svg viewBox="0 ${y} ${TILE * 3} ${h}" preserveAspectRatio="none"><g id="${ref}">${a[name]}</g><use href="#${ref}" x="${TILE}"/><use href="#${ref}" x="${TILE * 2}"/></svg></div>`;
  };
  const [sx, sy] = sunAt(sun ? sun.from : progress, clock);
  const [tx, ty] = sunAt(sun ? sun.to : progress, clock);
  const sunStyle = sun ? `--sx0:${sx};--sy0:${sy};--sx1:${tx};--sy1:${ty};--sd:${sun.ms}ms;--sp:${-Math.round(sun.done)}ms` : `--sx0:${sx};--sy0:${sy};--sx1:${sx};--sy1:${sy};--sd:1s;--sp:0ms`;
  const stars = c.dark >= 0.25 ? `<svg class="tg-stars" viewBox="0 0 1600 400" preserveAspectRatio="none">${Array.from({ length: 40 }, (_, i) => `<circle cx="${(i * 397) % 1600}" cy="${(i * 151) % 330 + 10}" r="${i % 3 ? 2.2 : 3.4}" fill="#FFFFFF" opacity="${n((c.dark - 0.2) * 4)}"/>`).join('')}</svg>` : '';
  const flakes = key === 'sno' ? `<svg class="tg-snow" viewBox="0 0 1600 900" preserveAspectRatio="none">${Array.from({ length: 50 }, (_, k) => { const secs = 7 + (k % 6); return `<circle cx="${(k * 211) % 1700}" cy="-20" r="${k % 3 ? 5 : 8}" fill="#FFFFFF" class="tg-flake2" style="--t:${secs}s;--p:${-(((rolled + k * 997) % (secs * 1000)) + secs * 1000) % (secs * 1000)}ms"/>`; }).join('')}</svg>` : '';
  return `<div class="tg-scene${moving && !glide ? ' moving' : ''}${night ? ' natt' : ''}" data-clip aria-hidden="true"><div class="tg-world" style="background:linear-gradient(${c.top},${c.bottom} 60%)">${stars}
    <div class="tg-sun${moving ? '' : ' still'}" style="${sunStyle};--c:${c.sun}"></div>${layer('moln')}${layer('fjarran')}<div class="tg-haze" style="--c:${c.haze}"></div>${layer('mitten')}${layer('nara')}${layer('stolpar')}${flakes}
    <div class="tg-dusk" style="opacity:${c.dark}"></div>${extra}</div></div>`;
}
