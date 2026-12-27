// Verktyg som de nya spelens sidor delar: att rita om utan att störa det som rör sig, en ringklocka,
// konfetti, prispallen, vibration och uppläsning i mobilen.
import { esc } from './common.js';
import { faces } from './ansikten.js';

// Ritar om innehållet i root till html, men behåller det som redan står där. Ett element som finns kvar
// fortsätter sin rörelse, ett nytt börjar sin, och en klassändring glider över med CSS transition.
//   data-k    samma nyckel är samma sak, också när ordningen ändras
//   data-fix  lämnas helt i fred så länge värdet är detsamma, och byts ut när det ändras (klockor, konfetti)
export function paint(root, html) {
  const next = document.createElement('template');
  next.innerHTML = html;
  // En tung bild som redan står på sidan kommer som en tom ruta (data-tom). Har den fått en ny plats flyttas den dit.
  const heavy = new Map();
  if (next.content.querySelector('[data-tom]')) for (const n of root.querySelectorAll('[data-fix]')) heavy.set(n.dataset.fix, n);
  children(root, next.content);
  if (heavy.size) for (const n of root.querySelectorAll('[data-tom]')) {
    const old = heavy.get(n.dataset.fix);
    if (old) { old.className = n.className; n.replaceWith(old); }
  }
}
const key = (n) => (n.nodeType === 1 ? n.dataset.k ?? n.dataset.fix ?? null : null);
function children(old, next) {
  const kept = new Map();
  for (const c of old.childNodes) if (key(c) != null) kept.set(key(c), c);
  const wanted = new Set([...next.childNodes].map(key).filter((k) => k != null));
  let at = old.firstChild;
  const drop = () => { const gone = at; at = at.nextSibling; gone.remove(); };
  for (const want of [...next.childNodes]) {
    // Det som inte ska vara kvar tas bort genast. Annars måste allt efter det flyttas, och det som flyttas börjar om sin
    // rörelse. Före något med nyckel gäller det också det som saknar nyckel, som mellanrummen i sidan.
    while (at && key(at) != null && !wanted.has(key(at))) drop();
    const k = key(want);
    let have = k != null ? kept.get(k) : at;
    if (k != null && have) {
      let n = at;
      while (n && n !== have && !wanted.has(key(n))) n = n.nextSibling;
      if (n === have) while (at !== have) drop();
    }
    // Något utan nyckel får inte ta platsen för något med nyckel, som kanske bara har flyttat.
    if (k == null) { while (have && key(have) != null) have = have.nextSibling; }
    if (have && same(have, want)) {
      if (have === at) at = at.nextSibling; else old.insertBefore(have, at);
      update(have, want);
    } else old.insertBefore(want, at);
  }
  while (at) drop();
}
const same = (a, b) => a.nodeType === b.nodeType && (a.nodeType !== 1 || (a.nodeName === b.nodeName && key(a) === key(b)));
function update(a, b) {
  if (a.nodeType !== 1) { if (a.nodeValue !== b.nodeValue) a.nodeValue = b.nodeValue; return; }
  if (a.dataset.fix != null) return;
  for (const { name } of [...a.attributes]) if (!b.hasAttribute(name)) a.removeAttribute(name);
  for (const { name, value } of b.attributes) if (a.getAttribute(name) !== value) a.setAttribute(name, value);
  children(a, b);
}

// Ringklockan: en ring som töms fram till ends (serverns klocka), med sekunderna i mitten.
// Den ritas en gång per sluttid och går sedan av sig själv. Den stannar när spelet är pausat (body.paus).
export function ring(ends, total, now, extra = '') {
  if (!ends) return '';
  const left = Math.max(0, ends - now);
  return `<span class="ring ${extra}" data-fix="ring:${ends}"><svg viewBox="0 0 44 44" aria-hidden="true"><circle class="spar" cx="22" cy="22" r="19"/><circle class="tid" cx="22" cy="22" r="19" pathLength="100" style="animation-duration:${total}ms;animation-delay:${Math.round(left - total)}ms"/></svg><b data-ends="${ends}">${Math.ceil(left / 1000)}</b></span>`;
}

// Konfetti i de färger som ges. Samma nyckel ritas bara en gång.
export function konfetti(id, colors, n = 46) {
  let seed = 7;
  const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const bits = Array.from({ length: n }, (_, i) => `<i style="left:${(r() * 100).toFixed(1)}%;background:${esc(colors[i % colors.length])};animation-delay:${(-r() * 1.2 + (i % 3) * 1.1).toFixed(2)}s;animation-duration:${(2.6 + r() * 2).toFixed(2)}s;--sway:${(r() * 16 - 8).toFixed(1)}vw;--turn:${Math.round(r() * 1400 - 700)}deg"></i>`);
  return `<div class="konfetti" data-fix="konfetti:${esc(id)}" data-clip aria-hidden="true">${bits.join('')}</div>`;
}

// Prispallen. rows: [{ team, score, place, line }], bäst först. Lagen kommer upp ett i taget, det bästa sist.
export function pall(s, rows, { unit = 'poäng' } = {}) {
  const team = (id) => s.teams.find((t) => t.id === id);
  const n = rows.length;
  return `<ol class="pall n${n}${(s.people ?? []).some((p) => p.team) ? ' folk' : ''}">${rows.map((r, i) => {
    const t = team(r.team);
    if (!t) return '';
    return `<li data-k="pall:${esc(r.team)}" class="p${Math.min(r.place, 4)}" style="--c:${esc(t.color)};--d:${((n - 1 - i) * 0.9 + 0.3).toFixed(1)}s">${faces(s, r.team, { max: 5 })}<b>${r.place === 1 ? '<i class="krona">👑</i>' : ''}${esc(t.name)}</b><span>${esc(String(r.score).replace('.', ','))} ${esc(unit)}</span>${r.line ? `<small>${esc(r.line)}</small>` : ''}</li>`;
  }).join('')}</ol>`;
}

// Mobilen skakar till. iPhone har ingen vibration i webbläsaren, och då händer inget.
export function buzz(pattern) {
  try { navigator.vibrate?.(pattern); } catch { /* inte tillåtet än */ }
}

// Mobilen läser upp en text, för den som inte läser själv.
export function aloud(text) {
  if (!('speechSynthesis' in window) || !text) return false;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = 'sv-SE';
  const v = speechSynthesis.getVoices().find((x) => x.lang?.replace('_', '-').startsWith('sv'));
  if (v) u.voice = v;
  speechSynthesis.speak(u);
  return true;
}
export const canSpeak = () => typeof window !== 'undefined' && 'speechSynthesis' in window;

// Det som ska hända en gång per händelse på en sida: ett ljud, en vibration. at är när det hände (serverns klocka).
// Det som hände för länge sedan, till exempel före en omladdning, hoppas över.
export function onceAt() {
  const seen = new Set();
  return (id, at, now, run, within = 2500) => {
    if (seen.has(id)) return;
    seen.add(id);
    if (seen.size > 400) seen.delete(seen.values().next().value);
    if (at != null && now - at > within) return;
    run((plus = 0) => Math.max(0, ((at ?? now) + plus - now) / 1000));
  };
}

// Ett område som man ritar eller drar på, och där fingret ofta lyfts i farten. Chrome tror då att sidan rullar vidare och
// sväljer nästa tryck, till exempel på Ångra eller Lås. Det händer inte när sidan tar hand om fingret från början.
export function grip(app, what) {
  app.addEventListener('touchstart', (e) => { if (e.target.closest?.(what)) e.preventDefault(); }, { passive: false });
}
