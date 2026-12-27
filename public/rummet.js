// Vyerna för Rummet svarar: en serietidning på surfplattan, där varje person i rummet är en figur längst ner.
// Varje funktion tar hela läget och ger tillbaka HTML. Berättarens text står i rummet-repliker.js.
import { face, medal, names, person as guest, voters } from './ansikten.js';
import { esc } from './common.js';
import { aloud, buzz, canSpeak, grip, konfetti, onceAt, pall, ring } from './kit.js';
import { anyLong, endButton, mute, wide } from './vy.js';
import { KINDS, caption, line } from './rummet-repliker.js';
import * as L from './ljud.js';

export const css = true; // stilmallen ligger i rummet.css
const GUESS_MS = 35_000;
const TRY_MS = 12_000;
const HAND_MS = 170; // så tätt kommer händerna när rummet har blundat och svaret visas
// Så länge reser sig händerna. Först därefter visas talet, poängen och vem som var närmast, på plattan och i mobilerna.
const unveil = (g) => (g.step === 'result' && g.kind === 'secret' ? 700 + g.count * HAND_MS : 0);

const teamOf = (s, id) => s.teams.find((t) => t.id === id);
const lag = (s, id) => esc(teamOf(s, id)?.name ?? '');
const col = (s, id) => esc(teamOf(s, id)?.color ?? '#8A93A5');
const chip = (s, id) => `<b class="ru-lag" style="--c:${col(s, id)}">Lag ${lag(s, id)}</b>`;
const total = (g, id) => (g.scores[id] ?? 0) + (g.points?.[id] ?? 0);
const dark = (g) => g.kind === 'secret' && g.step === 'count';
const counted = (g) => g.kind !== 'point';
const and = (list) => (list.length > 1 ? `${list.slice(0, -1).join(', ')} och ${list.at(-1)}` : list[0] ?? '');
// De som är kvar att gissa när det bara är en eller två mobiler: { ids, text }. Är det ett helt lag, eller delar flera på
// mobilen, är det lagets namn.
function late(s, g) {
  const w = g.waits ?? [];
  if (!w.length) return null;
  const ids = w.flatMap((x) => x.by);
  if (w.every((x) => x.by.length) && ids.length < 3) return { ids, text: names(s, ids) };
  return { ids: [], text: and([...new Set(w.map((x) => x.team))].map((id) => `Lag\u00a0${teamOf(s, id)?.name ?? ''}`)) };
}
const done = (g, id) => g.phones?.[id]?.[0] ?? (g.guesses[id]?.locked ? 1 : 0); // hur många av lagets mobiler som har låst

export function action(d) {
  const team = d.team ? { team: d.team } : {};
  switch (d.do) {
    case 'guess': return { t: 'guess', value: d.lag ?? Number(d.value), ...team };
    case 'lock': return { t: 'lock', ...team };
    case 'people': return { t: 'people', value: Number(d.value) };
    case 'count': return { t: 'count', d: Number(d.d) };
    case 'who': return { t: 'who', id: d.id };
    case 'next': case 'redo': case 'swap': case 'endGame': return { t: d.do };
    case 'setLage': return { t: 'setLage', lage: d.lage };
    default: return null;
  }
}
export function stageKey(k) {
  if (k === 'go') return { t: 'lok' };
  return k && /^(more|less|hand|unhand|redo|swap|who:.+)$/.test(k) ? { t: 'lok', id: k } : null;
}
export const locked = (s) => s.rummet?.step === 'guess' && s.me?.role === 'team';

export function lobby(s) {
  const on = s.settings.lage ?? 'blandat';
  const pick = (id, text) => `<button class="btn ghost${on === id ? ' on' : ''}" data-do="setLage" data-lage="${id}">${text}</button>`;
  return `<p class="lbl">Vilka är ni?</p><div class="gtwo">${pick('blandat', 'Stora och små')}${pick('vuxen', 'Bara vuxna')}</div>${pick('barn', 'Bara barn')}
    <p class="muted">Alla i rummet är med och svarar, också de som inte är med i något lag. Den yngsta som kan räkna sitter vid surfplattan.</p>`;
}

// ---------------- figurerna ----------------
const SKIN = ['#FFD9B3', '#F2B98A', '#C98650', '#FFE3C7', '#8D5A35', '#E8A97A'];
const HAIR = ['#2B1B12', '#E8B23A', '#7A4520', '#C2461F', '#9AA0A6', '#111', '#D9D4CC'];
const SHIRT = ['#E63946', '#1FA8DC', '#FFD60A', '#2EB872', '#FF5FA2', '#7B4BD6', '#FF8C1A'];
const CUT = [
  'M8 33c-1-15 25-15 24 0-3-6-7-8-12-8s-9 2-12 8z',
  'M8 47c-4-12-2-27 12-27s16 15 12 27h-4c2-7 1-12-1-15-5 0-9-2-11-5-1 3-3 4-4 5-1 4-1 9 0 15z',
  'M9 34a5 5 0 0 1 0-9 6 6 0 0 1 10-5 6 6 0 0 1 11 5 5 5 0 0 1 1 9c-3-6-6-7-11-7s-8 1-11 7z',
  'M8 33l1-10 4 4 2-8 5 6 5-6 2 8 4-4 1 10c-3-5-7-6-12-6s-9 1-12 6z',
  'M16 21a4.5 4.5 0 1 1 8 0c5 1 9 5 8 12-3-6-7-8-12-8s-9 2-12 8c-1-7 3-11 8-12z',
  'M8 31c0-15 24-15 24 0zM29 31h10v-3.5H29z',
  'M9.5 38c1 11 20 11 21 0-3 3-6 3-10.5 3s-7.5 0-10.5-3z',
];
// En person. Handen kommer upp när figuren har klassen upp, och ögonen är slutna när raden blundar.
const person = (i, cls = '', extra = '') => {
  const [skin, hair, shirt, cut] = [SKIN[(i * 5 + 1) % SKIN.length], HAIR[(i * 3) % HAIR.length], SHIRT[(i * 2) % SHIRT.length], CUT[(i * 4 + 1) % CUT.length]];
  return `<svg class="ru-p ${cls}" viewBox="0 0 40 66" data-k="p:${i}" ${extra} aria-hidden="true"><g class="arm"><path d="M33 60V17" stroke="#111" stroke-width="9"/><path d="M33 60V17" stroke="${shirt}" stroke-width="5"/><circle cx="33" cy="12" r="5.5" fill="${skin}" stroke="#111" stroke-width="2"/></g><path d="M4 66v-7q0-11 11-11h10q11 0 11 11v7z" fill="${shirt}" stroke="#111" stroke-width="2.2"/><g class="hu"><circle cx="20" cy="34" r="11.5" fill="${skin}" stroke="#111" stroke-width="2.2"/><path d="${cut}" fill="${hair}" stroke="#111" stroke-width="1.6" stroke-linejoin="round"/><g class="oo"><circle cx="16" cy="34.5" r="1.7"/><circle cx="24" cy="34.5" r="1.7"/></g><path class="oc" d="M13 34q3 2.5 6 0M21 34q3 2.5 6 0"/><path class="mu" d="M16 39.5q4 3.5 8 0"/></g></svg>`;
};

