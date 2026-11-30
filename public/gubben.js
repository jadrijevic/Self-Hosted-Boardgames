// Vyerna för Gubben: storbild, mobil med rityta, och värd. Varje funktion tar hela läget och ger tillbaka HTML.
import { esc } from './common.js';
import { lag, col, fmt, clock, winners, others, endButton } from './vy.js';

export const judge = false;

const RULES = 'Varje lag ritar en gubbe i tre delar: huvud, kropp och ben. Den som ritar får ett hemligt ord och ser bara kanten av delen innan. Sedan visas gubbarna, och de andra lagen gissar orden. Rätt gissning ger en poäng till laget som gissade och en till laget som ritade.';
const W = 1000;
const H = 600;

export function action(d) {
  switch (d.do) {
    case 'undoStroke': case 'clearPart': case 'donePart': case 'next': case 'endGame': return { t: d.do };
    case 'answer': return { t: 'answer', part: Number(d.part), word: d.word };
    default: return null;
  }
}

export function locked(s) {
  return s.me?.role === 'team' && ['draw', 'guess'].includes(s.gubben?.step);
}

// Ett drag är [x, y, x, y, …] i ritytans enheter.
const line = (pts, dy = 0) => `<polyline points="${pts.map((v, i) => (i % 2 ? v + dy : v)).join(' ')}"/>`;
// Hela gubben: tre delar staplade.
// En bild till varje ord, så att den som inte läser säkert ändå kan rita och gissa.
const PIC = { katt: '🐱', tomte: '🎅', robot: '🤖', drake: '🐉', pirat: '🏴‍☠️', kanin: '🐰', uggla: '🦉', lejon: '🦁', häxa: '🧙', kung: '🤴', gris: '🐷', hund: '🐶', haj: '🦈', snögubbe: '⛄', prinsessa: '👸', älg: '🦌',
  riddare: '🛡️', ballerina: '🩰', julgran: '🎄', astronaut: '🧑‍🚀', kock: '🧑‍🍳', dykare: '🤿', pepparkaka: '🍪', brandman: '🧑‍🚒', sköldpadda: '🐢', raket: '🚀', glass: '🍦', ängel: '👼', pingvin: '🐧', ko: '🐮', cowboy: '🤠', paket: '🎁',
  anka: '🦆', häst: '🐴', bläckfisk: '🐙', skidåkare: '⛷️', cykel: '🚲', fågel: '🐦', groda: '🐸', spindel: '🕷️', rullskridskor: '🛼', dinosaurie: '🦕', elefant: '🐘', sjöjungfru: '🧜', tåg: '🚂', kängor: '🥾', fotboll: '⚽', gungstol: '🪑' };
export const pic = (w) => (PIC[w] ? `<i class="pic">${PIC[w]}</i>` : '');
// Tre prickar visar hur många delar laget har gissat på.
const dots = (n) => `<span class="dots">${'●'.repeat(n)}${'○'.repeat(3 - n)}</span>`;

// Svaga streckade linjer visar var huvud, kropp och ben möts.
const seams = `<line class="seam" x1="0" y1="${H}" x2="${W}" y2="${H}"/><line class="seam" x1="0" y1="${H * 2}" x2="${W}" y2="${H * 2}"/>`;
export function figure(parts, cls = 'gub') {
  return `<svg class="${cls}" viewBox="0 0 ${W} ${H * 3}" preserveAspectRatio="xMidYMid meet" aria-hidden="true"><rect width="${W}" height="${H * 3}" fill="#fff"/>${seams}<g class="ink">${parts.map((p, k) => p.map((s) => line(s, k * H)).join('')).join('')}</g></svg>`;
}

export function speech(g) {
  const key = `${g.step}:${g.part}:${g.showing ?? ''}`;
  let text = '';
  if (g.step === 'intro') text = `Gubben. ${RULES}`;
  else if (g.step === 'draw') text = `Rita ${g.parts[g.part].name.toLowerCase()}et. Ordet står på mobilen.`.replace('kroppet', 'kroppen').replace('benet', 'benen');
  else if (g.step === 'guess') text = 'Vad föreställer delarna? Gissa på mobilen.';
  else if (g.step === 'end') text = 'Gubben är slut. Gubbarna sparas i galleriet.';
  return { key, text };
}

const partName = (g) => g.parts[g.part].name.toLowerCase();
const progress = (s, g) => `<div class="board">${s.teams.map((t) => `<div class="brow" style="--c:${col(s, t.id)}">Lag ${esc(t.name)} <b>${g.done[t.id] ? 'klar' : 'ritar …'}</b></div>`).join('')}</div>`;

function revealRows(s, g) {
  return `<div class="gwords">${g.parts.map((p, k) => {
    const right = Object.entries(g.answers).filter(([, a]) => a[k] === g.words[k]).map(([id]) => lag(s, id));
    return `<div class="gw"><small>${esc(p.name)}</small><b>${pic(g.words[k])}${esc(g.words[k])}</b><span>${right.length ? right.join(', ') : 'ingen gissade rätt'}</span></div>`;
  }).join('')}</div>`;
}

