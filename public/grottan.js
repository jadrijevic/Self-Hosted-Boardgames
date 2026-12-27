// Vyerna för Grottan: gången ner i mörkret på surfplattan, och valet djupare eller hem på mobilen. Varje funktion tar
// hela läget och ger tillbaka HTML. Det som sägs står i grottan-repliker.js, bilderna i grottan-bild.js och ljuden i
// grottan-ljud.js.
import { esc } from './common.js';
import { buzz, konfetti, onceAt, ring } from './kit.js';
import { face, faces, medal, person } from './ansikten.js';
import { anyLong, col, endButton, longName } from './vy.js';
import { CALL, CAVE_LIST, HAZ, HOW, SCARE, list, nameOf, odds, speechLine, stones, sum, tell, winners } from './grottan-repliker.js';
import { creature, danger, gems, idol, jewel, layer, outside } from './grottan-bild.js';
import * as L from './grottan-ljud.js';

export const css = true; // stilmallen ligger i grottan.css
const DOWN = ['enter', 'walk', 'choose', 'turn', 'bust']; // stegen då någon är nere i grottan
const CHOOSE_MS = [18_000, 15_000, 12_000, 12_000];

export function action(d) {
  switch (d.do) {
    case 'deep': case 'home': return { t: d.do, who: d.who };
    case 'scare': return { t: 'scare', kind: d.kind, ...(d.who ? { who: d.who } : {}) };
    case 'call': return { t: 'call', say: d.say, who: d.who };
    case 'next': case 'endGame': return { t: d.do };
    default: return null;
  }
}
export const stageKey = (k) => (k === 'go' ? { t: 'lok' } : null);
// Den som är nere i grottan kan inte byta lag.
export const locked = (s) => { const g = s.grottan; return Boolean(g && ['enter', 'walk', 'choose', 'turn'].includes(g.step) && g.crew.some((e) => e.mine && e.in)); };
export const lobby = () => '<p class="muted">Alla som har satt sig i ett lag kryper ner i grottan, var och en för sig. Är lagen olika stora får det mindre laget hundar med sig.</p>';
export const speech = (g, s) => (g.hasse ? null : speechLine(g, s));

// ---------------- det som skärmarna delar ----------------
const upright = () => typeof innerWidth !== 'undefined' && innerHeight > innerWidth;
const by = (g, id) => g.crew.find((e) => e.id === id);
const HELMET = '<svg class="gr-hjalm" viewBox="0 0 100 62" aria-hidden="true"><path class="f" d="M9 50C7 20 26 3 50 3s43 17 41 47z"/><path class="g" d="M20 40C20 22 32 12 44 10"/><path class="f" d="M3 48q47-12 94 0v8q-47-10-94 0z"/><circle class="r" cx="50" cy="27" r="15"/><circle class="l" cx="50" cy="27" r="11"/></svg>';
const TENT = '<svg class="gr-ikon" viewBox="0 0 60 48" aria-hidden="true"><path class="f" d="M30 4L57 44H3z"/><path class="m" d="M30 14L41 44H19z"/><path class="s" d="M30 4L57 44H3zM30 4V0"/></svg>';
const CAMP = '<svg class="gr-talt" viewBox="0 0 120 80" aria-hidden="true"><ellipse cx="60" cy="74" rx="58" ry="6" fill="#0A0310" opacity=".6"/><path d="M60 6L113 73H7z" fill="var(--c)" stroke="#12060F" stroke-width="3" stroke-linejoin="round"/><path d="M60 6L113 73H86L60 20z" fill="#000" opacity=".22"/><path d="M60 19L87 73H33z" fill="#1B0A12"/><path d="M60 32L82 73H38z" fill="#FFB03B" opacity=".5"/><path d="M60 19L33 73H22L60 12z" fill="#fff" opacity=".3"/><path d="M60 8V1l13 4-13 4" fill="#FFF3D0" stroke="#12060F" stroke-width="2" stroke-linejoin="round"/></svg>';
const BAG = '<svg class="gr-ikon" viewBox="0 0 60 48" aria-hidden="true"><path class="s" d="M22 10V6q8-6 16 0v4"/><path class="f" d="M14 18q0-10 16-10t16 10v24q0 4-4 4H18q-4 0-4-4z"/><path class="m" d="M20 28h20v12H20z"/><path class="s" d="M14 18q0-10 16-10t16 10v24q0 4-4 4H18q-4 0-4-4zM20 28h20v12H20z"/></svg>';
const DEEP = '<svg class="gm-ikon" viewBox="0 0 100 80" aria-hidden="true"><ellipse cx="50" cy="62" rx="44" ry="15" fill="#12060F" stroke="#FFB25A" stroke-width="4"/><path d="M39 6h22v28h15L50 62 24 34h15z" fill="#FFC14D" stroke="#12060F" stroke-width="4" stroke-linejoin="round"/></svg>';
const HOME = '<svg class="gm-ikon" viewBox="0 0 100 80" aria-hidden="true"><path d="M50 8L92 74H8z" fill="#FFF3D0" stroke="#12060F" stroke-width="4" stroke-linejoin="round"/><path d="M50 26L67 74H33z" fill="#12060F"/><path d="M50 44q14 14 8 24-8 8-16 0-6-10 8-24z" fill="#FFB03B"/></svg>';

// Varje mening håller ihop på sin egen rad, om den ryms, och ett tal skiljs aldrig från ordet efter.
const lines = (text) => (text.match(/[^.!?]+[.!?]*/g) ?? []).map((x) => `<span class="gr-rad">${esc(x.trim()).replace(/(\d) (?=[a-zåäö])/g, '$1\u00a0')}</span>`).join(' ');
// Ett ansikte i hjälm. Hunden har också hjälm.
const visage = (s, e) => (e.dog ? '<span class="ans hund" data-clip><img src="/saker/hund.webp" alt="" draggable="false"></span>' : face(person(s, e.who) ?? { id: e.id, fig: e.fig ?? 0, pic: 0 }));
const figure = (s, e) => `<span class="gr-fig" style="--c:${col(s, e.team)}">${visage(s, e)}${HELMET}</span>`;
const small = (s, g, ids, max) => { const shown = ids.length > max ? ids.slice(0, max - 1) : ids; return `${shown.map((id) => `<i data-k="s:${esc(id)}">${visage(s, by(g, id))}</i>`).join('')}${ids.length > shown.length ? `<i class="fler" data-k="s:fler">+${ids.length - shown.length}</i>` : ''}`; };

