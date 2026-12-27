// Vyerna för Syna: teaterscenen på surfplattan, spaden och knapparna i mobilen, och värdens sida.
// Varje funktion tar hela läget och ger tillbaka HTML. Klubban är auktionsutroparen: det den säger står i
// syna-repliker.js, som servern också läser när husets högtalare är vald.
import { face, inTeam, medal, names, person, voters } from './ansikten.js';
import { esc } from './common.js';
import { buzz, konfetti, onceAt, pall, ring } from './kit.js';
import { holdable } from './hallin.js';
import { endButton, mute, tall, wide } from './vy.js';
import { line, units } from './syna-repliker.js';
import * as L from './ljud.js';

export const css = true; // stilmallen ligger i syna.css
const CALLS_MS = 3600; // första, andra och tredje kommer i slutet av klockan

const teamOf = (s, id) => s.teams.find((t) => t.id === id);
const lag = (s, id) => esc(teamOf(s, id)?.name ?? '');
const col = (s, id) => esc(teamOf(s, id)?.color ?? '#8A93A5');
const chip = (s, id, extra = '') => `<b class="sy-lag ${extra}" style="--c:${col(s, id)}">Lag ${lag(s, id)}</b>`;
// De långa namnen får brytas på mitten, så att de ryms på korten.
const bryt = (name) => esc(name).replace(/^(.{4,})(skrivaren|maskinen|sångaren|spelaren|ansiktet|vrickaren|jakten|kastet|golvet|gården|kvarnen|lappen|smeden|dagen|ordet)$/, '$1&shy;$2');
const longest = (text) => Math.max(1, ...text.split(/[\s-]+/).map((w) => w.length)); // så ryms det längsta ordet på en rad
// Efter domen kastar alla från sina mobiler. Rosorna landar på scengolvet, och tomaterna träffar ridån och rinner. Allt
// ligger bakom domen, så att den går att läsa. Några rosor kommer av sig själva när det gick vägen, och alltid till de
// yngsta. Tomater kommer bara från någon i rummet.
const THING = { rose: ['🌹', '💐', '🌷'], tomato: ['🍅'] };
const FLIGHT = { rose: 1050, tomato: 700 }; // så länge är den i luften
const AUTO = 4;
const auto = (g) => (g.made || g.young ? AUTO : 0);
const part = (x) => x - Math.floor(x);
// Lagets saker kommer från lagets spade, och publikens från mitten.
const spot = (s, id) => {
  const [n, i] = [s.teams.length, s.teams.findIndex((t) => t.id === id)];
  if (i < 0) return 50;
  if (tall()) return n > 4 ? ((i % 3) + 0.5) * 33.3 : ((i + 0.5) * 100) / n;
  return { 2: [19, 53], 3: [22, 50, 78] }[n]?.[i] ?? ((i + 0.5) * 100) / n;
};
const thing = (key, what, i, style) => `<i class="${what}" data-k="${key}" data-fix="${key}" style="--h:${part(i * 0.414 + 0.37).toFixed(2)};--r:${(i * 47) % 50 - 25}deg;--s:${(0.8 + part(i * 0.27) * 0.5).toFixed(2)};${style}"><b>${THING[what][i % THING[what].length]}</b>${what === 'tomato' ? '<u></u>' : ''}</i>`;
function kast(s, g) {
  const fly = (key, what, i, from, d = 0) => thing(key, what, i, `--fran:${from.toFixed(1)}vw;--till:${(4 + part(i * 0.618 + 0.2) * 92).toFixed(1)}vw;--d:${d.toFixed(2)}s`);
  return `<div class="sy-kast${g.thrown.length > 36 ? ' manga' : ''}" data-k="kast:${g.lot}" data-clip aria-hidden="true">${Array.from({ length: auto(g) }, (_, i) => fly(`a:${i}`, 'rose', i, part(i * 0.37 + 0.1) * 100, 0.5 + i * 0.23)).join('')}${g.thrown.map(([what, team], i) => fly(`k:${i}`, what, i + AUTO, spot(s, team))).join('')}</div>`;
}
const total = (g, id) => (g.scores[id] ?? 0) + (g.points?.[id] ?? 0);
const LENGTH = { choose: 15_000, vote: 9_000, look: 8_000 };
const steps = (g) => (g.step === 'play' ? (g.task.mode === 'hold' ? g.bid.value * 1000 : g.task.seconds * 1000) : LENGTH[g.step] ?? 8_000);

export function action(d) {
  switch (d.do) {
    case 'card': return { t: 'card', id: d.id };
    case 'throw': return hand.left-- > 0 ? { t: 'throw', what: d.what } : null;
    case 'raise': case 'call': return { t: d.do, value: Number(d.value), ...(d.team ? { team: d.team } : {}) };
    case 'believe': return { t: 'believe', yes: d.yes === '1', ...(d.team ? { team: d.team } : {}) };
    case 'go': return { t: 'go', ...(d.team ? { team: d.team } : {}) };
    case 'star': return { t: 'star', id: d.id };
    case 'count': return { t: 'count', d: Number(d.d) };
    case 'check': return { t: 'check', i: Number(d.i), on: d.on === '1' };
    case 'correct': case 'skip': return { t: d.do, w: Number(d.w) };
    case 'judge': case 'next': case 'redeal': case 'endGame': return { t: d.do };
    case 'verdict': return { t: 'verdict', made: d.made === '1' };
    case 'setLage': return { t: 'setLage', lage: d.lage };
    default: return null;
  }
}

// Surfplattans egna knappar. Kortet bärs med som id.
export function stageKey(k) {
  if (k === 'go') return { t: 'lok' };
  if (k === 'flip') return { t: 'lok', id: 'flip' };
  if (k?.startsWith('card:')) return { t: 'lok', id: k.slice(5) };
  return null;
}

export function lobby(s) {
  const on = s.settings.lage ?? 'blandat';
  const pick = (id, text) => `<button class="btn ghost${on === id ? ' on' : ''}" data-do="setLage" data-lage="${id}">${text}</button>`;
  return `<p class="lbl">Vilka är ni?</p><div class="gtwo">${pick('blandat', 'Stora och små')}${pick('vuxen', 'Bara vuxna')}</div>${pick('barn', 'Bara barn')}
    <p class="muted">Med stora och små är vartannat nummer de yngstas eget. Allt görs på golvet där ni sitter, utan förberedelser.</p>`;
}

