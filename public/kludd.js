// Vyerna för Kludd: ett kollegieblock på surfplattan, med staffli och tavelvägg, och en rityta i mobilen.
// Varje funktion tar hela läget och ger tillbaka HTML. Bilderna är i kludd-bilder.js och texterna i kludd-repliker.js.
import { esc } from './common.js';
import { buzz, grip, konfetti, onceAt, paint, pall, ring } from './kit.js';
import { anyLong, col, endButton, mute, wide } from './vy.js';
import { face, faceUrl, inTeam, medal, names, person, tint, voters } from './ansikten.js';
import { ASK, artist, artistFace, blotIcon, critic, describe, nameOf, piece, picture } from './kludd-bilder.js';
import { EXAMPLE } from './kludd-exempel.js';
import { answered, blotById, caption, line, plaque, quip, TEASE, teaseText } from './kludd-repliker.js';
import * as L from './ljud.js';

export const css = true; // stilmallen ligger i kludd.css
const LOOK_MS = 5_000;
const DRAW_MS = 35_000;
const OPEN_MS = 30_000;
const BLOT_MS = 15_000;
const guessMs = (round) => 54_000 + round * 12_000;
const SIZE = 1000;
const REPLAY_MS = 2_600; // så lång tid tar det att se en teckning ritas om
const INKS = ['#221E2B', '#E5342B', '#2F86D6', '#F7A800', '#2F9A4B', '#8B5A34'];
const INK_NAMES = ['svart', 'röd', 'blå', 'gul', 'grön', 'brun'];

const teamOf = (s, id) => s.teams.find((t) => t.id === id);
const lag = (s, id) => esc(teamOf(s, id)?.name ?? '');
const nr = (s, id) => Math.max(0, s.teams.findIndex((t) => t.id === id));
const upright = () => typeof innerWidth !== 'undefined' && innerHeight > innerWidth;
const TAL = ['Noll', 'En', 'Två', 'Tre', 'Fyra', 'Fem'];

export function action(d) {
  const team = d.team ? { team: d.team } : {};
  switch (d.do) {
    case 'open': return { t: 'open', ...team, ...(d.person ? { person: d.person } : {}) };
    case 'done': return { t: 'done' };
    case 'blot': return { t: 'blot', id: d.id, ...team };
    case 'answer': return { t: 'answer', paper: d.paper, cat: d.cat, id: d.id, ...team };
    case 'heart': return { t: 'heart', i: Number(d.i) };
    case 'drawers': return { t: 'drawers', value: Number(d.value) };
    case 'next': case 'endGame': return { t: d.do };
    default: return null;
  }
}
export function stageKey(k) {
  if (k === 'go') return { t: 'lok' };
  return k && /^drawers:\d$/.test(k) ? { t: 'lok', id: k } : null;
}
export const locked = (s) => ['draw', 'blot', 'guess'].includes(s.kludd?.step) && Boolean(s.me?.role);
export const lobby = () => '<p class="muted">Varje lag behöver minst en mobil att rita på. Har båda lagen två mobiler är två bilder i gång samtidigt. Den som inte ritar smygtittar på motståndarna i sin mobil. Hur många som ritar varje bild ställs in på surfplattan.</p>';

// ---------------- teckningarna ----------------
// Ett drag blir en mjuk linje genom punkternas mitt.
function curve(p) {
  if (p.length < 6) return `M${p[0]} ${p[1]}L${p[2] ?? p[0] + 1} ${p[3] ?? p[1]}`;
  let d = `M${p[0]} ${p[1]}`;
  for (let i = 2; i < p.length - 2; i += 2) d += `Q${p[i]} ${p[i + 1]} ${Math.round((p[i] + p[i + 2]) / 2)} ${Math.round((p[i + 1] + p[i + 3]) / 2)}`;
  return `${d}L${p.at(-2)} ${p.at(-1)}`;
}
const longness = (p) => { let n = 20; for (let i = 2; i < p.length; i += 2) n += Math.hypot(p[i] - p[i - 2], p[i + 1] - p[i - 1]); return n; };
const nib = (blot) => (blot === 'thick' ? 74 : 15);
// Teckningen som bild. Med replay ritas den upp streck för streck, i samma ordning som den ritades. Med live ritas varje
// streck upp när det kommer.
export function drawing(sheet, { replay = false, live = false, wait = 250 } = {}) {
  const sum = sheet.strokes.reduce((n, x) => n + longness(x.p), 0) || 1;
  let at = wait;
  const ink = sheet.strokes.map(({ c, p }) => {
    const ms = (longness(p) / sum) * REPLAY_MS;
    const run = replay ? ` pathLength="1" style="animation-delay:${Math.round(at)}ms;animation-duration:${Math.max(40, Math.round(ms))}ms"` : live ? ' pathLength="1"' : '';
    at += ms;
    return `<path d="${curve(p)}" stroke="${INKS[c] ?? INKS[0]}"${run}/>`;
  }).join('');
  return `<svg class="kl-bild${replay ? ' ritas' : live ? ' lever' : ''}" viewBox="0 0 ${SIZE} ${SIZE}" fill="none" stroke-width="${nib(sheet.blot)}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ink}</svg>`;
}
const paper = (html, cls = '', k = '', extra = '') => `<div class="kl-ark ${cls}"${k ? ` data-k="${k}"` : ''}${extra}>${html}</div>`;
// Har laget två bilder i gång heter de Bild 1 och Bild 2, både på plattan och i mobilens flikar.
const siffra = (papers, p) => (papers.filter((x) => x.team === p.team).length > 1 ? `\u00A0${papers.filter((x) => x.team === p.team).indexOf(p) + 1}` : '');
// Tecknaren: någon i sällskapet med sitt eget ansikte, eller en påhittad konstnär om laget inte har sagt vilka de är.
const vem = (s, id) => (id ? person(s, id) : null);
const malare = (s, id, i, mode, color) => { const p = vem(s, id); return p ? artistFace({ url: faceUrl(p), tint: tint(p), photo: Boolean(p.pic) }, mode, color) : artist(i, mode, color); };
const lapp = (id) => (id ? `<span class="kl-lapp">${blotIcon(id)}<b>${esc(blotById(id)?.name ?? '')}</b></span>` : '');

// ---------------- storbilden ----------------
export function stage(s, now) {
  const g = s.kludd;
  const body = { intro, card, draw, blot, splat, guess, show, score, end }[g.step](s, g, now);
  const head = ['intro', 'end'].includes(g.step) ? '' : `<div class="kl-topp" data-k="topp" data-solo><span>Runda ${g.round + 1} av ${g.rounds}</span>${body.title ? `<h2 data-k="t:${g.step}:${g.link}:${g.show?.paper ?? ''}"${g.show && lag(s, g.show.team).length > 8 ? ' class="lang"' : ''}>${body.title}</h2>` : ''}${body.clock ?? ''}</div>`;
  return `<div class="kl s-${g.step} n${s.teams.length}${anyLong(s) ? ' langa' : ''}" style="--bred:${wide().toFixed(1)}">
    <div class="kl-block" data-k="block" aria-hidden="true"></div>${head}
    <div class="kl-mitt" data-k="mitt:${g.step}:${g.round}" data-solo>${body.main}</div>${body.foot ?? ''}</div>`;
}
const tavla = (s, g, plus = {}) => `<div class="kl-tavla" data-k="tavla">${s.teams.map((t) => `<div data-k="p:${esc(t.id)}" style="--c:${esc(t.color)}"><b>${esc(t.name)}</b><span>${g.scores[t.id] ?? 0}</span>${plus[t.id] ? `<i data-k="plus:${g.round}:${plus[t.id]}">+${plus[t.id]}</i>` : ''}</div>`).join('')}</div>`;

