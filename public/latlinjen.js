// Vyerna för Låtlinjen: storbild, mobil och värd. Varje funktion tar hela läget och ger tillbaka HTML.
// Storbilden visar lagens tidslinjer som kort med år. När svaret kommer virvlar trummorna, året vänds
// fram och den nya låten glider in där den hör hemma, eller faller ur linjen där laget lade den.
import { esc } from './common.js';
import { lag, col, fmt, clock, winners, endButton } from './vy.js';
import * as SFX from './slutstation-ljud.js';

export const judge = false;

const DRUM_MS = 1600; // trumvirvel innan året syns
const CARDS_MS = 2300; // korten rör sig
const STAGGER_MS = 300; // lag för lag
const NEXT_AFTER_MS = 6000; // samma som spelets NEXT_AFTER_MS

// Färgen följer året, från 1950-talets rött till 2020-talets lila.
const hue = (y) => Math.round(Math.max(0, Math.min(1, (y - 1950) / 76)) * 290);
const ms = (at, now, plus = 0) => `${(at ?? now) + plus - now}ms`;
const head = (g) => `Låt ${g.round + 1}`;
const count = (g, id) => g.lines[id]?.length ?? 0;

const RULES = (g) => [
  'En låt spelas i högtalaren. Lägg den där den hör hemma i er tidslinje på mobilen.',
  `Hamnar den rätt stannar den kvar. Först till ${g.target} låtar vinner.`,
  g.music ? 'Gissa artisten också. Rätt ger en pollett, och tre polletter köper en låt.' : 'Ingen högtalare är vald, så låten står på skärmen. Gissa året.',
];

export function action(d) {
  switch (d.do) {
    case 'place': return { t: 'place', slot: Number(d.slot), team: d.team };
    case 'artist': return { t: 'artist', name: d.name, team: d.team };
    case 'buy': return { t: 'buy', on: d.on === '1', team: d.team };
    case 'lock': return { t: 'lock', team: d.team };
    case 'next': case 'replay': case 'skip': case 'endGame': return { t: d.do };
    case 'setLage': return { t: 'setLage', lage: d.lage };
    case 'setMal': return { t: 'setMal', n: Number(d.n) };
    case 'setHogtalare': return { t: 'setHogtalare', id: d.id ?? '' };
    default: return null;
  }
}

export function locked(s) {
  return s.me?.role === 'team' && s.latlinjen?.step === 'listen';
}

export function speech() {
  return null; // låten spelar, så storbilden tiger
}

// ---- delar ----

// Med fler än åtta kort i en linje står året kort (’87), så att det får plats i full storlek.
const card = (c, cls = '', extra = '', short = false) => `<div class="ll-card${cls}" style="--h:${hue(c.year)}${extra}"><b>${short ? `’${String(c.year).slice(2)}` : c.year}</b></div>`;
const tokens = (n) => (n ? `<span class="ll-tok" title="polletter">${n}</span>` : '');
const vinyl = (spin, label = '?') => `<div class="ll-vinyl${spin ? ' spin' : ''}" aria-hidden="true"><div class="ll-label">${esc(label)}</div></div>`;
const eq = () => `<div class="ll-eq" aria-hidden="true">${Array.from({ length: 7 }, (_, k) => `<i style="--k:${k}"></i>`).join('')}</div>`;
const between = (line, k) => {
  if (!line.length) return 'Var som helst';
  if (k === 0) return `Före ${line[0].year}`;
  if (k === line.length) return `Efter ${line.at(-1).year}`;
  return `Mellan ${line[k - 1].year} och ${line[k].year}`;
};
const songLine = (c) => `${esc(c.title)} · ${esc(c.artist)}`;

// Lagens linjer under svaret: den nya låten med där laget lade den, och om det var rätt.
function revealLine(g, id) {
  const line = g.lines[id] ?? [];
  const r = g.result?.[id];
  const short = line.length + (r?.placed || r?.right ? 1 : 0) > 8;
  const cards = line.map((c) => card(c, '', '', short));
  if (r?.right) cards.splice(r.at, 0, card(g.song, ` ll-new ok${r.bought ? ' bought' : ''}`, ';--d:var(--dd)', short));
  else if (r?.placed) cards.splice(r.slot, 0, card(g.song, ' ll-new miss', ';--d:var(--dd)', short));
  return cards.join('');
}

