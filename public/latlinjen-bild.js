// Bilderna i Låtlinjen. Varje årtionde från 50-talet till i dag har sin egen stil: skivomslagen i lagens linjer, och
// världen som rummet hamnar i när låtens år visar sig. Däremellan är det neonnatt med ett dansgolv. Varje teckning blir
// en bild med egen adress, som sparas, så att surfplattan inte ritar om något som redan står på skärmen.

const r1 = (n) => Math.round(n * 10) / 10;
const seeded = (seed) => { let x = seed * 7919 + 17; return () => (x = (x * 16807) % 2147483647) / 2147483647; };
const each = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join('');
const polar = (x, y, r, deg) => [r1(x + r * Math.cos((deg * Math.PI) / 180)), r1(y + r * Math.sin((deg * Math.PI) / 180))];
const urls = new Map();
// Bildens adress. I ett test utan webbläsare räcker det att adressen finns.
function url(key, w, h, draw, px = 8) {
  if (!urls.has(key)) {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w * px}" height="${h * px}">${draw()}</svg>`;
    urls.set(key, typeof Blob === 'undefined' || typeof URL.createObjectURL !== 'function' ? 'data:,' : URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' })));
  }
  return urls.get(key);
}

// Årtiondet som ett år hör till, som det står i filnamnen och stilmallen: 50, 60 … 90, 00, 10, 20.
export const DECADES = ['50', '60', '70', '80', '90', '00', '10', '20'];
export function decadeOf(year) {
  const d = String(Math.floor(Math.max(1950, Math.min(2029, year)) / 10) * 10).slice(2);
  return d;
}
export const decadeName = (year) => (year < 2000 || year >= 2020 ? `${decadeOf(year)}-talet` : `${Math.floor(year / 10) * 10}-talet`);