const picture = (c) => (c.kind === 'gems' ? gems(c.size) : c.kind === 'statue' ? idol() : creature(c.hazard));
const SAW = { rocks: 'ett troll', snake: 'en orm', spider: 'en spindel', fire: 'eld', water: 'vatten' };
const cardName = (c) => (c.kind === 'gems' ? stones(c.value) : c.kind === 'statue' ? 'guldstatyn' : SAW[c.hazard]);
const SIGN = { gems: jewel, hazard: danger, statue: idol }; // bilden av det som ropas
const sign = (e) => `<img src="${SIGN[e.call.say]()}" alt="">`;
// Ett tal som byts när något visas: det gamla står kvar tills dess. at är händelsen, så att talet byts en gång.
const amount = (key, was, is) => (was === is ? `<b data-k="${key}">${is}</b>` : `<b class="gr-byt" data-k="${key}"><i class="bort">${was}</i><i class="ny">${is}</i></b>`);
// Det laget hade innan det som just visas: före skatten, eller före valet.
function before(g, id) {
  if (g.step === 'walk' || g.step === 'choose') return { tent: g.tent[id], pack: g.pack[id] - (g.path.at(-1).got?.[id] ?? 0) };
  if (g.step === 'turn') { const x = g.left.teams[id]; const gold = x && g.left.gold && by(g, g.left.gold.id).team === id ? g.left.gold.value : 0; return x ? { tent: g.tent[id] - x.got, pack: g.pack[id] + x.got - gold } : { tent: g.tent[id], pack: g.pack[id] }; }
  if (g.step === 'bust') return { tent: g.tent[id] - (g.bust.saved ?? 0) * g.bust.ids.filter((x) => by(g, x).team === id).length, pack: g.bust.lost[id] ?? 0 };
  return { tent: g.tent[id], pack: g.pack[id] };
}

// ---------------- surfplattan ----------------
export function stage(s, now) {
  const g = s.grottan;
  const up = upright();
  const down = DOWN.includes(g.step);
  const id = CAVE_LIST[g.cave].id;
  const mid = { intro, enter, walk: find, choose: find, turn, bust, camp, end }[g.step](s, g, now);
  const row = down ? rows(s, g, up) : {};
  return `<div class="gr s-${g.step} c-${down ? id : 'natt'} n${s.teams.length}${anyLong(s) ? ' langa' : ''}${row.many || (up && s.teams.length > (row.ids?.length > 7 ? 2 : 4)) ? ' manga' : ''}${row.names ? ' namn' : ''}">
    ${down ? `${tunnel(g, id, up)}${g.step === 'enter' ? '' : `${hazards(g)}${camps(s, g)}`}` : `<div class="gr-natt" data-k="natt" data-clip aria-hidden="true"><img src="${outside(up)}" alt=""></div>`}
    ${mid}${down ? crew(s, g, row) : ''}${shout(s, g)}${scare(s, g)}</div>`;
}

// Ett rop uppifrån lägret: en pratbubbla mitt i gången, och ekot som rullar neråt. Sedan står det kvar vid ansiktet.
function shout(s, g) {
  const e = g.call && by(g, g.call);
  if (!e?.call) return '';
  const side = s.teams.findIndex((t) => t.id === e.team) % 2 ? 'h' : 'v';
  return `<div class="gr-rop ${side}" data-k="rop:${g.cave}:${esc(e.id)}" data-over data-bred aria-hidden="true"><p data-bred><i></i><i></i>${figure(s, e)}<span><small>${esc(nameOf(s, e))} ropar:</small><b>Jag såg ${CALL[e.call.say].what}!</b></span>${sign(e)}</p></div>`;
}

// Gången: tre lager som glider förbi när man kommer djupare. Det blir mörkare för var och en som går hem.
function tunnel(g, id, up) {
  const n = g.path.length;
  const gang = (k, cls) => `<div class="gr-gang ${cls}" data-k="gang:${g.cave}:${k}">${[0, 1, 2].map((i) => `<img class="l${i}" src="${layer(id, k, i, up)}" alt="">`).join('')}</div>`;
  const light = g.inside.length / Math.max(1, g.crew.length);
  return `<div class="gr-tunnel" data-k="tunnel" data-clip aria-hidden="true"><i class="gr-sken" data-k="sken"></i>${n ? gang(n - 1, 'bort') : ''}${gang(n, '')}
    <i class="gr-morker" data-k="morker" style="opacity:${g.step === 'bust' ? 0 : (0.85 * (1 - light)).toFixed(2)}"></i><img class="gr-kant" data-k="kant" src="${layer(id, 0, 3, up)}" alt=""></div>`;
}

// De fem farorna. De som har vaknat lyser.
const hazards = (g) => `<ol class="gr-faror" data-k="faror" data-solo data-bred>${Object.keys(HAZ).map((h) => `<li data-k="${h}" class="${g.awake.includes(h) ? 'vaken' : ''}"><i><img src="${creature(h)}" alt=""></i><b>${HAZ[h].name}</b></li>`).join('')}</ol>`;

// De som är hemma, så många som får plats. De som har ropat står först, med bilden av det de ropade så länge det kan
// stämma. Måtten är ansiktets bredd och platsen bredvid tältet i stilmallen.
function atent(s, home) {
  const n = s.teams.length;
  const [face, space] = upright() ? (n > 4 ? [5, 13] : [5.8, 20]) : n > 2 ? [5.6, 17.4] : [6.6, 33];
  const says = (e) => Boolean(e?.call?.fresh);
  const wide = (list) => list.reduce((w, e, i) => w + face + (says(e) ? (n > 2 ? 1 : 2) : 0) - (i && !says(list[i - 1]) ? 1.4 : 0), 0);
  let k = home.length;
  while (k && wide(home.slice(0, k)) + (k < home.length ? face : 0) > space) k--;
  return `${home.slice(0, k).map((e) => `<i data-k="s:${esc(e.id)}"${says(e) ? ' class="ropat" data-bred' : ''}>${visage(s, e)}${says(e) ? `<u>${sign(e)}</u>` : ''}</i>`).join('')}${k < home.length ? `<i class="fler" data-k="s:fler">+${home.length - k}</i>` : ''}`;
}

// Lagens läger vid sidan: det som är hemma står på tältet, det som bärs där nere under det, och de som har gått hem syns.
function camps(s, g) {
  return `<ol class="gr-lager" data-k="lager">${s.teams.map((t) => {
    const was = before(g, t.id);
    const home = g.crew.filter((e) => e.team === t.id && !e.in && !g.bust?.ids.includes(e.id) && !(g.step === 'turn' && g.left.ids.includes(e.id)))
      .sort((a, b) => (b.call?.fresh ? b.call.at : 0) - (a.call?.fresh ? a.call.at : 0));
    return `<li data-k="l:${esc(t.id)}" style="--c:${esc(t.color)}" data-solo><p class="gr-hemma" data-bred>${CAMP}${amount(`t:${g.at}`, was.tent, g.tent[t.id])}</p><h3>${esc(t.name)}</h3>
      <div class="gr-under"><p class="gr-bar">${BAG}${amount(`p:${g.at}`, was.pack, g.step === 'bust' ? 0 : g.pack[t.id])}</p><div class="gr-uppe" data-k="uppe">${atent(s, home)}</div></div></li>`;
  }).join('')}</ol>`;
}