// Spelet förklaras av en kedja som redan har gått fel: bilden, och tre teckningar som ritas upp i tur och ordning.
const HOW = ['Titta i fem sekunder', 'Rita ur minnet', 'Skicka vidare', 'Vad är det här?'];
const steg = (cls = '') => `<ol class="kl-steg ${cls}" data-fix="steg">${HOW.map((text, i) => `<li style="--i:${i}">${paper(i ? drawing(EXAMPLE.sheets[i - 1], { replay: true, wait: i * 1700 - 500 }) : picture(EXAMPLE.picture))}<b>${text}</b>${i === 3 ? `<i>${EXAMPLE.saw}</i>` : ''}</li>`).join('')}</ol>`;
const intro = (s, g) => {
  const saknas = s.teams.filter((t) => !t.devices.some((d) => d.online));
  return {
    main: `<h1 class="kl-titel" aria-label="Kludd">${[...'Kludd'].map((c, i) => `<span style="--i:${i}">${c}</span>`).join('')}</h1>${steg()}
      <div class="kl-val"><p>Så många ritar varje bild:</p><div>${[2, 3, 4].map((n) => `<button data-stage="drawers:${n}" class="${g.links === n ? 'pa' : ''}">${n}</button>`).join('')}</div><button class="kl-knapp" data-stage="go">Nu kör vi!</button></div>
      <p class="kl-tips">${saknas.length ? `Lag ${esc(saknas.map((t) => t.name).join(' och lag '))} behöver en mobil. Varje lag ritar på sin.` : 'Ta inte fler än ni är i det minsta laget. En mobil per lag räcker.'}</p>`,
  };
};

const NOTES = { who: 'Vem?', ride: 'Åker på?', hat: 'På huvudet?', thing: 'I handen?', place: 'Var?' };
const card = (s, g) => ({
  main: `<h1 class="kl-rop">${TAL[g.cats.length]} saker att minnas</h1><div class="kl-lappar n${g.cats.length}">${g.cats.map((c, i) => `<b style="--i:${i}">${NOTES[c]}</b>`).join('')}</div><p class="kl-tips stor">${g.each > 1 ? 'Två i varje lag ritar först, på varsin mobil.' : 'Bestäm vem i laget som ritar först.'} Ni andra: titta bort!</p>`,
});

const STATE = { wait: 'Vem ritar?', look: 'Tittar!', draw: 'Ritar …', done: 'Klar!' };
// Med Bara prata är det den som tittade på bilden som står vid staffliet, och den ritar inte: den berättar.
const doing = (s, p) => {
  const x = vem(s, p.by);
  const does = p.state === 'look' ? 'tittar' : p.blot === 'voice' ? 'berättar' : 'ritar';
  return !['look', 'draw'].includes(p.state) ? STATE[p.state] : x ? `${esc(x.name)} ${does}` : p.state === 'draw' && p.blot === 'voice' ? 'Berättar' : STATE[p.state];
};
const TOTAL = { wait: OPEN_MS, look: LOOK_MS, draw: DRAW_MS };
const ORDINAL = ['Första', 'Andra', 'Tredje', 'Fjärde'];
function draw(s, g, now) {
  const n = g.papers.length;
  return {
    title: g.link === g.links - 1 && g.link ? 'Sista tecknaren' : `${ORDINAL[g.link]} tecknaren`,
    main: `<div class="kl-atelje n${n}${g.tease ? ' liten' : ''}">${g.papers.map((p, i) => `<div class="kl-plats m-${p.state}" data-k="plats:${p.id}" style="--c:${col(s, p.team)}">
      <div class="kl-vem" data-k="vem:${g.link}:${p.by ?? ''}">${malare(s, p.by, nr(s, p.team) + g.link * s.teams.length + g.round * 5 + (i % 2) * 3, p.state, col(s, p.team))}</div>
      ${p.state === 'draw' ? `<span class="kl-blyerts" data-fix="penna:${g.link}:${p.strokes}">${PENCIL}</span>` : ''}
      <div class="kl-staffli"><b>${lag(s, p.team)}${siffra(g.papers, p)}</b><span${(vem(s, p.by)?.name.length ?? 0) > 7 ? ' class="lang"' : ''}>${doing(s, p)}</span>${p.ends ? ring(p.ends, TOTAL[p.state], now) : '<i class="kl-bock">✓</i>'}${lapp(p.blot)}</div></div>`).join('')}</div>`,
    // Sitter någon utan egen mobil finns det inget att smygtitta i. Då ger konstkritikern dem något att göra så fort någon ritar.
    foot: g.tease && (!g.link || g.papers.some((p) => p.state !== 'wait'))
      ? `<div class="kl-bus" data-k="bus:${g.round}:${g.link}" data-solo>${critic()}<div><small>${TEASE}</small><p>${esc(teaseText(g.tease))}</p></div></div>`
      : `<p class="kl-tips fot" data-k="fot" data-solo>${g.link === 0 ? 'Väntar du på din tur? Smygtitta på de andra i din mobil. Men säg inget!' : `Ge mobilen till någon som inte har sett bilden.${g.tease ? '' : ' Ni andra smygtittar på motståndarna.'}`}</p>`,
  };
}
const PENCIL = '<svg viewBox="0 0 60 140" aria-hidden="true"><path d="M16 104L30 134L44 104V22H16Z" fill="#FFD83D" stroke="#221E2B" stroke-width="6" stroke-linejoin="round"/><path d="M16 104L30 134L44 104Z" fill="#FFE3C7" stroke="#221E2B" stroke-width="6" stroke-linejoin="round"/><path d="M25 124L30 134L35 124Z" fill="#221E2B"/><path d="M16 22V8Q30 0 44 8V22Z" fill="#FF7EB6" stroke="#221E2B" stroke-width="6" stroke-linejoin="round"/></svg>';

// Plumpen: en fläck med stänk. Den ritas en gång och färgas i lagets färg.
const FLACK = '<svg class="kl-flack" viewBox="0 0 400 300" preserveAspectRatio="none" aria-hidden="true"><path d="M70 60C96 14 150 40 184 26C230 6 262 26 296 34C352 40 372 84 356 122C392 146 392 206 346 214C338 262 286 268 252 254C222 290 166 286 146 256C100 276 46 262 48 212C8 196 8 142 44 126C24 98 42 66 70 60Z"/><ellipse cx="24" cy="72" rx="13" ry="12"/><ellipse cx="382" cy="244" rx="12" ry="11"/><ellipse cx="366" cy="42" rx="9" ry="8"/><ellipse cx="38" cy="266" rx="8" ry="8"/><ellipse cx="204" cy="294" rx="8" ry="5"/></svg>';
// Bläckhornet i lagets färg. Det vickar över de andras papper medan laget väljer, och tippar när valet är gjort.
const HORN = `<svg class="kl-horn" viewBox="0 0 240 208" stroke="#221E2B" stroke-width="7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M96 148L226 140L236 200L102 204Z" fill="#fff"/><path class="droppe" d="M160 108Q176 134 176 145A16 16 0 0 1 144 145Q144 134 160 108Z"/><g class="flaska"><path d="M62 46V24H98V46" fill="#fff"/><path class="lock" d="M54 26H106V9H54Z" fill="#8A8396"/><path class="glas" d="M38 62Q38 44 56 44H104Q122 44 122 62V124Q122 140 106 140H54Q38 140 38 124Z"/><circle cx="65" cy="88" r="13" fill="#fff"/><circle cx="97" cy="88" r="13" fill="#fff"/><g fill="#221E2B" stroke="none"><circle cx="70" cy="91" r="6"/><circle cx="102" cy="91" r="6"/></g><path d="M48 66L74 75M114 66L88 75M62 114Q84 132 106 110" fill="none"/></g></svg>`;
const blot = (s, g, now) => ({
  title: 'Dags för en plump!', clock: ring(g.endsAt, BLOT_MS, now),
  main: `<p class="kl-tips stor">Hur ska ${s.teams.length > 2 ? 'det andra laget' : 'motståndarna'} få rita nu? Välj i mobilen.</p>
    <div class="kl-ger">${Object.entries(g.blots).map(([id, b], i) => `<figure data-k="ger:${esc(id)}" data-bred class="${b.done ? 'klar' : ''}" style="--c:${col(s, id)};--i:${i}"><p data-bred><b>${lag(s, id)}</b><i>${b.done ? 'har valt!' : 'väljer …'}</i></p>${HORN}<b class="till" style="--c:${col(s, b.to)}">${lag(s, b.to)}</b></figure>`).join('')}</div>`,
});
const splat = (s, g) => ({
  main: `<div class="kl-plumpar n${s.teams.length}">${s.teams.filter((t) => g.splat[t.id]).map((t, i) => { const b = blotById(g.splat[t.id].blot); return `<div style="--c:${esc(t.color)};--i:${i}">${FLACK}<section>${blotIcon(b.id)}<em>Lag ${esc(t.name)}</em><b>${esc(b.name)}</b><span>${esc(b.how)}</span></section></div>`; }).join('')}</div>`,
});

