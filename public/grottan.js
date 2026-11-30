// Vyerna för Grottan: storbild, mobil och värd. Varje funktion tar hela läget och ger tillbaka HTML.
// Mobilen visar allt som storbilden visar.
import { esc } from './common.js';
import { lag, col, fmt, clock, winners, others, endButton } from './vy.js';

export const judge = false; // Grottan har ingen kontrollant

const GEM = '<svg class="gem" viewBox="0 0 60 60" aria-hidden="true"><path d="M14 8H46L56 24L30 54L4 24Z" fill="#2BB3A3"/><path d="M14 8H46L38 24H22Z" fill="#fff" opacity=".42"/></svg>';
// Varje fara har en egen bild och färg, så att två lika faror syns utan att man läser.
const HAZ = { ras: ['🪨', '#6B5B4B'], orm: ['🐍', '#2E7D4F'], spindel: ['🕷️', '#4B3B6B'], eld: ['🔥', '#B8461F'], vatten: ['🌊', '#2563A8'] };
const haz = (id) => HAZ[id] ?? ['!', '#3A2620'];
const RULES = 'Alla lag går in i grottan. Efter varje kort väljer ni i hemlighet: stanna kvar eller gå hem. Skatter delas lika mellan lagen som är kvar. Kommer samma fara två gånger tappar lagen i grottan allt de bär. Det ni har burit hem är ert.';

export function action(d) {
  switch (d.do) {
    case 'stay': case 'home': return { t: d.do, team: d.team };
    case 'next': case 'endGame': return { t: d.do };
    default: return null;
  }
}

// Medan laget väljer går det inte att byta lag på mobilen.
export function locked(s) {
  const g = s.grottan;
  return s.me?.role === 'team' && g?.step === 'choose' && g.inside.includes(s.me.team);
}

const head = (g) => `Expedition ${g.expedition + 1} av ${g.expeditions}`;
const card = (c, hot) => (c.kind === 'skatt'
  ? `<div class="gcard"><b>${c.value}</b>${c.left ? `<small>${c.left} kvar</small>` : ''}</div>`
  : `<div class="gcard fara${hot ? ' hot' : ''}" style="background:${haz(c.hazard)[1]}"><span class="hz">${haz(c.hazard)[0]}</span><small>${esc(c.name)}</small></div>`);
// Stigen: de senaste korten. Äldre kort räknas ihop, och farorna som har synts står ovanför.
const SHOWN = 9;
function path(g) {
  const hidden = Math.max(0, g.path.length - SHOWN);
  const cards = g.path.slice(hidden).map((c, i) => card(c, g.step === 'bust' && hidden + i === g.path.length - 1)).join('');
  return `<div class="gpath">${hidden ? `<div class="gcard more"><b>+${hidden}</b><small>kort</small></div>` : ''}${cards}</div>`;
}
const hazards = (g) => g.seen.map((h) => `<span class="pill hz" style="background:${haz(h)[1]}">${haz(h)[0]} ${esc(g.path.find((c) => c.hazard === h)?.name ?? h)}</span>`).join('');

function status(g, id) {
  if (g.inside.includes(id)) {
    if (g.step === 'choose') return g.choices[id] ? 'har valt' : 'väljer …';
    return 'i grottan';
  }
  return 'hemma';
}

// Lagen: var de är, vad de bär och vad de har burit hem.
function board(s, g) {
  return `<div class="rrows tight gboard${s.teams.length > 4 ? ' two' : ''}">${s.teams.map((t) => `
    <div class="rrow" style="--c:${col(s, t.id)}">
      <div class="rn">${lag(s, t.id)}</div>
      <div class="rd">${status(g, t.id)}${g.inside.includes(t.id) ? ` · bär ${fmt(g.pack[t.id])}` : ''}</div>
      <b>${fmt(g.tent[t.id])}</b>
    </div>`).join('')}</div>`;
}