// De som är kvar där nere, i en eller två rader med namnen under. Ryms de inte bredvid varandra står vartannat ett
// snäpp lägre. När alla går in i grottan finns det plats för fler rader, så då får alla sitt namn.
const CHAR = 2.15; // så bred är en bokstav i namnen, i snitt
function rows(s, g, up) {
  const ids = g.step === 'bust' ? g.bust.ids : g.crew.filter((e) => e.in || (g.step === 'turn' && g.left.ids.includes(e.id))).map((e) => e.id);
  const all = g.step === 'enter';
  const many = !all && ids.length > 14;
  const per = all ? (up ? 5 : 9) : up ? (many ? 9 : 7) : 14;
  const deep = Math.max(1, Math.ceil(ids.length / per));
  const cols = Math.max(1, Math.ceil(ids.length / deep));
  const width = (up ? 86 : 152) / cols;
  const size = Math.min(all ? [14.4, 13, 12, 11][deep - 1] ?? 9 : deep > 1 ? (up ? 11 : 9.4) : 14.4, width - (up && many ? 1.2 : 2.4));
  const words = ids.map((id) => nameOf(s, by(g, id)));
  const longest = (list) => Math.max(0, ...list.map((w) => w.length));
  const names = deep > 1 && !all ? '' : width >= 2.4 + 2.3 * Math.max(6, longest(words.flatMap((w) => w.split(/[ -]/)))) ? ' namn' : 2 * width >= 1.6 + CHAR * longest(words) ? ' namn vartannat' : '';
  return { ids, many, cols, width, size, names };
}
// Var och en lyser med sin lampa.
function crew(s, g, { ids, cols, width, size, names }) {
  const up = upright();
  // Ett namn som är bredare än sin plats dras in från skärmens kant.
  const inset = (i, name) => { const over = (CHAR * name.length + 1) / 2 - width / 2 - 1.4; const at = i % cols; return names.includes('vartannat') && over > 0 && (at === 0 || at === cols - 1) ? `;--in:${(at ? -over : over).toFixed(1)}` : ''; };
  return `<ol class="gr-folk${names}" data-k="folk" data-bred${['turn', 'bust'].includes(g.step) ? ' data-clip' : ''} style="--s:${size.toFixed(1)};--b:${Math.min(width, up ? 30 : 32).toFixed(1)};--kol:${cols}">${ids.map((id, i) => {
    const e = by(g, id);
    const going = g.step === 'turn' && g.left.ids.includes(id);
    return `<li data-k="k:${esc(id)}" class="${going ? 'hem' : ''}${e.done && g.step === 'choose' ? ' klar' : ''} ${e.asleep ? 'sover' : ''}" style="--at:${s.teams.findIndex((t) => t.id === e.team) % 2 ? 1 : -1}${inset(i, nameOf(s, e))}"><i class="gr-stral" aria-hidden="true"></i>${figure(s, e)}${names ? `<b>${esc(nameOf(s, e))}</b>` : ''}</li>`;
  }).join('')}</ol>`;
}

const go = (text, cls = '') => `<button class="gr-knapp ${cls}" data-stage="go">${text}</button>`;
const PIC = { down: () => `<img src="${gems(1)}" alt="">`, choice: () => `${DEEP}${HOME}`, twice: () => `<img src="${creature('snake')}" alt=""><img src="${creature('snake')}" alt="">`, lie: () => '<img src="/saker/spoke.webp" alt="">' };
const how = () => HOW.map(([k, text]) => `<li><span class="${k}">${PIC[k]()}</span><p>${esc(text)}</p></li>`).join('');
const intro = (s, g) => `<section class="gr-start" data-k="intro"><h1>Grottan</h1><ol class="gr-sa" data-solo>${how()}</ol>
  <div class="gr-uppst" data-solo>${s.teams.map((t) => `<span style="--c:${esc(t.color)}">${s.teams.length > 3 ? '' : `<b>${esc(t.name)}</b>`}<i>${small(s, g, g.crew.filter((e) => e.team === t.id).map((e) => e.id), s.teams.length > 3 ? 5 : 6)}</i></span>`).join('')}</div>${go('Gå in i grottan')}</section>`;

const enter = (s, g) => `<section class="gr-skylt" data-k="skylt:${g.cave}" data-solo><small>Grotta ${g.cave + 1} av ${g.caves}</small><h2>${CAVE_LIST[g.cave].name}</h2><p>${lines(CAVE_LIST[g.cave].rule)}</p></section>`;

const riskText = (g) => (g.risk > 0 ? `<b>${odds(g.risk)}</b><small>att det rasar</small>` : `<b>Lugnt</b><small>${g.awake.length ? 'just nu' : 'inget vaket än'}</small>`);
const total = (g) => (CHOOSE_MS[g.cave] ?? 12_000) + (g.first ? 8_000 : 0);
// De som det väntas på, och frågan på surfplattan: är bara en kvar står det vem.
const late = (g) => g.crew.filter((e) => e.in && !e.done && !e.asleep);
function question(s, g) {
  const [one, ...more] = late(g);
  const name = one && !more.length && g.crew.filter((e) => e.in && e.done).length > 1 ? nameOf(s, one) : '';
  return name ? `<p class="vantar">Väntar på<br>${esc(name)}</p>` : '<p>Djupare<br>eller hem?</p>';
}
function find(s, g, now) {
  const c = g.path.at(-1);
  const t = tell(g, s);
  const left = g.statue && c.kind !== 'statue';
  return `<section class="gr-mitt${left ? ' med' : ''}" data-k="fynd:${g.cave}:${g.path.length}"><div class="gr-fynd ${c.kind}" data-solo><img src="${picture(c)}" alt=""><h2>${esc(t.big)}</h2><p>${lines(t.small)}</p></div>
    ${left ? `<p class="gr-kvar" data-solo><img src="${idol()}" alt=""><span>Går du<br>hem ensam<br>är den din</span></p>` : ''}
    ${g.step === 'choose' ? `<div class="gr-fraga" data-solo>${ring(g.endsAt, total(g), now)}${question(s, g)}<span class="gr-risk">${riskText(g)}</span></div>` : ''}</section>`;
}