// Under teckningarna står först vad som ska göras, och sedan vilka alla väntar på.
function waits(s, g) {
  const late = g.papers.filter((p) => p.done < g.cats.length);
  const folk = names(s, [...new Set(late.flatMap((p) => p.left))]);
  const teams = [...new Set(late.map((p) => p.team))];
  if (g.open && teams.length === 1) return `Bara lag ${lag(s, teams[0])} kvar. Alla i laget får hjälpa till!`;
  if (folk && late.flatMap((p) => p.left).length < 4 && g.papers.some((p) => p.done)) return `Nu väntar vi på ${esc(folk)}.`;
  return 'Var och en får en fråga i mobilen. Den som såg bilden håller tyst!';
}
const guess = (s, g, now) => ({
  title: 'Vad är det här?', clock: ring(g.endsAt, guessMs(g.round), now),
  main: `<div class="kl-vagg n${g.papers.length}">${g.papers.map((p, i) => `<figure data-k="g:${p.id}" style="--c:${col(s, p.team)};--i:${i}">${paper(drawing(p.sheet), 'tejp')}<figcaption><b>${lag(s, p.team)}${siffra(g.papers, p)}</b><span${p.done === g.cats.length ? '' : ' class="antal"'}>${p.done === g.cats.length ? '✓' : `${p.done} av ${g.cats.length}`}</span></figcaption></figure>`).join('')}</div>`,
  foot: `<p class="kl-tips fot" data-k="fot" data-solo>${waits(s, g)}</p>`,
});

// Kedjan: bilden, teckningarna en i taget, och sist det laget såg.
// Med Bara prata var det en annan som höll i pennan: pratbubblan säger att den som står där berättade.
const under = (s, x, i) => (i < 0 ? 'Bilden' : `${x.sheets[i].blot === 'voice' ? '💬 ' : ''}${esc(vem(s, x.sheets[i].by)?.name ?? `Tecknare ${x.sheets[i].i + 1}`)}`);
const hornet = (s, sheet) => { const p = vem(s, sheet.by); return p ? `<span class="kl-hornet">${face(p)}</span>` : ''; }; // ansiktet i papperets hörn
const signatur = (s, sheet) => { const p = vem(s, sheet.by); return p ? `<span class="kl-namn stor">${face(p)}${esc(p.name)}${sheet.blot === 'voice' ? ' berättade' : ''}</span>` : ''; };
const hearts = (n, k) => (n ? `<span class="kl-hjartan" data-k="h:${k}:${n}">❤️ ${n}</span>` : '');
const one = (s, x, i, big) => (i < 0 ? paper(picture(x.picture), big ? 'stor' : '', `ark:${x.paper}:start`)
  : paper(`${drawing(x.sheets[i], { replay: big })}${big ? `${lapp(x.sheets[i].blot)}${signatur(s, x.sheets[i])}` : hornet(s, x.sheets[i])}${hearts(x.sheets[i].hearts, x.sheets[i].i)}`, big ? 'stor' : '', `ark:${x.paper}:${x.sheets[i].i}`));
const fact = (s, x, c) => {
  const [want, got] = [x.picture[c], x.answers[c]];
  const ok = want === got;
  return `<div class="kl-svar ${ok ? 'ratt' : 'fel'}" style="--i:${x.cats.indexOf(c)}">${piece(c, want)}<b>${esc(nameOf(c, want))}</b><span>${ok ? `+1${vem(s, x.by[c]) ? face(vem(s, x.by[c])) : ''}` : got ? `<i>Ni såg: </i>${esc(nameOf(c, got).toLowerCase())}` : 'Inget svar'}</span></div>`;
};
// Konstkritikern och det den säger, när teckningen har ritats upp.
const kritik = (sheet, k) => {
  const text = quip(sheet.quip);
  return `<div class="kl-kritik" data-k="kritik">${critic()}<p data-k="ord:${k}"${text.length > 44 || /\p{L}{14}/u.test(text) ? ' class="lang"' : ''}>”${esc(text)}”</p></div>`;
};
// De tidigare arken, små. Ansiktet i hörnet säger vem som ritade. Saknas ett får alla ark nummer i stället.
const remsa = (s, x, at) => {
  const tal = x.sheets.slice(0, at).some((o) => !vem(s, o.by));
  return `<div class="kl-remsa n${at + 1}">${Array.from({ length: at + 1 }, (_, i) => `<figure data-k="r:${x.paper}:${i}">${one(s, x, i - 1, false)}${tal ? `<figcaption>${i ? `Nr ${x.sheets[i - 1].i + 1}` : 'Bilden'}</figcaption>` : ''}</figure>`).join('')}</div>`;
};
// Det första som laget inte såg. Rummet letar efter var saken försvann, inte efter den som ritade fel.
const missed = (x) => x.cats.find((c) => x.answers[c] !== x.picture[c]);
function show(s, g) {
  const x = g.show;
  const title = `<b class="kl-lag" style="--c:${col(s, x.team)}">${lag(s, x.team)}</b> ${esc(caption(x))}`;
  if (x.kind !== 'answer') {
    const at = x.sheets.length - 1; // -1 är bilden själv
    return {
      title,
      main: `<div class="kl-visa" data-k="visa:${x.paper}">${one(s, x, at, true)}${remsa(s, x, at)}<div class="kl-bred">${at < 0 ? `<p class="kl-orden">${esc(describe(x.picture))}</p>` : kritik(x.sheets[at], `${x.paper}:${x.frame}`)}<button class="kl-lank" data-stage="go">Vidare</button></div></div>`,
    };
  }
  const gone = missed(x);
  return {
    title: `<b class="kl-lag" style="--c:${col(s, x.team)}">${lag(s, x.team)}</b> ${x.right === x.cats.length ? 'Allt rätt!' : x.right ? `${x.right} av ${x.cats.length} rätt` : 'Inget rätt alls!'}`,
    main: `<div class="kl-kedja n${x.sheets.length + 1}" data-k="kedja:${x.paper}">${[-1, ...x.sheets.keys()].map((i) => `<figure data-k="k:${i}">${one(s, x, i, false)}<figcaption>${under(s, x, i)}</figcaption></figure>`).join('')}</div>
      <div class="kl-domen n${x.cats.length}" data-k="dom:${x.paper}">${x.cats.map((c) => fact(s, x, c)).join('')}</div>`,
    foot: `<div class="kl-fot2" data-k="fot2" data-solo><p>${gone ? `<span>I vilken bild försvann</span>${piece(gone, x.picture[gone])}<span>?</span>` : 'Ni har fotografiskt minne!'}</p><button class="kl-knapp" data-stage="go">${x.paper < x.papers - 1 ? 'Nästa bild' : 'Rundans tavla'}</button></div>`,
  };
}

