// Vyerna för Låtlinjen: storbild, mobil och värd. Varje funktion tar hela läget och ger tillbaka HTML.
// Storbilden visar lagens tidslinjer som kort med år. När svaret kommer virvlar trummorna, året vänds
// fram och den nya låten glider in där den hör hemma, eller faller ur linjen där laget lade den.
import { esc } from './common.js';
import { lag, col, fmt, clock, winners, endButton } from './vy.js';
import * as SFX from './slutstation-ljud.js';
import { tick as tickSound } from './ljud.js';

export const judge = false;

const DRUM_MS = 1600; // trumvirvel innan året syns
const CARDS_MS = 2300; // korten rör sig
const STAGGER_MS = 300; // lag för lag
const NEXT_AFTER_MS = 6000; // samma som spelets NEXT_AFTER_MS

// Färgen följer året, från 1950-talets rött till 2020-talets lila.
const hue = (y) => (CUR?.foto ? Math.round(Math.max(0, Math.min(1, (y - 2010) / 17)) * 290) : Math.round(Math.max(0, Math.min(1, (y - 1950) / 76)) * 290));
const ms = (at, now, plus = 0) => `${(at ?? now) + plus - now}ms`;
const head = (g) => `Låt ${g.round + 1}`;
// Klockan. Har laget bråttom blir den röd de sista sekunderna.
const fast = (g) => (g.tempo ?? 'lugn') !== 'lugn';
const crowd = (s) => (s.teams.length > 3 ? ' ll-crowd' : ''); // många lag: mindre foto på en stående surfplatta
const ur = (g, now) => (fast(g) ? clock(g.endsAt, now).replace('"clockw"', '"clockw ll-fast"') : clock(g.endsAt, now));
const count = (g, id) => g.lines[id]?.length ?? 0;

const RULES = (g) => (g.foto ? PHOTO_RULES(g) : g.steal ? [
  `${g.music ? 'En låt spelas.' : 'En låt står på skärmen.'} Laget i tur lägger den i sin tidslinje, och alla ser var.`,
  `Rätt? Fortsätt med en låt till${g.tempo === 'hets' ? ' på kortare tid' : ''}, eller lås. Fel? Då försvinner allt ni inte har låst.`,
  'Tror ni att det andra laget har fel? Lägg en pollett där låten hör hemma och sno den.',
  `${g.music ? 'Rätt artist ger laget i tur en pollett.' : 'Varje lag har två polletter.'} Först till ${g.target} låtar vinner.`,
] : RULES_ALL(g));
const PHOTO_RULES = (g) => [
  g.steal ? 'Ett foto ur familjens album visas. Laget i tur lägger det efter året det togs, och alla ser var.' : 'Ett foto ur familjens album visas. Lägg det efter året det togs, i er tidslinje på mobilen.',
  ...(g.steal ? [`Rätt? Fortsätt med ett foto till${g.tempo === 'hets' ? ' på kortare tid' : ''}, eller lås. Fel? Då försvinner allt ni inte har låst.`] : []),
  g.steal ? 'Tror ni att det andra laget har fel? Lägg en pollett där fotot hör hemma och sno det.' : `Hamnar det rätt stannar det kvar. Först till ${g.target} foton vinner.`,
  g.steal ? `Rätt plats ger laget i tur en pollett. Först till ${g.target} foton vinner.` : 'Gissa var fotot togs också. Rätt ger en pollett, och tre polletter köper ett foto.',
];
const RULES_ALL = (g) => [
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
    case 'steal': return { t: 'steal', slot: Number(d.slot), team: d.team };
    case 'pass': return { t: 'pass', team: d.team };
    case 'more': case 'bank': return { t: d.do, team: d.team };
    case 'setSteal': return { t: 'setSteal', on: d.on === '1' };
    case 'setTempo': return { t: 'setTempo', tempo: d.tempo };
    case 'next': case 'replay': case 'skip': case 'endGame': return { t: d.do };
    case 'setLage': return { t: 'setLage', lage: d.lage };
    case 'setMal': return { t: 'setMal', n: Number(d.n) };
    case 'setKort': return { t: 'setKort', kort: d.kort };
    default: return null;
  }
}

export function locked(s) {
  return s.me?.role === 'team' && ['listen', 'steal'].includes(s.latlinjen?.step);
}

export function speech() {
  return null; // låten spelar, så storbilden tiger
}

// ---- delar ----

// Med fler än åtta kort i en linje står året kort (’87), så att det får plats i full storlek.
const card = (c, cls = '', extra = '', short = false) => `<div class="ll-card${cls}" style="--h:${hue(c.year)}${extra}"><b>${short ? `’${String(c.year).slice(2)}` : c.year}</b></div>`;
const tokens = (n) => (n ? `<span class="ll-tok" title="polletter">${n}</span>` : '');
// Spelet som ritas just nu. Med familjens foton är skivan fotot och orden handlar om bilder (se ord nedan).
let CUR = null;
const vinyl = (spin, label = '?') => (CUR?.foto
  ? `<div class="ll-photo${CUR.photo ? '' : ' empty'}" aria-hidden="true">${CUR.photo ? `<img src="/fotolinjen/${esc(CUR.photo)}.jpg" alt="">` : '<span>📷</span>'}</div>`
  : `<div class="ll-vinyl${spin ? ' spin' : ''}" aria-hidden="true"><div class="ll-label">${esc(label)}</div></div>`);
const eq = () => `<div class="ll-eq" aria-hidden="true">${Array.from({ length: 7 }, (_, k) => `<i style="--k:${k}"></i>`).join('')}</div>`;
const between = (line, k) => {
  if (!line.length) return 'Var som helst';
  if (k === 0) return `Före ${line[0].year}`;
  if (k === line.length) return `Efter ${line.at(-1).year}`;
  return `Mellan ${line[k - 1].year} och ${line[k].year}`;
};
const songLine = (c) => (CUR?.foto ? esc(c.artist ?? 'Okänd plats') : `${esc(c.title)} · ${esc(c.artist)}`);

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
  if (g.step === 'intro') return '<button class="ss-lok ll-lok" data-stage="lok" style="--p:0ms">Starta</button>';
  if (g.step !== 'reveal' || g.choice === 'pick') return ''; // laget väljer på mobilen
  return `<button class="ss-lok ll-lok" data-stage="lok" style="--p:${ms(g.revealAt, now, NEXT_AFTER_MS)}">${g.over ? 'Till slutet' : 'Nästa låt'}</button>`;
}