function turn(s, g) {
  const t = tell(g, s);
  const kind = g.left.gold ? 'guld' : g.left.ids.length ? 'nagra' : 'ingen';
  return `<section class="gr-mitt ${kind}" data-k="val:${g.at}"><p class="gr-spand" data-k="spand">Vem går hem?</p><div class="gr-svar" data-solo>${g.left.gold ? `<img src="${idol()}" alt="">` : ''}<h2>${esc(t.big)}</h2>${t.small ? `<p>${lines(t.small)}</p>` : ''}</div></section>`;
}

const bust = (s, g) => { const t = tell(g, s); return `<div class="gr-odjur" data-k="odjur:${g.at}" data-clip data-over aria-hidden="true"><img src="${creature(g.bust.hazard)}" alt="">${Array.from({ length: 9 }, (_, i) => `<i style="--x:${(i * 37 + 9) % 96}%;--d:${(i * 0.13).toFixed(2)}s;--z:${5 + (i * 5) % 7}"></i>`).join('')}</div><section class="gr-mitt ras" data-k="ras:${g.at}" data-solo><h2>${esc(t.big)}</h2><p>${lines(t.small)}</p></section>`; };

// Ett tält med det laget har burit hem, och under det lagets folk.
const tent = (s, g, id, cls, under, extra = '') => `<li class="${cls}" data-k="talt:${esc(id)}"${extra ? '' : ' data-solo'} style="--c:${col(s, id)}"><p class="gr-hemma" data-bred>${CAMP}<b>${g.tent[id]}</b>${extra}</p><h3>${esc(s.teams.find((t) => t.id === id)?.name)}</h3>${under}</li>`;
// Uppe vid tälten: vad var och en bar hem ur grottan, och det som de hemma såg. Nu syns det vem som ljög.
const carried = (s, g, id, max) => { const all = g.crew.filter((e) => e.team === id).sort((a, b) => (b.haul ?? 0) - (a.haul ?? 0)); return `<div class="gr-bar-hem">${all.slice(0, max).map((e) => `<span class="${e.haul ? '' : 'noll'}" data-k="b:${esc(e.id)}">${visage(s, e)}<b>${e.haul ? `+${e.haul}` : 0}</b></span>`).join('')}</div>`; };
// Vem ljög? Först de som ropade, i den ordning de gjorde det: vad de ropade, vad de såg och så stämpeln. Sedan de som höll
// tyst, i en snabbare takt. Surfplattan och mobilerna går i takt. Får inte alla plats visas de som lurade flest.
const TOLD = { ms: 900, each: 2400, saw: 850, stamp: 1500, quiet: 450, max: 6 };
function told(g, max = TOLD.max) {
  const saw = g.crew.filter((e) => e.saw);
  const fun = (e) => (e.call.honest ? 0 : 1 + e.call.fooled.length);
  const first = (a, b) => a.call.at - b.call.at;
  const said = saw.filter((e) => e.call).sort((a, b) => fun(b) - fun(a));
  const top = [...said.slice(0, TOLD.max).sort(first), ...said.slice(TOLD.max).sort(first)].slice(0, max).map((e, i) => ({ e, at: TOLD.ms + TOLD.each * i }));
  return { said: top, quiet: saw.filter((e) => !e.call).map((e, i) => ({ e, at: TOLD.ms + TOLD.each * top.length + TOLD.quiet * i })) };
}
const proof = (c) => (c.kind === 'gems' ? jewel() : picture(c)); // samma bild som i ropet, så att det syns att det stämmer
const when = (at) => `--d:${at}ms;--saw:${at + TOLD.saw}ms;--st:${at + TOLD.stamp}ms`;
const verdict = (e) => (e.call.honest ? '<strong class="sant">Sant</strong>' : '<strong class="ljog">Ljög!</strong>');
// De som gick på det. Upp till fyra ansikten får plats bredvid pratbubblan, annars står det hur många de är.
const caught = (s, g, ids) => (ids.length ? `<span class="lurade">lurade ${ids.length > 4 ? `${ids.length}!` : small(s, g, ids, 4)}</span>` : '');
const silent = (s, { e, at }) => `<li class="tyst" data-k="sag:${esc(e.id)}" style="--d:${at}ms">${figure(s, e)}<p><b>${esc(nameOf(s, e))}</b><span>såg ${esc(cardName(e.saw))}</span></p><img src="${picture(e.saw)}" alt=""></li>`;
const seats = (s) => (upright() && s.teams.length > 4 ? 4 : TOLD.max); // så många rader får plats på surfplattan
function liars(s, g) {
  const { said, quiet } = told(g, seats(s));
  if (!said.length && !quiet.length) return '';
  if (!said.length) return `<div class="gr-ljog tysta" data-solo><header><h2>Alla höll tyst</h2><p>Det här såg de som gick hem</p></header><ol>${quiet.slice(0, TOLD.max).map((x) => silent(s, x)).join('')}</ol></div>`;
  const rows = said.map(({ e, at }) => `<li data-k="sag:${esc(e.id)}" data-bred style="${when(at)}">${figure(s, e)}<p><b>${esc(nameOf(s, e))}</b>${caught(s, g, e.call.fooled)}</p><i class="sa">${sign(e)}</i><i class="sag"><img src="${proof(e.saw)}" alt=""></i>${verdict(e)}</li>`).join('');
  const rest = quiet.slice(0, 7).map(({ e, at }) => `<i data-k="tyst:${esc(e.id)}" style="--d:${at}ms">${visage(s, e)}<img src="${proof(e.saw)}" alt=""></i>`).join('');
  return `<div class="gr-ljog r${said.length}" data-solo><header><h2>Vem ljög?</h2></header><ol data-bred>${rows}</ol>${rest ? `<p class="gr-tysta" style="--d:${quiet[0].at}ms"><span>Höll tyst:</span>${rest}</p>` : ''}</div>`;
}
function camp(s, g, now) {
  const next = CAVE_LIST[g.cave + 1];
  const box = liars(s, g);
  return `<section class="gr-camp${box ? ' vem' : ''}" data-k="camp:${g.cave}"><ol class="gr-by">${s.teams.map((t) => tent(s, g, t.id, '', carried(s, g, t.id, { 2: 8, 3: 6, 4: 5 }[s.teams.length] ?? 4))).join('')}</ol>
    ${box}<div class="gr-nasta" data-solo>${go(next ? `In i ${next.name.toLowerCase()}` : 'Till slutet')}${ring(g.endsAt, g.endsAt - g.at, now)}</div></section>`;
}