// ---------------- skivomslagen ----------------
// Tre färgställningar för varje årtionde, så att två skivor från samma tid inte ser likadana ut.
const PAL = {
  50: [['#8FE0D0', '#E4322B', '#FFF3D6', '#1B3A4B'], ['#FFC6CF', '#12A39A', '#FFF6E4', '#3A1B2E'], ['#FFD75E', '#D6303A', '#FFF8E1', '#22323D']],
  60: [['#FF7A1A', '#FF3E8A', '#FFF1D0', '#7A1FA2'], ['#F23D7F', '#FFB400', '#FFF4DC', '#5A189A'], ['#FFC21A', '#F2542D', '#FFF7E0', '#C2185B']],
  70: [['#5A2A16', '#E8641B', '#F6B01E', '#FFE9BE'], ['#4A2C12', '#C8501E', '#E9A41B', '#FDEBC8'], ['#20413A', '#D9691E', '#F2B632', '#FFF0CF']],
  80: [['#1A0B45', '#FF2E93', '#2DE2FF', '#FFD23F'], ['#240046', '#FF6B35', '#4DE8FF', '#F7F052'], ['#0B1E5B', '#F72585', '#72F2EB', '#FFE66D']],
  90: [['#F7F4EA', '#0FA3A3', '#7B2CBF', '#FFD400'], ['#FFE14D', '#7B2CBF', '#00B3A6', '#FF4F79'], ['#8E44EC', '#FFE14D', '#12D6B8', '#FF5D8F']],
  '00': [['#CFE8FF', '#5AA9FF', '#0B2A6B', '#FFFFFF'], ['#E3E9F2', '#8BB4D9', '#152A55', '#FFFFFF'], ['#D8FFF4', '#41C9C2', '#083B5C', '#FFFFFF']],
  10: [['#FF7F6A', '#1FB6A8', '#264653', '#FFE7D1'], ['#2EC4B6', '#FF9F1C', '#1D3557', '#FFF3E0'], ['#F76C8A', '#4D7CFE', '#2B2D5B', '#FFE9EF']],
  20: [['#C9A7FF', '#C6F432', '#17112E', '#FFFFFF'], ['#C6F432', '#FF6BD6', '#1B1238', '#FFFFFF'], ['#FF9BE0', '#5CF2C8', '#1D1036', '#FFFFFF']],
};
// En stjärna med strålar och en kula på varje spets, som på en skylt från 50-talet.
const atom = (x, y, r, c, w = 2) => `<g stroke="${c}" stroke-width="${w}" stroke-linecap="round" fill="${c}">${each(6, (i) => `<path d="M${polar(x, y, r, i * 30)}L${polar(x, y, r, i * 30 + 180)}"/>`)}${each(12, (i) => { const [a, b] = polar(x, y, r, i * 30); return `<circle cx="${a}" cy="${b}" r="${r1(w * 0.95)}" stroke="none"/>`; })}</g>`;
const daisy = (x, y, r, petal, mid, n = 9, line = '') => `<g fill="${petal}"${line ? ` stroke="${line}" stroke-width="${r1(r * 0.05)}"` : ''}>${each(n, (i) => `<ellipse cx="${x}" cy="${r1(y - r * 0.62)}" rx="${r1(r * 0.27)}" ry="${r1(r * 0.42)}" transform="rotate(${r1((i * 360) / n)} ${x} ${y})"/>`)}</g><circle cx="${x}" cy="${y}" r="${r1(r * 0.36)}" fill="${mid}"/>`;
const shape = (points, c, o = 1) => `<path d="M${points}Z" fill="${c}"${o < 1 ? ` opacity="${o}"` : ''}/>`;
const COVER = {
  50([a, b, c, d]) {
    return `<rect width="100" height="100" fill="${a}"/><path d="M-6,30C10,8 34,14 30,30C28,40 12,38 4,50Z" fill="${c}" opacity=".75"/>${atom(76, 24, 15, d, 1.7)}${atom(24, 22, 9, b, 1.5)}${each(20, (i) => `<rect x="${(i % 10) * 10}" y="${80 + Math.floor(i / 10) * 10}" width="10" height="10" fill="${(i + Math.floor(i / 10)) % 2 ? c : b}"/>`)}
      <path d="M8,43H84L96,57L84,71H8Q3,57 8,43Z" fill="${b}"/><path d="M11,46H82L91.5,57L82,68H11Q7,57 11,46Z" fill="${c}"/>`;
  },
  60([a, b, c, d]) {
    return `<rect width="100" height="100" fill="${a}"/>${daisy(10, 10, 25, b, c)}${daisy(91, 91, 27, d, c)}${daisy(93, 9, 18, c, b)}${daisy(7, 93, 19, c, d)}<g fill="${c}" stroke="${a}" stroke-width="2.6">${each(12, (i) => `<path d="M50,50C38,34 36,8 50,3C64,8 62,34 50,50Z" transform="rotate(${i * 30} 50 50)"/>`)}</g><ellipse cx="50" cy="50" rx="43" ry="19.5" fill="${d}" stroke="${a}" stroke-width="2.6"/>`;
  },
  70([a, b, c, d]) {
    const arc = (r, col) => `<path d="M${50 - r},104V54A${r},${r} 0 0,1 ${50 + r},54V104Z" fill="${col}"/>`;
    return `<rect width="100" height="100" fill="${d}"/>${arc(47, a)}${arc(38, b)}${arc(29, c)}${arc(20, d)}${arc(11, b)}<rect y="52" width="100" height="30" fill="${a}"/><path d="M0,52H100M0,82H100" stroke="${c}" stroke-width="2.4"/>`;
  },
  80([a, b, c, d]) {
    return `<defs><linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${d}"/><stop offset="1" stop-color="${b}"/></linearGradient><linearGradient id="h" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}" stop-opacity=".75"/></linearGradient></defs><rect width="100" height="100" fill="${a}"/><rect width="100" height="66" fill="url(#h)" opacity=".75"/><circle cx="50" cy="38" r="31" fill="url(#s)"/>${[44, 50, 56].map((y, i) => `<rect x="14" y="${y}" width="72" height="${1.6 + i}" fill="${a}"/>`).join('')}<rect y="64" width="100" height="36" fill="${a}"/><g stroke="${c}" stroke-width="1.3" opacity=".9">${each(9, (i) => `<path d="M${50 + (i - 4) * 9},64L${50 + (i - 4) * 30},100"/>`)}<path d="M0,64H100M0,70H100M0,79H100M0,91H100"/></g>`;
  },
  90([a, b, c, d]) {
    return `<rect width="100" height="100" fill="${a}"/><path d="M-4,40C18,14 30,52 52,28S88,8 106,24V52C86,34 74,60 54,54S20,74 -4,66Z" fill="${b}"/><path d="M-4,54L12,42L24,58L38,42L52,58L66,40L80,56L104,38" fill="none" stroke="${c}" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"/><g fill="${d}"><path d="M78,74L92,70L88,86Z"/><circle cx="16" cy="84" r="6"/><path d="M10,10L22,8L18,20Z"/></g><g fill="none" stroke="${c}" stroke-width="3" stroke-linecap="round"><path d="M36,88Q41,80 46,88T56,88T66,88"/><path d="M66,12Q70,6 74,12T82,12"/></g>`;
  },
  '00'([a, b, c, d]) {
    return `<defs><radialGradient id="b" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="${d}"/><stop offset=".5" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></radialGradient><linearGradient id="p" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff"/><stop offset=".48" stop-color="${a}"/><stop offset=".52" stop-color="${b}"/><stop offset="1" stop-color="#fff"/></linearGradient></defs><rect width="100" height="100" fill="url(#b)"/><g fill="none" stroke="${c}" stroke-opacity=".28" stroke-width="2">${[20, 32, 44, 56, 68].map((r) => `<circle cx="78" cy="16" r="${r}"/>`).join('')}</g>${[[16, 20, 12], [34, 12, 6], [86, 86, 13], [66, 92, 6], [12, 88, 7]].map(([x, y, r]) => bubble(x, y, r, d)).join('')}<rect x="4" y="37" width="92" height="30" rx="15" fill="url(#p)" stroke="${c}" stroke-width="2.4"/>`;
  },
  10([a, b, c, d]) {
    return `<rect width="100" height="100" fill="${a}"/>${shape('0,0L40,0L18,34', b)}${shape('40,0L74,22L18,34', d, 0.55)}${shape('40,0L100,0L74,22', c, 0.75)}${shape('100,0L100,44L74,22', b, 0.8)}${shape('0,0L18,34L0,60', d, 0.8)}${shape('0,60L22,78L0,100', c, 0.8)}${shape('22,78L56,100L0,100', b)}${shape('22,78L62,72L56,100', d, 0.6)}${shape('62,72L100,100L56,100', c, 0.85)}${shape('100,60L100,100L62,72', b, 0.7)}<rect y="35" width="100" height="32" fill="${c}"/>`;
  },
  20([a, b, c]) {
    const wave = (y, k) => `M-6,${y}C10,${y - 9 * k} 22,${y + 9 * k} 38,${y}S66,${y - 9 * k} 82,${y}S104,${y + 6 * k} 110,${y}`;
    return `<rect width="100" height="100" fill="${a}"/><g fill="none" stroke="${b}" stroke-width="8">${[4, 24, 84, 104].map((y, i) => `<path d="${wave(y, i % 2 ? -1 : 1)}"/>`).join('')}</g><path d="M10,40C20,28 38,37 52,33S86,28 94,42S92,68 78,71S46,68 32,73S2,68 4,54S6,44 10,40Z" fill="${c}"/>`;
  },
};
function bubble(x, y, r, c) {
  return `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}" fill-opacity=".45" stroke="#fff" stroke-width="1.2"/><circle cx="${r1(x - r * 0.35)}" cy="${r1(y - r * 0.4)}" r="${r1(r * 0.24)}" fill="#fff"/>`;
}
// Omslaget för ett år. v är färgställningen, 0 till 2.
export const cover = (dec, v = 0) => url(`o:${dec}:${v % 3}`, 100, 100, () => COVER[dec](PAL[dec][v % 3]), 3);