function rows(s, g, now) {
  const many = s.teams.length > 4 ? ' many' : '';
  return `<div class="ll-rows${many}">${s.teams.map((t, k) => {
    const p = g.picks[t.id];
    const r = g.result?.[t.id];
    // Statusen är ett tecken före antalet: klar medan lagen lyssnar, rätt eller fel när svaret kommer.
    let mark = '';
    let line;
    if (g.step === 'reveal') {
      line = revealLine(g, t.id);
      mark = r?.right ? '✓' : '✕';
    } else {
      const l = g.lines[t.id] ?? [];
      line = l.map((c) => card(c, '', '', l.length > 8)).join('');
      if (g.step === 'listen' && p?.locked) mark = '✓';
    }
    const was = count(g, t.id);
    const n = g.step === 'reveal' && r?.right ? `<span class="was">${was}/${g.target}</span><span class="now">${was + 1}/${g.target}</span>` : `${was}/${g.target}`;
    const award = g.step === 'end' ? `<span class="ll-award">${esc(g.awards?.[t.id]?.text ?? '')}</span>` : '';
    const dd = ms(g.revealAt, now, CARDS_MS + k * STAGGER_MS);
    return `<div class="ll-row${g.step === 'reveal' && r ? (r.right ? ' ok' : r.placed ? ' miss' : '') : ''}${p?.locked && g.step === 'listen' ? ' done' : ''}" style="--c:${col(s, t.id)};--dd:${dd}">
      <div class="ll-team">${lag(s, t.id)}</div>
      <div class="ll-line">${line}</div>
      <div class="ll-st">${mark ? `<span class="ll-mark">${mark}</span>` : ''}<b class="ll-n">${n}</b>${tokens(g.tokens[t.id])}</div>${award}
    </div>`;
  }).join('')}</div>`;
}

function stageButton(g, now) {
  if (g.step === 'intro') return '<button class="ss-lok ll-lok" data-stage="lok" style="--p:0ms">Starta: tryck här eller på mellanslag</button>';
  if (g.step !== 'reveal') return '';
  return `<button class="ss-lok ll-lok" data-stage="lok" style="--p:${ms(g.revealAt, now, NEXT_AFTER_MS)}">${g.over ? 'Till slutet' : 'Nästa låt'} (mellanslag)</button>`;
}

const reached = (s, g) => s.teams.filter((t) => count(g, t.id) + (g.result?.[t.id]?.right ? 1 : 0) >= g.target);

// ---- storbild ----