// Tavlor i guldram.
export const ram = (html, name, tech, color, style = '') => `<figure class="kl-ram" style="--c:${color}${style}"><div>${html}</div><figcaption><b>${esc(name)}</b>${tech ? `<small>${esc(tech)}</small>` : ''}</figcaption></figure>`;
const tavlan = (s, f) => { const p = vem(s, f.by); return p ? `${p.name}, +1 till ${teamOf(s, f.team)?.name}` : `${s.teams.length > 4 ? '' : 'Lag '}${teamOf(s, f.team)?.name} +1`; };
const score = (s, g) => ({
  title: g.favs.length > 1 ? 'Rundans tavlor' : g.favs.length ? 'Rundans tavla' : 'Ställningen',
  main: g.favs.length ? `<div class="kl-ramar n${Math.min(2, g.favs.length)}">${g.favs.slice(0, 2).map((f, i) => ram(`${drawing(f.sheet, { replay: true })}${hearts(f.hearts, 'fav')}`, tavlan(s, f), plaque(f.picture, f.sheet.blot).tech, col(s, f.team), `;--i:${i}`)).join('')}</div>` : '<p class="kl-tips stor">Ingen teckning fick något hjärta. Ge hjärtan i mobilen medan kedjan visas!</p>',
  foot: `<div class="kl-fot2" data-k="fot2" data-solo>${tavla(s, g, g.points)}<button class="kl-knapp" data-stage="go">${g.round < g.rounds - 1 ? 'Nästa runda' : 'Vem vann?'}</button></div>`,
});

const winner = (s, g) => { const top = g.standings.filter((r) => r.place === 1); return top.length > 1 ? 'Delad seger!' : `Lag ${lag(s, top[0].team)} vinner!`; };
// Varje lags mest älskade teckning från kvällen, bredvid bilden den skulle föreställa.
const bests = (s, g) => s.teams.map((t) => {
  const own = g.wall.filter((w) => w.team === t.id);
  return own.sort((a, b) => (b.drawings[b.best]?.hearts ?? 0) - (a.drawings[a.best]?.hearts ?? 0) || b.round - a.round)[0];
}).filter(Boolean);
export const hang = (w, color, i = 0) => { const d = w.drawings[w.best]; const { title, tech } = plaque(w.picture, d.blot); return ram(drawing(d), title, d.by ? `${d.by}. ${tech}` : tech, color, `;--i:${i}`); };
const lista = (s, g) => `<ol class="kl-lista n${g.standings.length}">${g.standings.map((r, i) => `<li data-k="plats:${esc(r.team)}" class="p${Math.min(r.place, 4)}" style="--c:${col(s, r.team)};--d:${((g.standings.length - 1 - i) * 0.8 + 0.3).toFixed(1)}s"><b>${r.place === 1 ? '👑 ' : ''}${lag(s, r.team)}</b><span>${r.score}</span><small>${esc(g.awards[r.team])}</small></li>`).join('')}</ol>`;
const star = (s, g) => (g.star ? medal(s, g.star.id, 'Kvällens konstnär', `${g.star.hearts} ❤️`) : '');
const end = (s, g) => ({
  main: `${konfetti('slut', s.teams.map((t) => t.color).concat('#FFD83D', '#FF4F8B'), 60)}<div class="kl-rubrik"><h1 class="kl-rop">${winner(s, g)}</h1>${s.teams.length > 3 ? star(s, g) : ''}</div>
    <div class="kl-slut"><div class="kl-stall">${s.teams.length > 3 ? lista(s, g) : `${pall(s, g.standings.map((r) => ({ ...r, line: g.awards[r.team] })))}${star(s, g)}`}</div><div class="kl-galleri n${bests(s, g).length}">${bests(s, g).map((w, i) => hang(w, col(s, w.team), i)).join('')}</div></div>`,
});

export function speech(g, s) { return line(g, s.teams); }

// ---------------- ljuden ----------------
const once = onceAt();
let cur = null;
let skew = 0;
let timer = null;
function pulse() {
  const g = cur;
  if (!g) return;
  const now = Date.now() + skew;
  const left = (ends) => Math.ceil((ends - now) / 1000);
  // Fem slag medan någon tittar, och de sista fem sekunderna för den som ritar längst.
  if (g.step === 'draw') {
    for (const p of g.papers) if (p.state === 'look') { const n = left(p.ends); if (n >= 1 && n <= 5) once(`titt:${p.id}:${p.ends}:${n}`, null, 0, () => L.tick(0, n === 1)); }
    const drawing = g.papers.filter((p) => p.state === 'draw');
    if (drawing.length && !g.papers.some((p) => ['wait', 'look'].includes(p.state))) { const n = left(Math.max(...drawing.map((p) => p.ends))); if (n >= 1 && n <= 5) once(`rita:${g.round}:${g.link}:${n}`, null, 0, () => L.tick(0, n === 1)); }
  } else if (['blot', 'guess'].includes(g.step)) { const n = left(g.endsAt); if (n >= 1 && n <= 5) once(`tick:${g.round}:${g.step}:${n}`, null, 0, () => L.tick(0, n === 1)); }
}
export function onStage(s, now = Date.now()) {
  const g = s.kludd;
  if (!g || typeof window === 'undefined') return;
  cur = s.paus ? null : g;
  skew = now - Date.now();
  timer ??= setInterval(pulse, 100);
  const k = `${g.round}`;
  if (g.step === 'card') once(`kort:${k}`, g.at, now, (t) => { g.cats.forEach((_, i) => L.stamp(t(250 + i * 220))); });
  if (g.step === 'draw') {
    once(`lank:${k}:${g.link}`, g.at, now, (t) => L.flip(t()));
    for (const p of g.papers) {
      if (p.strokes) once(`penna:${k}:${g.link}:${p.id}:${p.strokes}`, null, now, (t) => L.scribble(t(), p.strokes));
      if (p.state === 'done') once(`klar:${k}:${g.link}:${p.id}`, null, now, (t) => L.pop(t(), nr(s, p.team) + 1));
    }
  }
  if (g.step === 'blot') { once(`plump:${k}`, g.at, now, (t) => L.boing(t())); for (const [id, b] of Object.entries(g.blots)) if (b.done) once(`vald:${k}:${id}`, null, now, (t) => L.clack(t())); }
  if (g.step === 'splat') once(`plask:${k}`, g.at, now, (t) => Object.keys(g.splat).forEach((_, i) => L.splat(t(i * 500))));
  if (g.step === 'guess') once(`vad:${k}`, g.at, now, (t) => L.gasp(t()));
  if (g.step === 'show') {
    const x = g.show;
    once(`bild:${k}:${x.paper}:${x.frame}`, g.at, now, (t) => {
      L.flip(t());
      if (x.kind === 'sheet') { for (let i = 0; i < 9; i++) L.scribble(t(250 + i * 280), i); if (x.frame === x.frames - 2) L.gasp(t(REPLAY_MS + 200), true); else L.pop(t(REPLAY_MS + 300), 2); }
      if (x.kind === 'answer') {
        x.cats.forEach((c, i) => (x.answers[c] === x.picture[c] ? L.stamp(t(700 + i * 450), true) : L.thump(t(700 + i * 450), 0.4)));
        const end = t(900 + x.cats.length * 450);
        if (x.right === x.cats.length) { L.fanfare(end); L.applause(end + 0.3, 2.6); } else if (x.right === 0) L.trombone(end); else L.applause(end, 1.4);
      }
    });
    for (const y of x.sheets) if (y.hearts) once(`h:${k}:${x.paper}:${y.i}:${y.hearts}`, null, now, (t) => L.heart(t(), y.hearts));
  }
  if (g.step === 'score') once(`tavla:${k}`, g.at, now, (t) => { L.drumroll(t(), 0.9); L.fanfare(t(950)); L.applause(t(1500), 2.4); });
  if (g.step === 'end') once('slut', g.at, now, (t) => { L.fanfare(t(200)); L.applause(t(700), 5); });
}