// ---------------- världarna ----------------
// w och h är måtten på duken, liggande eller stående. y0 är där golvet börjar, som skivorna står på.
const checks = (w, h, y0, a, b, cols = 12) => {
  // Ett rutigt golv i perspektiv: raderna blir högre ju närmare de är.
  const rows = 5;
  const y = (k) => y0 + (h - y0) * ((k / rows) ** 1.7);
  const x = (i, k) => w / 2 + (i - cols / 2) * (w / cols) * (1.05 + 1.5 * ((k / rows) ** 1.7));
  return `<rect y="${y0}" width="${w}" height="${h - y0}" fill="${a}"/><g fill="${b}">${each(rows, (k) => each(cols, (i) => ((i + k) % 2 ? `<path d="M${r1(x(i, k))},${r1(y(k))}L${r1(x(i + 1, k))},${r1(y(k))}L${r1(x(i + 1, k + 1))},${r1(y(k + 1))}L${r1(x(i, k + 1))},${r1(y(k + 1))}Z"/>` : '')))}</g>`;
};
const rays = (x, y, n, r, c, twist = 0) => `<g fill="${c}">${each(n, (i) => { const a = (i * 360) / n; const s = 180 / n; const [x1, y1] = polar(x, y, r, a); const [x2, y2] = polar(x, y, r, a + s); if (!twist) return `<path d="M${x},${y}L${x1},${y1}L${x2},${y2}Z"/>`; const [c1, d1] = polar(x, y, r * 0.55, a - twist); const [c2, d2] = polar(x, y, r * 0.55, a + s - twist); return `<path d="M${x},${y}Q${c1},${d1} ${x1},${y1}L${x2},${y2}Q${c2},${d2} ${x},${y}Z"/>`; })}</g>`;
const spark = (x, y, r, c) => `<path d="M${x},${r1(y - r)}Q${x},${y} ${r1(x + r)},${y}Q${x},${y} ${x},${r1(y + r)}Q${x},${y} ${r1(x - r)},${y}Q${x},${y} ${x},${r1(y - r)}Z" fill="${c}"/>`;
const WORLD = {
  // Dinern: jukeboxens valv, neonstjärnor och rutigt golv
  50(w, h, y0) {
    const cx = w / 2; const R = Math.min(w * 0.47, (y0 - 4) * 0.98); const arch = (r, c) => `<path d="M${r1(cx - r)},${y0}V${r1(y0 - R * 0.28)}A${r1(r)},${r1(r)} 0 0,1 ${r1(cx + r)},${r1(y0 - R * 0.28)}V${y0}Z" fill="${c}"/>`;
    const k = (y0 - 5) / (R * 1.28); const s = Math.min(1, k); const q = (f) => R * f * s;
    return `<rect width="${w}" height="${h}" fill="#5CCFC0"/><g fill="#49BCAE">${each(Math.ceil(w / 12), (i) => `<rect x="${i * 12}" width="6" height="${y0}"/>`)}</g>
      ${arch(q(1), '#C51F27')}${arch(q(0.93), '#FFD75E')}${arch(q(0.86), '#FF8A3C')}${arch(q(0.79), '#E4322B')}${arch(q(0.72), '#FFF3D6')}${arch(q(0.69), '#17313F')}
      ${atom(r1(w * 0.09), r1(h * 0.2), 7, '#FFF3D6', 1)}${atom(r1(w * 0.92), r1(h * 0.16), 8.5, '#E4322B', 1.1)}${atom(r1(w * 0.05), r1(y0 * 0.72), 4.6, '#E4322B', 0.8)}${atom(r1(w * 0.955), r1(y0 * 0.7), 5.4, '#FFF3D6', 0.9)}
      ${checks(w, h, y0, '#FFF6E4', '#D5262D')}<rect y="${y0 - 1.6}" width="${w}" height="3.2" fill="#E9F4F2"/><rect y="${y0 - 0.5}" width="${w}" height="1" fill="#8FB3B0"/>`;
  },
  // Blommorna: strålar som vrider sig runt mitten, och prästkragar i hörnen
  60(w, h, y0) {
    const cx = w / 2; const cy = r1(y0 * 0.5); const r = Math.hypot(w, h);
    return `<rect width="${w}" height="${h}" fill="#FF8A1E"/>${rays(cx, cy, 14, r, '#FF3E8A', 34)}<circle cx="${cx}" cy="${cy}" r="${r1(Math.min(w, h) * 0.44)}" fill="#FFC21A"/><circle cx="${cx}" cy="${cy}" r="${r1(Math.min(w, h) * 0.39)}" fill="#7A1FA2"/>
      <path d="M0,${y0}C${w * 0.15},${y0 - 7} ${w * 0.3},${y0 + 6} ${w * 0.5},${y0 - 1}S${w * 0.85},${y0 - 6} ${w},${y0 + 2}V${h}H0Z" fill="#5A189A"/><path d="M0,${y0 + 7}C${w * 0.15},${y0} ${w * 0.3},${y0 + 13} ${w * 0.5},${y0 + 6}S${w * 0.85},${y0 + 1} ${w},${y0 + 9}V${h}H0Z" fill="#F23D7F"/><path d="M0,${y0 + 15}C${w * 0.15},${y0 + 8} ${w * 0.3},${y0 + 21} ${w * 0.5},${y0 + 14}S${w * 0.85},${y0 + 9} ${w},${y0 + 17}V${h}H0Z" fill="#FFC21A"/>
      ${daisy(r1(w * 0.03), r1(h * 0.06), 19, '#FFF4DC', '#FFB400', 9, '#FF3E8A')}${daisy(r1(w * 0.98), r1(h * 0.09), 22, '#FFF4DC', '#F2542D', 9, '#FF3E8A')}${daisy(r1(w * 0.02), r1(y0 * 0.88), 15, '#7A1FA2', '#FFC21A', 9, '#FFC21A')}${daisy(r1(w * 0.985), r1(y0 * 0.85), 14, '#FFF4DC', '#7A1FA2', 9, '#FF3E8A')}${daisy(r1(w * 0.05), r1(h * 0.97), 13, '#FFF4DC', '#F2542D', 9, '#F2542D')}${daisy(r1(w * 0.96), r1(h * 0.99), 16, '#7A1FA2', '#FFF4DC', 9, '#FFC21A')}`;
  },
  // Discot: breda ränder i brunt och orange, och en spegelboll
  70(w, h, y0) {
    const cx = w / 2; const cy = y0 + 4; const top = Math.min(w * 0.6, y0 * 0.98); const arc = (r, c) => `<circle cx="${cx}" cy="${cy}" r="${r1(r)}" fill="${c}"/>`;
    const b = Math.min(w, h) * 0.085; const by = b * 1.45; const spots = seeded(5);
    const ball = (x) => `<path d="M${x},0V${r1(by - b)}" stroke="#2B1408" stroke-width=".7"/><circle cx="${x}" cy="${r1(by)}" r="${r1(b)}" fill="#8A7C74"/><g stroke="#3B221B" stroke-width=".35" fill="none">${[-0.66, -0.33, 0, 0.33, 0.66].map((k) => `<path d="M${r1(x - b * Math.sqrt(1 - k * k))},${r1(by + k * b)}H${r1(x + b * Math.sqrt(1 - k * k))}"/><ellipse cx="${x}" cy="${r1(by)}" rx="${r1(Math.abs(k) * b)}" ry="${r1(b)}"/>`).join('')}</g><g fill="#FFF6DF">${each(9, () => { const a = spots() * 6.28; const q = spots() * b * 0.8; return `<rect x="${r1(x + Math.cos(a) * q)}" y="${r1(by + Math.sin(a) * q)}" width="${r1(b * 0.2)}" height="${r1(b * 0.2)}" opacity="${r1(0.5 + spots() * 0.5)}"/>`; })}</g>`;
    return `<rect width="${w}" height="${h}" fill="#FFE2AE"/>${arc(top * 1.5, '#F6B01E')}${arc(top * 1.28, '#E8641B')}${arc(top * 1.1, '#A83F17')}${arc(top * 0.94, '#5A2A16')}${arc(top * 0.88, '#FFE2AE')}${arc(top * 0.84, '#4A2110')}
      <rect y="${y0}" width="${w}" height="${h - y0}" fill="#3A1A0D"/><rect y="${y0}" width="${w}" height="2.4" fill="#F6B01E"/><rect y="${y0 + 3.6}" width="${w}" height="2.4" fill="#E8641B"/><rect y="${y0 + 7.2}" width="${w}" height="2.4" fill="#A83F17"/>
      <g fill="#FFF0CF" opacity=".5">${each(26, () => `<ellipse cx="${r1(spots() * w)}" cy="${r1(spots() * h)}" rx="1.5" ry=".9" transform="rotate(${r1(spots() * 40 - 20)})"/>`)}</g>${ball(r1(w * 0.1))}${ball(r1(w * 0.9))}`;
  },
  // Neonen: solen, rutnätet och palmerna
  80(w, h, y0) {
    const cx = w / 2; const R = Math.min(w * 0.36, y0 * 0.52); const cy = r1(y0 * 0.55);
    const palm = (x, d, s) => `<g transform="translate(${r1(x)} ${y0 + 1}) scale(${r1(d * s * 100) / 100} ${r1(s * 100) / 100})" fill="#0B0326"><path d="M-1.6,0C-1,-14 1,-24 5,-34L7,-33C3.6,-23 2,-13 2,0Z"/>${[[-20, -38, -7, -46], [-15, -28, -7, -41], [24, -46, 14, -50], [27, -34, 18, -45], [12, -54, 6, -52], [2, -24, 0, -36]].map(([x2, y2, qx, qy]) => `<path d="M6,-34Q${qx},${qy} ${x2},${y2}Q${qx + 2},${qy + 5} 6,-32Z"/>`).join('')}</g>`;
    return `<defs><linearGradient id="n" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0B0440"/><stop offset=".55" stop-color="#5A1296"/><stop offset="1" stop-color="#FF3D9A"/></linearGradient><linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFE14D"/><stop offset=".6" stop-color="#FF6B6B"/><stop offset="1" stop-color="#FF2E93"/></linearGradient></defs>
      <rect width="${w}" height="${y0}" fill="url(#n)"/><g fill="#fff">${(() => { const s = seeded(8); return each(40, () => `<circle cx="${r1(s() * w)}" cy="${r1(s() * y0 * 0.6)}" r="${r1(0.2 + s() * 0.4)}"/>`); })()}</g><circle cx="${cx}" cy="${cy}" r="${r1(R)}" fill="url(#s)"/>${each(6, (i) => `<rect x="${r1(cx - R)}" y="${r1(cy + R * (0.22 + i * 0.14))}" width="${r1(2 * R)}" height="${r1(0.7 + i * 0.5)}" fill="#7A1C92"/>`)}
      ${palm(w * 0.07, 1, h > w ? 0.9 : 0.95)}${palm(w * 0.94, -1, h > w ? 0.75 : 0.8)}<rect y="${y0}" width="${w}" height="${h - y0}" fill="#14053E"/><g stroke="#2DE2FF" stroke-width=".55" opacity=".85">${each(25, (i) => `<path d="M${r1(cx + (i - 12) * (w / 18))},${y0}L${r1(cx + (i - 12) * (w / 5.4))},${h}"/>`)}${each(7, (i) => `<path d="M0,${r1(y0 + (h - y0) * ((i / 6.4) ** 1.8))}H${w}"/>`)}</g><path d="M0,${y0}H${w}" stroke="#E9FCFF" stroke-width="1"/>`;
  },
  // Muggen: den breda penseln, sicksack och krumelurer
  90(w, h, y0) {
    const s = seeded(11); const m = h > w ? y0 * 0.42 : y0 * 0.46; const T = h > w ? 26 : 24;
    const bits = [['#FFD400', (x, y) => `<path d="M${x},${y}l8,-2l-3,8z" fill="#FFD400"/>`], ['#FF4F79', (x, y) => `<circle cx="${x}" cy="${y}" r="3" fill="#FF4F79"/>`], ['', (x, y) => `<path d="M${x},${y}q2.5,-4 5,0t5,0t5,0" fill="none" stroke="#7B2CBF" stroke-width="1.7" stroke-linecap="round"/>`], ['', (x, y) => `<path d="M${x},${y}l3,-4l3,4l3,-4l3,4" fill="none" stroke="#0FA3A3" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round"/>`], ['', (x, y) => `<rect x="${x}" y="${y}" width="5" height="5" fill="none" stroke="#FF4F79" stroke-width="1.5" transform="rotate(20 ${x} ${y})"/>`]];
    const spots = [[0.05, 0.1], [0.2, 0.05], [0.36, 0.09], [0.6, 0.05], [0.77, 0.09], [0.91, 0.06], [0.03, 0.9], [0.17, 0.96], [0.33, 0.9], [0.52, 0.95], [0.69, 0.91], [0.84, 0.95], [0.95, 0.88]];
    return `<rect width="${w}" height="${h}" fill="#FBF7EC"/><g fill="#D9D2BD">${each(120, (i) => `<circle cx="${r1((i % 15) * (w / 15) + (Math.floor(i / 15) % 2) * (w / 30) + 2)}" cy="${r1(Math.floor(i / 15) * (h / 8) + 4)}" r=".7"/>`)}</g>
      <path d="M-4,${r1(m - T)}C${r1(w * 0.18)},${r1(m - T - 10)} ${r1(w * 0.3)},${r1(m - T + 12)} ${r1(w * 0.52)},${r1(m - T)}S${r1(w * 0.86)},${r1(m - T - 11)} ${w + 4},${r1(m - T + 2)}V${r1(m + T - 3)}C${r1(w * 0.84)},${r1(m + T - 12)} ${r1(w * 0.72)},${r1(m + T + 9)} ${r1(w * 0.5)},${r1(m + T)}S${r1(w * 0.16)},${r1(m + T + 11)} -4,${r1(m + T - 1)}Z" fill="#0FA3A3"/><g stroke="#FBF7EC" stroke-width=".7" opacity=".55" fill="none">${[-13, -5, 6, 14].map((o) => `<path d="M-4,${r1(m + o)}C${r1(w * 0.18)},${r1(m + o - 9)} ${r1(w * 0.3)},${r1(m + o + 9)} ${r1(w * 0.52)},${r1(m + o)}S${r1(w * 0.86)},${r1(m + o - 9)} ${w + 4},${r1(m + o + 2)}"/>`).join('')}</g>
      <path d="M-4,${r1(m + T - 2)}${each(Math.ceil(w / 9) + 1, (i) => `L${r1(i * 9 + 4)},${r1(m + T + (i % 2 ? 5 : -5))}`)}" fill="none" stroke="#7B2CBF" stroke-width="4.4" stroke-linejoin="round"/>
      <rect y="${y0}" width="${w}" height="${h - y0}" fill="#FFE14D"/><path d="M0,${y0}H${w}" stroke="#7B2CBF" stroke-width="2.2"/><g fill="#FF4F79" opacity=".9">${each(9, (i) => `<path d="M${r1(((i + 0.3) * w) / 9)},${r1(y0 + (h - y0) * (0.45 + 0.4 * s()))}l5,-1.4l-2,5z"/>`)}</g>${spots.map(([x, y], i) => bits[i % bits.length][1](r1(x * w), r1(y < 0.5 ? y * h * 0.8 + 2 : y0 + (h - y0) * (0.35 + (y - 0.86) * 5)))).join('')}`;
  },
  // Kromet: isblå glans, ringar och bubblor
  '00'(w, h, y0) {
    const s = seeded(4); const cx = w / 2; const cy = y0 * 0.48;
    return `<defs><radialGradient id="b" cx=".5" cy=".36" r=".8"><stop offset="0" stop-color="#FFFFFF"/><stop offset=".4" stop-color="#BFE2FF"/><stop offset=".8" stop-color="#4C9BEF"/><stop offset="1" stop-color="#1C56B8"/></radialGradient><linearGradient id="c" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#F7FBFF"/><stop offset=".3" stop-color="#9FBBD8"/><stop offset=".5" stop-color="#EAF4FF"/><stop offset=".56" stop-color="#4F7397"/><stop offset="1" stop-color="#DCEBFA"/></linearGradient></defs>
      <rect width="${w}" height="${h}" fill="url(#b)"/><g fill="none" stroke="#0B2A6B" stroke-opacity=".2" stroke-width="1.6">${[0.3, 0.42, 0.55, 0.7, 0.88, 1.1].map((k) => `<circle cx="${cx}" cy="${r1(cy)}" r="${r1(k * Math.min(w, h * 1.2))}"/>`).join('')}</g><g stroke="#0B2A6B" stroke-width="1" stroke-opacity=".5">${each(14, () => { const x = r1(s() * w); const y = r1(s() * y0); return `<path d="M${r1(x - 1.6)},${y}h3.2M${x},${r1(y - 1.6)}v3.2"/>`; })}</g>
      <path d="M-6,${r1(y0 * 0.9)}C${r1(w * 0.2)},${r1(y0 * 0.62)} ${r1(w * 0.36)},${r1(y0 * 1.06)} ${r1(w * 0.55)},${r1(y0 * 0.9)}S${r1(w * 0.86)},${r1(y0 * 0.66)} ${w + 6},${r1(y0 * 0.92)}V${h + 4}H-6Z" fill="url(#c)"/><rect y="${y0}" width="${w}" height="${h - y0}" fill="#0B2A6B" opacity=".82"/><g stroke="#8FD0FF" stroke-width=".5" opacity=".6">${each(8, (i) => `<path d="M0,${r1(y0 + (h - y0) * ((i / 7.4) ** 1.6))}H${w}"/>`)}</g><path d="M0,${y0}H${w}" stroke="#fff" stroke-width="1.2"/>
      ${[[0.07, 0.2, 9], [0.17, 0.46, 4.6], [0.93, 0.24, 11], [0.85, 0.52, 5], [0.03, 0.62, 6], [0.97, 0.66, 7], [0.26, 0.1, 3.4], [0.75, 0.08, 4]].map(([x, y, r]) => bubble(r1(x * w), r1(y * y0), r, '#DFF1FF')).join('')}`;
  },
  // Trianglarna: korall, turkos och marin, och en slinga med glödlampor
  10(w, h, y0) {
    const s = seeded(21); const nx = h > w ? 5 : 8; const ny = h > w ? 6 : 4; const COL = ['#FF7F6A', '#F4A261', '#2EC4B6', '#1FB6A8', '#264653', '#E76F51', '#FFD9BC', '#1D3557'];
    const p = Array.from({ length: ny + 1 }, (_, j) => Array.from({ length: nx + 1 }, (_, i) => [r1((i / nx) * w + (i % nx ? (s() - 0.5) * (w / nx) * 0.7 : 0)), r1((j / ny) * y0 + (j % ny ? (s() - 0.5) * (y0 / ny) * 0.7 : 0))]));
    const tri = (a, b, c) => { const near = Math.abs((a[0] + b[0] + c[0]) / 3 - w / 2) / w; const k = near < 0.24 ? 4 : Math.floor(s() * COL.length); return `<path d="M${a}L${b}L${c}Z" fill="${near < 0.24 ? ['#264653', '#1D3557', '#2B5364', '#22405A'][Math.floor(s() * 4)] : COL[k]}"/>`; };
    const bulbs = h > w ? 9 : 13; const line = (i) => { const x = (i / (bulbs - 1)) * w; const q = (i / (bulbs - 1)) * 3; const f = q - Math.floor(q); return [r1(x), r1(3 + 7 * 4 * f * (1 - f))]; };
    return `<rect width="${w}" height="${h}" fill="#264653"/>${each(ny, (j) => each(nx, (i) => (s() > 0.5 ? tri(p[j][i], p[j][i + 1], p[j + 1][i]) + tri(p[j][i + 1], p[j + 1][i + 1], p[j + 1][i]) : tri(p[j][i], p[j][i + 1], p[j + 1][i + 1]) + tri(p[j][i], p[j + 1][i + 1], p[j + 1][i]))))}
      <rect y="${y0}" width="${w}" height="${h - y0}" fill="#7A4B2E"/><g fill="#8C5A38">${each(4, (k) => `<rect y="${r1(y0 + ((h - y0) / 8) * (2 * k))}" width="${w}" height="${r1((h - y0) / 8)}"/>`)}</g><path d="M0,${y0}H${w}" stroke="#FFE7D1" stroke-width="1.4"/>
      <path d="M${Array.from({ length: 61 }, (_, i) => { const q = (i / 60) * 3; const f = q - Math.floor(q); return `${r1((i / 60) * w)},${r1(1.6 + 7 * 4 * f * (1 - f))}`; }).join('L')}" fill="none" stroke="#101D2B" stroke-width=".8"/>${each(bulbs, (i) => { const [x, y] = line(i); return `<circle cx="${x}" cy="${r1(y + 1.6)}" r="4.4" fill="#FFD98A" opacity=".35"/><circle cx="${x}" cy="${r1(y + 1.6)}" r="2" fill="#FFF3C9"/>`; })}`;
  },
  // Det flytande: lila och lime i vågor, och stjärnor som glittrar
  20(w, h, y0) {
    const wave = (y, k) => `M-6,${r1(y)}C${r1(w * 0.12)},${r1(y - 12 * k)} ${r1(w * 0.24)},${r1(y + 12 * k)} ${r1(w * 0.4)},${r1(y)}S${r1(w * 0.66)},${r1(y - 12 * k)} ${r1(w * 0.8)},${r1(y)}S${r1(w * 0.98)},${r1(y + 9 * k)} ${w + 8},${r1(y - 3)}`;
    const cx = w / 2; const cy = y0 * 0.47; const a = Math.min(w * 0.44, 62); const b = Math.min(y0 * 0.4, 38);
    return `<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FF9BE0"/><stop offset=".45" stop-color="#C9A7FF"/><stop offset="1" stop-color="#8FD3FF"/></linearGradient></defs><rect width="${w}" height="${h}" fill="url(#g)"/><g fill="none" stroke-width="${h > w ? 11 : 9}">${[0.04, 0.3, 0.56, 0.82, 1.08].map((y, i) => `<path d="${wave(y * y0, i % 2 ? -1 : 1)}" stroke="${['#C6F432', '#5CF2C8', '#FF6BD6'][i % 3]}" opacity=".9"/>`).join('')}</g>
      <path d="M${r1(cx - a)},${r1(cy - b * 0.45)}C${r1(cx - a * 0.7)},${r1(cy - b * 1.15)} ${r1(cx - a * 0.2)},${r1(cy - b * 0.86)} ${r1(cx + a * 0.08)},${r1(cy - b)}S${r1(cx + a * 0.94)},${r1(cy - b * 1.05)} ${r1(cx + a)},${r1(cy - b * 0.28)}S${r1(cx + a * 0.96)},${r1(cy + b * 0.86)} ${r1(cx + a * 0.5)},${r1(cy + b * 0.94)}S${r1(cx - a * 0.12)},${r1(cy + b * 0.84)} ${r1(cx - a * 0.4)},${r1(cy + b)}S${r1(cx - a * 1.16)},${r1(cy + b * 0.72)} ${r1(cx - a)},${r1(cy - b * 0.45)}Z" fill="#17112E"/>
      <path d="M0,${y0}C${w * 0.2},${y0 - 5} ${w * 0.32},${y0 + 5} ${w * 0.5},${y0}S${w * 0.84},${y0 - 5} ${w},${y0 + 1}V${h}H0Z" fill="#17112E"/><path d="M0,${y0}C${w * 0.2},${y0 - 5} ${w * 0.32},${y0 + 5} ${w * 0.5},${y0}S${w * 0.84},${y0 - 5} ${w},${y0 + 1}" fill="none" stroke="#C6F432" stroke-width="1.8"/>
      ${spark(r1(w * 0.08), r1(y0 * 0.2), 6, '#FFFFFF')}${spark(r1(w * 0.93), r1(y0 * 0.16), 8, '#FFFFFF')}${spark(r1(w * 0.95), r1(y0 * 0.74), 5, '#FFFFFF')}${spark(r1(w * 0.05), r1(y0 * 0.72), 7, '#FFFFFF')}${spark(r1(w * 0.17), r1(y0 * 0.06), 3.4, '#17112E')}`;
  },
};
// Världen för ett årtionde, på en liggande eller stående skärm. Den beskärs i kanterna (object-fit: cover).
export const world = (dec, up = false) => (up ? url(`v:${dec}:s`, 100, 150, () => WORLD[dec](100, 150, 90)) : url(`v:${dec}:l`, 176, 104, () => WORLD[dec](176, 104, 70)));