const upright = () => typeof innerWidth !== 'undefined' && innerHeight > innerWidth;
// Lagens gissningar som flaggor ovanför figurerna. En flagga som inte ryms bredvid den förra hamnar en våning upp.
function flags(s, g, width) {
  const n = g.people + 1;
  const many = s.teams.length > 3;
  const size = many ? 4 : 4.6;
  const rows = [];
  const list = s.teams.filter((t) => typeof g.guesses[t.id]?.value === 'number').map((t) => ({ t, v: g.guesses[t.id].value })).sort((a, b) => a.v - b.v);
  const won = (id) => g.points?.[id];
  // Med många lag står de som har gissat lika bredvid varandra på samma stång. Poängen står då bara i lagens rutor.
  const measure = ({ t, v }) => (many ? String(v).length * size * 0.66 + size * 1.3 : (t.name.length + String(v).length) * size * 0.66 + size * (won(t.id) ? 3.2 : 1.6));
  let group = null;
  const html = list.map((f) => {
    const { t, v } = f;
    const x = ((v + 0.5) / n) * width;
    const w = measure(f);
    if (!many || group?.v !== v) {
      const all = many ? list.filter((o) => o.v === v).length * w : w;
      const from = Math.min(Math.max(0, x - all / 2), Math.max(0, width - all));
      let level = rows.findIndex((end) => end + 1 < from);
      if (level < 0) level = rows.push(0) - 1;
      rows[level] = from + all;
      group = { v, level, left: from };
    }
    const { level, left } = group;
    group.left += w;
    const state = g.step === 'result' ? (won(t.id) ? 'vann' : 'miss') : g.count > v ? 'forbi' : g.count === v ? 'pa' : '';
    return `<div class="ru-flagga ${state}" data-k="flagga:${esc(t.id)}" style="--c:${esc(t.color)};--x:${((x / width) * 100).toFixed(2)}%;--l:${((left / width) * 100).toFixed(2)}%;--v:${level}"><i></i><b>${many ? '' : `${esc(t.name)} `}<span>${v}</span>${won(t.id) && !many ? `<em>+${won(t.id)}</em>` : ''}</b></div>`;
  }).join('');
  return { html, levels: rows.length, size };
}

// Rummet: noll längst till vänster, sedan en figur per person. up är hur många som har handen uppe.
function room(s, g, { up = 0, cls = '', flag = false, stagger = false } = {}) {
  const n = g.people;
  const width = Math.min(wide() - 8, (n + 1) * (s.teams.length > 3 ? 10 : 12));
  const f = flag ? flags(s, g, width) : null;
  return `<div class="ru-folk ${cls}" data-k="folk" data-clip style="--kol:${n + 1};--w:${width.toFixed(1)}">
    ${f ? `<div class="ru-flaggor" data-k="flaggor" style="--v:${f.levels};--f:${f.size}">${f.html}</div>` : ''}
    <div class="ru-rad" data-k="rad">${flag ? '<span class="ru-noll" data-k="noll">0</span>' : '<span class="ru-noll" data-k="noll"></span>'}${Array.from({ length: n }, (_, i) => person(i, i < up ? 'upp' : '', stagger ? `style="--t:${i * HAND_MS}ms"` : '')).join('')}</div></div>`;
}

// ---------------- storbilden ----------------
// En stjärna med taggar, som i serierna när något smäller.
const spikes = (n, r1, r2) => Array.from({ length: n * 2 }, (_, i) => { const a = (i * Math.PI) / n; const r = i % 2 ? r2 + (i % 3) * 2 : r1 - ((i * 7) % 5) * 1.6; return `${(100 + Math.sin(a) * r).toFixed(1)},${(70 - Math.cos(a) * r * 0.7).toFixed(1)}`; }).join(' ');
const BURST = spikes(15, 98, 72);
const burst = (html, cls = '', k = '') => `<div class="ru-small ${cls}" data-k="small:${k}"><svg viewBox="0 0 200 140" preserveAspectRatio="none" aria-hidden="true"><polygon points="${BURST}" transform="translate(3 4)" fill="#111"/><polygon points="${BURST}" class="fyll" stroke="#111" stroke-width="3" stroke-linejoin="round"/></svg><div>${html}</div></div>`;

