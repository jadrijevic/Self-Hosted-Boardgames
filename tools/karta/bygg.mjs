// Bygger världskartan till Slutstation ur Natural Earth (public domain): land och de största sjöarna,
// projicerade med Mercator till en ruta på 1000 × 1000 enheter och förenklade, som SVG-banor.
// Resultatet skrivs till public/slutstation-karta.js och checkas in. Datafilerna checkas inte in.
//
//   node tools/karta/bygg.mjs <mapp med ne_50m_land.geojson och ne_50m_lakes.geojson>
//
// Hämtas från https://github.com/nvkelso/natural-earth-vector (geojson/).

import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { project } from '../../public/slutstation-projektion.js';

const dir = process.argv[2];
if (!dir) { console.error('ange mappen med Natural Earth-filerna'); process.exit(1); }
const TOL = Number(process.env.TOL ?? 0.06); // enheter; 1000 enheter är hela jordens omkrets

// Douglas–Peucker.
function simplify(pts, tol) {
  if (pts.length < 4) return pts;
  const keep = new Uint8Array(pts.length);
  keep[0] = keep[pts.length - 1] = 1;
  const stack = [[0, pts.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop();
    const [ax, ay] = pts[a];
    const [bx, by] = pts[b];
    const dx = bx - ax;
    const dy = by - ay;
    const len = Math.hypot(dx, dy) || 1;
    let best = -1;
    let far = tol;
    for (let i = a + 1; i < b; i++) {
      const d = Math.abs(dy * (pts[i][0] - ax) - dx * (pts[i][1] - ay)) / len;
      if (d > far) { far = d; best = i; }
    }
    if (best > 0) { keep[best] = 1; stack.push([a, best], [best, b]); }
  }
  return pts.filter((_, i) => keep[i]);
}

function rings(geo) {
  const out = [];
  for (const f of geo.features) {
    const g = f.geometry;
    const polys = g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : [];
    for (const poly of polys) for (const ring of poly) out.push({ ring, props: f.properties });
  }
  return out;
}

function path(list) {
  let d = '';
  for (const { ring } of list) {
    // Ringen är sluten (första punkten är också den sista), så den förenklas i två halvor.
    const all = ring.map(([lon, lat]) => project(lat, lon));
    const mid = Math.floor(all.length / 2);
    const pts = [...simplify(all.slice(0, mid + 1), TOL), ...simplify(all.slice(mid), TOL).slice(1)];
    // Antarktis klipps ändå bort av projektionen, och öar mindre än en halv enhet syns inte.
    const xs = all.map((p) => p[0]);
    const ys = all.map((p) => p[1]);
    if (Math.min(...ring.map((p) => p[1])) < -60 || Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)) < 0.5) continue;
    if (pts.length < 3) continue;
    let px = null;
    let py = null;
    const parts = [];
    for (const [x, y] of pts) {
      const rx = Math.round(x * 10);
      const ry = Math.round(y * 10);
      if (rx === px && ry === py) continue;
      parts.push(px === null ? `M${rx} ${ry}` : `l${rx - px} ${ry - py}`);
      px = rx; py = ry;
    }
    if (parts.length >= 3) d += `${parts.join('')}z`;
  }
  return d;
}

const land = JSON.parse(readFileSync(join(dir, 'ne_50m_land.geojson'), 'utf8'));
const lakes = JSON.parse(readFileSync(join(dir, 'ne_50m_lakes.geojson'), 'utf8'));
// Bara de stora sjöarna: Vänern och Vättern ska synas, men inte varje tjärn.
const bigLakes = rings(lakes).filter((r) => (r.props.scalerank ?? 9) <= 2);
const out = `// Genererad av tools/karta/bygg.mjs ur Natural Earth 1:50m (public domain). Ändra inte för hand.
// Koordinaterna är tiondelar av enheter i Mercatorrutan i slutstation-projektion.js.
export const LAND = '${path(rings(land))}';
export const LAKES = '${path(bigLakes)}';
`;
writeFileSync(new URL('../../public/slutstation-karta.js', import.meta.url), out);
console.log(`skrev ${(out.length / 1024).toFixed(0)} kB, ${bigLakes.length} sjöar`);