// ---------------- natten ----------------
// Himlen med stadens ljus, och golvet i två lager som tänds i takt: rutor i lila, rosa, turkost och gult.
const SKY = (w, h, y0) => {
  const s = seeded(3); let x = -3; const houses = [];
  while (x < w + 3) { const b = 4 + s() * 7; const l = 6 + s() * (y0 * 0.24); houses.push(`<rect x="${r1(x)}" y="${r1(y0 - l)}" width="${r1(b + 0.3)}" height="${r1(l)}"/>`); x += b; }
  return `<defs><linearGradient id="n" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0C0424"/><stop offset=".55" stop-color="#2E0B58"/><stop offset=".86" stop-color="#7A1A78"/><stop offset="1" stop-color="#C2327F"/></linearGradient></defs><rect width="${w}" height="${h}" fill="#12062B"/><rect width="${w}" height="${y0}" fill="url(#n)"/><g fill="#fff">${each(60, () => `<circle cx="${r1(s() * w)}" cy="${r1(s() * y0 * 0.7)}" r="${r1(0.15 + s() * 0.4)}" opacity="${r1(0.3 + s() * 0.6)}"/>`)}</g><g fill="#22083F">${houses.join('')}</g><g fill="#FFD166" opacity=".55">${each(46, () => `<rect x="${r1(s() * w)}" y="${r1(y0 - 1.6 - s() * y0 * 0.14)}" width=".8" height="1.1"/>`)}</g>`;
};
const TILES = ['#FF5FA8', '#4DE8FF', '#FFD166', '#9B5BFF', '#9BFF8A'];
const FLOOR = (w, h, y0, k) => {
  const cols = 13; const rows = 5; const s = seeded(9); const y = (j) => y0 + (h - y0) * ((j / rows) ** 1.7); const x = (i, j) => w / 2 + (i - cols / 2) * (w / cols) * (1.02 + 1.6 * ((j / rows) ** 1.7));
  const tile = (i, j, inset) => { const m = (a, b, t) => a + (b - a) * t; const q = inset; const yt = m(y(j), y(j + 1), q); const yb = m(y(j), y(j + 1), 1 - q); const xl = (t) => m(x(i, j), x(i, j + 1), t); const xr = (t) => m(x(i + 1, j), x(i + 1, j + 1), t); const a = m(xl(q), xr(q), q); const b = m(xl(q), xr(q), 1 - q); const c = m(xl(1 - q), xr(1 - q), 1 - q); const d = m(xl(1 - q), xr(1 - q), q); return `M${r1(a)},${r1(yt)}L${r1(b)},${r1(yt)}L${r1(c)},${r1(yb)}L${r1(d)},${r1(yb)}Z`; };
  const out = [];
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const c = TILES[Math.floor(s() * TILES.length)]; const on = Math.floor(s() * 3);
    if (k === 0) out.push(`<path d="${tile(i, j, 0.05)}" fill="${c}" opacity="${on === 0 ? 0.3 : 0.14}"/>`);
    else if (on === k) out.push(`<path d="${tile(i, j, 0.05)}" fill="${c}" opacity=".62"/>`);
  }
  return `${k === 0 ? `<rect y="${y0}" width="${w}" height="${h - y0}" fill="#12062B"/>` : ''}${out.join('')}${k === 0 ? `<path d="M0,${y0}H${w}" stroke="#4DE8FF" stroke-width="2.6" stroke-opacity=".3"/><path d="M0,${y0}H${w}" stroke="#C9F9FF" stroke-width=".8"/>` : ''}`;
};
export const sky = (up = false) => (up ? url('n:s', 100, 150, () => SKY(100, 150, 90)) : url('n:l', 176, 104, () => SKY(176, 104, 70)));
export const floor = (k, up = false) => (up ? url(`g:${k}:s`, 100, 150, () => FLOOR(100, 150, 90, k)) : url(`g:${k}:l`, 176, 104, () => FLOOR(176, 104, 70, k)));

