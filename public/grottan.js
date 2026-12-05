// Vyerna för Grottan: storbild, mobil och värd. Varje funktion tar hela läget och ger tillbaka HTML.
// Storbilden är en grotta i fackelsken. Korten ligger längs stigen, Hasse berättar vad som händer,
// hjärtat slår fortare ju större faran är, och lagens val vänds samtidigt efter en trumvirvel.
import { esc } from './common.js';
import { lag, col, fmt, clock, winners, endButton } from './vy.js';
import { HAZ, haz, tell, speechLine } from './grottan-repliker.js';
import * as L from './ljud.js';

export const judge = false; // Grottan har ingen kontrollant

const FLIP_MS = 450; // kortet vänds
const DRUM_MS = 900; // trumvirvel innan valen vänds
const STAGGER_MS = 220; // lag för lag
const ms = (at, now, plus = 0) => `${(at ?? now) + plus - now}ms`;
const head = (g) => `Expedition ${g.expedition + 1} av ${g.expeditions}`;

const GEM = '<svg class="gem" viewBox="0 0 60 60" aria-hidden="true"><path d="M14 8H46L56 24L30 54L4 24Z" fill="#2BD3BF"/><path d="M14 8H46L38 24H22Z" fill="#fff" opacity=".5"/></svg>';
const IDOL = '<svg class="gr-idol" viewBox="0 0 60 70" aria-hidden="true"><circle cx="30" cy="16" r="11" fill="#F7C948"/><path d="M14 64L20 31H40L46 64Z" fill="#F7C948"/><rect x="9" y="61" width="42" height="8" rx="2" fill="#C99A1E"/><circle cx="26" cy="15" r="2" fill="#7A5A0A"/><circle cx="34" cy="15" r="2" fill="#7A5A0A"/></svg>';
const HOW = [
  ['💎', 'Hitta ädelstenar. De delas lika.'],
  ['🔦', 'Efter varje kort: gå djupare …'],
  ['🏃', '… eller spring hem med det ni bär.'],
  ['🐍🐍', 'Samma fara två gånger: alla som är kvar tappar det de bär.'],
];

export function action(d) {
  switch (d.do) {
    case 'stay': case 'home': return { t: d.do, team: d.team };
    case 'next': case 'endGame': return { t: d.do };
    case 'setHogtalare': return { t: 'setHogtalare', id: d.id ?? '' };
    case 'setKonduktor': case 'setLjus': return { t: d.do, on: d.on === '1' };
    default: return null;
  }
}

// Medan laget väljer går det inte att byta lag på mobilen.
export function locked(s) {
  const g = s.grottan;
  return s.me?.role === 'team' && g?.step === 'choose' && g.inside.includes(s.me.team);
}

// Webbläsarens röst på storbilden, när Hasse inte talar i högtalaren.
export function speech(g, s) {
  if (g.hasse || !s) return null;
  return speechLine(g, s.teams);
}

// ---- storbild ----

const statueOnPath = (g) => g.path.find((c) => c.kind === 'staty' && !c.taken);

function card(c, isNew, g, now) {
  const anim = isNew ? ` new" style="--d:${ms(g.cardAt, now)}` : '';
  if (c.kind === 'skatt') return `<div class="gr-card skatt${anim}">${GEM}<b>${c.value}</b>${c.left ? `<small>${c.left} kvar</small>` : ''}</div>`;
  if (c.kind === 'staty') return `<div class="gr-card staty${c.taken ? ' taken' : ''}${anim}">${IDOL}<small>${c.taken ? 'tagen' : `+${c.value}`}</small></div>`;
  const h = haz(c.hazard);
  const hot = isNew && g.step === 'bust' ? ' hot' : '';
  return `<div class="gr-card fara${hot}${isNew ? ' new' : ''}" style="--hc:${h.color}${isNew ? `;--d:${ms(g.cardAt, now)}` : ''}"><span class="hz">${h.pic}</span><small>${esc(c.name)}</small></div>`;
}

