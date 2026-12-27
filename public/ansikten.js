// Ansiktena i sällskapet: ett foto som någon har tagit med mobilen, eller en figur ur Kludd för den som inte vill
// vara med på bild. De används i foajén och i spelen, så att det syns vilka som spelar och inte bara vilket lag.
import { esc } from './common.js';
import { SAKER, piece } from './kludd-bilder.js';

const WHO = SAKER.who.map((x) => x.id);
const TINT = ['#FFD9A0', '#BFE3FF', '#C9F0C4', '#FFC9DB', '#DCCBFF', '#FFF0A8', '#B9F0E6', '#FFD0C2'];
const urls = {};
// Figuren som bild, med samma adress hela tiden, så att den inte ritas om i onödan.
function figure(n) {
  const i = ((Math.trunc(n) || 0) % WHO.length + WHO.length) % WHO.length;
  return (urls[i] ??= URL.createObjectURL(new Blob([piece('who', WHO[i]).replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" ').replace(/\sclass="[^"]*"/, '')], { type: 'image/svg+xml' })));
}
export const FIGURES = WHO.length;
export const figureName = (n) => SAKER.who[n % WHO.length].name.replace(/\u00AD/g, '');

// Bildens adress, och färgen bakom en figur.
const photo = (p) => { const url = `/ansikte/${esc(p.id)}.jpg?v=${p.pic}`; return p.pic && !broken.has(url) ? url : ''; };
export const faceUrl = (p) => photo(p) || figure(p.fig);
// Går fotot inte att hämta visas figuren, i stället för webbläsarens trasiga bild.
const broken = new Set();
if (typeof document !== 'undefined') document.addEventListener('error', (e) => {
  const img = e.target;
  if (!img?.dataset?.fig) return;
  broken.add(img.getAttribute('src'));
  img.classList.remove('foto');
  img.src = figure(Number(img.dataset.fig));
}, true);
export const tint = (p) => TINT[p.fig % TINT.length];
// Ett runt ansikte. Storleken är --a, och ringen har lagets färg (--c).
export function face(p, cls = '') {
  return `<span class="ans ${cls}" style="--t:${tint(p)}" data-clip><img src="${faceUrl(p)}" alt="" draggable="false"${photo(p) ? ` class="foto" data-fig="${p.fig}"` : ''}></span>`;
}
export const inTeam = (s, team) => (s.people ?? []).filter((p) => p.team === team);
export const person = (s, id) => (s.people ?? []).find((p) => p.id === id);
// Kvällens stjärna, lika i alla spel: ansiktet i en guldram, med titeln och namnet bredvid.
export function medal(s, id, title, line = '') {
  const p = person(s, id);
  return p ? `<div class="medalj" data-k="medalj:${esc(id)}">${face(p)}<p><small>${esc(title)}</small><b>${esc(p.name)}</b>${line ? `<span>${esc(line)}</span>` : ''}</p></div>` : '';
}
// Namnen på rad: Siri, Signe och Bo.
export const names = (s, ids) => { const n = ids.map((id) => person(s, id)?.name).filter(Boolean); return n.length > 1 ? `${n.slice(0, -1).join(', ')} och ${n.at(-1)}` : n[0] ?? ''; };
// Lagets ansikten på rad. De skjuts in över varandra när det är ont om plats (.an i foaje.css), och ryms inte alla
// står det hur många till de är.
export function faces(s, team, { max = 8, cls = '' } = {}) {
  const list = inTeam(s, team);
  if (!list.length) return '';
  const shown = list.length > max ? list.slice(0, max - 1) : list;
  return `<span class="ansikten ${cls}" data-clip>${shown.map((p) => `<span class="an" data-k="a:${esc(p.id)}">${face(p)}</span>`).join('')}${list.length > shown.length ? `<span class="an" data-k="a:fler"><span class="ans fler">+${list.length - shown.length}</span></span>` : ''}</span>`;
}
// De som har röstat på något (votes ur spelets vy, se ballots i games/kit.js), med sina ansikten. En mobil där ingen har
// sagt vem den är blir en klick i lagets färg.
export function voters(s, votes, cls, max = 6) {
  const list = votes.flatMap((v) => (v.by.length ? v.by.map((id) => person(s, id)).filter(Boolean).map((p) => `<i data-k="r:${esc(p.id)}">${face(p)}</i>`) : ['<i class="nn"></i>']));
  return list.length ? `<span class="${cls}" data-clip>${list.slice(0, max).join('')}</span>` : '';
}