const prizes = (s, g, max) => g.awards.slice(0, max).map((a) => { const e = by(g, a.id); return e ? `<li data-k="u:${esc(a.id)}">${figure(s, e)}<p><b>${esc(a.title)}</b><span>${esc(nameOf(s, e))} ${esc(a.line)}</span></p></li>` : ''; }).join('');
const star = (s, g) => { const e = g.star && by(g, g.star.id); return e?.who && !e.dog ? medal(s, e.who, 'Kvällens grottkrypare', `bar hem ${stones(g.star.home)}`) : ''; };
// Slutet: vinnarens tält är störst och har den största högen. Alla får en utmärkelse, och på mobilen står allas.
function end(s, g) {
  const top = Math.max(1, g.standings[0]?.score ?? 1);
  const n = s.teams.length;
  return `${konfetti('slut', s.teams.map((t) => t.color).concat('#FFC52E', '#fff'), 60)}<section class="gr-slut" data-k="slut"><h1 data-solo>${esc(winners(g, s).text)}!</h1>
    <ol class="gr-by" data-solo>${g.standings.map((r, i) => tent(s, g, r.team, `p${Math.min(3, r.place)}`, `<div class="gr-folket">${faces(s, r.team, { max: n > 3 ? 4 : upright() ? 5 : 6 })}</div>`, `<img class="hog" src="${gems(Math.round((4 * r.score) / top))}" alt="" style="--d:${(0.4 + (n - 1 - i) * 0.35).toFixed(2)}s">`)).join('')}</ol>
    <div class="gr-pris" data-solo>${star(s, g)}<ol>${prizes(s, g, upright() ? [2, 1, 1, 0, 0][n - 2] : 3)}</ol></div></section>`;
}

// Någon där hemma skräms: bilden far förbi, med ansiktet på den som gjorde det.
function scare(s, g) {
  if (!g.scare) return '';
  const e = by(g, g.scare.by);
  const n = g.scare.kind === 'ghost' ? 1 : 7;
  const src = { ghost: 'spoke', bats: 'fladdermus', stones: 'sten' }[g.scare.kind];
  return `<div class="gr-skram ${g.scare.kind}" data-k="skram:${g.cave}:${g.scare.n}" data-over data-clip aria-hidden="true">${Array.from({ length: n }, (_, i) => `<img src="/saker/${src}.webp" alt="" style="--i:${i};--x:${(i * 41 + 12) % 88}%;--y:${(i * 29 + 8) % 60}%">`).join('')}<p><b>${SCARE[g.scare.kind].shout}</b><span>${e ? visage(s, e) : ''}${esc(e ? nameOf(s, e) : g.scare.name || 'Publiken')}</span></p></div>`;
}

// ---------------- mobilen ----------------
// Det en grottkrypare bär: sin del av lagets ryggsäck.
const share = (g, e, n) => Math.round(n / Math.max(1, g.crew.filter((x) => x.team === e.team && x.in).length));
const several = (own) => own.length > 1;
const strip = (g) => `<div class="gm-risk" data-k="risk">${g.awake.map((h) => `<i data-k="${h}"><img src="${creature(h)}" alt="${HAZ[h].name}"></i>`).join('')}<p>${g.risk > 0 ? `<b>${odds(g.risk)}</b> att\u00a0det\u00a0rasar` : g.awake.length ? 'Just nu kan det inte rasa' : 'Ingen fara är vaken än'}</p></div>`;
// Det som de hemma har ropat, så länge det kan stämma: det senaste i ord, och de andra som ansikte och bild.
function shouts(s, g) {
  const [e, ...rest] = g.crew.filter((x) => x.call?.fresh).sort((a, b) => b.call.at - a.call.at);
  if (!e) return '';
  return `<div class="gm-rop" data-k="ropen"><p data-k="rop:${esc(e.id)}">${figure(s, e)}<span><b>${esc(nameOf(s, e))}:</b> Jag såg ${CALL[e.call.say].what}!</span>${sign(e)}</p>${rest.length ? `<ul>${rest.slice(0, 5).map((x) => `<li data-k="rop:${esc(x.id)}">${figure(s, x)}${sign(x)}</li>`).join('')}</ul>` : ''}</div>`;
}
const fynd = (s, g, cls = '') => { const c = g.path.at(-1); const t = tell(g, s); return `<section class="gm-fynd ${c.kind} ${cls}" data-k="fynd:${g.cave}:${g.path.length}"><img src="${picture(c)}" alt=""><p><b>${esc(t.big)}</b><span>${lines(t.small)}</span></p></section>`; };

export function player(s, now) {
  const g = s.grottan;
  const mine = s.me.role === 'team' ? s.me.team : null;
  const own = g.crew.filter((e) => e.mine);
  const down = DOWN.includes(g.step);
  const id = CAVE_LIST[g.cave].id;
  const mid = { intro: pintro, enter: penter, walk: pfind, choose: pfind, turn: pturn, bust: pbust, camp: pcamp, end: pend }[g.step](s, g, now, own, mine);
  const was = mine && before(g, mine);
  return `<div class="gm s-${g.step} c-${down ? id : 'natt'}" style="--c:${mine ? col(s, mine) : '#8A7AA8'}">
    <div class="gm-bak" data-k="bak" data-clip aria-hidden="true">${down ? `<i></i>${[0, 1, 2, 3].map((i) => `<img src="${layer(id, 0, i, true)}" alt="">`).join('')}` : `<img src="${outside(true)}" alt="">`}</div>
    <header class="gm-topp${mine && g.tent[mine] > 99 && was.pack > 99 ? ' trangt' : ''}" data-k="topp"><b class="${mine && longName(s, mine) ? 'langt' : ''}">${mine ? esc(s.teams.find((t) => t.id === mine)?.name) : 'Publik'}</b>${mine && g.step !== 'intro' ? `<span>${TENT}${amount(`t:${g.at}`, was.tent, g.tent[mine])}</span>${down ? `<span>${BAG}${amount(`p:${g.at}`, was.pack, g.step === 'bust' ? 0 : g.pack[mine])}</span>` : ''}` : ''}</header>
    ${mid}${scare(s, g)}</div>`;
}

const troop = (s, own) => `<ul class="gm-vi">${own.map((e) => `<li data-k="vi:${esc(e.id)}">${figure(s, e)}<b>${esc(nameOf(s, e))}</b></li>`).join('')}</ul>`;
const pintro = (s, g, now, own) => `<h1 class="gm-titel">Grottan</h1>${own.length ? `<p class="gm-text">${several(own) ? 'De här styr du från den här mobilen:' : 'Du kryper ner själv, och väljer själv.'}</p>${troop(s, own)}` : '<p class="gm-text">Du tittar på, och får skrämma dem som är kvar där nere.</p>'}<ol class="gm-sa">${how()}</ol>`;
const penter = (s, g, now, own) => `<section class="gm-skylt" data-k="skylt:${g.cave}"><small>Grotta ${g.cave + 1} av ${g.caves}</small><h2>${CAVE_LIST[g.cave].name}</h2><p>${lines(CAVE_LIST[g.cave].rule)}</p></section>${own.length ? troop(s, own) : ''}`;