// ---------------- mobilen ----------------
const small = (g) => (g.step === 'intro' ? 'Strax' : g.step === 'end' ? 'Slut' : `Runda ${g.round + 1} av ${g.rounds}`);
export function player(s, now) {
  const g = s.kludd;
  const mine = s.me.role === 'team' ? s.me.team : null;
  const body = { intro: pintro, card: pcard, draw: pdraw, blot: pblot, splat: psplat, guess: pguess, show: pshow, score: pscore, end: pend }[g.step](s, g, now, mine);
  const pad = g.step === 'draw' && g.mine ? ` ritar r-${g.mine.state}` : '';
  return `<div class="kp s-${g.step}${pad}" style="--c:${mine ? col(s, mine) : '#221E2B'}"><header class="kp-topp" data-k="topp"><b>${mine ? `Lag ${lag(s, mine)}` : 'Publik'}</b><span>${small(g)}</span></header>
    <section class="kp-mitt" data-k="m:${g.step}:${g.round}">${body}</section></div>`;
}
const pboard = (s, g, plus = {}) => `<div class="kp-tavla">${[...s.teams].sort((a, b) => (g.scores[b.id] ?? 0) - (g.scores[a.id] ?? 0)).map((t) => `<p data-k="rad:${esc(t.id)}" style="--c:${esc(t.color)}"><b>${esc(t.name)}</b>${plus[t.id] ? `<i>+${plus[t.id]}</i>` : ''}<span>${g.scores[t.id] ?? 0}</span></p>`).join('')}</div>`;
const pintro = (s, g) => `<h1 class="kp-titel">Kludd</h1>${steg('mob')}<p class="kp-text">Viskleken, fast med bilder. ${g.links} i laget ritar varje bild. Spelet börjar från surfplattan.</p>`;
const pcard = (s, g, now, mine) => `<h1 class="kp-rop">${TAL[g.cats.length]} saker att minnas</h1><div class="kl-lappar mob n${g.cats.length}">${g.cats.map((c, i) => `<b style="--i:${i}">${NOTES[c]}</b>`).join('')}</div><p class="kp-text">${!mine ? 'Lagen gör sig redo.' : g.each > 1 ? 'Två av er ritar först, på varsin mobil. Ni andra tittar bort!' : 'Bestäm vem som ritar först. Ni andra tittar bort!'}</p>`;

function plumpen(id, stor = false, now = '') {
  const b = blotById(id);
  return b ? `<div class="kp-plump${stor ? ' stor' : ''}">${blotIcon(id)}<div><b>${esc(b.name)}</b>${stor || now ? `<span>${esc(now || b.how)}</span>` : ''}</div></div>` : '';
}
function pdraw(s, g, now, mine) {
  if (g.mine) return hand(g, now);
  const own = g.papers.filter((p) => p.team === mine);
  if (g.free) return `${g.free.blot ? `<h2 class="kp-rop">Ni fick en plump!</h2>${plumpen(g.free.blot, true)}` : `<h2 class="kp-rop">${g.link === 0 ? 'Vem ritar först?' : 'Vem ritar nu?'}</h2>`}
    ${tecknare(s, g, mine)}<div class="kp-rad">${ring(g.free.ends, OPEN_MS, now)}<p class="kp-text">Tryck innan tiden är ute.</p></div>`;
  return smyg(s, g, now, own, g.papers.filter((p) => p.team !== mine));
}
// Den som väntar smygtittar: de andra lagens teckningar växer fram, streck för streck. Medan nästa tecknare tittar syns
// den förra teckningen. Det egna lagets bild visas aldrig, bara vem som ritar.
function smyg(s, g, now, own, others) {
  const tile = (p) => {
    const x = vem(s, p.by);
    const live = p.state === 'draw' || p.state === 'done';
    const who = malare(s, p.by, nr(s, p.team) + g.link * s.teams.length + g.round * 5, p.state, col(s, p.team));
    return `<figure data-k="sm:${p.id}" style="--c:${col(s, p.team)}">${paper(`${p.sheet ? drawing(p.sheet, { live }) : who}${p.ends && p.state !== 'wait' ? ring(p.ends, TOTAL[p.state], now) : ''}`, p.sheet ? '' : 'tom', `ark:${p.id}:${g.link}:${live ? 1 : 0}`)}
      <figcaption>${x && p.sheet && others.length < 5 ? face(x) : ''}<b>${lag(s, p.team)}</b><span>${doing(s, p)}</span>${p.blot ? `<span class="hur">${blotIcon(p.blot)}${esc(blotById(p.blot)?.name ?? '')}</span>` : ''}</figcaption></figure>`;
  };
  const rivals = [...new Set(others.map((p) => p.team))];
  const text = !own.length ? 'Visa ingen! Lagen får inte se sina egna bilder.' : rivals.length > 1 ? 'Visa inte de andra lagen! De får inte se sina egna bilder.' : `Visa inte lag ${lag(s, rivals[0])}! De får inte se sina egna bilder.`;
  const busy = own.filter((p) => p.state !== 'done');
  return `<h2 class="kp-rop">Smygtitta!</h2><p class="kp-text">${text}</p>
    <div class="kp-smyg n${others.length}">${others.map(tile).join('')}</div>
    ${own.length ? `<p class="kp-text kp-egna"><b>Ert lag:</b> ${busy.length ? busy.map((p) => doing(s, p)).join(', ') : 'klart!'}</p>${g.tease ? `<p class="kp-text"><b>${TEASE}</b> ${esc(teaseText(g.tease))}</p>` : ''}` : ''}`;
}
// Laget trycker på den som ska rita. De som har ritat minst står först, sedan de som redan har sett bilden och sist den
// som ritar just nu på en annan av lagets mobiler.
function tecknare(s, g, mine) {
  const folk = inTeam(s, mine);
  const { eyes = [], turns = {}, busy = [], seen, blot } = g.free;
  const then = blot === 'voice' ? 'Sedan berättar du, och någon annan ritar.' : 'Sedan ritar du den ur minnet.';
  if (!folk.length) return `<p class="kp-text">${seen ? '<b>Ge mobilen till någon som inte har sett bilden.</b> ' : ''}Bilden visas i fem sekunder. ${then}</p><button class="kp-knapp jatte" data-do="open">👀 Visa bilden</button>`;
  const rank = (p) => (busy.includes(p.id) ? 200 : eyes.includes(p.id) ? 100 : 0) + (turns[p.id] ?? 0);
  const state = (p) => (busy.includes(p.id) ? 'Ritar nu' : eyes.includes(p.id) ? 'Har sett bilden' : turns[p.id] ? '✏️'.repeat(Math.min(4, turns[p.id])) : 'Inte ritat än');
  // Är det bara en kvar som inte har sett bilden finns det inget att välja.
  const [next, ...more] = folk.filter((p) => !eyes.includes(p.id) && !busy.includes(p.id));
  if (next && !more.length) return `<button class="kp-knapp jatte tur" data-do="open" data-person="${esc(next.id)}">${face(next)}<b>${esc(next.name)},<br>din tur!</b></button><p class="kp-text">Tryck, så visas bilden i fem sekunder. ${then}</p>
    <button class="kp-lank" data-do="open">Någon annan ritar</button>`;
  return `<p class="kp-text">Tryck på dig själv, så visas bilden i fem sekunder. ${then}</p>
    <div class="kp-folk">${[...folk].sort((a, b) => rank(a) - rank(b)).map((p) => `<button data-do="open" data-person="${esc(p.id)}" data-k="vem:${esc(p.id)}" class="${eyes.includes(p.id) || busy.includes(p.id) ? 'sett' : ''}"${busy.includes(p.id) ? ' disabled' : ''}>${face(p)}<b>${esc(p.name)}</b><small>${state(p)}</small></button>`).join('')}</div>
    <button class="kp-lank" data-do="open">Någon annan ritar</button>`;
}
// Mobilen hos den som ritar: först bilden i fem sekunder, sedan ritytan.
let ink = 0; // pennans färg
function hand(g, now) {
  const m = g.mine;
  if (m.state === 'look') {
    const pic = m.look.picture ? picture(m.look.picture) : drawing(m.look);
    return `<div class="kp-titt" data-fix="titt:${m.id}:${m.ends}"><h2 class="kp-rop">Titta noga!</h2>${paper(pic, 'titta', '', ` style="animation-delay:${Math.round(m.ends - LOOK_MS - now)}ms"`)}<i class="kp-tid"><i style="animation-delay:${Math.round(m.ends - LOOK_MS - now)}ms"></i></i><p class="kp-text">${m.blot === 'voice' ? 'Minns allt! Sedan berättar du, och någon annan ritar.' : 'Snart är bilden borta. Minns allt!'}</p></div>`;
  }
  const b = blotById(m.blot);
  const key = `${g.round}:${g.link}:${m.id}`;
  return `<div class="kp-over" data-k="over">${ring(m.ends, DRAW_MS, now)}${b ? plumpen(b.id, false, b.now) : '<h2 class="kp-rop">Rita!</h2>'}<button class="kp-knapp" data-do="done">Klar!</button></div>
    <div class="kp-pad b-${m.blot ?? 'fri'}" data-k="pad" data-clip><svg data-pad data-fix="pad:${key}" class="kl-bild" viewBox="0 0 ${SIZE} ${SIZE}" fill="none" stroke-width="${nib(m.blot)}" stroke-linecap="round" stroke-linejoin="round" aria-label="Rityta">${m.blot === 'stamp' ? '<rect class="marke" x="322" y="322" width="356" height="356"/>' : ''}<g class="ink"></g><path class="live"/></svg></div>
    <div class="kp-farger" data-k="farger">${INKS.map((c, i) => `<button data-ink="${i}" class="${ink === i ? 'pa' : ''}" style="--f:${c}" aria-label="${INK_NAMES[i]}"></button>`).join('')}${m.blot === 'line' ? '' : '<button class="kp-liten" data-undo aria-label="Ångra">↩</button>'}</div>`;
}