export function stage(s, now) {
  const g = s.latlinjen;
  if (g.step === 'intro') {
    const first = Object.values(g.lines)[0]?.[0];
    return `<div class="ll ll-intro"><div class="ll-hero">${vinyl(true, '♪')}<div><div class="ll-big">Låtlinjen</div><p class="ll-sub">Vilket år kom låten?</p></div></div>
      <ol class="ll-rules">${RULES(g).map((r) => `<li>${esc(r)}</li>`).join('')}</ol>
      ${first ? `<div class="ll-first">Alla börjar med ${card(first)}<span>${songLine(first)}</span></div>` : ''}${stageButton(g, now)}</div>`;
  }
  if (g.step === 'end') {
    return `<div class="ll ll-end"><div class="ll-winner">${winners(s, g.standings)}</div>${rows(s, g, now)}${confetti()}</div>`;
  }
  if (g.step === 'listen') {
    const text = g.textOnly && g.song ? `<p class="ll-song">${esc(g.song.title)}</p><p class="ll-artist">${esc(g.song.artist)}</p>` : `<p class="ll-q">Vilket år kom den?</p>${g.music ? eq() : ''}`;
    return `<div class="ll ll-listen"><div class="ll-top">${vinyl(!g.textOnly)}<div class="ll-now"><p class="ll-kicker">${head(g)}${g.textOnly && g.music ? ' · musiken hörs inte' : ''}</p>${text}</div>${clock(g.endsAt, now)}</div>${rows(s, g, now)}</div>`;
  }
  // Svaret
  const d = ms(g.revealAt, now, DRUM_MS);
  const win = g.over ? reached(s, g) : [];
  const who = win.length === 1 ? lag(s, win[0].id) : win.length === s.teams.length ? 'Alla lag' : `${win.length} lag`;
  const over = win.length ? `<div class="ll-over" style="--d:${ms(g.revealAt, now, CARDS_MS + s.teams.length * STAGGER_MS + 600)}">${who} når ${g.target}!</div>` : '';
  const top = `<div class="ll-top ll-ans" style="--d:${d}">${vinyl(true, '♪')}<div class="ll-yearbox"><span class="ll-qm">?</span><span class="ll-y">${g.song.year}</span></div>
    <div class="ll-now ll-stack"><div class="ll-info"><p class="ll-song">${esc(g.song.title)}</p><p class="ll-artist">${esc(g.song.artist)}</p></div>${over}</div></div>`;
  return `<div class="ll ll-reveal">${top}${rows(s, g, now)}${stageButton(g, now)}</div>`;
}

const confetti = () => `<span class="ll-conf" aria-hidden="true">${Array.from({ length: 36 }, (_, k) => `<i style="--k:${k};--x:${(k * 37) % 95}vw;--h:${(k * 47) % 290}"></i>`).join('')}</span>`;

export function stageKey(key, s) {
  const g = s.latlinjen;
  if (!g || ![' ', 'Enter', 'lok'].includes(key) || !['intro', 'reveal'].includes(g.step)) return null;
  return { t: 'lok' };
}

// Storbildens ljud, en gång per händelse. Det som hände för mer än några sekunder sedan spelas inte i efterhand.
const heard = new Set();
function once(key, at, now, play, within = 4000) {
  if (heard.has(key)) return;
  heard.add(key);
  if (at != null && now - at > within) return;
  play((plus = 0) => Math.max(0, ((at ?? now) + plus - now) / 1000));
}
export function onStage(s, now = Date.now()) {
  const g = s.latlinjen;
  if (!g) return;
  if (g.step === 'intro') heard.clear();
  if (g.step === 'listen') for (const [id, p] of Object.entries(g.picks)) if (p.locked) once(`lock:${g.round}:${id}`, p.at, now, (t) => SFX.clack(t()));
  if (g.step === 'reveal') {
    once(`drum:${g.round}`, g.revealAt, now, (t) => SFX.drumroll(t(), DRUM_MS / 1000 - 0.1));
    s.teams.forEach((tm, k) => {
      const r = g.result?.[tm.id];
      if (!r) return;
      once(`res:${g.round}:${tm.id}`, g.revealAt, now, (t) => (r.right ? SFX.chime(t(CARDS_MS + k * STAGGER_MS)) : r.placed ? SFX.clack(t(CARDS_MS + k * STAGGER_MS)) : null), 8000);
    });
    if (g.over) once(`over:${g.round}`, g.revealAt, now, (t) => SFX.fanfare(t(CARDS_MS + s.teams.length * STAGGER_MS + 600)), 10000);
  }
  if (g.step === 'end') once('end', null, now, (t) => SFX.fanfare(t()));
}

// ---- mobil ----

function slots(g, line, p, team) {
  const t = team ? ` data-team="${esc(team)}"` : '';
  const out = [];
  for (let k = 0; k <= line.length; k++) {
    const on = p?.slot === k;
    out.push(`<button class="ll-slot${on ? ' on' : ''}" data-do="place" data-slot="${k}"${t}>${on ? `<b>♪ Här lägger vi den</b><small>${between(line, k)}</small>` : between(line, k)}</button>`);
    if (k < line.length) out.push(pcard(line[k]));
  }
  return out.join('');
}
const pcard = (c, cls = '') => `<div class="ll-pc${cls}" style="--h:${hue(c.year)}"><b>${c.year}</b><span>${songLine(c)}</span></div>`;