// Efter ett fynd: den som är nere väljer, och den som är hemma vet något och får skrämmas.
function pfind(s, g, now, own, mine) {
  const inside = own.filter((e) => e.in);
  const home = own.filter((e) => !e.in);
  const wait = late(g).length;
  const last = wait > 0 && late(g).every((e) => e.mine) && g.inside.length > inside.length; // de andra väntar på den här mobilen
  const rows = inside.map((e) => choice(s, g, e, own)).join('');
  const clock = g.step === 'choose' ? `<div class="gm-klocka" data-k="klocka">${ring(g.endsAt, total(g), now)}<p>${inside.length ? (inside.every((e) => e.done) ? `Valt. ${wait ? `Väntar på ${wait} till. ` : ''}Du kan ändra dig.` : last ? `Alla väntar på ${wait > 1 ? 'er' : 'dig'}!` : 'Djupare, eller hem?') : g.inside.length === 1 ? `${esc(list(s, g, g.inside))} är ensam kvar.` : `${g.inside.length} kvar där nere${wait ? `, ${wait} har inte valt` : ''}`}</p></div>` : '';
  return `${fynd(s, g, inside.length > 2 || home.length ? 'liten' : '')}${strip(g)}${shouts(s, g)}${clock}<div class="gm-rader n${several(own) && inside.length === 1 ? 2 : Math.min(4, inside.length)}${g.step === 'walk' ? ' snart' : ''}" data-k="rader:${g.cave}:${g.path.length}">${rows}</div>${home.length ? athome(s, g, home, own, now) : ''}${mine ? '' : watch(s, g, now)}`;
}
const withMe = (s, g, e, what) => { const ids = g.crew.filter((x) => x.team === e.team && x.id !== e.id && x.in && x.choice === what).map((x) => x.id); return `<span class="gm-med" data-k="med">${small(s, g, ids, 5)}</span>`; };
function choice(s, g, e, own) {
  if (g.step === 'walk') return own.filter((x) => x.in).length > 1 ? '' : `<p class="gm-bar">Du bär ${share(g, e, g.pack[e.team])}</p>`;
  const carry = share(g, e, g.pack[e.team]);
  const cls = (what) => `${what === 'deep' ? 'djupt' : 'hem'}${e.choice === what ? ' vald' : e.choice ? ' inte' : ''}`;
  return `<section class="gm-val" data-bred data-k="val:${esc(e.id)}">${several(own) ? `<header>${figure(s, e)}<b${nameOf(s, e).split(' ').some((w) => w.length > 8) ? ' class="lang"' : ''}>${esc(nameOf(s, e))}</b></header>` : ''}<div>
    <button class="${cls('deep')}" data-do="deep" data-who="${esc(e.id)}">${DEEP}<b>Djupare</b><em>efter mer</em>${withMe(s, g, e, 'deep')}</button>
    <button class="${cls('home')}" data-do="home" data-who="${esc(e.id)}">${HOME}<b>Hem</b><em>med ${carry}</em>${withMe(s, g, e, 'home')}</button></div></section>`;
}
// Det den som gick hem såg på vägen upp.
function secret(g, e) {
  const x = e.saw;
  if (!x) return ['Du är hemma', 'Skräm dem som är kvar!'];
  const what = `Du såg ${cardName(x)}`;
  if (x.gone) return [what, 'Det har redan kommit.'];
  return [what, x.kind !== 'hazard' ? 'Det kommer snart.' : g.awake.includes(x.hazard) ? 'Den faran är vaken. Snart rasar allt!' : 'Den faran sover än.'];
}
// Är flera hemma på samma mobil får de en rad var, och delar på knapparna som skrämmer.
function athome(s, g, home, own, now) {
  const rows = home.map((e) => { const [head, line] = secret(g, e); return `<li data-k="hemma:${esc(e.id)}">${several(own) ? figure(s, e) : ''}${e.saw ? `<img src="${picture(e.saw)}" alt="">` : ''}<p>${several(own) ? `<small>${esc(nameOf(s, e))}</small>` : ''}<b>${esc(head)}</b><span>${esc(line)}</span></p></li>`; }).join('');
  return `<section class="gm-hemma" data-k="hemma"><ul class="gm-sag${several(own) ? ' flera' : ''}">${rows}</ul>${callbox(s, g, home, own)}${spook(g, home.filter((e) => !e.scared).length, now)}</section>`;
}
// Knapparna som ropar. På var och en står det om det är sant eller lögn, så att också den yngsta vet vad den gör. Statyn
// går bara att ropa om den finns i grottan och ingen har sett den. Är flera hemma ropar de en i taget.
function callbox(s, g, home, own) {
  const e = home.find((x) => x.saw && !x.saw.gone && !x.call);
  const done = home.filter((x) => x.call).map((x) => `<p class="gm-ropat" data-k="ropat:${esc(x.id)}">${several(own) ? `${esc(nameOf(s, x))} ropade` : 'Du ropade'}: <b>Jag såg ${CALL[x.call.say].what}!</b>${sign(x)}</p>`).join('');
  if (!e || !g.inside.length) return done;
  const kinds = ['gems', 'hazard', ...(g.cave && !g.path.some((c) => c.kind === 'statue') ? ['statue'] : [])];
  return `${done}<div class="gm-ropa k${kinds.length}" data-k="ropa:${esc(e.id)}"><p>${several(own) ? `${esc(nameOf(s, e))}, ropa` : 'Ropa'} ner till dem!</p>${kinds.map((k) => { const ok = k === e.saw.kind; return `<button data-do="call" data-say="${k}" data-who="${esc(e.id)}"${g.step === 'choose' ? '' : ' disabled'}><img src="${SIGN[k]()}" alt=""><b>${CALL[k].name}</b><small class="${ok ? 'sant' : 'ljug'}">${ok ? 'sant' : 'lögn'}</small></button>`; }).join('')}</div>`;
}
// Knapparna som skrämmer. En skräms i taget: så länge är de släckta för alla andra, och sedan tänds de i after.
const GAP_MS = 2_600;
const nyss = (g, now) => (g.scare && now - g.scare.at < GAP_MS ? ` disabled data-nyss="${g.scare.n}"` : '');
const spook = (g, left, now) => `<div class="gm-skram" data-k="skram">${!left ? '<p>Du har skrämts färdigt i den här grottan.</p>' : `<p>${g.step === 'choose' ? lines(`Skräm dem! De får kortare tid.${left > 1 ? ` ${left} gånger kvar.` : ''}`) : 'Strax får du skrämma dem.'}</p>${Object.keys(SCARE).map((k) => `<button data-do="scare" data-kind="${k}"${g.step === 'choose' ? nyss(g, now) : ' disabled'}><img src="/saker/${{ ghost: 'spoke', bats: 'fladdermus', stones: 'sten' }[k]}.webp" alt=""><b>${SCARE[k].name}</b></button>`).join('')}`}</div>`;
const watch = (s, g, now) => `<section class="gm-hemma" data-k="publik"><p class="gm-kvar">Kvar där nere:</p><div class="gm-ansikten">${small(s, g, g.inside, 14)}</div>${spook(g, g.scared ? 0 : 1, now)}</section>`;