export function stage(s, now) {
  const g = s.rummet;
  const mid = { intro, card, guess, try: trying, countdown, count, who, result, end }[g.step](s, g, now);
  const head = g.step === 'intro' ? '' : g.step === 'end' ? '<span>Slut</span>' : `<span>Fråga ${g.round + 1} av ${g.rounds}</span>${g.last ? '<em>Dubbla poäng!</em>' : ''}`;
  const left = ['countdown', 'count', 'who', 'result'].includes(g.step) ? bubble(g, 'liten') : caption(g) ? `<p class="ru-berattar" data-k="b:${g.round}:${g.step}">${esc(caption(g))}</p>` : '';
  return `<div class="ru s-${g.step} k-${g.kind ?? 'fri'}${dark(g) ? ' morker' : ''}${unveil(g) ? ' avslojar' : ''} n${s.teams.length}${anyLong(s) ? ' langa' : ''}"${unveil(g) ? ` style="--vanta:${unveil(g)}ms"` : ''}>
    <div class="ru-bakgrund" data-k="bg:${g.kind ?? g.step}" data-clip aria-hidden="true"><i class="ru-stralar"></i><i class="ru-prickar"></i></div>
    <div class="ru-topp" data-k="topp" data-solo>${left}${head}</div>
    <div class="ru-mitt" data-k="mitt:${g.step}:${g.round}" data-solo>${mid.main}</div>
    ${mid.room ?? ''}${mid.teams === false ? '' : strip(s, g)}</div>`;
}

// Ett av två namn när båda inte ryms: Farmor i Farmor Inger, men Viggo i Kusin Viggo.
const short = (name) => { const [a, b] = name.split(' '); return b && /^(kusin|moster|faster|morbror|farbror|tant|onkel|lilla|stora)$/i.test(a) ? b : a; };
// Den som gissade närmast av alla i rummet, på kanten av sitt lags ruta.
function closest(s, g, team) {
  const all = g.step === 'result' ? g.near?.by ?? [] : [];
  const list = all.map((id) => guest(s, id)).filter((p) => p?.team === team);
  if (!list.length || all.length > 2) return '';
  // Så mycket text som ryms bredvid lagets poängmärke: namnet och vad det gäller, bara namnet, ett av två namn eller
  // bara ansiktet. Står rutorna i flera rader sitter ansiktet inne i rutan.
  const n = s.teams.length;
  const inside = upright() && n > 3;
  const space = wide() / n - 13 - list.length * 5.6 - (g.points[team] && n < 4 ? 15 : 2);
  const who = names(s, list.map((p) => p.id));
  const text = inside ? '' : [`${who}${g.near.off ? ' var närmast' : ' prickade'}`, who, ...(list.length > 1 ? [] : [short(who)])].find((x) => x.length * 2.5 <= space);
  return `<em class="ru-nara${inside ? ' inne' : ''}" data-k="nara:${g.round}" data-over="utanfor">${inside ? '' : '🎯 '}${list.map((p) => face(p)).join('')}${text ? `<u>${esc(text)}</u>` : ''}</em>`;
}
// Lagens rutor längst ner: namnet, poängen och om laget har låst.
const strip = (s, g) => `<div class="ru-lagen" data-k="lagen" data-solo>${s.teams.map((t) => {
  const x = g.guesses?.[t.id];
  const got = g.step === 'result' && g.points[t.id];
  const text = g.step === 'guess' ? (x?.locked ? (counted(g) ? 'Låst!' : 'Har svarat') : mute(t) ? 'ingen mobil' : done(g, t.id) ? `${done(g, t.id)} av ${g.phones[t.id][1]} klara` : 'funderar …') : g.step === 'count' || (g.step === 'result' && upright() && counted(g) && s.teams.length > 3 && !g.points[t.id]) ? (x ? `gissade ${x.value}` : 'gissade inte') : `${total(g, t.id)} ${got && s.teams.length > 4 ? 'p' : 'poäng'}`;
  const plus = got ? `<i data-k="plus:${g.round}:${g.points[t.id]}">+${g.points[t.id]}</i>` : '';
  return `<div class="ru-ruta${g.step === 'guess' && x?.locked ? ' last' : ''}" data-k="ruta:${esc(t.id)}" style="--c:${esc(t.color)}"><b>${esc(t.name)}</b><span>${text}</span>${plus}${closest(s, g, t.id)}</div>`;
}).join('')}</div>`;

const intro = (s, g) => ({
  teams: false,
  main: `<h1 class="ru-titel">Rummet svarar</h1><p class="ru-fraga">Hur många är ni i rummet?</p>
    <div class="ru-antal"><button data-stage="less" aria-label="En mindre">−</button><strong data-k="n:${g.people}">${g.people}</strong><button data-stage="more" aria-label="En till">+</button><button class="ru-knapp" data-stage="go">Nu kör vi!</button></div>
    <p class="ru-tips">Räkna alla, också de som bara tittar på. Den yngsta som kan räkna sitter här vid plattan.</p>`,
  room: room(s, g),
});

const card = (s, g) => ({
  main: `${burst(`<i>${KINDS[g.kind].icon}</i><b>${KINDS[g.kind].name}</b>`, 'stor', `kort:${g.round}`)}<p class="ru-hur">${esc(KINDS[g.kind].how)}</p>`,
});

const bubble = (g, cls = '') => `<p class="ru-bubbla ${cls}"><i>${g.question.icon}</i><span>${esc(g.question.text)}</span></p>`;
const swappable = (s, g) => g.swaps && !s.teams.some((t) => done(g, t.id));
const guess = (s, g, now) => {
  const l = late(s, g);
  const what = l ? `<p class="kvar" data-k="kvar:${esc(l.text)}">${l.ids.map((id) => face(guest(s, id))).join('')}<span>Bara ${esc(l.text)} kvar!</span></p>`
    : `<p>${g.kind === 'point' ? 'Vilket lag får flest fingrar?<br>Svara i mobilen.' : `Hur många av ${g.people}?<br>Svara i mobilen.`}</p>`;
  return {
    main: `${bubble(g)}<div class="ru-gissa">${ring(g.endsAt, GUESS_MS, now)}${what}${swappable(s, g) ? '<button class="ru-lank" data-stage="swap">Byt fråga</button>' : ''}</div>`,
    room: room(s, g, { cls: 'funderar' }),
  };
};

