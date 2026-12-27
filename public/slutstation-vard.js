// Slutstation på värdsidan: valen i foajén, vad som händer i spelet, knappen vidare och hjälpen åt ett lag utan mobil.
import { esc, store } from './common.js';
import { paint } from './kit.js';
import { fetchAll } from './foto.js';
import { col, endButton, lag, winners } from './vy.js';
import { answerText, kindName } from './slutstation-repliker.js';
import { answerBox, bagKeys, choose, pressed, resetLetter, stampCards, stamped } from './slutstation-mobil.js';
import { counted } from './slutstation-scen.js';

const PROGRAMS = { jul2026: 'Julafton 2026' }; // bestämda resor med skrivna ledtrådar, games/slutstation/program.js

// ---- foajén ----

const WHO = { blandat: 'Stora och små', vuxen: 'Bara vuxna', barn: 'Bara barn' };
const TRIPS = { blandat: 'Varannan resa bestämmer barnen, varannan är alla med.', vuxen: 'Alla resor går till orter i hela världen.', barn: 'Alla resor har sex biljetter att välja på.' };
const MINUTES = { 2: 10, 4: 20, 6: 30 }; // med prat och skratt: klockorna själva tar hälften
export function lobby(s) {
  const { lage, resor } = s.settings;
  const program = Object.hasOwn(PROGRAMS, s.settings.program) ? s.settings.program : '';
  const pick = (on, attrs, text) => `<button class="btn ghost${on ? ' on' : ''}" ${attrs}>${text}</button>`;
  const which = `<p class="lbl">Resorna</p><div class="gtwo">${pick(!program, 'data-do="setProgram" data-id=""', 'Lottade resmål')}${Object.entries(PROGRAMS).map(([id, name]) => pick(program === id, `data-do="setProgram" data-id="${esc(id)}"`, esc(name))).join('')}</div>`;
  const music = `<p class="muted">${s.settings.hogtalare ? 'Musiken i frågorna är riktiga låtar, i högtalaren.' : 'Musiken i frågorna är enkla melodier från surfplattan. Välj en högtalare under Ljud och lampor för riktiga låtar.'}</p>`;
  if (program) return `${which}<p class="muted">Fyra bestämda resor, två för barnen och två för alla, med skrivna ledtrådar och en förklaring när tåget är framme. Efter varje resa kommer tre frågor. Resmålen är hemliga, också för dig.</p>${photos(s)}${music}`;
  return `<p class="lbl">Vilka är ni?</p><div class="gthree">${Object.entries(WHO).map(([k, t]) => pick(lage === k, `data-do="setLage" data-lage="${k}"`, t)).join('')}</div>
    <p class="muted">${TRIPS[lage]}</p>
    <p class="lbl">Hur långt?</p><div class="gthree">${Object.entries(MINUTES).map(([n, min]) => pick(resor === Number(n), `data-do="setResor" data-n="${n}"`, `${n} resor<br><small>${min} minuter</small>`)).join('')}</div>
    <p class="muted">Tiderna är ungefärliga. Sista resan ger dubbla poäng.</p>${which}${music}`;
}

// Fotona till kvällens program hämtas från Wikimedia Commons med värdens webbläsare, ett i taget, och visas aldrig här.
let busy = false;
let said = '';
function photos(s) {
  const jobs = s.fotoJobb ?? [];
  if (!jobs.length) return '';
  const have = jobs.filter((j) => (s.foton ?? []).includes(j.key)).length;
  return `<p class="lbl">Foton till resorna</p><p class="muted" id="tg-fotolage">${said || `${have} av ${jobs.length} foton finns på servern. De hämtas från Wikimedia Commons med den här datorn, och visas inte här. Under resan klarnar fotot station för station.`}</p>
    <button class="btn ghost" data-ui="foton"${busy ? ' disabled' : ''}>${have ? 'Hämta fotona igen' : 'Hämta fotona'}</button>`;
}

// ---- spelet ----