// ---------------- klubban ----------------
// Munnen, och ögonbrynen: hur mycket de två lutar uppåt mot näsan, och hur högt de sitter.
const FACE = {
  glad: ['M80 88 Q95 104 112 88', 0, 0, 1], sjunger: ['M84 88 Q96 110 108 88 Q96 82 84 88Z', 0, 0, 5], oj: ['M95 90 m-8 0 a8 9 0 1 0 16 0 a8 9 0 1 0 -16 0', 0, 0, 6],
  lurig: ['M80 92 Q98 98 114 84', 4, -5, 0], ledsen: ['M82 98 Q96 84 110 98', 5, 5, 0],
};
const faceOf = (g) => (g.step === 'verdict' ? (g.made ? 'sjunger' : 'ledsen') : g.step === 'sold' ? (g.caller ? 'oj' : 'glad') : g.step === 'vote' || (g.step === 'auction' && g.bids.length > 2) ? 'lurig' : g.step === 'play' ? 'oj' : 'glad');
function klubba(g, now) {
  const [mouth, l, r, up] = FACE[faceOf(g)];
  // Klubban hoppar till när något nytt sägs. Under auktionen slår den också för första, andra och tredje.
  const last = g.step === 'auction' && g.bid ? [0, 1, 2].map((k) => `sy-slag .42s ${((g.endsAt - CALLS_MS + k * 1200 - now) / 1000).toFixed(2)}s`) : [];
  const key = `${g.lot}:${g.step}:${g.bid?.value ?? ''}:${g.made}`;
  return `<svg class="sy-klubba" data-fix="klubba:${key}" viewBox="0 0 190 200" aria-hidden="true">
    <ellipse cx="95" cy="186" rx="62" ry="11" fill="#2A0A06"/><rect x="42" y="168" width="106" height="17" rx="8" fill="#7A3B1D"/><rect x="42" y="168" width="106" height="6" rx="3" fill="#A65A2E"/>
    <g style="animation:${['sy-hopp .5s', ...last].join(',')}">
      <rect x="86" y="108" width="18" height="58" rx="7" fill="#8A4522"/><rect x="86" y="108" width="7" height="58" rx="3.5" fill="#A9602F"/>
      <rect x="24" y="36" width="142" height="80" rx="17" fill="#9C4F27"/><rect x="24" y="36" width="142" height="27" rx="13" fill="#BD6C37"/>
      <rect x="40" y="36" width="9" height="80" fill="#F2C14E"/><rect x="141" y="36" width="9" height="80" fill="#F2C14E"/>
      <path d="M62 38 L70 10 H120 L128 38 Z" fill="#1D0309"/><rect x="52" y="33" width="86" height="8" rx="4" fill="#1D0309"/><rect x="67" y="26" width="56" height="7" fill="#B21F40"/>
      <circle cx="77" cy="70" r="12" fill="#fff"/><circle cx="114" cy="70" r="12" fill="#fff"/><circle cx="79" cy="71" r="5.4" fill="#1D0309"/><circle cx="112" cy="71" r="5.4" fill="#1D0309"/>
      <circle cx="114" cy="70" r="15" fill="none" stroke="#F2C14E" stroke-width="3"/><path d="M127 78 Q138 96 131 116" fill="none" stroke="#F2C14E" stroke-width="2"/>
      <path d="M64 ${54 + l - up} L88 ${54 - l - up}" stroke="#4A200F" stroke-width="5" stroke-linecap="round"/><path d="M102 ${54 - r - up} L126 ${54 + r - up}" stroke="#4A200F" stroke-width="5" stroke-linecap="round"/>
      <path d="${mouth}" fill="${['oj', 'sjunger'].includes(faceOf(g)) ? '#4A0716' : 'none'}" stroke="#4A0716" stroke-width="4" stroke-linecap="round"/>
      <path d="M95 118 L80 110 V127 Z M95 118 L110 110 V127 Z" fill="#B21F40"/><circle cx="95" cy="118" r="4" fill="#F2C14E"/>
    </g></svg>`;
}

// ---------------- surfplattan ----------------
// Det klubban säger när inget har hänt på en stund: publiken väntar på att någon går upp, och hur man kastar.
const LATER = { ready: [35_000, 'Publiken väntar …'], verdict: [3_500, 'Kasta från mobilen, eller tryck på scenen!'] };
const OPEN = { intro: 'stangd', choose: 'glipa', lot: 'oppen', auction: 'oppen', sold: 'oppen', vote: 'oppen', end: 'oppen' };
export function stage(s, now) {
  const g = s.syna;
  const l = line(g, s.teams);
  const said = l?.bubble ?? l?.text ?? '';
  const mitt = { intro, choose: choosing, lot, auction, sold, vote, ready, countdown, look, play, verdict, end }[g.step](s, g, now);
  const ramp = ['ready', 'countdown', 'look', 'play', 'verdict'].includes(g.step) ? 'pascen' : '';
  return `<div class="sy s-${g.step} ${ramp} ${g.caller ? 'synad' : ''} n${s.teams.length}" style="--lead:${g.bid ? col(s, g.bid.team) : '#F2C14E'}">
    <div class="sy-bakgrund ${OPEN[g.step] ?? 'vidoppen'}" data-k="bakgrund" data-clip aria-hidden="true"><i class="sy-kon"></i><i class="sy-golv"></i><i class="sy-gardin v"></i><i class="sy-gardin h"></i><i class="sy-kappa"></i><i class="sy-ramp"></i></div>
    <div class="sy-topp" data-k="topp" data-solo>${g.step === 'intro' ? '' : g.step === 'end' ? '<span>Applåder!</span>' : `<span>Nummer ${g.lot + 1} av ${g.lots}</span>${g.young ? '<em>De yngsta!</em>' : ''}${g.last ? `<em>${g.stake} poäng!</em>` : ''}`}</div>
    <div class="sy-mitt" data-k="mitt:${g.step}:${g.lot}" data-solo>${mitt}</div>
    ${g.step === 'verdict' ? `${kast(s, g)}<div class="sy-kast sy-egna" data-k="egna" data-fix="${g.lot}" data-clip aria-hidden="true"></div>` : ''}
    ${g.step === 'end' ? '' : `<div class="sy-ropare" data-k="ropare" data-solo>${klubba(g, now)}<div class="sy-sagt" data-k="sagt">${said ? `<p class="sy-pratar" data-k="prat:${esc(said)}">${esc(said)}</p>` : ''}${LATER[g.step] ? `<p class="sy-pratar sen" data-k="sen:${g.step}">${LATER[g.step][1]}</p>` : ''}${knappar(s, g)}</div></div>`}
    ${g.step === 'end' ? '' : spadar(s, g)}</div>`;
}