// Vad det blev för dem som spelar på den här mobilen.
function pturn(s, g, now, own) {
  const left = own.filter((e) => g.left.ids.includes(e.id));
  const stay = own.filter((e) => e.in);
  const mine = [...left.map((e) => `<li class="hem" data-k="r:${esc(e.id)}">${figure(s, e)}<b>${several(own) ? `${esc(nameOf(s, e))} är hemma` : 'Du är hemma'}</b><strong>+${e.haul}</strong></li>`), ...stay.map((e) => `<li data-k="r:${esc(e.id)}">${figure(s, e)}<b>${several(own) ? `${esc(nameOf(s, e))} går djupare` : g.inside.length === 1 ? 'Du är ensam kvar' : 'Du går djupare'}</b></li>`)];
  return `${turn(s, g)}${mine.length ? `<ul class="gm-blev">${mine.join('')}</ul>` : ''}`;
}
function pbust(s, g, now, own) {
  const lost = own.filter((e) => g.bust.ids.includes(e.id));
  const n = (e) => Math.round((g.bust.lost[e.team] ?? 0) / Math.max(1, g.bust.ids.filter((id) => by(g, id).team === e.team).length));
  return `${bust(s, g)}${own.length ? `<ul class="gm-blev">${own.map((e) => `<li class="${lost.includes(e) ? 'tappat' : 'hem'}" data-k="r:${esc(e.id)}">${figure(s, e)}<b>${lost.includes(e) ? (several(own) ? `${esc(nameOf(s, e))} tappade` : 'Du tappade') : several(own) ? `${esc(nameOf(s, e))} hann hem` : 'Du hann hem!'}${lost.includes(e) && g.bust.saved ? `<small>${g.bust.saved} finns kvar i fickan</small>` : ''}</b><strong>${lost.includes(e) ? n(e) : `+${e.haul ?? 0}`}</strong></li>`).join('')}</ul>` : ''}`;
}
const gain = (g, team) => g.crew.filter((e) => e.team === team).reduce((n, e) => n + (e.haul ?? 0), 0);
const board = (s, g) => [...s.teams].sort((a, b) => g.tent[b.id] - g.tent[a.id]).map((t) => `<li data-k="st:${esc(t.id)}" style="--c:${esc(t.color)}"><b>${esc(t.name)}</b><em>+${gain(g, t.id)}</em><strong>${g.tent[t.id]}</strong></li>`).join('');
// På mobilen står allt i ord, och alla är med.
function pcamp(s, g, now) {
  const { said, quiet } = told(g, 99);
  const rows = said.map(({ e, at }) => `<li data-k="sag:${esc(e.id)}" data-bred style="${when(at)}">${figure(s, e)}<p><b>${esc(nameOf(s, e))}</b><span>ropade ${CALL[e.call.say].what}</span><span class="sag">såg ${esc(cardName(e.saw))}</span>${e.call.fooled.length ? `<em>${esc(list(s, g, e.call.fooled))} gick på det!</em>` : ''}</p><i class="sag"><img src="${proof(e.saw)}" alt=""></i>${verdict(e)}</li>`).join('');
  const calm = quiet.map((x) => silent(s, x)).join('');
  return `<section class="gm-kort" data-k="camp:${g.cave}"><h2>Uppe igen</h2><ol class="gm-stall">${board(s, g)}</ol></section>
    ${rows ? `<section class="gm-kort gm-ljog" data-k="ljog"><h2>Vem ljög?</h2><ol data-bred>${rows}</ol></section>` : ''}${calm ? `<section class="gm-kort gm-ljog" data-k="tyst"><h2>${rows ? 'De här höll tyst' : 'Alla höll tyst'}</h2><p>Det här såg de som gick hem.</p><ol>${calm}</ol></section>` : ''}
    <div class="gm-klocka" data-k="nasta">${ring(g.endsAt, g.endsAt - g.at, now)}<p>${CAVE_LIST[g.cave + 1] ? `Snart: ${CAVE_LIST[g.cave + 1].name}` : 'Snart: slutet'}</p></div>`;
}
function pend(s, g, now, own, mine) {
  const w = winners(g, s);
  const won = mine && g.standings.some((r) => r.team === mine && r.place === 1);
  const ours = own.map((e) => [e, g.awards.find((a) => a.id === e.id)]).filter(([, a]) => a);
  return `${won ? konfetti('slut', [col(s, mine), '#FFC52E', '#fff'], 36) : ''}<h1 class="gm-titel slut">${esc(w.text)}!</h1>${ours.length ? `<ul class="gm-pris">${ours.map(([e, a]) => `<li data-k="min:${esc(e.id)}">${figure(s, e)}<p><b>${esc(a.title)}</b><span>${several(own) ? `${esc(nameOf(s, e))} ` : 'Du '}${esc(a.line)}</span></p></li>`).join('')}</ul>` : ''}
    <section class="gm-kort" data-k="stallning"><ol class="gm-stall">${g.standings.map((r) => `<li data-k="st:${esc(r.team)}" style="--c:${col(s, r.team)}"><b>${esc(s.teams.find((t) => t.id === r.team)?.name)}</b><strong>${r.score}</strong></li>`).join('')}</ol></section>
    <section class="gm-kort" data-k="alla">${star(s, g)}<ol class="gm-alla">${prizes(s, g, 24)}</ol></section>`;
}