function topbar(g, now) {
  const seen = new Set(g.seen);
  const badges = Object.entries(HAZ).map(([id, h]) => `<i class="${seen.has(id) ? 'on' : ''}" style="--hc:${h.color}">${h.pic}</i>`).join('');
  const pct = Math.round((g.risk ?? 0) * 100);
  const risk = g.step === 'choose' || g.step === 'turn' ? `<div class="gr-risk"><span>Fara</span><i><b style="width:${pct}%"></b></i><em>${pct} %</em></div>` : '';
  const left = g.step === 'choose' ? `<div class="gr-clock"><b data-ends="${g.endsAt}">${Math.max(0, Math.ceil((g.endsAt - now) / 1000))}</b><small>sek</small></div>` : '';
  return `<div class="gr-top"><div class="gr-exp">${head(g)}</div><div class="gr-hz">${badges}</div>${risk}${left}</div>`;
}

const SHOWN = 5;
function cave(s, g, now) {
  const hidden = Math.max(0, g.path.length - SHOWN);
  const lastI = g.path.length - 1;
  const cards = g.path.slice(hidden).map((c, i) => card(c, hidden + i === lastI && g.step !== 'camp', g, now)).join('');
  // Raden under korten säger vad som just hände. Vid valen kommer den när trumvirveln är över.
  const d = g.step === 'turn' ? ms(g.turnAt, now, DRUM_MS) : g.step === 'camp' ? '0ms' : ms(g.cardAt, now, FLIP_MS);
  return `<div class="gr-cave"><div class="gr-torch" aria-hidden="true"></div>
    <div class="gr-path"><div class="gr-home" aria-hidden="true">⛺</div>${hidden ? `<div class="gr-card more"><b>+${hidden}</b></div>` : ''}${cards}${g.step === 'choose' || g.step === 'turn' ? '<div class="gr-card back" aria-hidden="true"><b>?</b></div>' : ''}</div>
    <p class="gr-say" style="--d:${d}">${esc(tell(g, s.teams, true))}</p></div>`;
}

function teams(s, g, now) {
  return `<div class="gr-teams${s.teams.length > 4 ? ' many' : ''}">${s.teams.map((t, k) => {
    const inside = g.inside.includes(t.id);
    const left = g.step === 'turn' ? g.left.find((l) => l.team === t.id) : null;
    const lost = g.step === 'bust' ? g.bust?.lost?.[t.id] : undefined;
    let cls = inside ? 't-in' : 't-home';
    let chip = '';
    if (g.step === 'choose' && inside) chip = g.choices[t.id] ? '<span class="gr-chip c-ok">klar</span>' : '<span class="gr-chip c-wait">väljer …</span>';
    if (left) { cls = 't-go'; chip = `<span class="gr-chip c-go">hem +${fmt(left.got)}</span>`; }
    else if (g.step === 'turn' && inside) { cls = 't-in t-stay'; chip = '<span class="gr-chip c-stay">djupare</span>'; }
    if (lost !== undefined) { cls = 't-lost'; chip = `<span class="gr-chip c-lost">${lost > 0 ? `tappade ${fmt(lost)}` : 'tomhänt'}</span>`; }
    const dd = g.step === 'turn' ? ms(g.turnAt, now, DRUM_MS + k * STAGGER_MS) : g.step === 'bust' ? ms(g.cardAt, now, FLIP_MS + 600) : '0ms';
    return `<div class="gr-team ${cls}" style="--c:${col(s, t.id)};--dd:${dd}">
      <div class="gr-name">${lag(s, t.id)}</div>
      <div class="gr-nums"><span class="gr-safe">⛺ <b>${fmt(g.tent[t.id])}</b> hemma</span>${inside ? `<span class="gr-pack">🎒 <b>${fmt(g.pack[t.id])}</b> bär</span>` : ''}</div>
      ${chip}</div>`;
  }).join('')}</div>`;
}

const lok = (text) => `<button class="ss-lok gr-lok" data-stage="lok" style="--p:0ms">${text} (mellanslag)</button>`;
const confetti = () => `<span class="ll-conf" aria-hidden="true">${Array.from({ length: 36 }, (_, k) => `<i style="--k:${k};--x:${(k * 37) % 95}vw;--h:${20 + ((k * 47) % 40)}"></i>`).join('')}</span>`;