const trying = (s, g, now) => ({
  main: `<h2 class="ru-rop">Alla provar nu!</h2>${bubble(g, 'liten')}${ring(g.endsAt, TRY_MS, now, 'jatte')}`,
  room: room(s, g, { cls: 'provar' }),
});

const countdown = (s, g, now) => ({
  main: `<p class="ru-paminn">${g.kind === 'secret' ? 'Blunda, och räck upp handen om det stämmer på dig.' : g.kind === 'point' ? 'Peka på den du tänker på!' : g.kind === 'try' ? 'Klarade du det? Upp med handen!' : 'Stämmer det på dig? Upp med handen!'}</p>
    <div class="ru-tre" data-fix="tre:${g.at}" data-clip>${['3', '2', '1', KINDS[g.kind].shout].map((t, k) => `<b class="${k === 3 ? 'sist' : ''}" style="animation-delay:${((g.at + k * 900 - now) / 1000).toFixed(2)}s">${t}</b>`).join('')}</div>`,
  room: room(s, g, { cls: g.kind === 'secret' ? 'blundar' : '' }),
});

const count = (s, g) => ({
  teams: !dark(g) && s.teams.length > 3, // med många lag står gissningarna i lagens rutor, och flaggorna visar bara talet
  main: dark(g) ? `<p class="ru-viska">Räknaren: tryck en gång för varje hand.<br>Smyg, så att ingen hör!</p>
      <div class="ru-rakna"><button class="ru-hand" data-stage="hand"><i>🙋</i><b>+1</b></button><strong data-k="c:${g.count}">${g.count}</strong><button class="ru-lank" data-stage="unhand">Ta bort en</button></div><button class="ru-knapp" data-stage="go">Klart!</button>`
    : `<div class="ru-rakna">${burst(`<strong data-k="c:${g.count}">${g.count}</strong>`, 'tal', 'tal')}<button class="ru-hand" data-stage="hand"><i>🙋</i><b>Tryck en gång<br>för varje hand</b></button><div class="ru-sida"><button class="ru-knapp" data-stage="go">Klart!</button><button class="ru-lank" data-stage="unhand">Ta bort en</button></div></div>`,
  room: dark(g) ? '' : room(s, g, { up: g.count, flag: true }),
});

const who = (s, g) => ({
  main: `<h2 class="ru-rop">Fick du flest fingrar?</h2><p class="ru-tips">Kom fram och tryck på ditt lag!</p>
    <div class="ru-val n${s.teams.length}">${s.teams.map((t) => `<button data-stage="who:${esc(t.id)}" style="--c:${esc(t.color)}">${esc(t.name)}</button>`).join('')}<button class="lika" data-stage="who:utan">Jag har inget lag</button><button class="lika" data-stage="who:lika">Lika många</button></div>`,
  room: room(s, g, { cls: 'pekar' }),
  teams: false,
});

function result(s, g) {
  const next = `<div class="ru-rad2"><button class="ru-knapp" data-stage="go">${g.last ? 'Till slutet' : 'Nästa fråga'}</button><button class="ru-lank" data-stage="redo">${counted(g) ? 'Räknade vi fel?' : 'Fel lag?'}</button></div>`;
  const tell = `<div class="ru-beratta"><em>${counted(g) && !g.last ? 'Berätta!' : g.last ? 'Där satt den!' : 'Den som blev utpekad:'}</em><p>${esc(g.who === 'lika' || (!counted(g) && !g.who) ? 'Rummet är inte överens. Vad säger ni om det?' : g.tell)}</p></div>`;
  if (!counted(g)) {
    const w = g.who && g.who !== 'lika';
    return { main: `<div class="ru-svar">${burst(g.who === 'utan' ? '<small>Någon</small><b>utan lag</b>' : w ? `<small>Någon i</small><b style="--c:${col(s, g.who)}">Lag ${lag(s, g.who)}</b>` : `<b>${g.who === 'lika' ? 'Lika!' : 'Ingen!'}</b>`, 'lagnamn', `r:${g.round}:${g.who}`)}<div>${tell}${next}</div></div>`, room: room(s, g, { cls: 'pekar' }) };
  }
  return {
    main: `${unveil(g) ? '<h2 class="ru-rop ru-oppna" data-over aria-hidden="true">Öppna ögonen!</h2>' : ''}<div class="ru-svar">${burst(`<strong>${g.count}</strong><small>av ${g.people}</small>`, 'tal', `r:${g.round}:${g.count}`)}<div>${tell}${next}</div></div>`,
    room: room(s, g, { up: g.count, flag: true, stagger: g.kind === 'secret', cls: g.kind === 'secret' ? 'svarat vack' : 'svarat' }),
  };
}