function news(s, g) {
  if (g.step === 'turn') {
    if (!g.left.length) return 'Alla stannade kvar.';
    return g.left.map((l) => `${lag(s, l.team)} gick hem med ${fmt(l.got)}.`).join(' ');
  }
  // Vid ras: vilka lag som var kvar och tappade. Efter expeditionen: varför den tog slut.
  const lost = (b) => Object.keys(b.lost).map((id) => lag(s, id)).join(', ');
  if (g.step === 'bust') return `${esc(g.bust.name)} igen! ${lost(g.bust) || 'Lagen i grottan'} tappar det de bar.`;
  if (g.step === 'camp') return `${g.bust ? `${esc(g.bust.name)} två gånger.` : 'Alla gick hem.'} Expeditionen är slut. Värden startar nästa.`;
  const last = g.path.at(-1);
  if (!last) return '';
  return last.kind === 'skatt' ? `Skatt: ${last.value}. Delas på ${g.inside.length} lag${last.left ? `, ${last.left} blir kvar på stigen` : ''}.` : `Fara: ${esc(last.name)}. Kommer den igen tappar ni det ni bär.`;
}

export function speech(g) {
  const key = `${g.expedition}:${g.step}:${g.path.length}`;
  const last = g.path.at(-1);
  let text = '';
  if (g.step === 'intro') text = `Grottan. ${RULES}`;
  else if (g.step === 'choose' && last) text = last.kind === 'skatt' ? `Skatt, ${last.value}.` : `Fara. ${last.name}.`;
  else if (g.step === 'bust') text = `${g.bust.name} igen! Lagen i grottan tappar allt de bar.`;
  else if (g.step === 'camp') text = 'Expeditionen är slut.';
  else if (g.step === 'end') text = 'Grottan är slut.';
  return { key, text };
}

export function stage(s, now) {
  const g = s.grottan;
  if (g.step === 'intro') {
    return `<div class="ghead"><span>Grottan</span><span class="tn">${g.expeditions} expeditioner</span></div>
      <div class="taskbig">Stanna kvar, eller gå hem?</div>
      <p class="tasktext">${RULES}</p>
      <p class="foot2">Värden startar första expeditionen.</p>`;
  }
  if (g.step === 'end') {
    return `<div class="ghead"><span>Grottan är slut</span></div>
      <div class="taskbig">${winners(s, g.standings)}</div>
      ${others(s, g.standings, 'skatter')}`;
  }
  return `<div class="ghead"><span>${head(g)}</span>${hazards(g)}${g.onPath ? `<span class="pill">${g.onPath} kvar på stigen</span>` : ''}</div>
    ${path(g)}
    <div class="gmid"><p class="gnews${g.step === 'bust' ? ' bad' : ''}">${news(s, g)}</p>${g.step === 'choose' ? clock(g.endsAt, now) : ''}</div>
    ${board(s, g)}
    ${g.step === 'choose' ? '<p class="foot2">Stanna eller gå hem? Välj på mobilen. Den som inte väljer stannar.</p>' : ''}`;
}