// Knapparna för numret på scenen sitter hos Klubban. Då får det numret handlar om hela mitten.
function knappar(s, g) {
  if (g.step === 'ready') {
    const own = g.task.mode === 'words' && !mute(teamOf(s, g.bid.team)); // orden står i mobilen hos den på scenen
    return `<div class="sy-gor" data-k="gor">${own ? '<p class="sy-tips">Den som ska upp startar i sin mobil.</p>' : '<button class="sy-knapp" data-stage="go">Kör!</button>'}</div>`;
  }
  return g.step === 'verdict' ? '<div class="sy-gor" data-k="gor"><button class="sy-knapp" data-stage="go">Nästa</button><button class="sy-lank" data-stage="flip">Fel dom? Ändra</button></div>' : '';
}

// Lagens spadar längst ner: namnet, poängen och vem som har budet. De står på samma plats hela spelet.
function spadar(s, g) {
  return `<div class="sy-spadar" data-k="spadar">${s.teams.map((t) => {
    const lead = g.bid?.team === t.id;
    const role = g.step === 'choose' && g.chooser === t.id ? 'väljer' : g.caller === t.id && g.step !== 'verdict' ? 'synar' : g.crowd && g.step === 'vote' && g.crowd.includes(t.id) ? (g.votes[t.id] ? 'har svarat' : 'funderar') : '';
    const plus = g.step === 'verdict' && g.points?.[t.id] ? `<i class="sy-plus" data-k="plus:${g.lot}:${g.made}">+${g.points[t.id]}</i>` : '';
    return `<div class="sy-spade${lead && g.step !== 'choose' ? ' uppe' : ''}${role ? ' roll' : ''}" data-k="spade:${esc(t.id)}" style="--c:${esc(t.color)}"><b>${esc(t.name)}</b><span>${role || `${total(g, t.id)} ${plus ? 'p' : 'poäng'}`}${plus}</span></div>`;
  }).join('')}</div>`;
}

const HOW = [['🙋', 'Bjud på vad ni klarar'], ['✋', 'Höj, eller syna'], ['🎭', 'Högsta budet ska bevisas']];
const intro = () => `<h1 class="sy-titel">Syna</h1><div class="sy-hur">${HOW.map(([i, t]) => `<p><i>${i}</i><b>${t}</b></p>`).join('')}</div>
  <p class="sy-poang">Klarar de det får de 3 poäng. Annars får den som synade dem.</p><button class="sy-knapp" data-stage="go">Upp med ridån</button>`;

// De i laget som har röstat på kortet. Inget är hemligt i Syna, så ansiktena syns på surfplattan också.
const onCard = (s, g, c, cls) => voters(s, g.picks.filter((v) => v.id === c.id), cls);
// Kortet: bilden, namnet och vad man gör, så att ingen behöver känna till Kims lek för att välja.
const kort = (c) => `<i>${c.icon}</i><b>${bryt(c.name)}</b><small>${esc(c.short)}</small>`;
// Laget väljer i mobilen. Har det ingen går korten att trycka på här.
function choosing(s, g, now) {
  const here = mute(teamOf(s, g.chooser));
  const tag = (c) => (here ? `button data-stage="card:${esc(c.id)}"` : 'div');
  return `<div class="sy-rad"><h2>${chip(s, g.chooser)} ${here ? 'väljer\u00A0här' : 'väljer'}</h2>${ring(g.endsAt, steps(g), now, 'liten')}</div>
  <div class="sy-kort" style="--rost:${col(s, g.chooser)}">${g.cards.map((c, i) => `<${tag(c)} class="kort" style="--i:${i}">${kort(c)}${onCard(s, g, c, 'sy-roster')}</${here ? 'button' : 'div'}>`).join('')}</div>`;
}

const lot = (s, g) => `<i class="sy-ikon">${g.task.icon}</i><h1 class="sy-namn">${bryt(g.task.name)}</h1><p class="sy-fraga">${esc(g.task.ask)}</p>
  ${g.best ? `<p class="sy-rekord">Rekord: ${g.best.value} (${esc(g.best.team)})</p>` : ''}`;

const uppdrag = (g, extra = '') => `<p class="sy-uppdrag ${extra}"><i>${g.task.icon}</i><span>${esc(g.task.ask)}</span></p>`;

function auction(s, g, now) {
  const b = g.bid;
  const at = b ? [0, 1, 2].map((k) => ((g.endsAt - CALLS_MS + k * 1200 - now) / 1000).toFixed(2)) : [];
  return `${uppdrag(g)}
    <div class="sy-bud${b ? '' : ' tomt'}"><strong data-k="bud:${b?.value ?? 'tomt'}">${b ? b.value : '?'}</strong>${ring(g.endsAt, b ? 8000 : 16_000, now)}</div>
    ${b ? `<p class="sy-vem" data-k="vem:${b.value}">${chip(s, b.team)} <span>${esc(g.task.unit[b.value === 1 ? 0 : 1])}</span></p>
      <div class="sy-rop" data-fix="rop:${g.endsAt}" data-clip><b style="animation-delay:${at[0]}s">Första …</b><b style="animation-delay:${at[1]}s">Andra …</b><b style="animation-delay:${at[2]}s">Tredje!</b></div>`
    : `<p class="sy-vem"><span>Vem börjar? Lägsta budet är ${g.next[0]}.</span></p>`}`;
}

const sold = (s, g) => `<p class="sy-stampel" data-k="stampel">${g.caller ? 'Syna!' : 'Sålt!'}</p>
  <p class="sy-vem">${g.caller ? `${chip(s, g.caller)} <span>tror inte på</span> ${chip(s, g.bid.team)}` : chip(s, g.bid.team)}</p><p class="sy-fraga">${esc(units(g.task, g.bid.value))}</p>`;

const vote = (s, g, now) => `${uppdrag(g)}<p class="sy-stor">Klarar ${chip(s, g.bid.team)} ${esc(units(g.task, g.bid.value))}?</p>
  <div class="sy-rad"><p class="sy-fraga">Tippa i mobilen. Rätt ger ${g.stake > 3 ? 'två' : 'en'} poäng.</p>${ring(g.endsAt, steps(g), now, 'liten')}</div>`;