export function stage(s, now) {
  const g = s.grottan;
  if (g.step === 'intro') {
    const mute = typeof window !== 'undefined' && !L.running() ? '<p class="gr-mute" data-ljud-av>Ljudet är av. Tryck på en tangent.</p>' : '';
    return `<div class="gr gr-intro"><div class="gr-torch" aria-hidden="true"></div><div class="gr-title">Grottan</div>
      <div class="gr-how">${HOW.map(([pic, text]) => `<div><span>${pic}</span><p>${esc(text)}</p></div>`).join('')}</div>${mute}${lok('Gå in i grottan')}</div>`;
  }
  if (g.step === 'end') {
    return `<div class="gr gr-end"><div class="gr-winner">${winners(s, g.standings)}</div>
      <div class="gr-teams${s.teams.length > 4 ? ' many' : ''}">${s.teams.map((t) => `<div class="gr-team" style="--c:${col(s, t.id)}"><div class="gr-name">${lag(s, t.id)}</div>
        <div class="gr-nums"><span class="gr-safe">⛺ <b>${fmt(g.tent[t.id])}</b> ädelstenar</span></div><div class="gr-award">${esc(g.awards?.[t.id]?.text ?? '')}</div></div>`).join('')}</div>${confetti()}</div>`;
  }
  const deep = Math.min(1, g.path.length / 10).toFixed(2);
  return `<div class="gr${g.step === 'bust' ? ' gr-bust' : ''}${g.step === 'camp' ? ' gr-camp' : ''}" style="--deep:${deep};--d:${ms(g.cardAt, now)}">
    ${topbar(g, now)}${cave(s, g, now)}${teams(s, g, now)}${g.step === 'camp' ? lok('Nästa expedition') : ''}</div>`;
}

export function stageKey(key, s) {
  const g = s.grottan;
  if (!g || ![' ', 'Enter', 'lok'].includes(key) || !['intro', 'camp'].includes(g.step)) return null;
  return { t: 'lok' };
}

// Storbildens ljud. Varje händelse hörs en gång, och det som hände för länge sedan spelas inte i efterhand.
const heard = new Set();
function once(key, at, now, play, within = 4000) {
  if (heard.has(key)) return;
  heard.add(key);
  if (at != null && now - at > within) return;
  play((plus = 0) => Math.max(0, ((at ?? now) + plus - now) / 1000));
}
// Hjärtslagen och klockans sista sekunder går av sig själva medan lagen väljer.
let cur = null;
let skew = 0;
let timer = null;
let nextBeat = 0;
let lastTick = '';
function pulse() {
  const g = cur;
  const now = Date.now() + skew;
  if (!g || g.step !== 'choose' || !g.inside.length || now > g.endsAt + 1500) return;
  const left = Math.ceil((g.endsAt - now) / 1000);
  const key = `${g.expedition}:${g.path.length}:${left}`;
  if (left >= 1 && left <= 5 && key !== lastTick) { lastTick = key; L.tick(0, left === 1); }
  if (now >= nextBeat && now - (g.cardAt ?? 0) > 1600) {
    L.thump(0, 0.3 + (g.risk ?? 0) * 0.6);
    nextBeat = now + Math.max(430, 1250 - g.path.length * 55 - (g.risk ?? 0) * 1400);
  }
}
export function onStage(s, now = Date.now()) {
  const g = s.grottan;
  if (!g || typeof window === 'undefined') return;
  cur = g;
  skew = now - Date.now();
  timer ??= setInterval(pulse, 120);
  if (g.step === 'intro') heard.clear();
  const k = `${g.expedition}:${g.path.length}`;
  const last = g.path.at(-1);
  if (g.step === 'choose' && last) {
    once(`card:${k}`, g.cardAt, now, (t) => {
      L.stone(t());
      if (last.kind === 'skatt') L.gems(t(FLIP_MS), last.value);
      else if (last.kind === 'staty') L.gold(t(FLIP_MS));
      else L.growl(t(FLIP_MS));
    });
    for (const [id, at] of Object.entries(g.chosenAt ?? {})) once(`pick:${k}:${id}`, at, now, (t) => L.clack(t()));
  }
  if (g.step === 'turn') {
    once(`turn:${k}`, g.turnAt, now, (t) => {
      L.drumroll(t(), DRUM_MS / 1000 - 0.05);
      if (!g.left.length) L.whoosh(t(DRUM_MS));
      s.teams.forEach((tm, i) => {
        const left = g.left.find((l) => l.team === tm.id);
        if (!left) return;
        L.steps(t(DRUM_MS + i * STAGGER_MS));
        if (left.gold) L.gold(t(DRUM_MS + i * STAGGER_MS + 400));
        else if (left.got) L.coins(t(DRUM_MS + i * STAGGER_MS + 600), left.got);
      });
    }, 5000);
  }
  if (g.step === 'bust') once(`bust:${k}`, g.cardAt, now, (t) => { L.stone(t()); L.rumble(t(FLIP_MS)); }, 6000);
  if (g.step === 'camp') once(`camp:${g.expedition}`, null, now, (t) => L.chime(t()));
  if (g.step === 'end') once('end', null, now, (t) => L.fanfare(t()));
}