const factText = (s, f) => (f.kind === 'point' ? (f.who === 'utan' ? `Den som ${f.fact} är inte med i något lag.` : f.who && f.who !== 'lika' ? `Lag ${teamOf(s, f.who)?.name ?? ''} har den som ${f.fact}.` : null) : f.count === 0 ? `Ingen ${f.fact}.` : f.count === f.people ? `Alla ${f.count} ${f.fact}.` : `${f.count} av ${f.people} ${f.fact}.`);
// De mest oväntade svaren, så många som ryms: room är ungefär hur många bokstäver det finns plats för.
const facts = (s, g, n, room = Infinity) => {
  let left = room;
  const fits = (t) => { if (t.length > left) return false; left -= t.length + 12; return true; };
  return g.facts.map((f) => [f.icon, factText(s, f)]).filter(([, t]) => t && fits(t)).slice(0, n);
};
// Den som gissade närmast flest gånger. Är det två delar de på en rad bland det kvällen har visat.
const times = (n) => ['', '', 'två', 'tre', 'fyra', 'fem', 'sex', 'sju'][n] ?? n;
const star = (s, g) => (g.sharp?.by.length === 1 ? medal(s, g.sharp.by[0], 'Känner rummet bäst', `gissade närmast ${times(g.sharp.n)} gånger`) : '');
const shared = (s, g) => (g.sharp?.by.length === 2 ? `<p><i>🔮</i><span>${esc(names(s, g.sharp.by))} gissade närmast flest gånger.</span></p>` : '');
const winner = (s, g) => { const top = g.standings.filter((r) => r.place === 1); return top.length > 1 ? 'Delad seger!' : `Lag ${lag(s, top[0].team)} vinner!`; };
// Fler än tre lag får inte plats på en pall bredvid det kvällen har visat. Då blir det en lista.
const lista = (s, g) => `<ol class="ru-lista">${g.standings.map((r, i) => `<li data-k="plats:${esc(r.team)}" class="p${Math.min(r.place, 4)}" style="--c:${col(s, r.team)};--d:${((g.standings.length - 1 - i) * 0.9 + 0.3).toFixed(1)}s"><b>${r.place === 1 ? '👑 ' : ''}${lag(s, r.team)}</b><span>${r.score}</span><small>${esc(g.awards[r.team])}</small></li>`).join('')}</ol>`;
// Det kvällen har visat om rummet. Har någon fått medaljen får färre rader plats.
function known(s, g) {
  // Medaljen tar plats, och på den smalaste plattan ger långa lagnamn två rader både i rubriken och på pallen.
  const space = (upright() && s.teams.length > 3 ? 120 : 180) - (g.sharp ? 70 : 0) - (wide() < 95 && s.teams.length < 4 && anyLong(s) ? 60 : 0);
  const rows = facts(s, g, 4, space).map(([i, t]) => `<p><i>${i}</i><span>${esc(t)}</span></p>`).join('');
  return rows || shared(s, g) ? `<div class="ru-fakta"><h2>Nu vet vi</h2>${shared(s, g)}${rows}</div>` : '';
}
const end = (s, g) => ({
  teams: false,
  main: `${konfetti('slut', s.teams.map((t) => t.color).concat('#FFD60A', '#fff'), 60)}<h1 class="ru-titel">${winner(s, g)}</h1>
    <div class="ru-slut">${s.teams.length > 3 ? lista(s, g) : pall(s, g.standings.map((r) => ({ ...r, line: g.awards[r.team] })))}<div class="ru-kvall">${star(s, g)}${known(s, g)}</div></div>`,
});

export function speech(g, s) { return line(g, s.teams); }

// ---------------- ljuden ----------------
const once = onceAt();
let cur = null;
let skew = 0;
let timer = null;
function pulse() {
  const g = cur;
  if (!g?.endsAt || !['guess', 'try'].includes(g.step)) return;
  const sec = Math.ceil((g.endsAt - Date.now() - skew) / 1000);
  if (sec >= 1 && sec <= (g.step === 'try' ? 12 : 5)) once(`tick:${g.round}:${g.step}:${g.endsAt}:${sec}`, null, 0, () => L.tick(0, sec === 1));
}
export function onStage(s, now = Date.now()) {
  const g = s.rummet;
  if (!g || typeof window === 'undefined') return;
  cur = s.paus ? null : g;
  skew = now - Date.now();
  timer ??= setInterval(pulse, 100);
  const k = `${g.round}`;
  if (g.step === 'intro') once(`folk:${g.people}`, null, now, (t) => L.pop(t(), g.people));
  if (g.step === 'card') once(`kort:${k}`, g.at, now, (t) => { L.pow(t()); if (g.kind === 'secret') L.gong(t(300)); else L.boing(t(260)); });
  if (g.step === 'guess') for (const t of s.teams) if (done(g, t.id)) once(`last:${k}:${t.id}:${done(g, t.id)}`, null, now, (at) => L.clack(at()));
  if (g.step === 'countdown') once(`tre:${k}`, g.at, now, (t) => { for (let i = 0; i < 3; i++) L.beep(t(i * 900)); if (g.kind === 'secret') L.gong(t(2700)); else L.pow(t(2700)); });
  // Medan alla blundar är plattan tyst. Annars går det att höra hur många händer som räknas.
  if (g.step === 'count' && !dark(g) && g.count) once(`hand:${k}:${g.count}`, null, now, (t) => L.pop(t(), g.count));
  if (g.step === 'who') once(`vem:${k}`, g.at, now, (t) => L.drumroll(t(100), 1.4));
  if (g.step === 'result') once(`svar:${k}:${g.at}`, g.at, now, (t) => {
    const wait = unveil(g);
    if (g.kind === 'secret') { L.wake(t()); for (let i = 0; i < g.count; i++) L.pop(t(700 + i * HAND_MS), i + 1); }
    L.pow(t(wait));
    const best = Math.max(0, ...Object.values(g.points)) / g.stake;
    if (best >= 3) { L.fanfare(t(wait + 300)); L.applause(t(wait + 700), 2.4); } else if (best) L.applause(t(wait + 400), 1.6); else L.gasp(t(wait + 300), true);
  }, 4000);
  if (g.step === 'end') once('slut', g.at, now, (t) => { L.fanfare(t(200)); L.applause(t(700), 5); });
}