const target = (g) => (g.task.mode === 'hold' ? `Håll ut i ${units(g.task, g.bid.value)}` : `${units(g.task, g.bid.value)} på ${g.task.seconds} sekunder`);
const job = { count: 'räknar högt', hold: 'dömer', memory: 'bockar av', words: 'ser till att ingen fuskar' };
const counter = (s, g) => (g.counter?.ids.length ? esc(names(s, g.counter.ids)) : '');
// De som går upp, i strålkastaren.
const stars = (s, g, cls = '') => { const up = (g.stars ?? []).map((id) => person(s, id)).filter(Boolean); return up.length ? `<div class="sy-stjarnor n${up.length} ${cls}" data-k="stjarnor">${up.map((p) => `<i data-k="st:${esc(p.id)}">${face(p)}</i>`).join('')}</div>` : ''; };
const who = (s, g) => (g.stars?.length ? esc(names(s, g.stars)) : '');
function ready(s, g) {
  const ref = g.judge ?? s.teams.find((t) => t.id !== g.bid.team)?.id;
  const rad = s.teams.length > 2 || g.stars.length > 1 || g.task.ask.length > 70 || (who(s, g) || lag(s, g.bid.team)).length > 6; // ansiktena bredvid namnen när det är ont om höjd
  return `<div class="sy-upprop${rad ? ' rad' : ''}">${stars(s, g)}<h2>${who(s, g) ? `<span class="sy-upp">${who(s, g)}</span>` : chip(s, g.bid.team)} upp på scenen!</h2></div>${uppdrag(g)}<p class="sy-mal${target(g).length > 20 ? ' lang' : ''}">${esc(target(g))}</p>
    <ul class="sy-regler${(g.task.props?.length ?? 0) > 34 ? ' lang' : ''}"><li>${esc(g.task.how)}</li>${g.task.topicLabel ? `<li>${esc(g.task.topicLabel)} <b>${esc(g.task.topic)}</b>.</li>` : ''}${g.task.props ? `<li>Hämta: ${esc(g.task.props.toLowerCase())}.</li>` : ''}<li>${counter(s, g) || `Lag ${lag(s, ref)}`} ${job[g.task.mode]}.</li></ul>`;
}

const countdown = (s, g, now) => `<div class="sy-tre" data-fix="tre:${g.at}" data-clip>${['3', '2', '1', 'Kör!'].map((t, k) => `<b style="animation-delay:${((g.at + k * 900 - now) / 1000).toFixed(2)}s">${t}</b>`).join('')}</div>`;

const saker = (g) => `<div class="sy-saker">${g.items.map((x, i) => (x ? `<i data-k="sak:${i}" class="${g.found.includes(i) && g.step !== 'look' ? 'hittad' : ''}">${x[0]}</i>` : `<i data-k="gomd:${i}" class="gomd">?</i>`)).join('')}</div>`;
const look = (s, g, now) => `<h2>Titta noga!</h2>${saker(g)}${ring(g.endsAt, steps(g), now, 'liten')}`;

function play(s, g, now) {
  if (g.task.mode === 'hold') {
    return `<div class="sy-vem">${stars(s, g, 'rad') || chip(s, g.bid.team)} <span>${esc(target(g))}</span></div>${ring(g.endsAt, steps(g), now, 'jatte')}<p class="sy-fraga">${esc(g.task.topicLabel ? `${g.task.topicLabel} ${g.task.topic}.` : g.task.how)}</p>`;
  }
  const n = g.bid.value;
  const pips = n <= 24 ? `<div class="sy-prickar">${Array.from({ length: n }, (_, i) => `<i class="${i < g.count ? 'pa' : ''}"></i>`).join('')}</div>` : `<div class="sy-stapel"><i style="width:${Math.min(100, (g.count / n) * 100)}%"></i></div>`;
  return `${g.task.mode === 'memory' ? '' : uppdrag(g, 'kort')}
    <div class="sy-rakna${g.task.mode === 'memory' ? ' minne' : ''}"><strong data-k="antal:${g.count}"${g.count ? '' : ' class="noll"'}>${g.count}</strong><span>av ${n}</span>${ring(g.endsAt, steps(g), now)}</div>
    ${g.task.mode === 'memory' ? saker(g) : pips}`;
}

function verdict(s, g) {
  const said = g.guessed ?? [];
  const words = said.length ? `<p class="sy-ordlista">${said.slice(0, 6).map((w) => `<span class="${w.ok ? 'ratt' : 'hopp'}">${w.pic ? `${w.pic} ` : ''}${esc(w.hint ?? w.text)}</span>`).join('')}${said.length > 6 ? `<span>och ${said.length - 6} till</span>` : ''}</p>` : '';
  // Lagen som tippade rätt får sin poäng på spaden. Här står bara det lag numret gällde.
  const main = g.made ? g.bid.team : g.caller;
  const tight = g.task.mode === 'memory' || said.length; // då behövs höjden till sakerna eller orden, och poängen står på spaden
  return `${g.made ? konfetti(`${g.lot}`, [teamOf(s, g.bid.team)?.color ?? '#F2C14E', '#F2C14E', '#FFF3DC']) : ''}
    <div class="sy-domen${tight ? ' rad' : ''}">${stars(s, g, tight ? 'rad' : '')}<p class="sy-stampel ${g.made ? 'guld' : 'dov'}${tight ? ' liten' : ''}" data-k="dom:${g.made}">${g.made ? 'Bravo!' : 'Inte i kväll'}</p></div>
    <p class="sy-fraga">${g.task.mode === 'hold' ? (g.made ? `${who(s, g) || 'Laget'} höll ut i ${esc(units(g.task, g.bid.value))}` : esc(g.task.broke)) : `${g.count} av ${esc(units(g.task, g.bid.value))}`}${g.record ? '<i class="prick"> · </i><b class="sy-nytt">Nytt rekord!</b>' : ''}</p>
    ${g.task.mode === 'memory' ? saker(g) : words}${main && tight ? '' : `<p class="sy-vem sy-fick">${main ? `${chip(s, main)} <span>+${g.points[main]}</span>` : '<span>Ingen synade. Inga poäng.</span>'}</p>`}`;
}

// Segraren, eller att segern delas. Då står namnen på pallen.
const segern = (s, g) => { const top = g.standings.filter((r) => r.place === 1); return top.length > 1 ? 'Delad seger!' : `Lag ${lag(s, top[0].team)} vinner!`; };
const star = (s, g) => (g.star ? medal(s, g.star.id, 'Kvällens stjärna', g.star.made === 1 ? 'Klarade ett nummer' : `Klarade ${g.star.made} nummer`) : '');
const end = (s, g) => `${konfetti('slut', s.teams.map((t) => t.color).concat('#F2C14E', '#FFF3DC'), 60)}<div class="sy-rubrik"><h1 class="sy-titel${segern(s, g).length > 24 ? ' lang' : ''}">${segern(s, g)}</h1>${s.teams.length > 4 ? star(s, g) : ''}</div>
  <div class="sy-final">${pall(s, g.standings.map((r) => ({ ...r, line: g.awards[r.team] })))}${s.teams.length > 4 ? '' : star(s, g)}</div>`;

// Det rösten på storbilden säger. Under auktionen ropar den också första, andra och tredje.
export function speech(g, s) {
  const l = line(g, s.teams);
  if (!l) return null;
  if (g.step !== 'auction' || !g.bid) return l;
  return { ...l, then: ['Första.', 'Andra.', 'Tredje!'].map((text, k) => ({ text, delay: 8000 - CALLS_MS + k * 1200 })) };
}