// ---- mobil ----

const chips = (g) => (g.path.length ? `<div class="gr-pchips">${g.path.map((c) => (c.kind === 'skatt' ? `<i>💎 ${c.value}${c.left ? ` <small>(${c.left} kvar)</small>` : ''}</i>` : c.kind === 'staty' ? `<i class="st${c.taken ? ' taken' : ''}">Guldstaty${c.taken ? ', tagen' : ` +${c.value}`}</i>` : `<i style="background:${haz(c.hazard).color};color:#fff">${haz(c.hazard).pic} ${esc(c.name)}</i>`)).join('')}</div>` : '');
const board = (s, g) => `<div class="board">${s.teams.map((t) => `<div class="brow" style="--c:${col(s, t.id)}">${lag(s, t.id)} <b>⛺ ${fmt(g.tent[t.id])}</b>${g.inside.includes(t.id) ? ` · 🎒 ${fmt(g.pack[t.id])}` : ''}</div>`).join('')}</div>`;
const nums = (g, id, inside) => `<div class="gr-pnums">${inside ? `<div class="risk"><span>🎒</span><b>${fmt(g.pack[id])}</b><small>bär ni. Kan försvinna</small></div>` : ''}<div><span>⛺</span><b>${fmt(g.tent[id])}</b><small>hemma. Säkert</small></div></div>`;

export function player(s, now) {
  const g = s.grottan;
  const mine = s.me.role === 'team' ? s.me.team : null;
  const sub = g.step === 'intro' ? 'snart går ni in' : g.step === 'end' ? 'slut' : head(g);
  const top = `<div class="phead" style="--c:${mine ? col(s, mine) : '#1B2430'}"><b>${mine ? lag(s, mine) : 'Publik'}</b><span>Grottan · ${sub}</span></div>`;
  const said = esc(tell(g, s.teams, true));
  if (g.step === 'intro') {
    return `${top}<section class="card2"><p class="lbl">Gå djupare, eller spring hem?</p><div class="gr-phow">${HOW.map(([pic, text]) => `<p><span>${pic}</span>${esc(text)}</p>`).join('')}</div></section>`;
  }
  if (g.step === 'end') {
    const aw = mine ? g.awards?.[mine]?.text : '';
    return `${top}<section class="card2"><p class="lbl">${winners(s, g.standings)}</p>${aw ? `<p class="gr-pbig good">${esc(aw)}</p>` : ''}</section>${board(s, g)}`;
  }
  const inside = mine ? g.inside.includes(mine) : false;
  const rest = `${chips(g) ? `<section class="card2">${chips(g)}</section>` : ''}${board(s, g)}`;
  if (g.step === 'choose' && inside) {
    const c = g.choices[mine];
    const statue = statueOnPath(g);
    const hint = [statue ? `Guldstatyn (+${statue.value}) går till ett lag som går hem ensamt.` : '', g.onPath ? `På stigen ligger ${fmt(g.onPath)}. De delas av dem som går hem.` : ''].filter(Boolean);
    return `${top}<section class="card2">${nums(g, mine, true)}</section>
      <section class="card2"><p class="lbl">${said}</p>${clock(g.endsAt, now)}
        <div class="gr-btns"><button class="gr-btn${c === 'stanna' ? ' on' : ''}" data-do="stay"><span>🔦</span><b>Gå djupare</b></button>
          <button class="gr-btn${c === 'hem' ? ' on' : ''}" data-do="home"><span>🏃</span><b>Spring hem</b><small>med ${fmt(g.pack[mine])}</small></button></div>
        ${hint.map((h) => `<p class="txt">${esc(h)}</p>`).join('')}
        <p class="txt">${c ? 'Ni kan ändra er tills alla har valt.' : 'Väljer ni inte går ni djupare.'}</p></section>${rest}`;
  }
  // Det som hände laget självt står stort. Resten står som på storbilden.
  let big = '';
  const left = mine && g.step === 'turn' ? g.left.find((l) => l.team === mine) : null;
  const lost = mine && g.step === 'bust' ? g.bust?.lost?.[mine] : undefined;
  if (left) big = `<p class="gr-pbig good">${left.gold ? 'Ni tog guldstatyn! ' : ''}Hem med ${fmt(left.got)}.</p>`;
  else if (g.step === 'turn' && inside) big = '<p class="gr-pbig">Ni går djupare.</p>';
  else if (lost !== undefined) big = `<p class="gr-pbig bad">${lost > 0 ? `Ni tappade ${fmt(lost)}.` : 'Ni bar inget, så inget gick förlorat.'}</p>`;
  else if (mine && g.step !== 'camp') big = '<p class="gr-pbig">Ni är hemma. Det ni har i tältet är säkert.</p>';
  const wait = g.step === 'choose' ? `${clock(g.endsAt, now)}<p class="txt">De som är kvar väljer.</p>` : g.step === 'camp' ? '<p class="txt">Snart går ni in igen.</p>' : '';
  return `${top}${mine ? `<section class="card2">${nums(g, mine, inside)}</section>` : ''}<section class="card2">${big}<p class="lbl">${said}</p>${wait}</section>${rest}`;
}