function result(g, mine) {
  const r = g.result?.[mine];
  const c = g.song;
  if (!r) return '';
  const what = r.right
    ? `<p class="ll-good">${r.bought ? 'Köpt!' : 'Rätt!'}</p><p class="txt">${esc(c.title)} kom ${c.year}${r.bought ? '. Det kostade tre polletter.' : ' och stannar i er linje.'}</p>`
    : r.placed ? `<p class="ll-bad">Fel plats</p><p class="txt">${esc(c.title)} kom ${c.year}. Ni lade den ${between(g.lines[mine] ?? [], r.slot).toLowerCase()}.</p>`
      : `<p class="ll-bad">Ingen plats vald</p><p class="txt">${esc(c.title)} kom ${c.year}.</p>`;
  const art = g.music && !g.textOnly ? (r.artist ? `<p class="txt">Rätt artist${r.token ? ': en pollett till' : ', men ni har redan fem polletter'}.</p>` : `<p class="txt">Det var ${esc(g.right)}.</p>`) : '';
  return `${what}${art}`;
}

export function player(s, now) {
  const g = s.latlinjen;
  const mine = s.me.role === 'team' ? s.me.team : null;
  const sub = g.step === 'intro' ? 'snart börjar det' : g.step === 'end' ? 'slut' : `${head(g)}${mine ? ` · ${count(g, mine)} av ${g.target} låtar` : ''}`;
  const top = `<div class="phead ll-phead" style="--c:${mine ? col(s, mine) : '#1B2430'}"><b>${mine ? lag(s, mine) : 'Publik'}</b><span>Låtlinjen · ${sub}</span>${mine && g.tokens[mine] ? `<span class="ll-ptok">${tokens(g.tokens[mine])} ${g.tokens[mine] === 1 ? 'pollett' : 'polletter'}</span>` : ''}</div>`;
  if (g.step === 'intro') {
    const first = Object.values(g.lines)[0]?.[0];
    return `${top}<section class="card2"><p class="lbl">Vilket år kom låten?</p>${RULES(g).map((r) => `<p class="txt">${esc(r)}</p>`).join('')}${first ? `<p class="txt">Alla börjar med:</p>${pcard(first)}` : ''}</section>`;
  }
  if (g.step === 'end') {
    const aw = mine ? g.awards?.[mine]?.text : '';
    return `${top}<section class="card2"><p class="lbl">${winners(s, g.standings)}</p>${aw ? `<p class="ll-good">${esc(aw)}</p>` : ''}</section>
      ${mine ? `<section class="card2 ll-pline">${(g.lines[mine] ?? []).map((c) => pcard(c)).join('')}</section>` : board(s, g)}`;
  }
  const now2 = g.textOnly && g.song && g.step === 'listen' ? `<p class="ll-ptitle">${songLine(g.song)}</p><p class="txt">${g.music ? 'Låten hörs inte, så den står här.' : 'Vilket år kom den?'}</p>` : '';
  if (g.step === 'listen') {
    const nowCard = `<section class="card2 ll-pnow">${vinyl(!g.textOnly)}<p class="lbl">${head(g)}: var i linjen hamnar den?</p>${now2}${clock(g.endsAt, now)}</section>`;
    if (!mine) return `${top}${nowCard}${board(s, g)}`;
    const p = g.picks[mine];
    const line = g.lines[mine] ?? [];
    const ready = Object.values(g.picks).filter((x) => x.locked).length;
    if (p.locked) {
      return `${top}${nowCard}<section class="card2"><p class="lbl">Låst</p><p class="txt">${p.buy ? 'Ni köper låten för tre polletter.' : `${between(line, p.slot)}.`}${p.artist ? ` Artist: ${esc(p.artist)}.` : ''}</p>
        <p class="txt">${ready} av ${Object.keys(g.picks).length} lag är klara.</p></section>`;
    }
    const opts = g.options.length && !g.textOnly ? `<section class="card2"><p class="lbl">Vem är det? Rätt ger en pollett.</p><div class="ll-opts">${g.options.map((o) => `<button class="${p.artist === o ? 'on' : ''}" data-do="artist" data-name="${esc(o)}">${esc(o)}</button>`).join('')}</div></section>` : '';
    const canBuy = (g.tokens[mine] ?? 0) >= g.buy;
    const buy = canBuy ? `<button class="btn ghost ll-buy${p.buy ? ' on' : ''}" data-do="buy" data-on="${p.buy ? 0 : 1}">${p.buy ? 'Vi köper låten. Tryck för att placera själva' : 'Köp låten för tre polletter'}</button>` : '';
    const can = Number.isInteger(p.slot) || p.buy;
    return `${top}${nowCard}${p.buy ? '' : `<section class="card2 ll-pline"><p class="lbl">Tryck där den ska ligga</p>${slots(g, line, p)}</section>`}${opts}${buy}
      <button class="go" data-do="lock"${can ? '' : ' disabled'}>${can ? 'Lås' : 'Välj en plats först'}</button>`;
  }
  // Svaret, i samma takt som storbilden: trumvirveln, året och sedan om laget hade rätt.
  const d = ms(g.revealAt, now, DRUM_MS);
  const later = ms(g.revealAt, now, CARDS_MS);
  const songCard = `<section class="card2 ll-pnow ll-ans" style="--d:${d}"><p class="ll-pyear"><span class="ll-qm">?</span><span class="ll-y">${g.song.year}</span></p><p class="ll-ptitle">${songLine(g.song)}</p></section>`;
  if (!mine) return `${top}${songCard}<div class="ll-later" style="--d:${later}">${board(s, g)}</div>`;
  const r = g.result?.[mine];
  const line = (g.lines[mine] ?? []).map((c) => pcard(c));
  if (r?.right) line.splice(r.at, 0, pcard(g.song, ' ok'));
  const win = g.over ? reached(s, g) : [];
  return `${top}${songCard}<div class="ll-later" style="--d:${later}"><section class="card2">${result(g, mine)}${win.length ? `<p class="lbl">${win.length === 1 ? lag(s, win[0].id) : `${win.length} lag`} når ${g.target}!</p>` : ''}</section>
    <section class="card2 ll-pline">${line.join('')}</section></div>`;
}