const NEXT = { intro: 'Låt tåget gå nu', arrive: 'Gå vidare', hide: 'Stäng väskorna nu', search: 'Öppna väskorna nu', bags: 'Till perrongen', quiz: 'Visa svaren nu', platform: 'Låt tåget gå nu' };
const TITLE = { intro: 'Slutstation', hide: 'Tullen', search: 'Tullen', bags: 'Tullen', platform: 'Perrongen', end: 'Slutstation' };

export function admin(s, now, armed) {
  const g = { ...s.slutstation, now };
  const next = { ...NEXT, ride: g.stop ? 'Låt tåget rulla nu' : 'Nästa station', quizend: g.q && g.q.n + 1 < g.q.of ? 'Nästa fråga' : 'Till perrongen' }[g.step];
  const silent = g.step === 'quiz' && g.q.kind === 'musik' ? '<button class="btn ghost" data-do="ljud">Hörs ingen musik? Ta en melodi i stället</button>' : '';
  // Värden ser att ett lag har svarat men inte vad, så att värden själv kan spela med.
  const rows = s.teams.map((t) => `<div class="rrow" style="--c:${col(s, t.id)}"><div class="rn">${lag(s, t.id)}</div><div class="rd">${doing(g, t.id)}</div><b>${counted(s, g, t.id)}</b></div>`).join('');
  return `<section class="card"><h2>${TITLE[g.step] ?? `Resa ${g.journey + 1} av ${g.journeys}`}</h2><p class="muted">${what(s, g)}</p>${next ? `<button class="btn big2" data-do="next">${next}</button>` : ''}${silent}</section>
    <section class="card"><h2>Lagen</h2><div class="rrows">${rows}</div></section>${help(s, g)}${endButton(armed)}`;
}

function what(s, g) {
  switch (g.step) {
    case 'intro': return 'Lokföraren trycker på Avgång. Annars går tåget av sig självt.';
    case 'ride': return `${g.stop ? 'Tåget står stilla. ' : ''}${g.lage === 'blandat' ? `${kindName(g.kind)}. ` : ''}Sak ${g.station + 1} av 5, för ${g.points[g.station]} poäng: ${esc(g.trip.things.at(-1).name)}. ${esc(g.trip.clues.at(-1).text)}`;
    case 'arrive': return `Framme i ${esc(g.arrived.name)}. Lokföraren kör vidare, eller så går det av sig självt.`;
    case 'hide': return 'Varje lag gömmer sin sak i en av tre väskor, i mobilen.';
    case 'search': return 'Lagen frågar ut varandra och väljer en väska att öppna.';
    case 'bags': return 'Väskorna öppnas.';
    case 'quiz': return esc(g.q.text);
    case 'quizend': return esc(answerText(g.q));
    case 'platform': return 'Lokföraren trycker på Avgång. Annars går tåget av sig självt.';
    default: return winners(s, g.standings);
  }
}
function doing(g, id) {
  const k = g.tickets?.[id];
  switch (g.step) {
    case 'ride': return !k ? 'har inte bromsat' : `${k.done ? 'har biljett' : 'väljer'}, ${g.points[k.station]} poäng`;
    case 'hide': return g.bags[id].hidden ? 'har gömt' : 'gömmer';
    case 'search': return Object.values(g.bags).some((b) => b.by === id && b.chosen) ? 'har valt väska' : 'letar';
    case 'quiz': return g.done[id] ? 'klara' : g.answered[id] ? 'har svarat' : 'svarar';
    default: return '';
  }
}

