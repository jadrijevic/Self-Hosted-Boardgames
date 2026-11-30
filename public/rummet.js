// Vyerna för Rummet svarar: storbild, mobil och värd. Varje funktion tar hela läget och ger tillbaka HTML.
import { esc } from './common.js';
import { lag, col, fmt, clock, winners, others, endButton } from './vy.js';

export const judge = false;

const RULES = 'En fråga om er som är här. Varje lag gissar hur många i rummet det stämmer på. Sedan räcker alla upp handen, och barnen räknar. Närmast får 2 poäng, exakt rätt 3.';

export function action(d) {
  switch (d.do) {
    case 'guess': case 'count': case 'setPeople': return { t: d.do, value: Number(d.v), team: d.team };
    case 'lockGuess': return { t: 'lockGuess', team: d.team };
    case 'next': case 'swap': case 'recount': case 'endGame': return { t: d.do };
    default: return null;
  }
}

export function locked(s) {
  return s.me?.role === 'team' && s.rummet?.step === 'guess';
}

const ask = (q) => `Hur många här ${esc(q.text)}`;
const head = (g) => `Fråga ${g.round + 1} av ${g.rounds}`;
const tryLine = (q) => (q.try ? '<p class="foot2">Prova! Den som klarar det räcker upp handen.</p>' : '');

export function speech(g) {
  const key = `${g.round}:${g.step}:${g.question?.id ?? ''}`;
  let text = '';
  if (g.step === 'intro') text = `Rummet svarar. ${RULES}`;
  else if (g.step === 'guess') text = `Hur många här ${g.question.text}`;
  else if (g.step === 'hands') text = `Räck upp handen nu, alla som ${g.question.text.replace(/\?$/, '')}. Barnen räknar.`;
  else if (g.step === 'end') text = 'Rummet svarar är slut.';
  return { key, text };
}

function rows(s, g) {
  return `<div class="rrows tight${s.teams.length > 4 ? ' two' : ''}">${s.teams.map((t) => {
    const x = g.guesses[t.id];
    const p = g.points?.[t.id];
    // Gissningen står i mitten. Till höger står bara det som räknas: poängen när de finns.
    let mid;
    if (g.step === 'guess') mid = x?.locked ? 'har låst' : 'gissar …';
    else if (!x?.locked) mid = 'ingen gissning';
    else mid = `gissade <b class="rg">${fmt(x.value)}</b>${g.step === 'score' ? ` · ${fmt(Math.abs(x.value - g.count))} ifrån` : ''}`;
    const own = g.step === 'guess' && x?.value != null ? fmt(x.value) : '';
    return `<div class="rrow" style="--c:${col(s, t.id)}"><div class="rn">${lag(s, t.id)}</div><div class="rd">${mid}</div><b class="pos">${p ? `+${p}` : own}</b></div>`;
  }).join('')}</div>`;
}
// Ställningen. Med after räknas rondens poäng in redan innan värden går vidare.
const board = (s, g, after = false) => `<div class="board">${s.teams.map((t) => `<div class="brow" style="--c:${col(s, t.id)}">Lag ${esc(t.name)} <b>${fmt(g.scores[t.id] + (after ? g.points?.[t.id] ?? 0 : 0))}</b></div>`).join('')}</div>`;

export function stage(s, now) {
  const g = s.rummet;
  if (g.step === 'intro') {
    return `<div class="ghead"><span>Rummet svarar</span><span class="tn">${g.rounds} frågor</span></div>
      <div class="taskbig">Hur många här har …?</div><p class="tasktext">${RULES}</p>
      <p class="foot2">Vi är ${g.people} i rummet. Värden startar.</p>`;
  }
  if (g.step === 'end') {
    return `<div class="ghead"><span>Rummet svarar är slut</span></div>
      <div class="taskbig">${winners(s, g.standings)}</div>${others(s, g.standings, 'poäng')}`;
  }
  const q = `<div class="rq">${ask(g.question)}</div>`;
  if (g.step === 'guess') return `<div class="ghead"><span>${head(g)}</span><span class="pill">${g.people} i rummet</span></div>${q}${clock(g.endsAt, now)}${rows(s, g)}<p class="foot2">Gissa på mobilen. Gissningarna visas när alla har låst.</p>`;
  if (g.step === 'hands') return `<div class="ghead"><span>${head(g)}</span></div>${q}<p class="over">Räck upp handen nu! Barnen räknar.</p>${tryLine(g.question)}${rows(s, g)}`;
  // Med fem eller sex lag får ställningen inte plats på storbilden. Den står på mobilerna och värdsidan.
  return `<div class="ghead"><span>${head(g)}</span></div>${q}<div class="rcount"><b>${fmt(g.count)}</b> händer</div>${rows(s, g)}${s.teams.length <= 4 ? board(s, g, true) : ''}`;
}