// Skivan som går upp som en sol: spåren, glansen och etiketten.
export const record = () => url('skiva', 200, 200, () => `<defs><linearGradient id="e" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFD166"/><stop offset=".5" stop-color="#FF5FA8"/><stop offset="1" stop-color="#9B2BFF"/></linearGradient></defs><circle cx="100" cy="100" r="99" fill="#0B0418"/>${[93, 88, 83, 78, 73, 68, 63, 58, 53, 48].map((r, i) => `<circle cx="100" cy="100" r="${r}" fill="none" stroke="${i % 3 ? '#2A1650' : '#4A2C80'}" stroke-width="1.3"/>`).join('')}<path d="M100,100L${polar(100, 100, 97, -76)}A97,97 0 0,1 ${polar(100, 100, 97, -50)}Z" fill="#fff" opacity=".13"/><path d="M100,100L${polar(100, 100, 97, 104)}A97,97 0 0,1 ${polar(100, 100, 97, 128)}Z" fill="#fff" opacity=".09"/><circle cx="100" cy="100" r="42" fill="url(#e)"/><circle cx="100" cy="100" r="38" fill="none" stroke="#fff" stroke-opacity=".45" stroke-width="1"/>${each(3, (i) => { const [x, y] = polar(100, 100, 31, i * 120 - 90); return `<circle cx="${x}" cy="${y}" r="2.6" fill="#fff" opacity=".75"/>`; })}`, 4);