function pblot(s, g, now, mine) {
  const b = mine ? g.blots[mine] : null;
  if (!b?.offer) return `<h2 class="kp-rop">Dags för en plump!</h2><p class="kp-text">Lagen väljer hur de andra ska få rita.</p>${ring(g.endsAt, BLOT_MS, now)}`;
  if (b.pick) return `<h2 class="kp-rop">Så elakt!</h2>${plumpen(b.pick, true)}<p class="kp-text">Det får lag ${lag(s, b.to)} av er. Säg inget än!</p>`;
  const split = new Set(b.votes.map((v) => v.id)).size > 1;
  return `<h2 class="kp-rop">Ge lag ${lag(s, b.to)} en plump!</h2><div class="kp-rad">${ring(g.endsAt, BLOT_MS, now)}<p class="kp-text">${!g.many ? 'Så här får de rita nästa gång. Första trycket gäller.' : split ? '<b>Ni är inte överens!</b> Enas innan tiden är ute.' : 'Så här får de rita nästa gång. Rösta, var och en på sin mobil.'}</p></div>
    <div class="kp-plumpar">${b.offer.map((id) => { const x = blotById(id); const own = b.votes.filter((v) => v.id === id); return `<button data-do="blot" data-id="${id}" class="${own.some((v) => v.mine) ? 'pa' : ''}">${blotIcon(id)}<div><b>${esc(x.name)}</b><span>${esc(x.how)}</span></div>${voters(s, own, 'kp-roster')}</button>`; }).join('')}</div>`;
}
const psplat = (s, g, now, mine) => {
  const own = g.splat[mine];
  if (!own) return `<h2 class="kp-rop">Plumparna faller!</h2>${s.teams.map((t) => `<p class="kp-text"><b>${esc(t.name)}</b>: ${esc(blotById(g.splat[t.id]?.blot)?.name ?? '')}</p>`).join('')}`;
  return `<h2 class="kp-rop">Lag ${lag(s, own.from)} gav er:</h2>${plumpen(own.blot, true)}<p class="kp-text">Ge mobilen till någon som inte har sett bilden.</p>`;
};