// ---------------- mobilen ----------------
const pboard = (s, g) => `<div class="rp-tavla">${[...s.teams].sort((a, b) => total(g, b.id) - total(g, a.id)).map((t) => `<p data-k="rad:${esc(t.id)}" style="--c:${esc(t.color)}"><b>${esc(t.name)}</b><span>${total(g, t.id)}</span></p>`).join('')}</div>`;
const ask = (g, cls = '') => `<p class="rp-bubbla ${cls}"><i>${g.question.icon}</i><span>${esc(g.question.text)}</span></p>`;
// Laget kan höra frågan i stället för att läsa den.
const listen = (g) => (canSpeak() ? `<button class="rp-las" data-las="${esc(g.question.text)}">🔊 Läs upp</button>` : '');

export function player(s, now) {
  const g = s.rummet;
  const mine = s.me.role === 'team' ? s.me.team : null;
  const mid = { intro: pintro, card: pcard, guess: pguess, try: ptry, countdown: (a, b, c) => `${ask(b, 'liten')}${countdown(a, b, c).main}`, count: pcount, who: pwho, result: presult, end: pend }[g.step](s, g, now, mine);
  const last = g.waits?.some((x) => x.mine);
  const sub = last ? (g.waits.length > 2 ? 'Bara ert lag kvar!' : g.waits.length > 1 ? 'Bara två kvar!' : g.phones?.[mine] ? 'Bara du kvar!' : 'Bara ni kvar!') : g.step === 'intro' ? 'Snart börjar det' : g.step === 'end' ? 'Slut' : g.last ? 'Dubbla poäng!' : `Fråga ${g.round + 1} av ${g.rounds}`;
  return `<div class="rp s-${g.step} k-${g.kind ?? 'fri'}${dark(g) ? ' morker' : ''}${unveil(g) ? ' avslojar' : ''}" style="--c:${mine ? col(s, mine) : '#111'}${unveil(g) ? `;--vanta:${unveil(g)}ms` : ''}">
    <header class="rp-topp" data-k="topp"><b>${mine ? `Lag ${lag(s, mine)}` : 'Publik'}</b><span${last ? ' class="kvar"' : ''}>${sub}</span></header>
    <section class="rp-mitt" data-k="m:${g.step}:${g.round}">${mid}</section>${g.step === 'end' || dark(g) ? '' : pboard(s, g)}</div>`;
}

const pintro = (s, g) => `<h1 class="rp-titel">Rummet svarar</h1><p class="rp-text">Frågorna handlar om er som är här. Alla i rummet svarar på samma gång, med kroppen. Ni gissar hur det blir.</p><p class="rp-text"><b>${g.people}</b> är med i rummet. Ändra det på surfplattan.</p>`;
const pcard = (s, g) => `${burst(`<i>${KINDS[g.kind].icon}</i><b>${KINDS[g.kind].name}</b>`, 'stor', `kort:${g.round}`)}<p class="rp-text">${esc(KINDS[g.kind].how)}</p>`;

// Gissningen: dra fingret över figurerna. Var och en gissar i sin mobil, och de andra i laget syns på figurerna.
// Talet som dras men inte är skickat än finns i draft.
let draft = null;
const marks = (g) => g.marks ?? [];
const mineNow = (g) => (draft && draft.key === `${g.round}:${g.question.id}` ? draft.value : marks(g).find((m) => m.mine)?.value ?? null);
// Vad var och en i laget har gissat, från minst till störst.
const gave = (s, g) => `<div class="rp-gissat">${[...marks(g)].sort((a, b) => a.value - b.value).map((m, i) => `<p class="${m.locked ? '' : 'drar'}${m.mine ? ' jag' : ''}" data-k="g:${esc(m.by.join('+')) || i}">${voters(s, [m], 'rp-vem', 2)}<b>${m.value}</b></p>`).join('')}</div>`;
function pguess(s, g, now, mine) {
  const x = g.guesses[mine];
  const clock = ring(g.endsAt, GUESS_MS, now);
  if (!mine) return `${ask(g)}<div class="rp-rad">${clock}<p class="rp-text">Lagen gissar. Snart ska du också svara.</p></div>`;
  const many = Boolean(g.phones?.[mine]);
  const own = marks(g).find((m) => m.mine);
  const others = (v) => voters(s, marks(g).filter((m) => m.value === v && (!m.mine || g.kind === 'point')), 'rp-har', 4);
  const wait = s.teams.filter((t) => t.id !== mine && !g.guesses[t.id]?.locked && !mute(t)).map((t) => t.name);
  const waits = late(s, g) ? `Väntar på ${esc(late(s, g).text)}.` : wait.length ? `Väntar på ${wait.length > 2 ? `${wait.length} lag` : esc(and(wait))}.` : '';
  // I Peka står valen kvar, så att var och en kan ändra sig tills alla har svarat.
  if (g.kind === 'point') return `${ask(g)}<div class="rp-rad">${clock}<p class="rp-text">${own ? `${many ? `Laget säger ${lag(s, x.value)}. ` : ''}${waits || 'Alla har svarat.'}` : 'Vilket lag får flest fingrar?'}</p>${own ? '' : listen(g)}</div><div class="rp-lagen n${s.teams.length}${own ? ' valt' : ''}">${s.teams.map((t) => `<button data-do="guess" data-lag="${esc(t.id)}" class="${own && x.value === t.id ? 'vald' : ''}" style="--c:${esc(t.color)}">Lag ${esc(t.name)}${many ? others(t.id) : ''}</button>`).join('')}</div>`;
  if (own?.locked && !many) return `${ask(g, 'liten')}<p class="rp-stort">${x.value}</p><p class="rp-text">Så gissade ni. ${waits}</p>`;
  if (own?.locked) return `${ask(g, 'liten')}${gave(s, g)}<p class="rp-lagtal"><span>Laget gissar</span><strong data-k="v:${x.value}">${x.value}</strong></p><p class="rp-text">Talet i mitten gäller. ${waits}</p>${x.locked ? '' : `<button class="rp-andra" data-do="guess" data-value="${own.value}">Ändra min gissning</button>`}`;
  const v = mineNow(g);
  return `${ask(g)}<div class="rp-rad">${clock}<p class="rp-antal"><strong>${v ?? '?'}</strong><span>av ${g.people}</span></p>${listen(g)}</div>
    <div class="rp-folk" data-dra style="--k:${g.people <= 12 ? 6 : g.people <= 24 ? 8 : 10}">${Array.from({ length: g.people }, (_, i) => `<span data-i="${i + 1}" class="${v != null && i < v ? 'pa' : ''}">${person(i, v != null && i < v ? 'upp' : '')}${others(i + 1)}</span>`).join('')}</div>
    <div class="rp-steg"><button data-do="guess" data-value="0" class="${v === 0 ? 'vald' : ''}">Ingen${others(0)}</button><button data-do="guess" data-value="${Math.max(0, (v ?? 1) - 1)}" data-snabb aria-label="En mindre">−</button><button data-do="guess" data-value="${Math.min(g.people, (v ?? 0) + 1)}" data-snabb aria-label="En till">+</button></div>
    <button class="rp-las-fast" data-do="lock"${v == null ? ' disabled' : ''}>${v == null ? 'Dra fingret över figurerna' : `Lås ${v}!`}</button>`;
}
const ptry = (s, g, now) => `<h2 class="rp-rop">Prova nu!</h2>${ask(g)}${ring(g.endsAt, TRY_MS, now)}`;
const pcount = (s, g) => (dark(g) ? `${ask(g, 'liten')}<p class="rp-blunda">😌</p><h2 class="rp-rop">Blunda!</h2><p class="rp-text">Räck upp handen om det stämmer på dig. Fuska inte.</p>`
  : `${ask(g, 'liten')}<h2 class="rp-rop">Upp med handen!</h2>${burst(`<strong data-k="c:${g.count}">${g.count}</strong>`, 'tal', 'tal')}<p class="rp-text">Håll upp handen tills du är räknad.</p>`);