export function player(s, now) {
  const g = s.grottan;
  const me = s.me;
  const mine = me.role === 'team' ? me.team : null;
  const top = `<div class="phead" style="--c:${mine ? col(s, mine) : '#1B2430'}"><b>${mine ? lag(s, mine) : 'Publik'}</b><span>Grottan · ${g.step === 'intro' ? 'snart börjar det' : g.step === 'end' ? 'slut' : head(g)}</span></div>`;
  if (g.step === 'intro') return `${top}<section class="card2"><p class="lbl">Stanna kvar, eller gå hem?</p><p class="txt">${RULES}</p></section>`;
  if (g.step === 'end') {
    const row = mine ? g.standings.find((r) => r.team === mine) : null;
    return `${top}<section class="card2"><p class="lbl">${winners(s, g.standings)}</p>${row?.score ? `<p class="txt">Ni bar hem ${fmt(row.score)} skatter.</p>` : ''}</section>${others(s, g.standings, 'skatter')}`;
  }
  const last = g.path.at(-1);
  let mid = '';
  if (mine && g.step === 'choose' && g.inside.includes(mine)) {
    const c = g.choices[mine];
    mid = `<section class="card2">
      <p class="lbl">${last ? (last.kind === 'skatt' ? `Skatt: ${last.value}` : `Fara: ${esc(last.name)}`) : ''}</p>
      <p class="txt">Ni bär ${fmt(g.pack[mine])}. Hemma har ni ${fmt(g.tent[mine])}.</p>
      ${clock(g.endsAt, now)}
      <button class="opt gopt${c === 'stanna' ? ' on' : ''}" data-do="stay">${CAVE}Stanna kvar</button>
      <button class="opt gopt${c === 'hem' ? ' on' : ''}" data-do="home">${HOME}Gå hem</button>
      <p class="txt">${c ? 'Ni kan ändra er tills alla har valt.' : 'Väljer ni inte stannar ni kvar.'}</p>
    </section>`;
  } else if (mine && !g.inside.includes(mine) && ['choose', 'turn'].includes(g.step)) {
    mid = `<section class="card2"><p class="lbl">Ni är hemma</p><p class="txt">Ni har ${fmt(g.tent[mine])} skatter. Vänta tills expeditionen är slut.</p></section>`;
  } else {
    mid = `<section class="card2"><p class="lbl${g.step === 'bust' ? ' bad' : ''}">${news(s, g)}</p></section>`;
  }
  return `${top}${mid}${path(g)}${board(s, g)}`;
}

const CAVE = '<svg class="gico" viewBox="0 0 60 60" aria-hidden="true"><path d="M4 56V32C4 14 16 4 30 4s26 10 26 28v24Z" fill="currentColor"/><path d="M20 56V38c0-7 4-11 10-11s10 4 10 11v18Z" fill="#fff" opacity=".45"/></svg>';
const HOME = '<svg class="gico" viewBox="0 0 60 60" aria-hidden="true"><path d="M4 30L30 6L56 30H48V56H12V30Z" fill="currentColor"/><rect x="24" y="36" width="12" height="20" fill="#fff" opacity=".6"/></svg>';

export function admin(s, now, armed) {
  const g = s.grottan;
  const NEXT = { intro: 'Gå in i grottan', camp: 'Nästa expedition', choose: 'Avgör nu', turn: 'Nästa kort', bust: 'Avsluta expeditionen' };
  const main = NEXT[g.step] ? `<button class="btn big2" data-do="next">${NEXT[g.step]}</button>` : '';
  const help = { choose: 'Lagen som inte har valt stannar kvar.', turn: 'Går vidare av sig själv efter fem sekunder.', bust: 'Går vidare av sig själv.' }[g.step] ?? '';
  const proxy = g.step === 'choose' ? `<section class="card"><h2>Välj åt ett lag</h2>${g.inside.map((id) => `
    <div class="gproxy" style="--c:${col(s, id)}"><div class="rowx"><div class="dot"></div><div class="grow">${lag(s, id)} <span class="muted">${g.choices[id] ?? 'inte valt'}</span></div></div>
      <div class="gtwo"><button class="btn ghost" data-do="stay" data-team="${esc(id)}">Stanna</button><button class="btn ghost" data-do="home" data-team="${esc(id)}">Hem</button></div></div>`).join('')}
    <p class="muted">För lag utan mobil.</p></section>` : '';
  return `<section class="card"><h2>${g.step === 'intro' ? 'Grottan' : g.step === 'end' ? 'Grottan är slut' : head(g)}</h2>
      <p class="muted">${g.step === 'end' ? winners(s, g.standings) : news(s, g) || RULES}</p>${main}<p class="muted">${help}</p></section>
    ${proxy}
    <section class="card"><h2>Lagen</h2>${board(s, g)}</section>
    ${endButton(armed)}`;
}