// ---- värd ----

const NEXT = { intro: 'Gå in i grottan', choose: 'Visa valen nu', turn: 'Nästa kort', bust: 'Vidare', camp: 'Nästa expedition' };

export function admin(s, now, armed) {
  const g = s.grottan;
  const main = NEXT[g.step] ? `<button class="btn big2" data-do="next">${NEXT[g.step]}</button>` : '';
  const waiting = g.step === 'choose' ? g.inside.filter((id) => !g.choices[id]) : [];
  const proxy = waiting.length ? `<section class="card"><h2>Välj åt ett lag</h2>${waiting.map((id) => `<div class="gproxy"><div class="rowx" style="--c:${col(s, id)}"><div class="dot"></div><div class="grow">${lag(s, id)} · bär ${fmt(g.pack[id])}</div></div>
      <div class="gtwo"><button class="btn ghost" data-do="stay" data-team="${esc(id)}">Djupare</button><button class="btn ghost" data-do="home" data-team="${esc(id)}">Hem</button></div></div>`).join('')}<p class="muted">För lag utan mobil. Den som inte väljer går djupare.</p></section>` : '';
  const note = g.step === 'intro' || g.step === 'camp' ? 'Storbilden har en egen knapp, och mellanslag gör samma sak.' : 'Korten vänds av sig själva.';
  return `<section class="card"><h2>${g.step === 'intro' || g.step === 'end' ? 'Grottan' : head(g)}</h2><p class="muted">${esc(tell(g, s.teams, true) || 'Lagen står vid ingången.')}</p>${main}<p class="muted">${note}</p></section>
    ${proxy}<section class="card"><h2>Ställning</h2>${board(s, g)}</section>${endButton(armed)}`;
}

// Lobbyn: Hasse i högtalaren och lamporna i rummet.
export function lobby(s) {
  const sp = s.speakers ?? [];
  const valt = s.settings.hogtalare ?? '';
  const h = sp.find((x) => x.id === valt);
  const kond = s.settings.konduktor !== false;
  const ljus = s.settings.ljus === true;
  const n = h?.lights?.length ?? 0;
  return `<p class="lbl">Hasse berättar i</p><div class="gtwo">${[{ id: '', name: 'Storbilden' }, ...sp].map((x) => `<button class="btn ghost${valt === x.id ? ' on' : ''}" data-do="setHogtalare" data-id="${esc(x.id)}">${esc(x.name)}</button>`).join('')}</div>
    ${h ? `<button class="btn ghost" data-do="setKonduktor" data-on="${kond ? 0 : 1}">Hasse i högtalaren: ${kond ? 'på' : 'av'}</button>` : ''}
    ${h && n ? `<button class="btn ghost" data-do="setLjus" data-on="${ljus ? 0 : 1}">Lamporna${h.area ? ` i ${esc(h.area)}` : ''}: ${ljus ? 'på' : 'av'}</button>
      <p class="muted">${n} ${n === 1 ? 'lampa' : 'lampor'}. Mörkare ju djupare ni går, och rött när faran kommer igen. Efter spelet blir de som förut.</p>` : ''}
    <p class="muted">${h ? 'Rösten och ljuden gör att ingen behöver läsa.' : 'Utan högtalare läser storbilden själv, om ljudet är på.'}</p>`;
}