const pwho = (s, g) => `${ask(g, 'liten')}<h2 class="rp-rop">Peka!</h2><p class="rp-text">Håll kvar fingret. Den som fick flest går fram till surfplattan.</p>`;
function presult(s, g, now, mine) {
  const got = mine ? g.points[mine] : 0;
  const mineWas = mine && g.guesses[mine] ? (counted(g) ? `Ni gissade ${g.guesses[mine].value}.` : `Ni gissade på Lag ${lag(s, g.guesses[mine].value)}.`) : '';
  const near = !g.near ? '' : g.near.mine ? `<p class="rp-nara" data-k="nara">${g.near.off ? 'Du var närmast i rummet!' : 'Du prickade rätt!'}</p>` : '';
  const who = g.near && !g.near.mine && g.near.by.length && g.near.by.length < 4 ? `<br>${esc(names(s, g.near.by))} ${g.near.off ? 'var närmast i rummet.' : 'prickade rätt.'}` : '';
  const answer = counted(g) ? `<strong>${g.count}</strong><small>av ${g.people}</small>` : `<b>${g.who === 'lika' ? 'Lika!' : g.who === 'utan' ? 'Utan lag' : g.who ? `Lag ${lag(s, g.who)}` : 'Ingen!'}</b>`;
  return `${ask(g, 'liten')}${unveil(g) ? '<h2 class="rp-rop rp-oppna" data-over aria-hidden="true">Öppna ögonen!</h2>' : ''}${burst(answer, counted(g) ? 'tal' : 'lagnamn', `r:${g.round}:${g.count ?? g.who}`)}
    ${got ? `<p class="rp-fick" data-k="fick">+${got}</p>` : ''}<p class="rp-text">${mineWas} ${got ? '' : Object.entries(g.points).map(([id, p]) => `${chip(s, id)} +${p}`).join(' ') || 'Ingen fick poäng.'}${who}</p>${counted(g) && marks(g).length > 1 ? gave(s, g) : ''}${near}<p class="rp-beratta">${esc(g.tell)}</p>`;
}
const pend = (s, g, now, mine) => {
  const row = g.standings.find((r) => r.team === mine);
  return `${row?.place === 1 ? konfetti('slut', [col(s, mine), '#FFD60A', '#fff'], 36) : ''}<h1 class="rp-titel">${winner(s, g)}</h1>${row ? `<p class="rp-text"><b>${esc(g.awards[mine])}</b></p><p class="rp-fick">${row.score} poäng</p>` : ''}
    ${star(s, g)}<div class="rp-fakta"><h2>Nu vet vi</h2>${shared(s, g)}${facts(s, g, 6).map(([i, t]) => `<p><i>${i}</i><span>${esc(t)}</span></p>`).join('')}</div>${pboard(s, g)}`;
};