// Svaret: var och en får en fråga i sin mobil, med sex bilder att välja bland. En ensam mobil går runt i laget.
let look = null; // { key, paper, cat } rutan som någon har tryckt på för att ändra ett svar
function asking(g, own) {
  const key = `${g.round}`;
  if (look?.key !== key) look = { key, paper: null, cat: null };
  const all = own.flatMap((p) => g.cats.map((c) => ({ p, c }))).filter(({ p, c }) => p.asks[c].may);
  const left = all.filter(({ p, c }) => !p.answers[c]).sort((a, b) => a.p.asks[a.c].help - b.p.asks[b.c].help);
  return all.find(({ p, c }) => p.id === look.paper && c === look.cat) ?? left[0] ?? null;
}
// En ruta per fråga: svaret, eller ansiktet på den som har frågan. De egna går att trycka på och ändra.
const rutor = (s, g, p, at = null) => `<div class="kp-valda n${g.cats.length}">${g.cats.map((c) => {
  const a = p.asks[c];
  const x = vem(s, a.person);
  const cls = `${c === at ? 'pa' : ''}${p.answers[c] ? ' klar' : ''}`;
  const inner = p.answers[c] ? piece(c, p.answers[c]) : x ? face(x) : '?';
  return a.may ? `<button data-k="ruta:${c}" data-paper="${p.id}" data-cat="${c}" class="${cls}" aria-label="${ASK[c]}">${inner}</button>` : `<span data-k="ruta:${c}" class="${cls}">${inner}</span>`;
}).join('')}</div>`;
const val = (p, cat, team = '') => `<div class="kp-svar ny" data-k="svar:${p.id}:${cat}">${p.options[cat].map((id) => `<button data-do="answer" data-paper="${p.id}" data-cat="${cat}" data-id="${id}"${team ? ` data-team="${esc(team)}"` : ''} class="${p.answers[cat] === id ? 'pa' : ''}">${piece(cat, id)}<b>${esc(nameOf(cat, id))}</b></button>`).join('')}</div>`;
function pguess(s, g, now, mine) {
  if (!mine) return `<h2 class="kp-rop">Vad är det här?</h2><div class="kp-sma">${g.papers.map((p) => `<figure style="--c:${col(s, p.team)}">${paper(drawing(p.sheet))}<figcaption>${lag(s, p.team)}${siffra(g.papers, p)}</figcaption></figure>`).join('')}</div>`;
  const own = g.papers.filter((p) => p.team === mine && p.asks);
  if (!own.length) return '<h2 class="kp-rop">Vad är det här?</h2><p class="kp-text">Ert lag hann inte rita något. Titta på surfplattan och gissa ändå.</p>';
  const clock = ring(g.endsAt, guessMs(g.round), now);
  const q = asking(g, own);
  if (q) {
    const { p, c } = q;
    const a = p.asks[c];
    const x = vem(s, a.person);
    const told = names(s, p.told);
    const who = a.help ? `Hjälp ${x ? esc(x.name) : 'till'}!` : x ? `${esc(x.name)} svarar` : g.many ? 'Din fråga!' : 'Vad ser ni?';
    return `<div class="kp-vad"><div class="kp-se">${paper(drawing(p.sheet), '', `se:${p.id}`)}</div><div class="kp-info"><div class="kp-rad">${clock}${x ? face(x) : ''}</div><p class="kp-tur" data-k="tur:${p.id}:${c}">${who}</p><p class="kp-text">${told ? `${esc(told)} såg bilden och håller tyst.` : 'Den som såg bilden håller tyst.'}</p></div></div>
      ${rutor(s, g, p, c)}<h3 class="kp-fraga">${ASK[c]}</h3>${val(p, c)}`;
  }
  // Den här mobilen har inget kvar att svara på. Laget syns svara, och den som såg bilden får se vad de andra tror.
  const late = own.filter((p) => p.done < g.cats.length).sort((a, b) => b.quiet - a.quiet);
  const hush = late[0]?.quiet;
  const folk = names(s, [...new Set(late.flatMap((p) => p.left))]);
  const asked = own.some((p) => g.cats.some((c) => p.asks[c].may && !p.asks[c].help));
  const title = hush ? 'Håll tyst!' : !late.length ? 'Klart!' : asked ? 'Bra svarat!' : 'Vad är det här?';
  const text = hush ? `Du såg ${late.length > 1 ? 'den översta bilden' : 'bilden'}. Se vad de andra tror, men säg inget.` : late.length ? `${folk ? `${esc(folk)} svarar.` : 'De andra svarar.'} På slutet får alla hjälpa till.` : 'Tryck på en ruta om ni vill ändra er.';
  const list = late.length ? late : own;
  return `<div class="kp-rad"><h2 class="kp-rop">${title}</h2>${clock}</div><p class="kp-text">${text}</p>
    <div class="kp-laget n${list.length}">${list.map((p) => `<figure data-k="se:${p.id}">${paper(drawing(p.sheet))}${rutor(s, g, p)}</figure>`).join('')}</div>`;
}

function pshow(s, g, now, mine) {
  const x = g.show;
  const own = x.team === mine;
  const at = x.sheets.length - 1;
  const head = `<p class="kp-text"><b class="kl-lag" style="--c:${col(s, x.team)}">${lag(s, x.team)}</b> ${esc(caption(x))}</p>`;
  const love = (y) => (own || !y || !s.me?.role ? '' : `<button class="kp-hjarta${y.mine ? ' pa' : ''}" data-do="heart" data-i="${y.i}" data-k="hj:${x.paper}:${y.i}"${y.mine ? ' disabled' : ''}>${y.mine ? '❤️ Skickat!' : '🤍 Den är bäst!'}</button>`);
  if (x.kind !== 'answer') return `${head}${at < 0 ? paper(picture(x.picture), 'visas', `v:${x.paper}:s`) : paper(`${drawing(x.sheets[at], { replay: true })}${lapp(x.sheets[at].blot)}`, 'visas', `v:${x.paper}:${at}`)}${at < 0 ? `<p class="kp-text"><b>${esc(describe(x.picture))}</b></p>` : `${kritik(x.sheets[at], `${x.paper}:${x.frame}`)}${love(x.sheets[at])}`}${at < 0 ? '' : vem(s, x.sheets[at].by) ? `<p class="kp-text">${signatur(s, x.sheets[at])}</p>` : own ? '<p class="kp-text">Vem ritade den här? Räck upp handen!</p>' : ''}`;
  const gone = missed(x);
  return `${head}<div class="kp-kedja">${[-1, ...x.sheets.keys()].map((i) => `<figure data-k="k:${i}">${i < 0 ? paper(picture(x.picture)) : paper(`${drawing(x.sheets[i])}${hornet(s, x.sheets[i])}${hearts(x.sheets[i].hearts, i)}`)}<figcaption>${under(s, x, i)}</figcaption>${i < 0 || own ? '' : love(x.sheets[i])}</figure>`).join('')}</div>
    <p class="kp-text">${own ? 'Ni' : `Lag ${lag(s, x.team)}`} såg: ${esc(answered(x).toLowerCase())}.</p><p class="kp-fick">${x.right ? `+${x.right}` : 'Inget rätt!'}</p>${gone ? `<p class="kp-text var">I vilken bild försvann ${piece(gone, x.picture[gone])} ?</p>` : ''}`;
}
const pscore = (s, g, now, mine) => `<h2 class="kp-rop">${g.favs.length > 1 ? 'Rundans tavlor' : g.favs.length ? 'Rundans tavla' : 'Ställningen'}</h2>${g.favs.slice(0, 2).map((f) => ram(drawing(f.sheet), tavlan(s, f), plaque(f.picture, f.sheet.blot).tech, col(s, f.team))).join('')}${pboard(s, g, g.points)}${mine && g.round < g.rounds - 1 ? '<p class="kp-text">Någon annan ritar först nästa runda.</p>' : ''}`;
const pend = (s, g, now, mine) => {
  const row = g.standings.find((r) => r.team === mine);
  return `${row?.place === 1 ? konfetti('slut', [col(s, mine), '#FFD83D', '#FF4F8B'], 36) : ''}<h1 class="kp-rop">${winner(s, g)}</h1>${row ? `<p class="kp-pris">${esc(g.awards[mine])}</p>` : ''}${star(s, g)}${pboard(s, g)}
    <div class="kp-galleri">${bests(s, g).map((w) => hang(w, col(s, w.team))).join('')}</div><a class="kp-lank" href="/galleri.html" target="_blank">Alla tavlor i galleriet</a>`;
};