// ---------------- tecken ----------------
export const COIN = '<svg class="ll-mynt" viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="18" fill="#FFC52E" stroke="#7A4A00" stroke-width="3"/><circle cx="20" cy="20" r="12.5" fill="none" stroke="#B97A00" stroke-width="2.4"/><path d="M17 27V13l9-2v4l-6 1.4V27a3.4 2.8 0 1 1-3-2.7z" fill="#7A4A00"/></svg>';
export const NOTE = '<svg class="ll-not" viewBox="0 0 40 40" aria-hidden="true"><path d="M14 31V9l18-4v21a5.4 4.4 0 1 1-4-4.2V12l-10 2.3V31a5.4 4.4 0 1 1-4-4.2z" fill="currentColor"/></svg>';
export const ASK = '<svg class="ll-las" viewBox="0 0 40 40" aria-hidden="true"><rect x="3" y="3" width="34" height="34" rx="9" fill="#FF5FA8"/><path d="M14.4 15.2c0-7.6 11.4-7.4 11.4.2 0 4.8-5.6 4.6-5.6 9.2" fill="none" stroke="#fff" stroke-width="4.6" stroke-linecap="round"/><circle cx="20.2" cy="31" r="2.9" fill="#fff"/></svg>';
export const LOCK = '<svg class="ll-las" viewBox="0 0 40 40" aria-hidden="true"><path d="M12 18v-5a8 8 0 0 1 16 0v5" fill="none" stroke="currentColor" stroke-width="4.4"/><rect x="7" y="17" width="26" height="19" rx="4" fill="currentColor"/></svg>';
export const SIREN = '<svg class="ll-siren" viewBox="0 0 60 48" aria-hidden="true"><g stroke="#FFD166" stroke-width="4" stroke-linecap="round"><path d="M8 20L2 17M52 20l6-3M15 8l-4-5M45 8l4-5"/></g><path d="M15 36V25a15 15 0 0 1 30 0v11z" fill="#FF2D1E" stroke="#fff" stroke-width="3"/><path d="M23 33v-8a7 7 0 0 1 7-7" fill="none" stroke="#fff" stroke-width="3.4" stroke-linecap="round"/><rect x="9" y="35" width="42" height="10" rx="3" fill="#fff"/></svg>';
// Hönan som kommer när laget inte vågar bestämma sig.
export const HEN = '<svg class="ll-hona" viewBox="0 0 120 100" aria-hidden="true"><path d="M14 34C6 22 4 46 14 60C26 80 50 86 70 78C92 70 98 50 92 34C88 24 78 20 72 26C66 34 60 44 46 46C32 48 22 46 14 34Z" fill="#FFF6E4" stroke="#2B1408" stroke-width="4" stroke-linejoin="round"/><path d="M34 54q12 16 28 4" fill="none" stroke="#2B1408" stroke-width="4" stroke-linecap="round"/><path d="M72 25c-4-8 2-14 7-10c1-8 10-8 10 0c6-3 10 4 5 10z" fill="#FF2D1E" stroke="#2B1408" stroke-width="3.4" stroke-linejoin="round"/><path d="M94 34l16 5l-15 6z" fill="#FFC52E" stroke="#2B1408" stroke-width="3.4" stroke-linejoin="round"/><path d="M90 46q8 6 2 14q-7-4-6-12z" fill="#FF2D1E" stroke="#2B1408" stroke-width="3"/><circle cx="83" cy="34" r="4" fill="#2B1408"/><path d="M44 80v14m-7 0h13M60 80v14m-7 0h13" stroke="#E8902A" stroke-width="4.6" stroke-linecap="round"/></svg>';