// Fingret över figurerna: talet följer med medan man drar och skickas när fingret lyfts.
const bound = new WeakSet();
const felt = onceAt();
export function after(app, s, link) {
  const g = s.rummet;
  latest = s;
  if (!bound.has(app)) {
    bound.add(app);
    grip(app, '[data-dra]');
    let dragging = false;
    const at = (e) => {
      const box = app.querySelector('[data-dra]');
      const g0 = latest?.rummet;
      if (!box || g0?.step !== 'guess') return;
      const cell = document.elementFromPoint(e.clientX, e.clientY)?.closest?.('[data-dra] [data-i]');
      if (!cell) return;
      const value = Number(cell.dataset.i);
      if (draft?.value === value && draft.key === `${g0.round}:${g0.question.id}`) return;
      draft = { key: `${g0.round}:${g0.question.id}`, value };
      show(app, value);
      buzz(8);
    };
    app.addEventListener('pointerdown', (e) => { if (e.target.closest?.('[data-dra]')) { dragging = true; at(e); } });
    app.addEventListener('pointermove', (e) => { if (dragging) at(e); });
    const stop = () => { if (dragging && draft) link.send({ t: 'guess', value: draft.value }); dragging = false; };
    window.addEventListener('pointerup', stop);
    window.addEventListener('pointercancel', stop);
    app.addEventListener('click', (e) => {
      const b = e.target.closest?.('[data-las]');
      if (b) aloud(b.dataset.las);
      if (e.target.closest?.('[data-do=guess]')) draft = null;
    }, true);
  }
  if (g?.step !== 'guess') draft = null;
  const mine = s.me?.role === 'team' ? s.me.team : null;
  if (!g || s.phase !== 'game') return;
  const now = link.now();
  if (g.step === 'guess' && g.waits?.some((x) => x.mine)) felt(`sist:${g.round}`, null, now, () => buzz([120, 80, 120]));
  if (g.step === 'countdown') felt(`n:${g.round}`, g.at, now, () => buzz([60, 840, 60, 840, 60, 840, 400]));
  if (unveil(g)) felt(`oppna:${g.round}:${g.at}`, g.at, now, () => buzz([250, 100, 250])); // den som blundar känner när det är dags
  if (g.step === 'result' && mine && g.points[mine]) felt(`r:${g.round}:${g.at}`, g.at, now, () => setTimeout(() => buzz([80, 60, 80, 60, 200]), unveil(g)));
}
let latest = null;
function show(app, v) {
  app.querySelectorAll('[data-dra] [data-i]').forEach((c) => { const on = Number(c.dataset.i) <= v; c.classList.toggle('pa', on); c.firstElementChild.classList.toggle('upp', on); });
  const n = app.querySelector('.rp-antal strong');
  if (n) n.textContent = v;
  const b = app.querySelector('.rp-las-fast');
  if (b) { b.disabled = false; b.textContent = `Lås ${v}!`; }
}

// ---------------- värden ----------------
export function admin(s, now, armed) {
  const g = s.rummet;
  const NEXT = { intro: 'Börja', card: 'Till frågan', guess: 'Gissa klart nu', try: 'Räkna händerna', countdown: 'Vidare', count: 'Klart, visa svaret', who: 'Ingen utpekad', result: g.last ? 'Till slutet' : 'Nästa fråga' };
  const head = g.step === 'intro' ? 'Hur många är ni i rummet?' : g.step === 'end' ? 'Slut' : `Fråga ${g.round + 1} av ${g.rounds}: ${KINDS[g.kind].name}`;
  const step = (v, act, minus, plus) => `<div class="step"><button class="btn" ${act(minus)}>−</button><span>${v}</span><button class="btn" ${act(plus)}>+</button></div>`;
  const tools = g.step === 'intro' ? step(g.people, (v) => `data-do="people" data-value="${v}"`, g.people - 1, g.people + 1)
    : g.step === 'count' ? step(g.count, (d) => `data-do="count" data-d="${d}"`, -1, 1)
      : g.step === 'who' ? `<div class="gtwo">${s.teams.map((t) => `<button class="btn" data-do="who" data-id="${esc(t.id)}">Lag ${esc(t.name)}</button>`).join('')}<button class="btn ghost" data-do="who" data-id="utan">Någon utan lag</button><button class="btn ghost" data-do="who" data-id="lika">Lika många</button></div>`
        : g.step === 'result' ? `<button class="btn ghost" data-do="redo">${counted(g) ? 'Räkna om' : 'Fel lag'}</button>`
          : g.step === 'guess' && swappable(s, g) ? '<button class="btn ghost" data-do="swap">Passar inte. Byt fråga</button>' : '';
  // Lag utan mobil: värden gissar åt dem.
  const silent = g.step === 'guess' ? s.teams.filter((t) => mute(t) && !g.guesses[t.id]?.locked) : [];
  const help = silent.map((t) => {
    const v = g.guesses[t.id]?.value;
    const body = g.kind === 'point' ? `<div class="gtwo">${s.teams.map((o) => `<button class="btn" data-do="guess" data-team="${esc(t.id)}" data-lag="${esc(o.id)}">Lag ${esc(o.name)}</button>`).join('')}</div>`
      : `${step(v ?? '?', (x) => `data-do="guess" data-team="${esc(t.id)}" data-value="${x}"`, Math.max(0, (v ?? Math.round(g.people / 2)) - 1), Math.min(g.people, (v ?? Math.round(g.people / 2)) + 1))}${v == null ? '' : `<button class="btn" data-do="lock" data-team="${esc(t.id)}">Lås ${v}</button>`}`;
    return `<p class="lbl">Lag ${esc(t.name)}</p>${body}`;
  }).join('');
  return `<section class="card"><h2>${head}</h2>${g.question ? `<p class="txt">${g.question.icon} ${esc(g.question.text)}</p>` : ''}${g.step === 'result' ? `<p>Svar: <b>${counted(g) ? `${g.count} av ${g.people}` : g.who === 'lika' ? 'lika många' : g.who === 'utan' ? 'någon utan lag' : g.who ? `Lag ${lag(s, g.who)}` : 'ingen'}</b></p>` : ''}
      ${NEXT[g.step] ? `<button class="btn big2" data-do="next">${NEXT[g.step]}</button>` : ''}${tools}</section>
    ${help ? `<section class="card"><h2>Lag utan mobil</h2>${help}</section>` : ''}
    <section class="card"><h2>Ställningen</h2>${s.teams.map((t) => `<p><b>Lag ${esc(t.name)}</b> ${total(g, t.id)} poäng</p>`).join('')}</section>${endButton(armed)}`;
}