const board = (s, g) => `<div class="board">${s.teams.map((t) => `<div class="brow" style="--c:${col(s, t.id)}">${lag(s, t.id)} <b>${fmt(count(g, t.id) + (g.step === 'reveal' && g.result?.[t.id]?.right ? 1 : 0))} av ${g.target}</b></div>`).join('')}</div>`;

// ---- värd ----

export function admin(s, now, armed) {
  const g = s.latlinjen;
  const speaker = (s.speakers ?? []).find((h) => h.id === s.settings?.hogtalare)?.name;
  let main = '';
  if (g.step === 'intro') {
    main = `<p class="muted">${g.music ? `Låtarna spelas i ${esc(speaker ?? 'högtalaren')}.` : 'Ingen högtalare är vald. Låtarna visas som text, och lagen gissar året.'} Storbilden har en egen knapp för att starta och gå vidare.</p>
      <button class="btn big2" data-do="next">Första låten</button>`;
  } else if (g.step === 'listen') {
    const sec = g.secret ? `<details class="ll-secret"><summary>Visa låten (bara för dig)</summary><p>${songLine(g.secret)}, ${g.secret.year}</p></details>` : '';
    main = `<p class="muted">${head(g)}, ${g.left} kvar i högen.${g.textOnly && g.music ? ' Låten gick inte att spela och står som text.' : ''}</p>${sec}
      <button class="btn big2" data-do="next">Visa svaret nu</button>
      ${g.music ? '<button class="btn ghost" data-do="replay">Spela låten igen</button>' : ''}
      <button class="btn ghost" data-do="skip"${g.left ? '' : ' disabled'}>Byt låt</button>
      <p class="muted">Byt låt om högtalaren spelar fel version eller om låten inte passar. Svaret visas av sig självt när alla har låst eller tiden är ute.</p>`;
  } else if (g.step === 'reveal') {
    main = `<p class="muted">${songLine(g.song)}, ${g.song.year}.</p><button class="btn big2" data-do="next">${g.over ? 'Till slutet' : 'Nästa låt'}</button>
      ${g.music ? '<button class="btn ghost" data-do="replay">Spela låten igen</button>' : ''}`;
  } else main = `<p class="muted">${winners(s, g.standings)}</p>`;
  const proxy = g.step === 'listen' ? `<section class="card"><h2>Placera åt ett lag</h2>${s.teams.filter((t) => !g.picks[t.id]?.locked).map((t) => {
    const p = g.picks[t.id];
    const line = g.lines[t.id] ?? [];
    return `<div class="gproxy"><div class="rowx" style="--c:${col(s, t.id)}"><div class="dot"></div><div class="grow">${lag(s, t.id)}</div></div>
      <div class="ll-aslots">${Array.from({ length: line.length + 1 }, (_, k) => `<button class="btn ghost${p?.slot === k ? ' on' : ''}" data-do="place" data-slot="${k}" data-team="${esc(t.id)}">${between(line, k)}</button>`).join('')}</div>
      <button class="btn ghost" data-do="lock" data-team="${esc(t.id)}"${Number.isInteger(p?.slot) ? '' : ' disabled'}>Lås</button></div>`;
  }).join('') || '<p class="muted">Alla har låst.</p>'}<p class="muted">För lag utan mobil.</p></section>` : '';
  const score = g.step === 'intro' ? '' : `<section class="card"><h2>Ställning</h2>${board(s, g)}<p class="muted">Polletter: ${s.teams.map((t) => `${lag(s, t.id)} ${g.tokens[t.id] ?? 0}`).join(', ')}</p></section>`;
  return `<section class="card"><h2>${g.step === 'intro' || g.step === 'end' ? 'Låtlinjen' : head(g)}</h2>${main}</section>${proxy}${score}${endButton(armed)}`;
}