// ---------------- ljuden ----------------
const once = onceAt();
let cur = null;
let skew = 0;
let timer = null;
const at = () => Date.now() + skew;
// Det som hör till klockan och inte till ett nytt läge: slagen i slutet av auktionen och de sista fem sekunderna.
let landed = 0; // när den senaste rosen eller tomaten hördes, så att tjugo på en gång inte blir ett brus
// Något landar om delay sekunder. Den på scenen duckar för en tomat och bockar för en ros.
function land(delay, what) {
  const [turn, down] = what === 'tomato' ? [-11, 9] : [0, 5];
  document.querySelector('.s-verdict .sy-stjarnor')?.animate?.([{ transform: 'none' }, { transform: `translateY(${down}%) rotate(${turn}deg)` }, { transform: `translateY(${down / 2}%) rotate(${-turn / 2}deg)` }, { transform: 'none' }], { duration: 420, delay: delay * 1000 });
  const now = Date.now() / 1000;
  const when = Math.max(now + delay, landed + 0.07);
  if (when > now + delay + 0.7) return;
  landed = when;
  if (what === 'tomato') L.splat(when - now, 0.7); else L.plopp(when - now, 0.8);
}
// Ett tryck på scenen kastar också, och det landar där fingret var. Då kan den som inte har någon mobil vara med. Det
// syns bara på den surfplattan.
let taps = 0;
function tap(e) {
  const g = cur;
  const own = g?.step === 'verdict' && e.target.closest?.('.sy')?.querySelector('.sy-egna');
  if (!own || e.target.closest('button')) return;
  const box = own.getBoundingClientRect();
  const what = g.made || g.young ? 'rose' : 'tomato';
  taps += 1;
  own.insertAdjacentHTML('beforeend', thing(`t:${taps}`, what, taps, `--fran:${Math.round(box.width / 2)}px;--till:${Math.round(e.clientX - box.left)}px;--d:0s${what === 'tomato' ? `;--ner:${(((box.bottom - e.clientY) * wide()) / box.width).toFixed(1)}` : ''}`));
  if (own.children.length > 24) own.firstElementChild.remove();
  land(FLIGHT[what] / 1000, what);
}
function pulse() {
  const g = cur;
  const wait = g && LATER[g.step]?.[0];
  if (wait) {
    const late = at() - g.at - wait;
    // Hur man kastar står bara i de två första numren, och bara tills någon har gjort det.
    document.querySelector('.sy')?.classList.toggle('drojer', late > 0 && (g.step === 'ready' || (g.lot < 2 && !g.thrown.length && !document.querySelector('.sy-egna')?.childElementCount)));
    const beat = Math.floor(late / 640);
    if (g.step === 'ready' && late > 0 && beat % 14 < 7) once(`takt:${g.lot}:${beat}`, null, 0, () => L.clap());
    return;
  }
  if (!g?.endsAt || !['auction', 'play'].includes(g.step)) return;
  const left = g.endsAt - at();
  if (g.step === 'auction') {
    if (g.bid) for (let k = 0; k < 3; k++) if (left <= CALLS_MS - k * 1200 && left > 0) once(`slag:${g.endsAt}:${k}`, null, 0, () => L.gavel(0, 0.35));
    return;
  }
  const sec = Math.ceil(left / 1000);
  if (sec >= 1 && sec <= 5) once(`tick:${g.lot}:${g.endsAt}:${sec}`, null, 0, () => L.tick(0, sec === 1));
  else if (g.task.mode === 'hold' && sec > 5 && sec % 2 === 0) once(`hjarta:${g.lot}:${sec}`, null, 0, () => L.thump(0, 0.3));
}
export function onStage(s, now = Date.now()) {
  const g = s.syna;
  if (!g || typeof window === 'undefined') return;
  cur = s.paus ? null : g;
  skew = now - Date.now();
  if (!timer) { timer = setInterval(pulse, 100); document.addEventListener('pointerdown', tap); }
  const k = `${g.lot}`;
  if (g.step === 'choose') once(`choose:${k}`, g.at, now, (t) => L.chime(t()));
  if (g.step === 'lot') once(`lot:${k}`, g.at, now, (t) => L.curtain(t()));
  if (g.step === 'auction' && g.bid) once(`bud:${k}:${g.bid.value}`, g.bid.at, now, (t) => { L.whoosh(t()); L.bell(t(60), g.bids.length); });
  if (g.step === 'sold') once(`sold:${k}`, g.at, now, (t) => {
    L.gavel(t(), 0.8);
    if (g.caller) { L.gasp(t(100)); L.dundundun(t(250)); } else { L.gavel(t(220), 0.8); L.applause(t(500), 1.4, 0.05); }
  });
  if (g.step === 'countdown') once(`tre:${k}`, g.at, now, (t) => { for (let i = 0; i < 4; i++) L.beep(t(i * 900), i === 3); });
  if (g.step === 'play') {
    if (g.task.sound === 'disco') once(`disco:${k}`, g.at, now, (t) => L.disco(t(), (g.endsAt - g.at) / 1000));
    if (g.count) once(`antal:${k}:${g.count}`, null, now, (t) => L.plopp(t(), g.count / g.bid.value));
  }
  if (g.step === 'verdict') once(`dom:${k}:${g.made}`, g.at, now, (t) => {
    if (g.made) { L.fanfare(t(100)); L.applause(t(500), 3.2); } else if (g.young) { L.gasp(t(), true); L.applause(t(700), 2.4); } else { L.trombone(t(100)); L.applause(t(2300), 1.6, 0.04); }
  });
  if (g.step === 'verdict') {
    for (let i = 0; i < auto(g); i++) once(`auto:${k}:${i}`, g.at, now, (t) => land(t(500 + i * 230 + FLIGHT.rose), 'rose'));
    g.thrown.forEach(([w], i) => once(`kast:${k}:${i}`, null, now, (t) => land(t(FLIGHT[w]), w)));
  }
  if (g.step === 'end') once('slut', g.at, now, (t) => { L.fanfare(t(200)); L.applause(t(700), 5); });
}

// ---------------- mobilen ----------------
const pboard = (s, g) => `<div class="sp-tavla">${[...s.teams].sort((a, b) => total(g, b.id) - total(g, a.id)).map((t) => `<p data-k="rad:${esc(t.id)}" style="--c:${esc(t.color)}"><b>${esc(t.name)}</b><span>${total(g, t.id)}</span></p>`).join('')}</div>`;
const what = (g) => `<p class="sp-vad"><i>${g.task.icon}</i><span>${esc(g.task.ask)}</span></p>`;