const after = (g, id) => count(g, id) + (g.result?.[id]?.right ? 1 : 0) - (g.result?.[id]?.lost ?? 0); // låtarna i linjen när svaret är inräknat
// Lagen som vinner när spelet är slut: de som har nått målet och har flest.
const reached = (s, g) => {
  const top = Math.max(...s.teams.map((t) => after(g, t.id)));
  return top < g.target ? [] : s.teams.filter((t) => after(g, t.id) === top);
};
// En i taget: ett lag har nått målet, men ett annat kan komma ikapp eller står lika.
const finalText = (s, g) => (!g.final ? '' : g.final.lika ? `Lika! Nu gäller det att nå ${g.target}.` : `${lag(s, g.final.chans)} har en sista chans att komma ikapp.`);
// Startkorten: varje lag har sitt eget.
const firsts = (s, g) => s.teams.map((t) => ({ id: t.id, c: g.lines[t.id]?.[0] })).filter((x) => x.c);

// ---- storbild ----

function stage0(s, now) {
  const g = s.latlinjen;
  if (g.steal && ['listen', 'steal', 'reveal'].includes(g.step)) return turStage(s, g, now);
  if (g.step === 'intro') {
    const start = firsts(s, g);
    return `<div class="ll${crowd(s)} ll-intro"><div class="ll-hero">${vinyl(true, '♪')}<div><div class="ll-big">Låtlinjen</div><p class="ll-sub">Vilket år kom låten?</p></div></div>
      <ol class="ll-rules">${RULES(g).map((r) => `<li>${esc(r)}</li>`).join('')}</ol>
      <div class="ll-first${start.length > 3 ? ' many' : ''}">${start.map(({ id, c }) => `<div class="ll-fteam" style="--c:${col(s, id)}">${card(c)}<span><b>${lag(s, id)}</b>${start.length > 3 ? '' : `<br>${songLine(c)}`}</span></div>`).join('')}</div>${g.nextSpot ? `<p class="ll-starts">${lag(s, g.nextSpot)} börjar.</p>` : ''}${stageButton(g, now)}</div>`;
  }
  if (g.step === 'end') {
    return `<div class="ll${crowd(s)} ll-end"><div class="ll-winner">${winners(s, g.standings)}</div>${rows(s, g, now)}${confetti()}</div>`;
  }
  if (g.step === 'listen') {
    const text = g.textOnly && g.song ? `<p class="ll-song">${esc(g.song.title)}</p><p class="ll-artist">${esc(g.song.artist)}</p>` : `<p class="ll-q">Vilket år kom den?</p>${g.music ? eq() : ''}`;
    return `<div class="ll${crowd(s)} ll-listen"><div class="ll-top">${vinyl(!g.textOnly)}<div class="ll-now"><p class="ll-kicker">${head(g)}${g.textOnly && g.music ? ' · musiken hörs inte' : ''}</p>${text}</div>${ur(g, now)}</div>${rows(s, g, now)}</div>`;
  }
  // Svaret
  const d = ms(g.revealAt, now, DRUM_MS);
  const win = g.over ? reached(s, g) : [];
  const who = win.length === 1 ? lag(s, win[0].id) : win.length === s.teams.length ? 'Alla lag' : `${win.length} lag`;
  const over = win.length ? `<div class="ll-over" style="--d:${ms(g.revealAt, now, CARDS_MS + s.teams.length * STAGGER_MS + 600)}">${who} når ${g.target}!</div>` : '';
  const top = `<div class="ll-top ll-ans" style="--d:${d}">${vinyl(true, '♪')}<div class="ll-yearbox"><span class="ll-qm">?</span><span class="ll-y">${g.song.year}</span></div>
    <div class="ll-now ll-stack"><div class="ll-info"><p class="ll-song">${esc(g.song.title)}</p><p class="ll-artist">${esc(g.song.artist)}</p></div>${over}</div></div>`;
  return `<div class="ll${crowd(s)} ll-reveal">${top}${rows(s, g, now)}${stageButton(g, now)}</div>`;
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
// De sista fem sekunderna tickar när laget har bråttom. Slagen hörs bara om klockan fortfarande syns,
// så ett lag som låser i tid tystar dem.
let ticking = null;
function countdown(g, now) {
  if (!fast(g) || g.step === 'steal' || g.endsAt == null || g.endsAt === ticking || typeof document === 'undefined') return;
  ticking = g.endsAt;
  for (let k = 5; k >= 1; k--) {
    const wait = g.endsAt - k * 1000 - now;
    if (wait > 0) setTimeout(() => { if (document.querySelector(`[data-ends="${g.endsAt}"]`)) tickSound(0, k === 1); }, wait);
  }
}
export function onStage(s, now = Date.now()) {
  const g = s.latlinjen;
  if (!g) return;
  countdown(g, now);
  if (g.step === 'intro') heard.clear();
  if (g.step === 'listen') for (const [id, p] of Object.entries(g.picks)) if (p.locked) once(`lock:${g.round}:${id}`, p.at, now, (t) => SFX.clack(t()));
  if (g.step === 'steal') {
    once(`open:${g.round}`, g.stealAt, now, (t) => SFX.dingdong(t()));
    for (const [id, p] of Object.entries(g.picks)) if (id !== g.spot && p.locked && Number.isInteger(p.slot)) once(`tok:${g.round}:${id}`, p.at, now, (t) => SFX.clack(t()));
  }
  if (g.step === 'reveal' && g.steal) {
    // En i taget: trumvirvel, sedan rätt (klang), stöld (gnissel och klang) eller ingen (ett klack).
    once(`drum:${g.round}`, g.revealAt, now, (t) => SFX.drumroll(t(), DRUM_MS / 1000 - 0.1));
    const stole = s.teams.some((tm) => g.result?.[tm.id]?.stole);
    once(`res:${g.round}`, g.revealAt, now, (t) => {
      if (g.result?.[g.spot]?.right) SFX.chime(t(CARDS_MS));
      else if (stole) { SFX.screech(t(CARDS_MS)); SFX.chime(t(CARDS_MS + 700)); } else SFX.clack(t(CARDS_MS));
    }, 8000);
    if (g.over) once(`over:${g.round}`, g.revealAt, now, (t) => SFX.fanfare(t(CARDS_MS + 1600)), 10000);
  } else if (g.step === 'reveal') {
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
  const art = (g.music || g.foto) && !g.textOnly ? (r.artist ? `<p class="txt">Rätt artist${r.token ? ': en pollett till' : ', men ni har redan fem polletter'}.</p>` : `<p class="txt">Det var ${esc(g.right)}.</p>`) : '';
  return `${what}${art}`;
}

function player0(s, now) {
  const g = s.latlinjen;
  const mine = s.me.role === 'team' ? s.me.team : null;
  const sub = g.step === 'intro' ? 'snart börjar det' : g.step === 'end' ? 'slut' : `${head(g)}${mine ? ` · ${count(g, mine)} av ${g.target} låtar` : ''}`;
  const top = `<div class="phead ll-phead" style="--c:${mine ? col(s, mine) : '#1B2430'}"><b>${mine ? lag(s, mine) : 'Publik'}</b><span>Låtlinjen · ${sub}</span>${mine && g.tokens[mine] ? `<span class="ll-ptok">${tokens(g.tokens[mine])} ${g.tokens[mine] === 1 ? 'pollett' : 'polletter'}</span>` : ''}</div>`;
  if (g.steal && ['listen', 'steal', 'reveal'].includes(g.step)) return turPlayer(s, g, now, mine, top);
  if (g.step === 'intro') {
    const start = firsts(s, g);
    const own = start.find((x) => x.id === mine);
    const others = start.filter((x) => x.id !== mine);
    return `${top}<section class="card2"><p class="lbl">Vilket år kom låten?</p>${RULES(g).map((r) => `<p class="txt">${esc(r)}</p>`).join('')}${own ? `<p class="txt">Er startlåt:</p>${pcard(own.c)}` : ''}${others.map((x) => `<p class="txt">${lag(s, x.id)} börjar med ${songLine(x.c)}, ${x.c.year}.</p>`).join('')}${g.nextSpot ? `<p class="lbl">${g.nextSpot === mine ? 'Ni börjar.' : `${lag(s, g.nextSpot)} börjar.`}</p>` : ''}</section>`;
  }
  if (g.step === 'end') {
    const aw = mine ? g.awards?.[mine]?.text : '';
    return `${top}<section class="card2"><p class="lbl">${winners(s, g.standings)}</p>${aw ? `<p class="ll-good">${esc(aw)}</p>` : ''}</section>
      ${mine ? `<section class="card2 ll-pline">${(g.lines[mine] ?? []).map((c) => pcard(c)).join('')}</section>` : board(s, g)}`;
  }
  const now2 = g.textOnly && g.song && g.step === 'listen' ? `<p class="ll-ptitle">${songLine(g.song)}</p><p class="txt">${g.music ? 'Låten hörs inte, så den står här.' : 'Vilket år kom den?'}</p>` : '';
  if (g.step === 'listen') {
    const nowCard = `<section class="card2 ll-pnow">${vinyl(!g.textOnly)}<p class="lbl">${head(g)}: var i linjen hamnar den?</p>${now2}${ur(g, now)}</section>`;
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

const board = (s, g) => `<div class="board">${s.teams.map((t) => `<div class="brow" style="--c:${col(s, t.id)}">${lag(s, t.id)} <b>${fmt(after(g, t.id))} av ${g.target}</b></div>`).join('')}</div>`;

// ---- värd ----

function admin0(s, now, armed) {
  const g = s.latlinjen;
  const speaker = (s.speakers ?? []).find((h) => h.id === s.settings?.hogtalare)?.name;
  let main = '';
  if (g.step === 'intro') {
    main = `<p class="muted">${g.foto ? 'Fotona visas på storbilden och i mobilerna, utan datum.' : g.music ? `Låtarna spelas i ${esc(speaker ?? 'högtalaren')}.` : 'Ingen högtalare är vald. Låtarna visas som text, och lagen gissar året.'} Storbilden har en egen knapp för att starta och gå vidare.</p>
      <button class="btn big2" data-do="next">Första låten</button>`;
  } else if (g.step === 'steal') {
    const sec = g.secret ? `<details class="ll-secret"><summary>Visa låten (bara för dig)</summary><p>${songLine(g.secret)}, ${g.secret.year}</p></details>` : '';
    main = `<p class="muted">${head(g)}. ${lag(s, g.spot)} har lagt låten, och de andra lagen får lägga en pollett.</p>${sec}
      <button class="btn big2" data-do="next">Visa svaret nu</button>
      <p class="muted">Svaret visas av sig självt när alla har valt eller tiden är ute.</p>`;
  } else if (g.step === 'listen') {
    const sec = g.secret ? `<details class="ll-secret"><summary>Visa låten (bara för dig)</summary><p>${songLine(g.secret)}, ${g.secret.year}</p></details>` : '';
    main = `<p class="muted">${head(g)}, ${g.left} kvar i högen.${g.textOnly && g.music ? ' Låten gick inte att spela och står som text.' : ''}</p>${sec}
      <button class="btn big2" data-do="next">${g.steal ? 'Vidare till stölden' : 'Visa svaret nu'}</button>
      ${g.music ? '<button class="btn ghost" data-do="replay">Spela låten igen</button>' : ''}
      <button class="btn ghost" data-do="skip"${g.left ? '' : ' disabled'}>Byt låt</button>
      <p class="muted">Byt låt om högtalaren spelar fel version eller om låten inte passar. ${g.steal ? 'De andra lagen får utmana när laget i tur har låst eller tiden är ute.' : 'Svaret visas av sig självt när alla har låst eller tiden är ute.'}</p>`;
  } else if (g.step === 'reveal') {
    const go = g.choice === 'pick'
      ? `<p class="muted">${lag(s, g.spot)} väljer på mobilen. Du kan välja åt laget här.</p><button class="btn big2" data-do="more">Fortsätt</button><button class="btn big2" data-do="bank">Lås ${g.loose.length + 1} och lämna över</button>`
      : `<button class="btn big2" data-do="next">${g.over ? 'Till slutet' : 'Nästa låt'}</button>`;
    main = `<p class="muted">${songLine(g.song)}, ${g.song.year}.</p>${go}
      ${g.music ? '<button class="btn ghost" data-do="replay">Spela låten igen</button>' : ''}`;
  } else main = `<p class="muted">${winners(s, g.standings)}</p>`;
  const stealProxy = g.step === 'steal' ? `<section class="card"><h2>Utmana åt ett lag</h2>${s.teams.filter((t) => t.id !== g.spot && !g.picks[t.id]?.locked).map((t) => `<div class="gproxy"><div class="rowx" style="--c:${col(s, t.id)}"><div class="dot"></div><div class="grow">${lag(s, t.id)} · ${g.tokens[t.id] ?? 0} polletter</div></div>
      <div class="ll-aslots">${freeGaps(s, g).map((k) => `<button class="btn ghost" data-do="steal" data-slot="${k}" data-team="${esc(t.id)}">${between(g.lines[g.spot] ?? [], k)}</button>`).join('')}
      <button class="btn ghost" data-do="pass" data-team="${esc(t.id)}">Stå över</button></div></div>`).join('') || '<p class="muted">Alla har valt.</p>'}<p class="muted">För lag utan mobil.</p></section>` : '';
  const proxy = g.step === 'listen' ? `<section class="card"><h2>Placera åt ett lag</h2>${s.teams.filter((t) => !g.picks[t.id]?.locked && (!g.steal || t.id === g.spot)).map((t) => {
    const p = g.picks[t.id];
    const line = g.lines[t.id] ?? [];
    return `<div class="gproxy"><div class="rowx" style="--c:${col(s, t.id)}"><div class="dot"></div><div class="grow">${lag(s, t.id)}</div></div>
      <div class="ll-aslots">${Array.from({ length: line.length + 1 }, (_, k) => `<button class="btn ghost${p?.slot === k ? ' on' : ''}" data-do="place" data-slot="${k}" data-team="${esc(t.id)}">${between(line, k)}</button>`).join('')}</div>
      <button class="btn ghost" data-do="lock" data-team="${esc(t.id)}"${Number.isInteger(p?.slot) ? '' : ' disabled'}>Lås</button></div>`;
  }).join('') || '<p class="muted">Alla har låst.</p>'}<p class="muted">För lag utan mobil.</p></section>` : '';
  const score = g.step === 'intro' ? '' : `<section class="card"><h2>Ställning</h2>${board(s, g)}<p class="muted">Polletter: ${s.teams.map((t) => `${lag(s, t.id)} ${g.tokens[t.id] ?? 0}`).join(', ')}</p></section>`;
  return `<section class="card"><h2>${g.step === 'intro' || g.step === 'end' ? 'Låtlinjen' : head(g)}</h2>${main}</section>${proxy}${stealProxy}${score}${endButton(armed)}`;
}

// Hur bråttom laget har. Tiderna är desamma som TEMPO i games/latlinjen/game.js.
function tempoPick(s, steal) {
  const now = s.settings.tempo ?? 'lugn';
  const text = {
    lugn: '60 sekunder att placera, och ingen klocka på valet att fortsätta eller låsa.',
    snabb: steal ? '30 sekunder att placera och 10 att välja. Väljer laget inte i tid låses låtarna.' : '30 sekunder att placera.',
    hets: steal ? '30 sekunder för första låten, sedan 25, 20 och 15 för varje låt i rad. 8 sekunder att välja, annars låses låtarna.' : '20 sekunder att placera.',
  }[now];
  return `<div class="gthree">${Object.entries({ lugn: 'Lugnt', snabb: 'Snabbt', hets: 'Hets' }).map(([k, t]) => `<button class="btn ghost${now === k ? ' on' : ''}" data-do="setTempo" data-tempo="${k}">${t}</button>`).join('')}</div>
    <p class="muted">${text}</p>`;
}

// Lobbyn: vilka låtar och hur långt. Högtalaren väljs i den gemensamma rutan Ljud och lampor.
function lobby0(s) {
  const lage = s.settings.lage ?? 'blandat';
  const mal = s.settings.mal ?? 8;
  const LAGE = { blandat: 'Blandat', vuxen: 'Bara vuxna', barn: 'Bara barn' };
  const what = { blandat: 'alla låtar, och var tredje är en som barnen känner igen', vuxen: 'alla låtar, från 1950-talet till i år', barn: 'bara låtar som barnen känner igen' }[lage];
  const valt = s.settings.hogtalare ?? '';
  const steal = s.settings.steal === true;
  // En i taget tar längre tid ju fler lag som spelar: ungefär tre av fyra låtar ger ett lag en låt (tools/storm/latlinjen.js),
  // och en låt tar drygt en minut. Tiden är en uppskattning, inte uppmätt med folk i rummet.
  const turns = Math.min(45, Math.max(10, Math.round((s.teams.length * (mal - 1) * 1.25) / 5) * 5));
  const min = steal ? `ungefär ${turns}` : { 6: '10–15', 8: '15–20', 10: '20–25' }[mal];
  return `<div class="gtwo"><button class="btn ghost${steal ? '' : ' on'}" data-do="setSteal" data-on="0">Alla samtidigt</button><button class="btn ghost${steal ? ' on' : ''}" data-do="setSteal" data-on="1">En i taget, med stöld</button></div>
    <p class="muted">${steal ? 'Lagen turas om att lägga en låt så att alla ser. Efter rätt svar fortsätter laget eller låser. Fel svar kostar allt som inte är låst. Tror ni att de har fel kan ni lägga en pollett på en annan plats och sno låten.' : 'Varje lag lägger låten i sin egen linje. Går fortast, men lagen möts inte.'}</p>
    ${tempoPick(s, steal)}
    <div class="gthree">${Object.entries(LAGE).map(([k, t]) => `<button class="btn ghost${lage === k ? ' on' : ''}" data-do="setLage" data-lage="${k}">${t}</button>`).join('')}</div>
    <div class="gthree">${[6, 8, 10].map((k) => `<button class="btn ghost${mal === k ? ' on' : ''}" data-do="setMal" data-n="${k}">Först till ${k}</button>`).join('')}</div>
    <p class="muted">${what[0].toUpperCase()}${what.slice(1)}. Räkna med ${min} minuter.</p>
    <p class="muted">${valt ? 'Låtarna spelas från Spotify via Music Assistant.' : 'Välj en högtalare under Ljud och lampor, så att låten hörs. Utan högtalare står låten på skärmen och lagen gissar året.'}</p>`;
}

// ---- en i taget, med stöld ----
// Laget i tur har sin linje stor på storbilden, och platsen det väljer syns direkt. När laget har låst
// får de andra lägga en pollett på en annan plats. Alla ser allt utom låten.

const rivals = (s, g) => s.teams.filter((t) => t.id !== g.spot);
function freeGaps(s, g) {
  const taken = new Set(s.teams.map((t) => g.picks[t.id]?.slot).filter(Number.isInteger));
  const out = [];
  for (let k = 0; k <= (g.lines[g.spot]?.length ?? 0); k++) if (!taken.has(k)) out.push(k);
  return out;
}
const tokenAt = (s, g, k) => rivals(s, g).find((t) => g.picks[t.id]?.slot === k);
const stolenBy = (s, g) => s.teams.find((t) => g.result?.[t.id]?.stole);

// Linjen hos laget i tur: kort, och mellan dem platserna. Låten ligger som ett frågetecken där laget
// har valt, och de andra lagens polletter står ovanför sina platser. Korten är stora när linjen är
// kort och krymper när den växer, och har låtens titel så länge den får plats.
function bigCard(c, wide, cls = '', extra = '') {
  return `<div class="ll-card${cls}" style="--h:${hue(c.year)}${extra}"><b>${wide ? c.year : `’${String(c.year).slice(2)}`}</b>${wide ? `<span class="ll-ct">${esc(CUR?.foto ? c.artist ?? '' : c.title)}</span>` : ''}</div>`;
}
function bigLine(s, g, now) {
  const line = g.lines[g.spot] ?? [];
  const sp = g.picks[g.spot] ?? {};
  const open = g.step === 'reveal';
  const res = g.result?.[g.spot];
  const thief = stolenBy(s, g);
  const placed = Number.isInteger(sp.slot) && !sp.buy;
  const n = line.length + (placed ? 1 : 0) + (open && (thief || res?.bought) ? 1 : 0);
  const wide = n <= 5;
  const d = ms(g.revealAt, now, CARDS_MS);
  const out = [];
  for (let k = 0; k <= line.length; k++) {
    const tok = tokenAt(s, g, k);
    const win = open && tok && thief?.id === tok.id;
    const pin = tok ? `<div class="ll-gtok${open ? (win ? ' win' : ' out') : ''}" style="--c:${col(s, tok.id)};--d:${open ? d : ms(g.picks[tok.id].at, now)}"><b>${esc((tok.name ?? '?').slice(0, 1).toUpperCase())}</b></div>` : '';
    if (placed && sp.slot === k) out.push(open ? bigCard(g.song, wide, ` ll-new ${res?.right ? 'ok' : 'miss'}`, `;--d:${d}`) : '<div class="ll-card ll-qcard"><b>?</b></div>');
    else if (win) out.push(`<div class="ll-gap has" style="--c:${col(s, tok.id)}">${pin}</div>${bigCard(g.song, wide, ' ll-new ok stolen', `;--c:${col(s, tok.id)};--d:${ms(g.revealAt, now, CARDS_MS + 700)}`)}`);
    else if (open && res?.bought && res.at === k) out.push(bigCard(g.song, wide, ' ll-new ok bought', `;--d:${d}`));
    else out.push(`<div class="ll-gap${tok ? ' has' : ''}"${tok ? ` style="--c:${col(s, tok.id)}"` : ''}>${pin}</div>`);
    if (k < line.length) out.push(g.loose.includes(line[k].i) ? bigCard(line[k], wide, ` ll-loose${open && res?.lost ? ' ll-lost' : ''}`, `;--d:${ms(g.revealAt, now, CARDS_MS + 900)}`) : bigCard(line[k], wide));
  }
  return `<div class="ll-bigline${wide ? ' wide' : ''}" style="--n:${Math.max(3, n)}">${out.join('')}</div>`;
}

function sideTeams(s, g, now) {
  return `<div class="ll-side">${rivals(s, g).map((t, k) => {
    const p = g.picks[t.id] ?? {};
    const r = g.result?.[t.id];
    const marks = [];
    if (g.step === 'steal') marks.push(Number.isInteger(p.slot) ? 'utmanar' : !p.locked ? 'funderar …' : p.pass && (g.tokens[t.id] ?? 0) === 0 ? 'ingen pollett' : 'står över');
    if (g.step === 'reveal' && r?.stole) marks.push('snor låten!');
    else if (g.step === 'reveal' && r?.challenged) marks.push('fel plats');
    if (g.step === 'reveal' && g.nextSpot === t.id) marks.push('näst i tur');
    const n = count(g, t.id) + (g.step === 'reveal' && r?.right ? 1 : 0);
    return `<div class="ll-rival${g.step === 'reveal' && r?.stole ? ' win' : ''}" style="--c:${col(s, t.id)};--dd:${ms(g.revealAt, now, CARDS_MS + 700 + k * 100)}">
      <span class="ll-rname">${lag(s, t.id)}</span><b class="ll-n">${n}/${g.target}</b>${tokens(g.tokens[t.id])}${marks.length ? `<span class="ll-rmark">${marks.join(' · ')}</span>` : ''}</div>`;
  }).join('')}</div>`;
}

function turStage(s, g, now) {
  const spot = lag(s, g.spot);
  const sp = g.picks[g.spot] ?? {};
  const kicker = `${head(g)} · ${spot} står i tur${g.final && g.step !== 'reveal' ? (g.final.lika ? ' · lika i topp' : ' · sista chansen') : ''}${g.textOnly && g.music ? ' · musiken hörs inte' : ''}`;
  const text = g.textOnly && g.song && g.step !== 'reveal' ? `<p class="ll-song">${esc(g.song.title)} · ${esc(g.song.artist)}</p>` : '';
  let top;
  if (g.step === 'listen') {
    const q = sp.buy ? '<p class="ll-q ll-alarm">Köper låten för tre polletter</p>' : `<p class="ll-q">${Number.isInteger(sp.slot) ? 'Där? Lås när ni är säkra.' : 'Var hamnar den?'}</p>`;
    top = `<div class="ll-top">${vinyl(!g.textOnly)}<div class="ll-now"><p class="ll-kicker">${kicker}</p>${text}${q}${g.music && !g.textOnly ? eq() : ''}</div>${ur(g, now)}</div>`;
  } else if (g.step === 'steal') {
    top = `<div class="ll-top">${vinyl(!g.textOnly)}<div class="ll-now"><p class="ll-kicker">${kicker}</p>${text}<p class="ll-q ll-alarm">Fel? Lägg en pollett där den ska ligga!</p></div>${ur(g, now)}</div>`;
  } else {
    const r = g.result?.[g.spot];
    const thief = stolenBy(s, g);
    const win = g.over ? reached(s, g) : [];
    const verdict = r?.right ? `${spot} tar låten${r.bought ? ' för tre polletter' : ''}` : thief ? `${lag(s, thief.id)} snor låten` : 'Ingen fick den';
    const got = r?.right ? g.spot : thief?.id; // laget som fick låten
    const end = win.length ? (win.some((t) => t.id === got) ? ' och vinner!' : `. ${lag(s, win[0].id)} vinner!`) : `${got ? '!' : '.'}${r?.lost ? ` ${r.lost} ${r.lost === 1 ? 'olåst låt' : 'olåsta låtar'} borta.` : ''}`;
    top = `<div class="ll-top ll-ans" style="--d:${ms(g.revealAt, now, DRUM_MS)}">${vinyl(true, '♪')}<div class="ll-yearbox"><span class="ll-qm">?</span><span class="ll-y">${g.song.year}</span></div>
      <div class="ll-now ll-info"><p class="ll-song">${esc(g.song.title)} · ${esc(g.song.artist)}</p><p class="ll-verdict${win.length ? ' won' : ''}" style="--d:${ms(g.revealAt, now, CARDS_MS + 500)}">${verdict}${end}</p></div>${g.choice === 'pick' && g.endsAt ? `<div class="ll-wait" style="--d:${ms(g.revealAt, now, CARDS_MS)}">${ur(g, now)}</div>` : ''}</div>`;
  }
  // Ett lag har nått målet men det är inte avgjort: det står i raden hos laget i tur tills nästa svar.
  // Antalet byts först när svaret har visats, så att det inte avslöjar något.
  const n = g.step === 'reveal' && after(g, g.spot) !== count(g, g.spot) ? `<span class="was">${count(g, g.spot)}/${g.target}</span><span class="now">${after(g, g.spot)}/${g.target}</span>` : `${after(g, g.spot)}/${g.target}`;
  // Annars står det hur många låtar som är olåsta, och att laget väljer.
  const loose = g.loose.length + (g.step === 'reveal' && g.result?.[g.spot]?.right ? 1 : 0);
  const note = g.step !== 'reveal' ? (loose ? `${loose} ${loose === 1 ? 'olåst' : 'olåsta'}` : '') : g.choice === 'pick' ? `${loose} ${loose === 1 ? 'olåst' : 'olåsta'}. Fortsätta eller låsa?` : finalText(s, g);
  const last = note ? `<span class="ll-rmark${g.step === 'reveal' ? ' ll-wait' : ''}" style="--d:${ms(g.revealAt, now, CARDS_MS + 900)}">${note}</span>` : '';
  return `<div class="ll${crowd(s)} ll-tur ll-${g.step}">${top}
    <div class="ll-spot" style="--c:${col(s, g.spot)}"><div class="ll-spothead"><span>${spot}</span><b class="ll-n" style="--dd:${ms(g.revealAt, now, CARDS_MS + 500)}">${n}</b>${tokens(g.tokens[g.spot])}${last}</div>${bigLine(s, g, now)}</div>
    ${sideTeams(s, g, now)}${stageButton(g, now)}</div>`;
}

// Mobilen för lagen som inte står i tur, och för alla under stölden och svaret.
function turPlayer(s, g, now, mine, top) {
  const spotLine = g.lines[g.spot] ?? [];
  const sp = g.picks[g.spot] ?? {};
  const p = g.picks[mine] ?? {};
  const spot = lag(s, g.spot);
  const isSpot = mine === g.spot;
  const artist = mine && p.quiz && g.options.length && !g.textOnly && g.step !== 'reveal' ? `<section class="card2"><p class="lbl">${isSpot ? 'Vem är det? Rätt ger en pollett.' : g.step === 'listen' ? 'Ni har ingen pollett. Vem är det? Rätt ger en ny.' : 'Vem är det? Rätt ger en ny pollett.'}</p><div class="ll-opts">${g.options.map((o) => `<button class="${p.artist === o ? 'on' : ''}" data-do="artist" data-name="${esc(o)}">${esc(o)}</button>`).join('')}</div></section>` : '';
  // Fotot visas på varje mobil hela tiden, så att ingen behöver se storbilden.
  const shown = CUR?.foto ? (g.step === 'reveal' ? '' : vinyl(false)) : g.textOnly && g.song && g.step !== 'reveal' ? `<p class="ll-ptitle">${songLine(g.song)}</p>` : '';
  // Platserna i linjen hos laget i tur som ett rutnät i tidsordning: var låten ligger, var polletterna
  // ligger, och knappar på de lediga platserna när laget får utmana. Rutnätet ryms på en skärm
  // också med tio platser, så att ingen behöver rulla medan klockan går.
  const span = (k) => (!spotLine.length ? 'Var som helst' : k === 0 ? `Före ${spotLine[0].year}` : k === spotLine.length ? `Efter ${spotLine[k - 1].year}` : `${spotLine[k - 1].year}–${spotLine[k].year}`);
  const view = (pick) => {
    const out = [];
    for (let k = 0; k <= spotLine.length; k++) {
      const tok = tokenAt(s, g, k);
      if (Number.isInteger(sp.slot) && sp.slot === k && !sp.buy) out.push(`<div class="ll-gapb here"><b>${span(k)}</b><small>♪ ${isSpot ? 'Här ligger låten' : 'Här lade de låten'}</small></div>`);
      else if (tok) out.push(`<div class="ll-gapb tok" style="--c:${col(s, tok.id)}"><b>${span(k)}</b><small>${tok.id === mine ? 'Er pollett' : `Pollett: ${lag(s, tok.id)}`}</small></div>`);
      else if (pick) out.push(`<button class="ll-gapb free" data-do="steal" data-slot="${k}"><b>${span(k)}</b></button>`);
      else out.push(`<div class="ll-gapb"><b>${span(k)}</b></div>`);
    }
    return `<div class="ll-gaps">${out.join('')}</div>`;
  };
  const lineCard = (pick) => `<section class="card2 ll-pline"><p class="lbl">${pick ? 'Var ska låten ligga?' : isSpot ? 'Er linje' : `Linjen hos ${spot}`}</p>${view(pick)}</section>`;
  // Laget i tur lägger låten i samma rutnät, med låsknappen direkt under.
  if (g.step === 'listen' && isSpot) {
    const grid = Array.from({ length: spotLine.length + 1 }, (_, k) => `<button class="ll-gapb ${p.slot === k && !p.buy ? 'here' : 'free'}" data-do="place" data-slot="${k}"><b>${span(k)}</b>${p.slot === k && !p.buy ? '<small>♪ Här lägger vi den</small>' : ''}</button>`).join('');
    const canBuy = (g.tokens[mine] ?? 0) >= g.buy;
    const buy = canBuy ? `<button class="btn ghost ll-buy${p.buy ? ' on' : ''}" data-do="buy" data-on="${p.buy ? 0 : 1}">${p.buy ? 'Vi köper låten. Tryck för att placera själva' : 'Köp låten för tre polletter'}</button>` : '';
    const can = Number.isInteger(p.slot) || p.buy;
    return `${top}<section class="card2 ll-pnow"><p class="lbl">Er tur: var hamnar låten?</p>${shown}${ur(g, now)}</section>
      ${p.buy ? '' : `<section class="card2 ll-pline"><p class="lbl">Tryck där den ska ligga</p><div class="ll-gaps">${grid}</div></section>`}${buy}
      <button class="go" data-do="lock"${can ? '' : ' disabled'}>${can ? 'Lås' : 'Välj en plats först'}</button>${artist}`;
  }
  if (g.step === 'listen') {
    return `${top}<section class="card2 ll-pnow">${CUR?.foto ? '' : vinyl(!g.textOnly)}<p class="lbl">${head(g)}: ${spot} står i tur</p>${shown}${ur(g, now)}
      ${mine ? `<p class="txt">${(g.tokens[mine] ?? 0) > 0 ? 'Var hör låten hemma i deras linje? Lägger de fel kan ni sno den med en pollett.' : 'Titta var de lägger den. Med en pollett kan ni sno låten nästa gång.'}</p>` : ''}</section>${artist}${lineCard(false)}`;
  }
  if (g.step === 'steal') {
    if (!mine) return `${top}<section class="card2 ll-pnow"><p class="lbl">${spot} har lagt låten. De andra får utmana.</p>${shown}${ur(g, now)}</section>${lineCard(false)}`;
    if (isSpot) {
      return `${top}<section class="card2 ll-pnow"><p class="lbl">De andra lagen får utmana er</p>${shown}${ur(g, now)}</section>${artist}${lineCard(false)}`;
    }
    const have = g.tokens[mine] ?? 0;
    if (p.locked) {
      return `${top}<section class="card2 ll-pnow"><p class="lbl">${Number.isInteger(p.slot) ? `Er pollett ligger ${between(spotLine, p.slot).toLowerCase()}` : have ? 'Ni står över' : 'Ni har ingen pollett'}</p>${shown}${ur(g, now)}
</section>${artist}${lineCard(false)}`;
    }
    return `${top}<section class="card2 ll-pnow"><p class="lbl">Har ${spot} fel?</p>${shown}${ur(g, now)}<p class="txt">Det kostar en pollett. Har ni rätt är låten er.</p></section>
      ${lineCard(true)}<button class="btn ghost" data-do="pass">De har rätt: stå över</button>${artist}`;
  }
  // Svaret
  const r = g.result?.[mine];
  const thief = stolenBy(s, g);
  const d = ms(g.revealAt, now, DRUM_MS);
  let what;
  if (r?.right && isSpot) what = `<p class="ll-good">${r.bought ? 'Köpt!' : 'Rätt!'}</p><p class="txt">${esc(g.song.title)} kom ${g.song.year} och ligger i er linje.</p>`;
  else if (r?.stole) what = `<p class="ll-good">Ni snodde låten!</p><p class="txt">${esc(g.song.title)} kom ${g.song.year}. ${spot} lade den fel.</p>`;
  else if (isSpot) what = `<p class="ll-bad">Fel plats</p><p class="txt">${esc(g.song.title)} kom ${g.song.year}.${thief ? ` Låten gick till ${lag(s, thief.id)}, som lade sin pollett rätt.` : ''}</p>`;
  else if (r?.challenged) what = `<p class="ll-bad">Polletten låg fel</p><p class="txt">${esc(g.song.title)} kom ${g.song.year}.</p>`;
  else what = `<p class="lbl">${g.result?.[g.spot]?.right ? `${spot} hade rätt` : thief ? `${lag(s, thief.id)} snodde låten` : 'Ingen fick den'}</p><p class="txt">${esc(g.song.title)} kom ${g.song.year}.</p>`;
  const art = (g.music || g.foto) && !g.textOnly && r?.quiz ? (r.artist ? `<p class="txt">Rätt artist${r.token ? ': en pollett till' : ', men ni har redan fem polletter'}.</p>` : `<p class="txt">Det var ${esc(g.right)}.</p>`) : '';
  const line = (g.lines[mine] ?? []).filter((c) => !(r?.lost && g.loose.includes(c.i)));
  const own = line.map((c) => pcard(c, isSpot && g.loose.includes(c.i) ? ' loose' : ''));
  if (r?.right) own.splice(r.at, 0, pcard(g.song, ' ok'));
  const n = g.loose.length + 1;
  const pick = g.choice !== 'pick' ? '' : isSpot ? `<section class="card2"><p class="lbl">Fortsätta eller låsa?</p><p class="txt">Ni har ${n} ${n === 1 ? 'olåst låt' : 'olåsta låtar'}. Fortsätter ni och gissar fel ${n === 1 ? 'försvinner den' : 'försvinner de'}. Det som är låst har ni kvar.</p>${g.endsAt ? `${ur(g, now)}<p class="txt">Väljer ni inte i tid låses ${n === 1 ? 'låten' : 'låtarna'}.</p>` : ''}
      <button class="go" data-do="more">${fast(g) ? `Fortsätt, nu på ${g.moreMs / 1000}\u00a0s` : 'Fortsätt med en låt till'}</button><button class="btn big2" data-do="bank">Lås ${n === 1 ? 'låten' : `${n} låtar`} och lämna över</button></section>`
    : `<section class="card2"><p class="lbl">${spot} väljer: fortsätta eller låsa ${n} ${n === 1 ? 'låt' : 'låtar'}</p>${g.endsAt ? ur(g, now) : ''}</section>`;
  const gone = r?.lost ? `<p class="ll-bad">${r.lost === 1 ? 'Den olåsta låten försvann.' : `${r.lost} olåsta låtar försvann.`}</p>` : '';
  const win = g.over ? reached(s, g) : [];
  const over = win.length ? `<p class="lbl">${lag(s, win[0].id)} vinner!</p>` : g.final ? `<p class="lbl">${finalText(s, g)}</p>` : '';
  return `${top}<section class="card2 ll-pnow ll-ans" style="--d:${d}"><p class="ll-pyear"><span class="ll-qm">?</span><span class="ll-y">${g.song.year}</span></p><p class="ll-ptitle">${songLine(g.song)}</p></section>
    <div class="ll-later" style="--d:${ms(g.revealAt, now, CARDS_MS)}"><section class="card2">${what}${gone}${art}${over}</section>${pick}${mine ? `<section class="card2 ll-pline"><p class="lbl">Er linje</p>${own.join('')}</section>` : board(s, g)}</div>`;
}

// Med familjens foton är korten bilder: samma spel, andra ord. Bara hela ord byts, så att ett lagnamn
// som innehåller ordet låt i ett längre ord får vara i fred. "Bild" är en-ord som "låt", så böjningen håller.
const L = '[A-Za-zÅÄÖåäöÉé]';
const ORD = [
  ['Låtlinjen', 'Fotolinjen'], ['Vilket år kom låten\\?', 'Vilket år togs bilden?'], ['Vilket år kom den\\?', 'Vilket år togs den?'],
  ['Vem är det\\?', 'Var togs den?'], ['Rätt artist', 'Rätt plats'], ['rätt artist', 'rätt plats'], ['artisten', 'platsen'], ['Artist:', 'Plats:'],
  ['Låtarna', 'Bilderna'], ['låtarna', 'bilderna'], ['Låten', 'Bilden'], ['låten', 'bilden'], ['låtens', 'bildens'], ['låtar', 'bilder'], ['Låt', 'Bild'], ['låt', 'bild'], ['kom', 'togs'],
].map(([a, b]) => [new RegExp(`(?<!${L})${a}(?!${L})`, 'g'), b]);
export function ord(html, foto) {
  return foto ? ORD.reduce((t, [re, b]) => t.replace(re, b), html) : html;
}
export function stage(s, now) { CUR = s.latlinjen; return ord(stage0(s, now), CUR?.foto); }
export function player(s, now) { CUR = s.latlinjen; return ord(player0(s, now), CUR?.foto); }
export function admin(s, now, armed) { CUR = s.latlinjen; return ord(admin0(s, now, armed), CUR?.foto); }
export function lobby(s) {
  const foto = s.settings.kort === 'foton';
  CUR = { foto };
  const n = s.fotokort ?? 0;
  const pick = `<p class="lbl">Korten</p><div class="gtwo"><button class="btn ghost${foto ? '' : ' on'}" data-do="setKort" data-kort="latar">Låtar</button><button class="btn ghost${foto ? ' on' : ''}" data-do="setKort" data-kort="foton">Familjens foton</button></div>`;
  if (!foto) return pick + lobby0(s);
  const info = n ? `${n} foton ur familjens album finns på servern. Lagen gissar året de togs, och var.` : 'Inga foton finns på servern än. De läggs dit med deploy/fotolinjen-exportera-v1.sh.';
  const steal = s.settings.steal === true;
  const mal = s.settings.mal ?? 8;
  return ord(`${pick}<div class="gtwo"><button class="btn ghost${steal ? '' : ' on'}" data-do="setSteal" data-on="0">Alla samtidigt</button><button class="btn ghost${steal ? ' on' : ''}" data-do="setSteal" data-on="1">En i taget, med stöld</button></div>
    <div class="gthree">${[6, 8, 10].map((k) => `<button class="btn ghost${mal === k ? ' on' : ''}" data-do="setMal" data-n="${k}">Först till ${k}</button>`).join('')}</div>
    ${tempoPick(s, steal)}
    <p class="muted">${info}</p>`, true);
}