export function stage(s, now) {
  const g = s.gubben;
  if (g.step === 'intro') {
    return `<div class="ghead"><span>Gubben</span><span class="tn">${s.teams.length} gubbar</span></div>
      <div class="taskbig">Rita en del var.</div><p class="tasktext">${RULES}</p><p class="foot2">Värden startar.</p>`;
  }
  if (g.step === 'draw') {
    return `<div class="ghead"><span>Del ${g.part + 1} av 3: ${esc(g.parts[g.part].name)}</span></div>
      <div class="taskbig">Rita ${partName(g)}</div>
      <p class="tasktext">Ordet står på lagets mobil. Ni ser bara kanten av delen innan.</p>
      ${clock(g.endsAt, now)}${progress(s, g)}`;
  }
  if (g.step === 'guess' || g.step === 'reveal') {
    const side = g.step === 'guess'
      ? `<p class="tasktext">Vad föreställer huvudet, kroppen och benen? Gissa på mobilen.</p>${clock(g.endsAt, now)}
         <div class="board">${s.teams.filter((t) => t.id !== g.showing).map((t) => `<div class="brow" style="--c:${col(s, t.id)}">Lag ${esc(t.name)} <b>${dots(g.answered[t.id] ?? 0)}</b></div>`).join('')}</div>`
      : revealRows(s, g);
    return `<div class="ghead"><span>Gubbe ${g.number} av ${s.teams.length}</span><span class="tn">ritad av ${lag(s, g.showing)}</span></div>
      <div class="gshow">${figure(g.drawing)}<div class="gside">${side}</div></div>`;
  }
  return `<div class="ghead"><span>Gubben är slut</span><span class="tn">${winners(s, g.standings)}</span></div>
    <div class="gall">${(g.all ?? []).map((x) => `<figure style="--c:${col(s, x.team)}">${figure(x.parts)}<figcaption>${esc(s.teams.find((t) => t.id === x.team)?.name)}<small>${fmt(g.standings?.find((r) => r.team === x.team)?.score ?? 0)} poäng</small></figcaption></figure>`).join('')}</div>`;
}

// Ritytan: delen innan syns som en remsa ovanför, och det ritade syns under fingret.
function pad(g) {
  const strip = g.above ? `<svg class="gstrip" viewBox="0 ${H - g.size.strip} ${W} ${g.size.strip}" preserveAspectRatio="none" aria-hidden="true"><g class="ink">${g.above.map((s) => line(s)).join('')}</g></svg>` : '';
  return `<div class="gpad-wrap">${strip}<svg class="gpad" data-pad viewBox="0 0 ${W} ${H}" aria-label="Rityta"><rect width="${W}" height="${H}" fill="#fff"/><g class="ink">${g.mine.map((s) => line(s)).join('')}</g><g class="ink live"></g></svg></div>`;
}

export function player(s, now) {
  const g = s.gubben;
  const mine = s.me.role === 'team' ? s.me.team : null;
  const top = `<div class="phead" style="--c:${mine ? col(s, mine) : '#1B2430'}"><b>${mine ? lag(s, mine) : 'Publik'}</b><span>Gubben</span></div>`;
  if (g.step === 'intro') return `${top}<section class="card2"><p class="lbl">Rita en del var.</p><p class="txt">${RULES}</p></section>`;
  if (g.step === 'draw') {
    if (!mine) return `${top}<section class="card2"><p class="lbl">Lagen ritar ${partName(g)}</p>${clock(g.endsAt, now)}</section>${progress(s, g)}`;
    if (g.done[mine]) return `${top}<section class="card2"><p class="lbl">Klart!</p><p class="txt">Väntar på de andra lagen. ${g.part < 2 ? 'Ge mobilen till den som ritar nästa del.' : ''}</p>${clock(g.endsAt, now)}</section>`;
    return `${top}<section class="card2 gdraw">
      <p class="txt">Del ${g.part + 1} av 3. Rita ${partName(g)} som en</p>
      <p class="gword">${pic(g.word)}${esc(g.word)}</p>
      <p class="txt">Visa inte ordet för de andra lagen. ${g.above ? 'Strecken överst är kanten av delen innan: fortsätt från dem.' : ''}</p>
      ${pad(g)}
      <div class="gtwo"><button class="btn ghost" data-do="undoStroke">Ångra</button><button class="btn ghost" data-do="clearPart">Sudda allt</button></div>
      <button class="go" data-do="donePart">Klar</button>${clock(g.endsAt, now)}</section>`;
  }
  if (g.step === 'guess') {
    const fig = `<div class="gphone">${figure(g.drawing)}</div>`;
    if (!mine) return `${top}<section class="card2"><p class="lbl">${lag(s, g.showing)} ritade den här</p>${fig}${clock(g.endsAt, now)}</section>`;
    if (mine === g.showing) return `${top}<section class="card2"><p class="lbl">Er gubbe visas</p>${fig}<p class="txt">De andra lagen gissar. Säg ingenting!</p>${clock(g.endsAt, now)}</section>`;
    const my = g.myAnswers ?? [];
    return `${top}<section class="card2"><p class="lbl">Vad föreställer delarna?</p>${fig}${clock(g.endsAt, now)}</section>
      ${g.parts.map((p, k) => `<section class="card2"><p class="lbl">${esc(p.name)}</p><div class="gopts">${g.options[k].map((w) => `<button class="opt${my[k] === w ? ' on' : ''}" data-do="answer" data-part="${k}" data-word="${esc(w)}">${pic(w)}${esc(w)}</button>`).join('')}</div></section>`).join('')}`;
  }
  if (g.step === 'reveal') {
    const p = mine ? g.points[mine] : null;
    return `${top}<section class="card2"><p class="lbl">${lag(s, g.showing)} ritade</p><div class="gphone">${figure(g.drawing)}</div>${p ? `<p class="txt">Ni fick ${p} poäng.</p>` : ''}</section>${revealRows(s, g)}`;
  }
  const row = mine ? g.standings.find((r) => r.team === mine) : null;
  return `${top}<section class="card2"><p class="lbl">${winners(s, g.standings)}</p>${row?.score ? `<p class="txt">Ni fick ${fmt(row.score)} poäng.</p>` : ''}<p class="txt">Alla gubbar finns i galleriet.</p></section>${others(s, g.standings, 'poäng')}`;
}