export function player(s, now) {
  const g = s.syna;
  const mine = s.me.role === 'team' ? s.me.team : null;
  const lead = mine && g.bid?.team === mine;
  const mid = { intro: pintro, choose: pchoose, lot: plot, auction: pauction, sold: psold, vote: pvote, ready: pready, countdown, look: plook, play: pplay, verdict: pverdict, end: pend }[g.step](s, g, now, mine, lead);
  const sub = g.step === 'intro' ? 'Auktionen börjar snart' : g.step === 'end' ? 'Ridån har gått ner' : `Nummer ${g.lot + 1} av ${g.lots}${g.young ? ' · de yngstas' : ''}${g.last ? ` · ${g.stake} poäng` : ''}`;
  return `<div class="sp s-${g.step}${lead ? ' ledare' : ''}" style="--c:${mine ? col(s, mine) : '#5B0A1C'};--lead:${g.bid ? col(s, g.bid.team) : '#F2C14E'}">
    <header class="sp-topp" data-k="topp"><b>${mine ? `Lag ${lag(s, mine)}` : 'Publik'}</b><span>${sub}</span></header>
    <section class="sp-mitt" data-k="m:${g.step}:${g.lot}">${mid}</section>${g.step === 'verdict' ? kast(s, g) : ''}${g.step === 'end' ? '' : pboard(s, g)}</div>`;
}

const pintro = () => `<div class="sp-hur">${HOW.map(([i, t]) => `<p><i>${i}</i><b>${t}</b></p>`).join('')}</div><p class="sp-text">Klarar laget med högsta budet det får de 3 poäng. Annars får den som synade dem.</p>`;
function pchoose(s, g, now, mine) {
  if (mine !== g.chooser) return `<h2>${chip(s, g.chooser)} väljer</h2><div class="sp-kort bara" style="--rost:${col(s, g.chooser)}">${g.cards.map((c) => `<p>${kort(c)}${onCard(s, g, c, 'sp-roster')}</p>`).join('')}</div>`;
  const split = new Set(g.picks.map((v) => v.id)).size > 1;
  return `<h2>Välj nummer</h2>${g.many ? `<p class="sp-text">${split ? '<b>Ni är inte överens!</b> Enas innan tiden är ute.' : 'Rösta, var och en på sin mobil.'}</p>` : ''}
    <div class="sp-kort" style="--rost:${col(s, mine)}">${g.cards.map((c) => `<button data-do="card" data-id="${esc(c.id)}" class="${g.picks.some((v) => v.mine && v.id === c.id) ? 'pa' : ''}">${kort(c)}${onCard(s, g, c, 'sp-roster')}</button>`).join('')}</div>`;
}
const plot = (s, g) => `<i class="sp-ikon">${g.task.icon}</i><h1>${bryt(g.task.name)}</h1><p class="sp-fraga">${esc(g.task.ask)}</p>${g.best ? `<p class="sp-text">Rekordet är ${g.best.value}, satt av ${esc(g.best.team)}.</p>` : ''}`;

function pauction(s, g, now, mine, lead) {
  const b = g.bid;
  const now_ = `<div class="sp-bud"><strong data-k="bud:${b?.value ?? 'tomt'}">${b ? b.value : '?'}</strong><span>${b ? `${lead ? 'Ert bud' : chip(s, b.team)}` : `Lägsta budet är ${g.next[0]}`}</span>${ring(g.endsAt, b ? 8000 : 16_000, now)}</div>`;
  if (!mine) return `${what(g)}${now_}`;
  if (lead) return `${what(g)}${now_}<p class="sp-text">Går ingen över får ni bevisa det.</p>`;
  const [next, jump] = g.next;
  return `${what(g)}${now_}<div class="sp-hoj">
    ${next ? `<button class="hoj" data-do="raise" data-value="${next}"><b>${b ? 'Höj' : 'Bjud'}</b><span>${next}</span></button>` : ''}${jump ? `<button class="hopp" data-do="raise" data-value="${jump}">${jump}</button>` : ''}</div>
    ${b ? `<button class="syna" data-do="call" data-value="${b.value}"><b>Syna!</b><small>Det klarar de aldrig</small></button>` : ''}`;
}

const psold = (s, g, now, mine, lead) => `<p class="sp-stampel${g.caller ? ' rod' : ''}" data-k="st">${g.caller ? 'Syna!' : 'Sålt!'}</p><p class="sp-fraga">${lead ? `Ni ska upp på scenen. ${esc(target(g))}!` : mine && mine === g.caller ? `Ni synade ${esc(units(g.task, g.bid.value))}.` : `${chip(s, g.bid.team)} ska bevisa ${esc(units(g.task, g.bid.value))}.`}</p>`;

function pvote(s, g, now, mine) {
  const mina = mine && g.crowd.includes(mine);
  const v = g.votes[mine];
  return `${what(g)}<p class="sp-fraga">Klarar ${chip(s, g.bid.team)} ${esc(units(g.task, g.bid.value))}?</p>${mina ? `<div class="sp-janej"><button class="ja${v === true ? ' vald' : ''}" data-do="believe" data-yes="1">Ja</button><button class="nej${v === false ? ' vald' : ''}" data-do="believe" data-yes="0">Nej</button></div><p class="sp-text">Rätt svar ger ${g.stake > 3 ? 'två' : 'en'} poäng.</p>` : '<p class="sp-text">De andra lagen svarar.</p>'}`;
}

// Den i laget som räknar har knappen. De andra ser vem det är, och kan ta över.
const judging = (s, g, free, own) => (!g.counter ? free : g.counter.mine ? own
  : `<p class="sp-jobb">${counter(s, g) || 'En annan mobil'} räknar. Räkna högt tillsammans!</p><button class="sp-hoppa" data-do="judge">Jag räknar i stället</button>`);