// Mobilen skakar till när en fara vaknar, när det rasar och när någon skräms.
const felt = onceAt();
export function after(app, s, link) {
  const g = s.grottan;
  if (!g || s.phase !== 'game') return;
  const now = link.now();
  const down = g.crew.some((e) => e.mine && e.in);
  if (g.step === 'choose' && down) felt(`val:${g.cave}:${g.path.length}`, g.at, now, () => buzz(g.path.at(-1).kind === 'hazard' ? [60, 60, 160] : 40), 4000);
  if (g.step === 'choose' && down) for (const e of g.crew) if (e.call?.fresh) felt(`rop:${g.cave}:${e.id}`, e.call.at, now, () => buzz([40, 60, 40]));
  if (g.scare && down) felt(`skram:${g.cave}:${g.scare.n}`, g.scare.at, now, () => buzz([200, 40, 200]));
  if (g.step === 'bust' && g.crew.some((e) => e.mine && g.bust.ids.includes(e.id))) felt(`ras:${g.at}`, g.at, now, () => buzz([120, 50, 120, 50, 400]));
  const busy = g.scare ? g.scare.at + GAP_MS - now : 0;
  if (busy > 0) setTimeout(() => app.querySelectorAll(`[data-nyss="${g.scare.n}"]`).forEach((b) => { b.disabled = false; }), busy);
}

// ---------------- värden ----------------
const NEXT = { intro: 'Gå in i grottan', enter: 'Första fyndet', walk: 'Vidare', choose: 'Visa valen nu', turn: 'Vidare', bust: 'Vidare', camp: 'Nästa grotta' };
export function admin(s, now, armed) {
  const g = s.grottan;
  const last = g.cave === g.caves - 1;
  const help = g.step === 'choose' ? g.crew.filter((e) => e.in && ((!e.who && e.id.startsWith('lag:')) || e.asleep)) : [];
  const head = g.step === 'intro' ? 'Grottan' : g.step === 'end' ? 'Slut' : `${CAVE_LIST[g.cave].name}, grotta ${g.cave + 1} av ${g.caves}`;
  return `<section class="card"><h2>${head}</h2>${DOWN.includes(g.step) ? `<p class="txt">Kvar där nere: ${esc(list(s, g, g.inside, 20)) || 'ingen'}.</p>` : ''}
      ${NEXT[g.step] ? `<button class="btn big2" data-do="next">${g.step === 'camp' && last ? 'Till slutet' : NEXT[g.step]}</button>` : ''}</section>
    ${help.length ? `<section class="card"><h2>Utan mobil</h2><p class="muted">Välj åt dem, om de ber om det. Den vars mobil sover gör annars som laget.</p>${help.map((e) => `<div class="rowx"><span class="grow">${esc(nameOf(s, e))}</span><button class="btn${e.choice === 'deep' ? '' : ' ghost'}" data-do="deep" data-who="${esc(e.id)}">Djupare</button><button class="btn${e.choice === 'home' ? '' : ' ghost'}" data-do="home" data-who="${esc(e.id)}">Hem</button></div>`).join('')}</section>` : ''}
    <section class="card"><h2>Ställningen</h2>${s.teams.map((t) => `<p><b>Lag ${esc(t.name)}</b> ${stones(g.tent[t.id])} hemma${sum(g.pack) ? `, bär ${g.pack[t.id]}` : ''}</p>`).join('')}</section>${endButton(armed)}`;
}

// ---------------- ljudet på surfplattan ----------------
const once = onceAt();
let cur = null;
let skew = 0;
let timer = null;
let drop = 0;
// Det som hörs hela tiden: droppar och ett djupt sus, hjärtslag som går fortare när risken är större, och klockan mot slutet.
function pulse() {
  const g = cur;
  if (!g || !DOWN.includes(g.step) || g.step === 'bust') return;
  const now = Date.now() + skew;
  if (now > drop) { L.drip(CAVE_LIST[g.cave].id); drop = now + 1400 + Math.random() * 3200; }
  if (g.step !== 'choose' || now < g.opens) return;
  const beat = Math.floor(now / (1500 - 1000 * Math.min(1, g.risk * 2.4)));
  if (g.risk > 0) once(`slag:${beat}`, null, 0, () => L.thump(0, 0.25 + g.risk));
  const sec = Math.ceil((g.endsAt - now) / 1000);
  if (sec >= 1 && sec <= 5) once(`tick:${g.at}:${g.endsAt}:${sec}`, null, 0, () => L.tick(0, sec === 1));
}
export function onStage(s, now = Date.now()) {
  const g = s.grottan;
  if (!g || typeof window === 'undefined') return;
  cur = s.paus ? null : g;
  skew = now - Date.now();
  timer ??= setInterval(pulse, 90);
  const c = g.path.at(-1);
  if (g.step === 'enter') once(`ner:${g.cave}`, g.at, now, (t) => L.descend(t(), CAVE_LIST[g.cave].id));
  if (g.step === 'walk' || g.step === 'choose') once(`fynd:${g.cave}:${g.path.length}`, g.at, now, (t) => {
    L.stone(t());
    if (c.kind === 'gems') L.gems(t(850), Math.min(18, c.value / 5)); else if (c.kind === 'statue') L.gold(t(850)); else L.beast(t(800), c.hazard);
  });
  if (g.step === 'choose') for (const e of g.crew) if (e.done) once(`klar:${g.cave}:${g.path.length}:${e.id}`, null, now, (t) => L.clack(t()));
  if (g.scare) once(`skram:${g.cave}:${g.scare.n}`, g.scare.at, now, (t) => L.spook(t(), g.scare.kind));
  if (g.step === 'turn') once(`val:${g.at}`, g.at, now, (t) => {
    L.drumroll(t(), 1.25);
    if (g.left.gold) { L.gold(t(1400)); L.fanfare(t(1700)); } else if (g.left.ids.length) L.steps(t(1350), 5 + 2 * g.left.ids.length); else L.whoosh(t(1300));
    if (g.left.crowd) L.trombone(t(1600));
    if (g.left.ids.length && !g.left.gold) L.coins(t(2300), 6);
  });
  if (g.step === 'bust') once(`ras:${g.at}`, g.at, now, (t) => { L.beast(t(), g.bust.hazard); L.rumble(t(500)); L.gasp(t(700), true); L.gems(t(2300), 3); });
  for (const e of g.crew) if (e.call && g.step === 'choose') once(`rop:${g.cave}:${e.id}`, e.call.at, now, (t) => L.call(t(), e.call.say));
  if (g.step === 'camp') once(`uppe:${g.cave}`, g.at, now, (t) => {
    L.camp(t());
    const { said, quiet } = told(g, seats(s));
    for (const { e, at } of said) {
      L.call(t(at), e.call.say, 0.5);
      L.see(t(at + TOLD.saw), e.saw);
      L.verdict(t(at + TOLD.stamp), e.call.honest, e.call.fooled.length);
    }
    if (!said.length) for (const { e, at } of quiet.slice(0, TOLD.max)) L.see(t(at), e.saw);
  });
  if (g.step === 'end') once('slut', g.at, now, (t) => { L.fanfare(t(200)); L.applause(t(700), 5); });
}