export function admin(s, now, armed) {
  const g = s.gubben;
  const NEXT = { intro: 'Börja rita', draw: g.part < 2 ? 'Nästa del nu' : 'Visa gubbarna nu', guess: 'Visa orden nu', reveal: g.number === s.teams.length ? 'Till resultatet' : 'Nästa gubbe' };
  const body = g.step === 'draw' ? progress(s, g)
    : ['guess', 'reveal'].includes(g.step) ? `<p class="muted">Gubbe ${g.number} av ${s.teams.length}, ritad av ${lag(s, g.showing)}.</p><div class="gphone">${figure(g.drawing)}</div>${g.step === 'reveal' ? revealRows(s, g) : ''}`
      : g.step === 'end' ? `<p class="muted">${winners(s, g.standings)}. Gubbarna är sparade i galleriet.</p>` : `<p class="muted">${RULES}</p>`;
  const help = { draw: 'Delen byts av sig själv när alla lag är klara eller tiden är ute.', guess: 'Orden visas när alla har gissat eller tiden är ute.' }[g.step] ?? '';
  return `<section class="card"><h2>${g.step === 'draw' ? `Del ${g.part + 1} av 3: ${esc(g.parts[g.part].name)}` : 'Gubben'}</h2>${body}
      ${NEXT[g.step] ? `<button class="btn big2" data-do="next">${NEXT[g.step]}</button>` : ''}<p class="muted">${help}</p></section>
    <section class="card"><h2>Ställning</h2><div class="board">${s.teams.map((t) => `<div class="brow" style="--c:${col(s, t.id)}">Lag ${esc(t.name)} <b>${fmt(g.scores[t.id])}</b></div>`).join('')}</div></section>
    ${endButton(armed)}`;
}

// Ritandet. Draget som pågår finns här, inte i läget, så att det överlever att sidan ritas om.
// Det skickas när fingret lyfts, i bitar som håller sig under serverns gräns för ett meddelande.
let live = null;
let bound = false;
const MAX = 280;
const near = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]) < 6;

export function after(app, state, link) {
  const draw = () => {
    const g = app.querySelector('[data-pad] .live');
    if (g) g.innerHTML = live && live.length > 2 ? line(live) : '';
  };
  draw();
  if (bound) return;
  bound = true;
  const at = (e) => {
    const pad = app.querySelector('[data-pad]');
    if (!pad) return null;
    const r = pad.getBoundingClientRect();
    const x = Math.round(((e.clientX - r.left) / r.width) * W);
    const y = Math.round(((e.clientY - r.top) / r.height) * H);
    return [Math.min(W, Math.max(0, x)), Math.min(H, Math.max(0, y))];
  };
  app.addEventListener('pointerdown', (e) => {
    if (!e.target.closest('[data-pad]')) return;
    e.preventDefault();
    live = at(e);
    draw();
  });
  window.addEventListener('pointermove', (e) => {
    if (!live) return;
    const p = at(e);
    if (!p || near(p, live.slice(-2))) return;
    live.push(...p);
    draw();
  });
  const up = () => {
    if (!live) return;
    const pts = live.length === 2 ? [...live, live[0] + 1, live[1]] : live; // en prick blir ett kort streck
    for (let i = 0; i < pts.length - 2; i += (MAX - 1) * 2) link.send({ t: 'stroke', points: pts.slice(i, i + MAX * 2) });
    live = null;
  };
  window.addEventListener('pointerup', up);
  window.addEventListener('pointercancel', up);
}