function pready(s, g, now, mine, lead) {
  const words = g.task.mode === 'words';
  const rules = `<ul class="sp-regler"><li>${esc(g.task.how)}</li>${g.task.topicLabel ? `<li>${esc(g.task.topicLabel)} <b>${esc(g.task.topic)}</b>.</li>` : ''}${g.task.props ? `<li>Hämta: ${esc(g.task.props.toLowerCase())}.</li>` : ''}</ul>`;
  const folk = lead ? inTeam(s, mine) : [];
  const pick = folk.length ? `<p class="sp-text"><b>Vem går upp?</b> Tryck på ansiktet.</p><div class="sp-folk">${folk.map((p) => `<button data-do="star" data-id="${esc(p.id)}" data-on="${g.stars.includes(p.id) ? 0 : 1}" data-k="st:${esc(p.id)}" class="${g.stars.includes(p.id) ? 'uppe' : ''}">${face(p)}<b>${esc(p.name)}</b>${g.up ? `<small aria-label="har varit uppe ${g.up[p.id] ?? 0} gånger">${'★'.repeat(Math.min(5, g.up[p.id] ?? 0))}</small>` : ''}</button>`).join('')}</div>${g.up && folk.some((p) => g.up[p.id]) && folk.some((p) => !g.up[p.id]) ? '<p class="sp-text">★ har redan varit uppe.</p>' : ''}` : '';
  if (lead) return `<h2>Upp på scenen!</h2>${what(g)}<p class="sp-mal">${esc(target(g))}</p>${rules}${pick}<button class="sp-kor" data-do="go"><b>Kör!</b><small>${words ? (g.task.id === 'pannan' ? 'Mobilen ska mot pannan. Skärmen mot laget' : 'Orden kommer i den här mobilen') : 'Tryck när ni är redo'}</small></button>`;
  const how = { count: 'En av er räknar högt.', hold: 'Håll in knappen när det är slut.', memory: 'Tryck på varje sak de säger.', words: 'Se till att de inte fuskar.' }[g.task.mode];
  const mode = g.task.mode === 'count' ? judging(s, g, `<p class="sp-jobb">Ni dömer. ${how}</p><button class="sp-tar" data-do="judge">Jag räknar</button>`, '<p class="sp-jobb">Du räknar! Tryck en gång för varje.</p>') : `<p class="sp-jobb">Ni dömer. ${how}</p>`;
  return `${stars(s, g)}<h2>${who(s, g) || chip(s, g.bid.team)} gör sig redo</h2>${what(g)}<p class="sp-mal">${esc(target(g))}</p>${rules}${mine && mine === g.judge ? mode : ''}`;
}

const plook = (s, g, now) => `<h2>Titta noga!</h2>${saker(g)}${ring(g.endsAt, steps(g), now)}`;

function pplay(s, g, now, mine) {
  const mode = g.task.mode;
  const clock = ring(g.endsAt, steps(g), now);
  const judges = mine && mine === g.judge;
  if (mode === 'words' && g.word) {
    return `<div class="sp-mata"><span>${g.count} av ${g.bid.value}</span>${clock}</div>
      <div class="sp-ord${g.task.id === 'pannan' ? ' pannan' : ''}" data-k="ord:${g.w}" style="--n:${longest(g.word.text)}">${g.task.topic ? `<em>”${esc(g.task.topic)}”</em>` : ''}${g.word.pic ? `<i>${g.word.pic}</i>` : ''}<b>${esc(g.word.text)}</b>${g.word.hint ? `<small>${esc(g.word.hint)}</small>` : ''}</div>
      <button class="sp-ratt" data-do="correct" data-w="${g.w}">De gissade rätt</button>${g.skips ? `<button class="sp-hoppa" data-do="skip" data-w="${g.w}">Hoppa över (${g.skips} kvar)</button>` : ''}`;
  }
  const big = `<div class="sp-bud antal"><strong data-k="antal:${g.count}"${g.count ? '' : ' class="noll"'}>${mode === 'hold' ? '' : g.count}</strong><span>${mode === 'hold' ? esc(target(g)) : `av ${g.bid.value}`}</span>${clock}</div>`;
  if (judges && mode === 'count') {
    const plus = '<button class="sp-plus" data-do="count" data-d="1">+1</button><button class="sp-hoppa" data-do="count" data-d="-1">Ta bort en</button>';
    return `${what(g)}${big}${judging(s, g, plus, plus)}`;
  }
  if (judges && mode === 'hold') return `${what(g)}<div class="sp-hall">${clock}</div><p class="sp-text">${esc(g.task.topicLabel ? `${g.task.topicLabel} ${g.task.topic}.` : g.task.how)}</p><button class="sp-brot" data-hold="broke" data-k="brot"><b>${esc(g.task.broke)}</b><small>håll in</small><em>Håll kvar längre!</em></button>`;
  if (judges && mode === 'memory') return `<div class="sp-mata"><span>${g.count} av ${g.bid.value}</span>${clock}</div><p class="sp-text">Tryck på det de säger.</p><div class="sp-bocka">${g.items.map((x, i) => `<button class="${g.found.includes(i) ? 'pa' : ''}" data-do="check" data-i="${i}" data-on="${g.found.includes(i) ? 0 : 1}"><i>${x[0]}</i><small>${esc(x[1])}</small></button>`).join('')}</div>`;
  const cheer = mine === g.bid.team ? (mode === 'words' ? 'Gissa!' : 'Kör, kör, kör!') : mode === 'hold' && g.task.topicLabel ? `${g.task.topicLabel} ${g.task.topic}.` : mode === 'count' ? 'Räkna högt!' : '';
  return `${what(g)}${mode === 'hold' ? `<div class="sp-hall">${clock}</div>` : big}${cheer ? `<p class="sp-heja">${esc(cheer)}</p>` : ''}${mode === 'memory' ? saker(g) : ''}`;
}

// Kasta från mobilen. De yngsta får bara rosor.
const kasta = (g) => (g.throws == null ? '' : `<div class="sp-kasta">${(g.young ? ['rose'] : ['rose', 'tomato']).map((w) => `<button data-do="throw" data-what="${w}" data-k="kast:${w}"${g.throws ? '' : ' disabled'}><i>${THING[w][0]}</i><b>${w === 'rose' ? 'Kasta en ros' : 'Kasta en tomat'}</b></button>`).join('')}</div><p class="sp-text sp-kvar">${g.throws ? `${g.throws} kvar att kasta` : 'Slut på saker att kasta!'}</p>`);
function pverdict(s, g, now, mine) {
  const got = mine ? g.points?.[mine] : 0;
  const words = g.guessed?.length ? `<p class="sy-ordlista">${g.guessed.map((w) => `<span class="${w.ok ? 'ratt' : 'hopp'}">${w.pic ? `${w.pic} ` : ''}${esc(w.hint ?? w.text)}</span>`).join('')}</p>` : '';
  const vote = g.votes && mine && typeof g.votes[mine] === 'boolean' ? `<p class="sp-text">Ni trodde ${g.votes[mine] ? 'ja' : 'nej'}.</p>` : '';
  return `<p class="sp-stampel ${g.made ? 'guld' : 'dov'}" data-k="dom:${g.made}">${g.made ? 'Bravo!' : 'Inte i kväll'}</p>${g.record ? '<p class="sp-fraga"><b class="sy-nytt">Nytt rekord!</b></p>' : ''}
    ${got ? `<p class="sp-fick" data-k="fick">+${got}</p>` : `<p class="sp-text">${Object.entries(g.points ?? {}).map(([id, p]) => `${chip(s, id)} +${p}`).join(' ') || 'Inga poäng den här gången.'}</p>`}${vote}${words}${kasta(g)}`;
}