// ---- ett lag utan mobil ----
// Laget väljs först, så att inget händer av ett tryck av misstag och så att värden inte ser andra lags svar.
let team = '';
let answer = null; // det värden senast svarade åt laget, och vilken fråga det gällde. Servern visar inte svaren för värden
let last = null;
const question = (g, id) => `${g.journey}:${g.q?.n}:${g.q?.text}:${id}`;
const others = (g, id) => (g.stop && g.stamp.open.includes(id) ? Object.entries(g.tickets).filter(([x, k]) => x !== id && k && !k.auto && k.at >= g.stop.at).map(([x]) => x) : []);
function canHelp(g, id) {
  const k = g.tickets?.[id];
  switch (g.step) {
    case 'ride': return !g.rush && (!k || !k.done || others(g, id).length > 0);
    case 'hide': case 'search': return true;
    case 'quiz': return !g.done[id];
    default: return false;
  }
}
function help(s, g) {
  last = s;
  const inner = helpCard(s, g);
  return inner ? `<section class="card" id="tg-hjalp">${inner}</section>` : '';
}
function helpCard(s, g) {
  if (!['ride', 'hide', 'search', 'quiz'].includes(g.step)) return '';
  const open = s.teams.filter((t) => canHelp(g, t.id));
  if (!open.some((t) => t.id === team)) team = '';
  if (!team) return `<h2>Ett lag utan mobil</h2>${open.length ? `<p class="muted">Välj laget, så gör du deras drag åt dem.</p><div class="gtwo">${open.map((t) => `<button class="btn ghost" data-ui="lag" data-team="${esc(t.id)}">${lag(s, t.id)}</button>`).join('')}</div>` : '<p class="muted">Alla lag är klara.</p>'}`;
  return `<h2>${lag(s, team)} utan mobil</h2><div class="tg tm tm-vard" style="--c:${col(s, team)}">${move(s, g)}</div><button class="btn ghost" data-ui="lag" data-team="">Tillbaka</button>`;
}
function move(s, g) {
  if (g.step === 'ride') {
    const k = g.host.tickets[team];
    const m = { team, stamp: g.host.stamps[team] ?? null, stampable: others(g, team) };
    return `${k && !k.done ? choose(s, g, k, team) : ''}${stampCards(s, g, m, team)}${stamped(s, g, m)}${k ? '' : `<button class="tm-broms" data-do="brake" data-team="${esc(team)}"><i></i><span><b>Nödbroms</b><small>tryck, ${g.points[g.station]} poäng</small></span></button>`}`;
  }
  if (g.step === 'hide') return `<p class="tm-text">Göm ${esc(g.bags[team].thing.name)} i en väska.</p>${bagKeys('hide', g.host.bags[team].hid, team)}`;
  if (g.step === 'search') {
    const [target, b] = Object.entries(g.bags).find(([, x]) => x.by === team);
    return `<p class="tm-text">${lag(s, target)} smugglar ${esc(b.thing.name)}. Vilken väska?</p>${bagKeys('open', g.host.bags[target].opened, team)}`;
  }
  const own = answer?.key === question(g, team) ? answer.a : null;
  return answerBox(s, g, team, own, g.done[team], team);
}

export function adminAfter(app, state, link) {
  last = state;
  if (app.dataset.tg) return;
  app.dataset.tg = '1';
  const redraw = () => { const card = app.querySelector('#tg-hjalp'); if (card && last?.slutstation) paint(card, helpCard(last, { ...last.slutstation, now: link.now() })); };
  app.addEventListener('click', (e) => {
    const b = e.target.closest('[data-ui]');
    if (b?.dataset.ui === 'foton') { fetchPhotos(app, b); return; }
    if (b?.dataset.ui === 'lag') { team = b.dataset.team; resetLetter(); redraw(); return; }
    if (e.target.closest('#tg-hjalp')) pressed(app, e, (a) => {
      answer = { key: question(last.slutstation, team), a };
      link.send({ t: 'answer', ...a, team });
      redraw();
    });
  });
}
async function fetchPhotos(app, button) {
  if (busy) return;
  busy = true;
  button.disabled = true;
  try {
    await fetchAll(last?.fotoJobb ?? [], store.get('adminKey') ?? '', (text) => { said = text; const p = app.querySelector('#tg-fotolage'); if (p) p.textContent = text; });
  } finally {
    busy = false;
    const again = app.querySelector('[data-ui=foton]');
    if (again) again.disabled = false;
  }
}