// ---------------- ritandet ----------------
// Dragen finns här medan de ritas och skickas när fingret lyfts, i bitar som håller sig under serverns gräns.
// pad är det som hör till teckningen som pågår: { key, strokes, live, blot, ends }.
let pad = null;
let latest = null;
const bound = new WeakSet();
const felt = onceAt();
const MAX = 280;
const trace = (app) => {
  const box = app.querySelector('[data-pad]');
  if (!box || !pad) return;
  const g = box.querySelector('.ink');
  // Bara det som har ändrats ritas om, så att en gammal mobil hinner med.
  while (g.childElementCount > pad.strokes.length) g.lastElementChild.remove();
  for (let i = g.childElementCount; i < pad.strokes.length; i++) {
    const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    p.setAttribute('d', curve(pad.strokes[i].p));
    p.setAttribute('stroke', INKS[pad.strokes[i].c]);
    g.append(p);
  }
  const live = box.querySelector('.live');
  live.setAttribute('d', pad.live ? curve(pad.live) : '');
  live.setAttribute('stroke', INKS[ink]);
};
function bind(app, link) {
  if (bound.has(app)) return;
  bound.add(app);
  grip(app, '[data-pad]');
  let point = null; // fingrets senaste plats på skärmen
  const at = (x, y) => {
    const box = app.querySelector('[data-pad]');
    if (!box) return null;
    const r = box.getBoundingClientRect();
    const [lo, hi] = pad.blot === 'stamp' ? [330, 670] : [0, SIZE];
    const fit = (v) => Math.min(hi, Math.max(lo, Math.round(v * SIZE)));
    const [px, py] = [fit((x - r.left) / r.width), fit((y - r.top) / r.height)];
    return [pad.blot === 'mirror' ? SIZE - px : px, py];
  };
  const move = () => {
    if (!pad?.live || !point) return;
    const p = at(...point);
    if (!p || Math.hypot(p[0] - pad.live.at(-2), p[1] - pad.live.at(-1)) < 8) return;
    pad.live.push(...p);
    trace(app);
  };
  const lift = () => {
    if (!pad?.live) return;
    const pts = pad.live.length === 2 ? [...pad.live, Math.min(SIZE, pad.live[0] + 1), pad.live[1]] : pad.live; // en prick blir ett kort streck
    pad.live = null;
    pad.strokes.push({ c: ink, p: pts });
    for (let i = 0; i < pts.length - 2; i += (MAX - 1) * 2) link.send({ t: 'stroke', c: ink, points: pts.slice(i, i + MAX * 2), ...(i + (MAX - 1) * 2 < pts.length - 2 ? { more: true } : {}) });
    trace(app);
  };
  app.addEventListener('pointerdown', (e) => {
    if (!pad || !e.target.closest?.('[data-pad]') || (pad.blot === 'line' && pad.strokes.length)) return;
    e.preventDefault();
    if (pad.live) lift();
    point = [e.clientX, e.clientY];
    pad.live = at(...point);
    trace(app);
  });
  window.addEventListener('pointermove', (e) => { if (pad?.live) { point = [e.clientX, e.clientY]; move(); } });
  window.addEventListener('pointerup', lift);
  window.addEventListener('pointercancel', lift);
  // Det halta papperet rör sig under fingret, så linjen växer också när fingret är stilla. När tiden är ute
  // skickas det drag som pågår, så att det kommer med.
  setInterval(() => {
    if (!pad?.live) return;
    if (pad.blot === 'slip') move();
    if (link.now() > pad.ends - 250) lift();
  }, 40);
  app.addEventListener('click', (e) => {
    const color = e.target.closest?.('[data-ink]');
    if (color) { ink = Number(color.dataset.ink); app.querySelectorAll('[data-ink]').forEach((b) => b.classList.toggle('pa', b === color)); return; }
    if (e.target.closest?.('[data-undo]') && pad?.strokes.length) { pad.strokes.pop(); link.send({ t: 'undo' }); trace(app); return; }
    const box = e.target.closest?.('.kp-valda [data-cat]');
    if (box && look) look = { ...look, paper: box.dataset.paper, cat: box.dataset.cat };
    // Efter ett svar visas nästa fråga som saknar svar.
    if (e.target.closest?.('[data-do=answer]') && look) look = { ...look, cat: null };
    if (box && latest?.kludd?.step === 'guess') paint(app.querySelector('.kp-mitt'), pguess(latest, latest.kludd, link.now(), latest.me?.team));
  });
}
export function after(app, s, link) {
  latest = s;
  bind(app, link);
  const g = s.phase === 'game' ? s.kludd : null;
  const m = g?.step === 'draw' && g.mine?.state === 'draw' ? g.mine : null;
  if (!m) pad = null;
  else {
    const key = `${g.round}:${g.link}:${m.id}`;
    if (pad?.key !== key) pad = { key, strokes: m.strokes.map((x) => ({ c: x.c, p: x.p })), live: null };
    Object.assign(pad, { blot: m.blot, ends: m.ends });
    trace(app);
  }
  if (!g) return;
  const now = link.now();
  if (g.mine?.state === 'look') felt(`titt:${g.mine.ends}`, null, now, () => buzz([60, 40, 60]));
  if (m) felt(`rita:${pad.key}`, null, now, () => buzz(180));
  if (g.step === 'splat' && s.me?.role === 'team') felt(`plump:${g.round}`, g.at, now, () => buzz([200, 80, 200]));
}
export const adminAfter = after;

// ---------------- värden ----------------
export function admin(s, now, armed) {
  const g = s.kludd;
  const NEXT = { intro: 'Börja', card: 'Börja rita', draw: 'Bryt: det som är ritat gäller', blot: 'Lotta resten av plumparna', splat: 'Vidare', guess: 'Svara klart nu', show: 'Vidare i kedjan', score: g.round < g.rounds - 1 ? 'Nästa runda' : 'Till slutet' };
  const head = g.step === 'intro' ? 'Så många ritar varje bild' : g.step === 'end' ? 'Slut' : `Runda ${g.round + 1} av ${g.rounds}${g.step === 'draw' ? `, tecknare ${g.link + 1} av ${g.links}` : ''}`;
  if (g.mine) return `<section class="kp ritar r-${g.mine.state}" style="--c:${col(s, g.mine.team)}"><header class="kp-topp"><b>Lag ${lag(s, g.mine.team)}</b><span>Lånar värdens mobil</span></header><section class="kp-mitt">${hand(g, now)}</section></section>`;
  const tools = g.step === 'intro' ? `<div class="gtwo">${[2, 3, 4].map((n) => `<button class="btn ghost${g.links === n ? ' on' : ''}" data-do="drawers" data-value="${n}">${n} ritar</button>`).join('')}</div>`
    : g.step === 'draw' ? `<div class="board">${g.papers.map((p) => `<div class="brow" style="--c:${col(s, p.team)}">Lag ${lag(s, p.team)} <b>${STATE[p.state]}</b></div>`).join('')}</div>` : '';
  // Lag utan mobil: de lånar värdens.
  const silent = s.teams.filter(mute);
  const help = silent.map((t) => {
    if (g.step === 'draw' && g.papers.some((p) => p.team === t.id && p.state === 'wait')) return `<p class="lbl">Lag ${esc(t.name)}</p><button class="btn" data-do="open" data-team="${esc(t.id)}">Låna ut mobilen och visa bilden</button>`;
    const b = g.step === 'blot' ? g.blots[t.id] : null;
    if (b?.offer && !b.pick) return `<p class="lbl">Lag ${esc(t.name)} ger lag ${lag(s, b.to)} en plump</p>${b.offer.map((id) => `<button class="btn" data-do="blot" data-team="${esc(t.id)}" data-id="${id}">${esc(blotById(id).name)}</button>`).join('')}`;
    if (g.step === 'guess') { const own = g.papers.filter((p) => p.team === t.id && p.options); const p = own.find((x) => g.cats.some((c) => !x.answers[c])); const cat = p && g.cats.find((c) => !p.answers[c]); return p ? `<p class="lbl">Lag ${esc(t.name)}: ${ASK[cat]}</p><div class="kp-svar">${p.options[cat].map((id) => `<button data-do="answer" data-team="${esc(t.id)}" data-paper="${p.id}" data-cat="${cat}" data-id="${id}">${piece(cat, id)}<b>${esc(nameOf(cat, id))}</b></button>`).join('')}</div>` : ''; }
    return '';
  }).join('');
  return `<section class="card"><h2>${head}</h2>${tools}${NEXT[g.step] ? `<button class="btn big2" data-do="next">${NEXT[g.step]}</button>` : ''}</section>
    ${help ? `<section class="card"><h2>Lag utan mobil</h2>${help}</section>` : ''}
    <section class="card"><h2>Ställningen</h2>${s.teams.map((t) => `<p><b>Lag ${esc(t.name)}</b> ${g.scores[t.id] ?? 0} poäng</p>`).join('')}</section>${endButton(armed)}`;
}