const pend = (s, g, now, mine) => {
  const row = g.standings.find((r) => r.team === mine);
  return `${row?.place === 1 ? konfetti('slut', [col(s, mine), '#F2C14E', '#FFF3DC'], 36) : ''}<p class="sp-stampel guld">${segern(s, g)}</p>
    ${row ? `<p class="sp-fraga">${esc(g.awards[mine])}</p><p class="sp-fick">${row.score} poäng</p>` : ''}${star(s, g)}${pboard(s, g)}`;
};

// Mobilen skakar till när det gäller det egna laget.
const HOLD_MS = 900; // så länge hålls domen in, så att ingen fälls av misstag
const felt = onceAt();
const hand = { left: 0 }; // det som är kvar att kasta. Räknas ner direkt, eftersom svaret från servern kommer lite senare
const bound = new WeakSet();
export function after(app, s, link) {
  holdable(app, HOLD_MS, (what, seen) => link.send({ t: 'broke', seen }));
  const g = s.syna;
  hand.left = g?.throws ?? 0;
  if (!bound.has(app)) {
    bound.add(app);
    // Det som kastas flyger iväg från fingret, ut ur mobilen.
    app.addEventListener('pointerdown', (e) => {
      const b = e.target.closest?.('[data-do=throw]:not([disabled])');
      if (!b || !hand.left) return;
      const x = document.createElement('span');
      x.className = 'sp-flyg';
      x.textContent = b.querySelector('i').textContent;
      x.style.left = `${e.clientX}px`;
      x.style.top = `${e.clientY}px`;
      x.addEventListener('animationend', () => x.remove());
      document.body.append(x);
      buzz(25);
    });
  }
  const mine = s.me?.role === 'team' ? s.me.team : null;
  if (!g || !mine || s.phase !== 'game') return;
  const now = link.now();
  if (g.step === 'choose' && g.chooser === mine) felt(`v:${g.lot}`, g.at, now, () => buzz(80));
  if (g.step === 'auction' && g.bid && g.bids.at(-2)?.team === mine) felt(`o:${g.lot}:${g.bid.value}`, g.bid.at, now, () => buzz([50, 40, 50]));
  if (g.step === 'sold' && g.bid.team === mine) felt(`s:${g.lot}`, g.at, now, () => buzz(g.caller ? [250, 80, 250, 80, 400] : [120, 60, 120]));
  if (g.step === 'countdown') felt(`n:${g.lot}`, g.at, now, () => buzz([60, 840, 60, 840, 60, 840, 300]));
  if (g.step === 'verdict' && g.points?.[mine]) felt(`d:${g.lot}:${g.made}`, g.at, now, () => buzz([80, 60, 80, 60, 200]));
}

// ---------------- värden ----------------
export function admin(s, now, armed) {
  const g = s.syna;
  const NEXT = { intro: 'Upp med ridån', choose: 'Låt klubban välja', lot: 'Öppna auktionen', auction: g.bid ? 'Sälj nu' : 'Peka ut ett lag', sold: 'Vidare', vote: 'Vidare', ready: 'Kör!', countdown: 'Vidare', look: 'Göm sakerna', verdict: 'Nästa nummer' };
  const judged = ['play', 'verdict'].includes(g.step);
  const head = g.step === 'intro' ? 'Introt' : g.step === 'end' ? 'Slut' : `Nummer ${g.lot + 1} av ${g.lots}: ${g.task ? esc(g.task.name) : 'laget väljer'}`;
  const count = g.step === 'play' && g.task.mode === 'count' ? `<div class="step"><button class="btn" data-do="count" data-d="-1">−</button><span>${g.count}</span><button class="btn" data-do="count" data-d="1">+</button></div>`
    : g.step === 'play' && g.task.mode === 'memory' ? `<div class="gtwo">${g.items.map((x, i) => `<button class="btn ghost${g.found.includes(i) ? ' on' : ''}" data-do="check" data-i="${i}" data-on="${g.found.includes(i) ? 0 : 1}">${x[0]} ${esc(x[1])}</button>`).join('')}</div>`
      : g.step === 'play' && g.word ? `<details><summary>Visa ordet</summary><p class="txt">${esc(g.word.hint ?? g.word.text)}</p></details><div class="gtwo"><button class="btn" data-do="correct" data-w="${g.w}">Rätt</button><button class="btn ghost" data-do="skip" data-w="${g.w}">Hoppa över</button></div>` : '';
  // Lag utan mobil: värden bjuder, synar och svarar åt dem.
  const help = s.teams.filter(mute).map((t) => {
    const btns = g.step === 'auction' && g.bid?.team !== t.id ? `${g.next[0] ? `<button class="btn" data-do="raise" data-team="${esc(t.id)}" data-value="${g.next[0]}">Bjud ${g.next[0]}</button>` : ''}${g.bid ? `<button class="btn warn" data-do="call" data-team="${esc(t.id)}" data-value="${g.bid.value}">Syna</button>` : ''}`
      : g.step === 'vote' && g.crowd.includes(t.id) ? `<button class="btn" data-do="believe" data-team="${esc(t.id)}" data-yes="1">Ja</button><button class="btn" data-do="believe" data-team="${esc(t.id)}" data-yes="0">Nej</button>` : '';
    return btns ? `<p class="lbl">Lag ${esc(t.name)}</p><div class="gtwo">${btns}</div>` : '';
  }).join('');
  return `<section class="card"><h2>${head}</h2>${g.task ? `<p class="muted">${esc(g.task.ask)}</p>` : ''}${g.bid ? `<p>Bud: <b>${g.bid.value}</b> av Lag ${lag(s, g.bid.team)}${g.caller ? `, synad av Lag ${lag(s, g.caller)}` : ''}</p>` : ''}
      ${NEXT[g.step] ? `<button class="btn big2" data-do="next">${NEXT[g.step]}</button>` : ''}${count}
      ${judged ? `<p class="lbl">Domen</p><div class="gtwo"><button class="btn ghost${g.made === true ? ' on' : ''}" data-do="verdict" data-made="1">De klarade det</button><button class="btn ghost${g.made === false ? ' on' : ''}" data-do="verdict" data-made="0">De klarade det inte</button></div>` : ''}
      ${['lot', 'auction'].includes(g.step) && !g.bid ? '<button class="btn ghost" data-do="redeal">Passar inte. Byt nummer</button>' : ''}</section>
    ${help ? `<section class="card"><h2>Lag utan mobil</h2>${help}</section>` : ''}
    <section class="card"><h2>Ställningen</h2>${s.teams.map((t) => `<p><b>Lag ${esc(t.name)}</b> ${total(g, t.id)} poäng</p>`).join('')}</section>${endButton(armed)}`;
}