function stepper(value, action, team, max) {
  const b = (d, label) => `<button data-do="${action}" data-v="${Math.min(max, Math.max(0, value + d))}"${team ? ` data-team="${esc(team)}"` : ''}>${label}</button>`;
  return `<div class="stepper rstep">${b(-5, '−5')}${b(-1, '−')}<span class="num">${fmt(value)}</span>${b(1, '+')}${b(5, '+5')}</div>`;
}

export function player(s, now) {
  const g = s.rummet;
  const mine = s.me.role === 'team' ? s.me.team : null;
  const top = `<div class="phead" style="--c:${mine ? col(s, mine) : '#1B2430'}"><b>${mine ? lag(s, mine) : 'Publik'}</b><span>Rummet svarar · ${['intro', 'end'].includes(g.step) ? (g.step === 'end' ? 'slut' : 'snart börjar det') : head(g)}</span></div>`;
  if (g.step === 'intro') return `${top}<section class="card2"><p class="lbl">Hur många här har …?</p><p class="txt">${RULES}</p></section>`;
  if (g.step === 'end') {
    const row = mine ? g.standings.find((r) => r.team === mine) : null;
    return `${top}<section class="card2"><p class="lbl">${winners(s, g.standings)}</p>${row?.score ? `<p class="txt">Ni fick ${fmt(row.score)} poäng.</p>` : ''}</section>${others(s, g.standings, 'poäng')}`;
  }
  const q = `<section class="card2"><p class="lbl">${ask(g.question)}</p>${g.step === 'guess' ? clock(g.endsAt, now) : ''}`;
  if (g.step === 'guess' && mine) {
    const x = g.guesses[mine];
    return `${top}${q}${x.locked
      ? `<p class="txt">Ni gissade</p><div class="num">${fmt(x.value)}</div><p class="txt">Väntar på de andra lagen.</p>`
      : `<p class="txt">Vi är ${g.people} i rummet. Hur många?</p>${stepper(x.value, 'guess', null, g.people)}<button class="go" data-do="lockGuess">Lås gissningen</button><p class="txt">Låser ni inte i tid är ni utan gissning.</p>`}</section>`;
  }
  if (g.step === 'hands') return `${top}${q}<p class="txt">Räck upp handen nu! Barnen räknar.</p></section>${rows(s, g)}`;
  return `${top}${q}${g.step === 'score' ? `<div class="num">${fmt(g.count)}</div><p class="txt">händer</p>` : ''}</section>${rows(s, g)}${g.step === 'score' ? board(s, g, true) : ''}`;
}

export function admin(s, now, armed) {
  const g = s.rummet;
  let main = '';
  if (g.step === 'intro') {
    main = `<p class="muted">Hur många är ni i rummet? Gissningarna går upp till det antalet.</p>${stepper(g.people, 'setPeople', null, 40)}<button class="btn big2" data-do="next">Första frågan</button>`;
  } else if (g.step === 'guess') {
    main = `<p class="muted">${ask(g.question)}</p><button class="btn big2" data-do="next">Visa gissningarna nu</button>
      <button class="btn ghost" data-do="swap"${g.spare ? '' : ' disabled'}>Byt fråga</button><p class="muted">Frågan byts innan något lag har låst. Lag som inte har låst när tiden är ute är utan gissning.</p>`;
  } else if (g.step === 'hands') {
    main = `<p class="muted">${ask(g.question)} Räkna händerna och skriv in.</p>${stepper(g.count ?? 0, 'count', null, g.people)}<button class="btn big2" data-do="next">Godkänn ${fmt(g.count)}</button>`;
  } else if (g.step === 'score') {
    main = `<button class="btn big2" data-do="next">${g.round + 1 === g.rounds ? 'Till resultatet' : 'Nästa fråga'}</button><button class="btn ghost" data-do="recount">Räknade fel? Ändra antalet</button>`;
  } else main = `<p class="muted">${winners(s, g.standings)}</p>`;
  const proxy = g.step === 'guess' ? `<section class="card"><h2>Gissa åt ett lag</h2>${s.teams.filter((t) => !g.guesses[t.id].locked).map((t) => `
    <div class="gproxy"><div class="rowx" style="--c:${col(s, t.id)}"><div class="dot"></div><div class="grow">${lag(s, t.id)}</div></div>
    ${stepper(g.guesses[t.id].value, 'guess', t.id, g.people)}<button class="btn ghost" data-do="lockGuess" data-team="${esc(t.id)}">Lås ${fmt(g.guesses[t.id].value)}</button></div>`).join('') || '<p class="muted">Alla har låst.</p>'}<p class="muted">För lag utan mobil.</p></section>` : '';
  return `<section class="card"><h2>${['intro', 'end'].includes(g.step) ? 'Rummet svarar' : head(g)}</h2>${main}</section>
    ${proxy}
    ${g.step === 'intro' ? '' : `<section class="card"><h2>Ställning</h2>${board(s, g)}</section>`}
    ${endButton(armed)}`;
}