// Lobbyn: vilka låtar, hur långt och vilken högtalare.
export function lobby(s) {
  const lage = s.settings.lage ?? 'blandat';
  const mal = s.settings.mal ?? 8;
  const LAGE = { blandat: 'Blandat', vuxen: 'Bara vuxna', barn: 'Bara barn' };
  const what = { blandat: 'alla låtar, och var tredje är en som barnen känner igen', vuxen: 'alla låtar, från 1950-talet till i år', barn: 'bara låtar som barnen känner igen' }[lage];
  const sp = s.speakers ?? [];
  const valt = s.settings.hogtalare ?? '';
  const ljud = `<p class="lbl">Högtalare</p><div class="gtwo">${[{ id: '', name: 'Ingen: låten som text' }, ...sp]
    .map((h) => `<button class="btn ghost${valt === h.id ? ' on' : ''}" data-do="setHogtalare" data-id="${esc(h.id)}">${esc(h.name)}</button>`).join('')}</div>`;
  const min = { 6: '10–15', 8: '15–20', 10: '20–25' }[mal];
  return `<div class="gthree">${Object.entries(LAGE).map(([k, t]) => `<button class="btn ghost${lage === k ? ' on' : ''}" data-do="setLage" data-lage="${k}">${t}</button>`).join('')}</div>
    <div class="gthree">${[6, 8, 10].map((k) => `<button class="btn ghost${mal === k ? ' on' : ''}" data-do="setMal" data-n="${k}">Först till ${k}</button>`).join('')}</div>
    <p class="muted">${what[0].toUpperCase()}${what.slice(1)}. Räkna med ${min} minuter.</p>${ljud}
    <p class="muted">${valt ? 'Låtarna spelas från Spotify via Music Assistant.' : 'Utan högtalare står låten på skärmen och lagen gissar året.'}</p>`;
}
