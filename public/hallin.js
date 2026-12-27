// Knappar som ska hållas in: nödbromsen i Slutstation och domen i Syna. Ingen ska kunna dra eller fälla av misstag.
// Knappen har data-hold, och en rad <em> som visas efter ett för kort tryck: "Håll kvar längre!".
import { buzz, grip } from './kit.js';

const HINT_MS = 1600; // så länge står raden efter ett för kort tryck
let job = null; // { ms, done } för spelet som visas
let hold = null; // { what, at, timer, seen } medan någon håller in. seen är läget som visades när fingret sattes ner
let short = null; // { what, at } efter ett för kort tryck
let pulled = false; // knappen har löst ut, men fingret ligger kvar
let lifted = 0; // när fingret släppte efter det, tills det sätts ner igen

const button = (app, x) => app.querySelector(`[data-hold="${x.what}"]`);

// Körs efter varje ritning. done(what, seen) anropas när en knapp har hållits in i ms millisekunder.
export function holdable(app, ms, done) {
  job = { ms, done };
  if (!app.dataset.hallin) { app.dataset.hallin = '1'; wire(app); }
  // Ritades sidan om medan knappen hålls in fortsätter den där den var. Är knappen borta hann någon annan före.
  const b = hold && button(app, hold);
  if (b) { b.classList.add('haller'); b.style.setProperty('--held', `${hold.at - Date.now()}ms`); } else if (hold) { clearTimeout(hold.timer); hold = null; }
  if (short && Date.now() - short.at < HINT_MS) button(app, short)?.classList.add('slappte');
}

function wire(app) {
  grip(app, '[data-hold]');
  const stop = () => {
    if (!hold) return;
    clearTimeout(hold.timer);
    hold = null;
    app.querySelector('.haller')?.classList.remove('haller');
  };
  // När knappen har löst ut ligger något annat under fingret. Att det lyfts är inget tryck på det.
  app.addEventListener('click', (e) => { if (Date.now() - lifted < 400) { e.stopImmediatePropagation(); e.preventDefault(); } }, true);
  app.addEventListener('pointerdown', (e) => {
    lifted = 0;
    short = null;
    const b = e.target.closest('[data-hold]');
    if (!b) return;
    e.preventDefault();
    stop();
    const what = b.dataset.hold;
    const seen = Number(document.documentElement.dataset.v);
    hold = { what, seen, at: Date.now(), timer: setTimeout(() => { stop(); pulled = true; buzz(120); job.done(what, seen); }, job.ms) };
    b.classList.remove('slappte');
    b.classList.add('haller');
    buzz(25);
  });
  for (const ev of ['pointerup', 'pointercancel', 'blur']) window.addEventListener(ev, () => {
    if (hold && ev === 'pointerup') {
      short = { what: hold.what, at: Date.now() };
      button(app, short)?.classList.add('slappte');
      setTimeout(() => { if (short && Date.now() - short.at >= HINT_MS) app.querySelector('.slappte')?.classList.remove('slappte'); }, HINT_MS + 20);
    }
    stop();
    if (pulled) { pulled = false; lifted = Date.now(); }
  });
  app.addEventListener('contextmenu', (e) => { if (e.target.closest('[data-hold]')) e.preventDefault(); });
}
