// Vyerna för Låtlinjen: skivorna på dansgolvet på surfplattan, och platserna, artisten och valet på mobilen. Varje
// funktion tar hela läget och ger tillbaka HTML. Bilderna görs i latlinjen-bild.js, ljuden i latlinjen-ljud.js och
// tiderna i svaret står i latlinjen-tider.js.
import { esc } from './common.js';
import { buzz, konfetti, onceAt, ring } from './kit.js';
import { face, faces, names, person } from './ansikten.js';
import { anyLong, col, endButton, initial, lag, longName, tall, team, wide, winners } from './vy.js';
import { ASK, COIN, HEN, LOCK, NOTE, SIREN, cover, decadeName, decadeOf, floor, record, sky, world } from './latlinjen-bild.js';
import { CHOICE_MS, DIGITS, LOST_MS, NEXT_AFTER_MS, RUSH_AFTER_MS, RUSH_AGAIN_MS, RUSH_LEAST_MS, RUSH_MAX, TOGETHER_FROM, VERDICT_MS } from './latlinjen-tider.js';
import * as L from './latlinjen-ljud.js';

export const css = true; // stilmallen ligger i latlinjen.css

export function action(d) {
  switch (d.do) {
    case 'place': return { t: 'place', slot: Number(d.slot), team: d.team };
    case 'artist': return { t: 'artist', name: d.name, team: d.team };
    case 'buy': return { t: 'buy', on: d.on === '1', team: d.team };
    case 'steal': return { t: 'steal', ...(d.slot === undefined ? {} : { slot: Number(d.slot) }), team: d.team };
    case 'lock': case 'hold': case 'pass': case 'more': case 'bank': case 'rush': case 'ready': return { t: d.do, team: d.team };
    case 'setSteal': return { t: 'setSteal', on: d.on === '1' };
    case 'setTempo': return { t: 'setTempo', tempo: d.tempo };
    case 'next': case 'replay': case 'skip': case 'endGame': return { t: d.do };
    case 'setLage': return { t: 'setLage', lage: d.lage };
    case 'setMal': return { t: 'setMal', n: Number(d.n) };
    case 'setKort': return { t: 'setKort', kort: d.kort };
    default: return null;
  }
}
export function stageKey(key, s) {
  const g = s.latlinjen;
  return g && [' ', 'Enter', 'lok'].includes(key) && ['intro', 'reveal'].includes(g.step) ? { t: 'lok' } : null;
}
export const locked = (s) => s.me?.role === 'team' && ['listen', 'steal'].includes(s.latlinjen?.step);
export const speech = () => null; // låten spelar, så storbilden tiger

// ---------------- det som skärmarna delar ----------------
// Med familjens foton är korten bilder: samma spel, andra ord. "Bild" är en-ord som "låt", så meningarna håller.
const LAT = { name: 'Låtlinjen', en: 'låt', den: 'låten', er: 'låtar', erna: 'låtarna', En: 'Låt', Den: 'Låten', kom: 'kom', vem: 'Vem är det?', ratt: 'Rätt artist', ask: 'Vilket år kom låten?' };
const BILD = { name: 'Fotolinjen', en: 'bild', den: 'bilden', er: 'bilder', erna: 'bilderna', En: 'Bild', Den: 'Bilden', kom: 'togs', vem: 'Var togs den?', ratt: 'Rätt plats', ask: 'Vilket år togs bilden?' };
const o = (g) => (g.foto ? BILD : LAT);
const many = (g, n) => `${n} ${n === 1 ? o(g).en : o(g).er}`;
const upright = () => typeof innerWidth !== 'undefined' && innerHeight > innerWidth;
const count = (g, id) => g.lines[id]?.length ?? 0;
const tokens = (g, id) => g.tokens[id] ?? 0;
const tally = (g, id) => count(g, id) + (g.result?.[id]?.right ? 1 : 0) - (g.result?.[id]?.lost ?? 0); // låtarna när svaret är inräknat
const rivals = (s, g) => s.teams.filter((t) => t.id !== g.spot);
// Ett långt lagnamn står utan "Lag", så att raden ryms: "Mormors gänget tar låten!".
const brief = (s, id) => (longName(s, id) ? esc(team(s, id)?.name) : lag(s, id));
const thief = (s, g) => s.teams.find((t) => g.result?.[t.id]?.stole);
const loose = (g) => g.loose.length + (g.step === 'reveal' && g.result?.[g.spot]?.right ? 1 : 0);
// Lagen som vinner när spelet är slut: de som har nått målet och har flest.
const reached = (s, g) => { const top = Math.max(...s.teams.map((t) => tally(g, t.id))); return top < g.target ? [] : s.teams.filter((t) => tally(g, t.id) === top); };
const between = (line, k) => (!line.length ? 'var som helst' : k === 0 ? `före ${line[0].year}` : k === line.length ? `efter ${line[k - 1].year}` : line[k - 1].year === line[k].year ? `${line[k].year}` : `mellan ${line[k - 1].year} och ${line[k].year}`);
function freeGaps(s, g) {
  const taken = new Set(s.teams.map((t) => g.picks[t.id]?.slot).filter(Number.isInteger));
  return Array.from({ length: count(g, g.spot) + 1 }, (_, k) => k).filter((k) => !taken.has(k));
}
// Svaret har stått en stund: den som laddar om sidan då slipper vänta på siffrorna en gång till (.klar i stilmallen).
const done = (g, now) => (g.step === 'reveal' && now - g.revealAt > NEXT_AFTER_MS ? ' klar' : '');

// Ett skivomslag i årtiondets stil, med året i årtiondets bokstäver. Ett foto är sitt eget omslag.
// Ett litet omslag visar årets två sista siffror i stället: ’87, och 87 på det allra minsta. size är sidan i --u.
function disc(c, { size = 99, cls = '', k = '' } = {}) {
  const dec = decadeOf(c.year);
  const y = String(c.year);
  return `<span class="ll-omslag d${dec} v${c.i % 3}${c.file ? ' foto' : ''}${size < 9 ? ' pytte' : size < 12 ? ' trangt' : ''}${cls}"${k ? ` data-k="${k}"` : ''}><img src="${c.file ? `/fotolinjen/${esc(c.file)}.jpg` : cover(dec, c.i % 3)}" alt="" draggable="false"><b>${size < 9 ? y.slice(2) : size < 12 ? `’${y.slice(2)}` : y}</b></span>`;
}
// Bilderna som hör till barnlåtarna (bild i games/latlinjen/latar.js). Namnen är för den som inte ser dem.
export const PICTURES = { ande: 'Ande', apa: 'Apa', arm: 'Muskel', bastu: 'Bastu', bebis: 'Bebis', bjallra: 'Klocka', bjorn: 'Björn', bla: 'Blå boll', cowboy: 'Cowboy', dansare: 'Dans', docka: 'Docka', fiol: 'Fiol', 'flagga-us': 'USA:s flagga', fotboll: 'Fotboll', glad: 'Glad', godis: 'Karamell', gorilla: 'Gorilla', gran: 'Julgran', groda: 'Groda', hast: 'Häst', hona: 'Höna', hund: 'Hund', kanin: 'Kanin', klapp: 'Händer som klappar', ko: 'Ko', krok: 'Fiskekrok', krona: 'Krona', kyckling: 'Kycklingklubba', lask: 'Läsk', lejon: 'Lejon', ljus: 'Ljus', medalj: 'Guldmedalj', mur: 'Tegelstenar', naglar: 'Långa naglar', ogon: 'Ögon', paket: 'Paket', paus: 'Paus', persika: 'Persika', rav: 'Räv', segelbat: 'Segelbåt', selfie: 'Selfie', simmare: 'Simmare', sjojungfru: 'Sjöjungfru', snoflinga: 'Snöflinga', snogubbe: 'Snögubbe', sol: 'Sol', spoke: 'Spöke', stetoskop: 'Stetoskop', stjarna: 'Stjärna', tekanna: 'Tekanna', tiger: 'Tiger', tomte: 'Tomte', tyst: 'Tyst', ubat: 'Gul ubåt', vildsvin: 'Vårtsvin' };
const seen = (g) => g.pics && !g.textOnly; // hörs inte musiken står titeln där, och då behövs ingen bild
const pic = (id) => `<img class="ll-bild" src="/saker/${esc(id)}.webp" alt="${PICTURES[id] ?? ''}" draggable="false">`;
const songName = (g, c) => (g.foto ? esc(c.artist ?? 'Okänd plats') : esc(c.title));
// Titeln utan det som står inom parentes, där det är ont om plats: I Wanna Dance with Somebody.
const songShort = (g, c) => (g.foto ? songName(g, c) : esc(c.title.replace(/\s*\([^)]*\)\s*/g, ' ').trim() || c.title));
// Vem som gjorde något: namnen på dem som sitter vid mobilen, om de har sagt vilka de är.
const who = (s, by) => (by?.ids?.length ? esc(names(s, by.ids)) : by?.name === 'Värden' ? 'Värden' : 'Någon');
// Ansiktena på dem som har röstat, och en not för den som inte har sagt vem hen är.
function voters(s, by, max = 6) {
  const list = [...by.flatMap((b) => b.ids).map((id) => person(s, id)).filter(Boolean).map((p) => `<i data-k="r:${esc(p.id)}">${face(p)}</i>`), ...by.filter((b) => !b.ids.length).map((_, i) => `<i data-k="r:nn${i}"><span class="ans nn">${NOTE}</span></i>`)];
  const shown = list.length > max ? list.slice(0, max - 1) : list;
  return `<span class="ll-roster" data-clip>${shown.join('')}${list.length > shown.length ? `<i class="fler" data-k="r:fler">+${list.length - shown.length}</i>` : ''}</span>`;
}
// Ett tal som byts när svaret har kommit: det gamla står kvar tills dess, så att det inte avslöjar något.
const amount = (key, was, is) => (was === is ? `<b data-k="${key}">${is}</b>` : `<b class="ll-byt" data-k="${key}"><i class="bort">${was}</i><i class="ny">${is}</i></b>`);
const coins = (n) => (n ? `<span class="ll-mynten" data-clip>${COIN.repeat(n)}</span>` : '');

// Året som rullar fram en siffra i taget. Den tredje siffran säger vilket årtionde det är, och då byter allt stil.
const STRIP = '0\n1\n2\n3\n4\n5\n6\n7\n8\n9\n0';
function odometer(g, size) {
  const y = String(g.song.year);
  return `<div class="ll-ar" data-k="ar:${g.round}"${size ? ` style="--ar:calc(${size}*var(--u))"` : ''} data-bild data-clip><span class="ll-ar1" aria-hidden="true">${[0, 1, 2, 3].map((k) => `<i style="--d:${DIGITS[k]}ms"><u>${STRIP}</u><b>${k < 2 ? y[k] : ''}</b></i>`).join('')}</span><span class="ll-ar2 d${decadeOf(g.song.year)}">${y.slice(0, 3)}<i style="--d:${DIGITS[3]}ms"><u aria-hidden="true">${STRIP}</u><b>${y[3]}</b></i></span></div>`;
}
const theWorld = (g, up) => { const d = decadeOf(g.song.year); return `<div class="ll-varld d${d}" data-k="varld:${g.round}" data-clip aria-hidden="true"><img src="${world(d, up)}" alt=""></div>`; };
const night = (up) => `<div class="ll-natt" data-k="natt" data-clip aria-hidden="true"><img src="${sky(up)}" alt=""><img src="${floor(0, up)}" alt=""><img class="takt" src="${floor(1, up)}" alt=""><img class="takt av" src="${floor(2, up)}" alt=""></div>`;

// Hetsar någon laget just nu? Sirenen från lyssningen ska inte bli en höna när svaret kommer.
const heckled = (g) => Boolean(g.rush) && (g.step !== 'reveal' || g.rush.at > g.revealAt);
// En siren medan laget lägger, och en höna när laget inte bestämmer sig.
function hurry(s, g) {
  if (!heckled(g)) return '';
  const hen = g.step === 'reveal';
  const by = g.rush.by.ids.length ? who(s, g.rush.by) : g.rush.team === 'publik' ? 'Publiken' : lag(s, g.rush.team);
  return `<div class="ll-hets ${hen ? 'hona' : 'siren'}" data-k="hets:${g.round}:${g.rush.n}:${hen ? 1 : 0}" data-over data-clip aria-hidden="true">${hen ? HEN : SIREN}<p><b>${hen ? 'Vågar ni inte?' : 'Skynda på!'}</b><span>${by} hetsar</span></p></div>`;
}

// ---------------- surfplattan ----------------
export function stage(s, now) {
  const g = s.latlinjen;
  const up = upright();
  const turns = g.steal && ['listen', 'steal', 'reveal'].includes(g.step);
  const mid = g.step === 'intro' ? intro(s, g, up) : g.step === 'end' ? end(s, g, up) : turns ? turn(s, g, now, up) : together(s, g, now, up);
  return `<div class="ll s-${g.step} ${g.steal ? 'tur' : 'alla'} n${s.teams.length}${slim(s, up) ? ' smal' : ''}${up ? ' upp' : ''}${anyLong(s) ? ' langa' : ''}${g.foto ? ' foto' : ''}${g.choice === 'pick' ? ' rosta' : ''}${done(g, now)}">${night(up)}${g.step === 'reveal' ? theWorld(g, up) : ''}${mid}${hurry(s, g)}</div>`;
}

// Skivan går upp som en sol bakom linjen, och kanten är klockan. Med foton hänger fotot där i stället.
const clock = (g, now) => ring(g.endsAt, g.total ?? 60_000, now, 'll-tid');
const sun = (g, now, size, cls = '', near = '') => (g.foto
  ? `<div class="ll-kort${cls}" data-k="foto:${g.round}"${size ? ` style="--ph:calc(${size}*var(--u))"` : ''}>${g.photo ? `<img src="/fotolinjen/${esc(g.photo)}.jpg" alt="">` : ''}</div>${g.step === 'reveal' ? '' : clock(g, now)}`
  : `<div class="ll-skiva${g.textOnly ? '' : ' snurrar'}" data-k="skiva" data-bred${size ? ` style="--sk:calc(${size}*var(--u))"` : ''}><img src="${record()}" alt="" draggable="false">${clock(g, now)}${near}</div>`);

// En barnlåt: de fyra bilderna svävar runt skivan, så att den yngsta ser dem över bordet. d är skivans mått i --u.
// En fjärdedel av skivan ligger bakom linjen, så bilderna står lite högre än dess mitt.
function around(g, d, up) {
  if (!seen(g)) return '';
  const b = clamp(8.5, up ? d / 2 - 1.5 : d / 2, up ? 15 : 20);
  const x = Math.min(d / 2 + b / 2 + 3, wide() / 2 - b / 2 - 2.6);
  const at = up ? [[-x, -b / 2 - 9.5], [-x, b / 2 - 6.5], [x, -b / 2 - 9.5], [x, b / 2 - 6.5]] : [[-x - b - 3.4, -4], [-x, -4], [x, -4], [x + b + 3.4, -4]];
  return `<div class="ll-bilder" data-k="bilder:${g.round}" style="--b:${b}">${g.options.map((id, k) => `<i data-k="b:${esc(id)}" style="${xy({ x: at[k][0], y: at[k][1] })};--n:${k}">${pic(id)}</i>`).join('')}</div>`;
}
// Låtens namn när svaret har kommit. Har låten en bild står den före, och efter de som kände igen den.
function named(s, g, attrs = '', most = 4) {
  const name = `<p class="ll-latnamn"${seen(g) ? '' : attrs}><b class="${(g.song.title ?? '').length > 26 ? 'lang' : ''}">${songName(g, g.song)}</b>${g.foto ? '' : `<span>${esc(g.song.artist)}</span>`}</p>`;
  if (!seen(g)) return name;
  const ids = (g.knew?.pics ?? []).filter((id) => person(s, id));
  return `<div class="ll-kand" data-k="kand:${g.round}"${attrs}>${pic(g.right)}${name}${ids.length ? voters(s, ids.map((id) => ({ ids: [id] })), most) : ''}</div>`;
}

const RULES = (g) => (g.steal ? [
  [`<span class="ll-tre"><em class="ll-okand">?</em></span>`, `Lägg ${o(g).den} där den hör hemma`],
  [LOCK, 'Rätt? Ta en till, eller lås det ni har'],
  [COIN, 'Fel? Då kan de andra sno den'],
  [SIREN, 'Ni som väntar får hetsa'],
] : [
  [`<span class="ll-tre"><em class="ll-okand">?</em></span>`, `Lägg ${o(g).den} rätt i er linje`],
  [NOTE, `Rätt? Då är ${o(g).den} er`],
  ...(g.music || g.foto ? [[COIN, g.foto ? 'Vet ni var den togs? Då får ni en pollett' : 'Vet ni vem det är? Då får ni en pollett'], [`${COIN}${COIN}${COIN}`, `Tre polletter köper en ${o(g).en}`]] : []),
]);
function intro(s, g, up) {
  const n = s.teams.length;
  const size = up ? (n > 4 ? 9 : 13) : n > 4 ? 9 : n > 3 ? 12 : 16;
  return `<section class="ll-start" data-k="intro"><h1 class="ll-neon">${o(g).name}</h1><p class="ll-mal" data-solo>${o(g).ask} Först till ${g.target} vinner.</p>
    <ol class="ll-sa" data-solo>${RULES(g).map(([pic, text]) => `<li><span class="${pic.startsWith(COIN + COIN) ? 'tre' : ''}">${pic}</span><p>${esc(text)}</p></li>`).join('')}</ol>
    <ol class="ll-borjan" data-solo style="--e:${size}">${s.teams.map((t) => `<li style="--c:${esc(t.color)}" class="${longName(s, t.id) ? 'langt' : ''}">${disc(g.lines[t.id][0], { size })}<p><b>${esc(t.name)}</b>${n > 2 ? '' : `<small>${songShort(g, g.lines[t.id][0])}</small>`}${n > 3 ? '' : faces(s, t.id, { max: 6 })}</p></li>`).join('')}</ol>
    <button class="ll-knapp" data-stage="lok">${g.nextSpot ? `${brief(s, g.nextSpot)} börjar` : 'Starta'}</button></section>`;
}

// Med många lag är skyltarna låga: namnet, låtarna och polletterna på en rad.
const slim = (s, up) => s.teams.length > (up ? 2 : 3);
// Lagens neonskyltar: laget i tur lyser. Under namnet står låtarna, polletterna och vad laget gör just nu.
function signs(s, g, up) {
  const open = g.step === 'reveal';
  const n = s.teams.length;
  const low = slim(s, up);
  return `<ol class="ll-skyltar" data-k="skyltar">${s.teams.map((t) => {
    const p = g.picks[t.id] ?? {};
    const r = g.result?.[t.id];
    const spot = t.id === g.spot;
    const mark = spot ? '' : g.step === 'steal' ? (Number.isInteger(p.slot) ? 'snor!' : !p.locked ? '<i class="ll-tanker"></i>' : !tokens(g, t.id) && p.pass ? 'pank' : 'pass') : g.step === 'listen' && p.phones ? `<span class="ll-smyg" data-clip>${Array.from({ length: Math.min(8, Math.max(p.phones, p.guesses)) }, (_, i) => `<i class="${i < p.guesses ? 'pa' : ''}"></i>`).join('')}</span>` : '';
    return `<li data-k="l:${esc(t.id)}" style="--c:${esc(t.color)}" class="${spot ? 'tur' : ''}${longName(s, t.id) ? ' langt' : ''}${open && r?.stole ? ' tjuv' : ''}" data-solo><h3>${esc(t.name)}</h3>
      <p class="ll-antal">${amount(`n:${g.round}:${open ? 1 : 0}`, count(g, t.id), open ? tally(g, t.id) : count(g, t.id))}<small>av ${g.target}</small></p>${low ? (tokens(g, t.id) ? `<span class="ll-mynten en">${COIN}<b>${tokens(g, t.id)}</b></span>` : '<span></span>') : coins(tokens(g, t.id))}
      ${!low ? `<div class="ll-under">${mark ? `<em>${mark}</em>` : ''}${faces(s, t.id, { max: n === 2 ? 6 : 5 })}</div>` : mark ? `<div class="ll-under"><em>${mark}</em></div>` : ''}</li>`;
  }).join('')}</ol>`;
}

// Hur högt det är mellan skyltarna och linjen, i --u. Skyltarnas och nederkantens höjd står i stilmallen.
function space(s, up, line) {
  const n = s.teams.length;
  const rows = Math.ceil(n / (up ? 2 : n === 4 ? 4 : 3));
  const vote = up && s.latlinjen.choice === 'pick' ? 10 : 0; // på en stående platta tar röstsedeln två rader
  return tall() - 2.4 - (!slim(s, up) ? 17 : rows * (up && anyLong(s) ? 9.6 : 8) + (rows - 1) * 1.8) - (n === 2 ? 0 : 2.6) - line - (up ? 24 + vote : 13);
}
const clamp = (min, x, max) => r2(Math.max(min, Math.min(max, x)));
const lines = (text, size, width) => Math.max(1, Math.ceil((text.length * size * 0.56) / width));

// En i taget: linjen hos laget i tur står på golvet. Alla ser var laget vill lägga låten, och vem som tror vad.
function turn(s, g, now, up) {
  const open = g.step === 'reveal';
  const p = g.picks[g.spot] ?? {};
  const r = g.result?.[g.spot];
  const q = Number.isInteger(p.slot) && !p.buy ? p.slot : open && r?.bought ? r.at : null; // platsen i linjen där låten ligger
  const f = spots(count(g, g.spot) + (q == null && !(open && r && !r.right) ? 0 : 1), up);
  const free = space(s, up, f.high);
  return `${signs(s, g, up)}<section class="ll-mitt" data-k="mitt:${g.round}:${open ? 1 : 0}">${open ? answer(s, g, up, free) : question(s, g, now, up, free)}</section>${shelf(s, g, up, f, q)}<footer class="ll-fot" data-k="fot:${g.round}:${g.step}">${open ? foot(s, g, now) : hint(s, g)}</footer>`;
}
function question(s, g, now, up, free) {
  const p = g.picks[g.spot] ?? {};
  const spot = brief(s, g.spot);
  const others = rivals(s, g);
  const laid = Number.isInteger(p.slot); // annars hann ingen i laget rösta
  const small = g.step === 'steal' ? `${others.length === 1 ? brief(s, others[0].id) : 'Ni andra'}, ${laid ? 'vad tror ni' : 'vet ni'}?` : g.final ? (g.final.lika ? 'Lika i topp' : `Sista chansen för ${spot}`) : g.loose.length ? `${many(g, g.loose.length)} på spel` : s.teams.length > 3 ? `Först till ${g.target}. ${spot} spelar` : `${spot} spelar`;
  const big = p.locking ? `${who(s, p.locking.by)} ${p.buy ? 'köper' : 'låser'}` : g.step === 'steal' ? (laid ? 'Har de rätt?' : 'De hann inte!') : p.buy ? `Köper ${o(g).den}!` : p.held && !p.locked && now - p.held.at < 4000 ? `${who(s, p.held.by)}: Vänta!` : 'Var hamnar den?';
  const song = g.textOnly && g.song ? `<p class="ll-latnamn"><b>${esc(g.song.title)}</b><span>${esc(g.song.artist)}</span></p>` : '';
  // Skivan får stå med en fjärdedel bakom linjen, men ett foto ska synas helt.
  const left = free - (up ? 21 : s.teams.length === 2 ? 0 : 13.5);
  const size = g.foto ? clamp(16, left - 2, up ? 58 : 46) : clamp(18, left + 6, up ? 52 : 46);
  return `<div class="ll-fraga" data-solo><p>${small}</p><h2 class="${big.replace(/<[^>]*>/g, '').length > 19 ? 'lang' : ''}">${big}</h2></div>${sun(g, now, size, '', around(g, size, up))}${song}`;
}
const hint = (s, g) => {
  const others = rivals(s, g);
  if (seen(g) && g.step === 'listen') return `<p class="ll-tips" data-solo>${ASK}<span>Vilken bild hör till låten? Den yngsta svarar i mobilen.</span></p>`;
  const text = g.step === 'steal' ? `${Number.isInteger(g.picks[g.spot]?.slot) ? 'Fel plats? Lägg en pollett på rätt' : 'Lägg en pollett på rätt plats'}, och ${o(g).den} är er.` : `${others.length === 1 ? brief(s, others[0].id) : 'De andra'} gissar i smyg på mobilen, och får hetsa.`;
  return `<p class="ll-tips" data-solo>${g.step === 'steal' ? COIN : SIREN}<span>${text}</span></p>`;
};

// Skivornas platser: en rad på en liggande platta, och rader om högst fem eller sex på en stående. Måtten är i --u,
// x från mitten och y från golvet. Skivorna glider dit de ska, så att linjen gör plats när laget väljer.
const ROW = 8.2; // mellan raderna, där ansiktena står
function spots(n, up) {
  const W = wide();
  const rows = up ? Math.max(1, Math.ceil(n / 6)) : 1;
  const per = Math.max(1, Math.ceil(n / rows));
  const gap = up ? 1.7 : n > 8 ? 1.4 : 2.2;
  const size = Math.min([22, 13.6, 12.5][Math.min(rows, 3) - 1], (W - (up ? 7 : 12)) / per - gap);
  const pitch = size + gap;
  const step = size + ROW;
  const most = Math.floor((W - (up ? 7 : 12) + gap) / pitch + 0.01);
  // Platserna när raden har count skivor. Färre än n ligger mitt på golvet, på så få rader som får plats.
  const grid = (count) => {
    const deep = Math.min(rows, Math.max(1, Math.ceil(count / Math.min(6, most))));
    const across = Math.max(1, rows > 1 ? Math.ceil(count / deep) : count);
    const at = (i) => ({ x: ((i % across) - (across - 1) / 2) * pitch, y: (deep - 1 - Math.floor(i / across) + (rows - deep) / 2) * step });
    // Luckan före skiva nummer i. Efter den sista skivan ligger den vid skivans högra kant.
    const edge = (i) => (i < count ? { x: at(i).x - pitch / 2, y: at(i).y } : { x: at(count - 1).x + pitch / 2, y: at(count - 1).y });
    return { at, edge };
  };
  return { size, pitch, rows, grid, high: rows * size + (rows - 1) * ROW };
}
const r2 = (n) => Math.round(n * 100) / 100;
const xy = ({ x, y }) => `--x:${r2(x)};--y:${r2(y)}`;
function shelf(s, g, up, f, q) {
  const open = g.step === 'reveal';
  const line = g.lines[g.spot] ?? [];
  const p = g.picks[g.spot] ?? {};
  const r = g.result?.[g.spot];
  // Hade laget fel faller låten, och de olåsta skivorna med den. Resten glider ihop och gör plats där låten hör hemma.
  const wrong = Boolean(open && r && !r.right);
  const lost = (c) => Boolean(wrong && r.lost && g.loose.includes(c.i));
  const kept = line.filter((c) => !lost(c));
  const right = wrong ? (r.at === q ? q : homeGap(line, g.song.year, r.at)) : 0;
  const hole = kept.filter((c) => line.indexOf(c) < right).length;
  const before = f.grid(line.length + (q == null ? 0 : 1));
  const after = f.grid(kept.length + 1);
  const gap = (k) => (k === q ? before.at(k) : before.edge(k + (q != null && k > q ? 1 : 0)));
  const home = wrong ? after.at(hole) : null;
  const goal = ({ x, y }) => `;--x2:${r2(x)};--y2:${r2(y)}`;
  const cards = line.map((c, i) => {
    const k = kept.indexOf(c);
    const to = wrong && k >= 0 ? goal(after.at(k < hole ? k : k + 1)) : '';
    return `<div class="ll-plats${g.loose.includes(c.i) ? ' los' : ''}${lost(c) ? ' faller' : to ? ' glider' : ''}" data-k="c:${c.i}"${lost(c) ? ' data-clip' : ''} style="${xy(before.at(q != null && i >= q ? i + 1 : i))}${to};--n:${i % 5}">${disc(c, { size: f.size })}</div>`;
  });
  // Låten ligger som ett frågetecken tills svaret kommer. Då vänds den: den stannar, eller faller.
  const song = q == null ? '' : `<div class="ll-plats ll-lat${open ? (r.right ? ' ratt' : ' fel') : ''}${p.locked ? ' last' : ''}" data-k="lat:${g.round}"${wrong ? ' data-clip' : ''} style="${xy(before.at(q))};--c:${col(s, g.spot)}"><em class="ll-okand">?</em>${open ? disc(g.song, { size: f.size, cls: ' vands' }) : ''}</div>`;
  // Rösterna i laget står vid sin lucka, och ansiktet glider när någon ändrar sig. En tjuvs pollett står sist i samma lucka.
  const a = up && f.rows > 1 ? 6.4 : 7.4;
  const coins = rivals(s, g).filter((t) => Number.isInteger(g.picks[t.id]?.slot));
  const votes = (g.steal ? (p.votes ?? []) : []).map(({ id, by }) => ({ id, list: by.flatMap((b) => (b.ids.length ? b.ids.map((x) => person(s, x)).filter(Boolean) : [null])) }));
  const queue = (k) => {
    const n = (votes.find((v) => v.id === k)?.list.length ?? 0) + (coins.some((t) => g.picks[t.id].slot === k) ? 1 : 0);
    const step = n > 1 ? Math.min(a * 0.8, Math.max(2, (f.pitch - a) / (n - 1))) : 0;
    return { n, x: (j) => gap(k).x + (j - (n - 1) / 2) * step, y: gap(k).y + f.size };
  };
  const small = votes.flatMap(({ id, list }) => list.map((x, j) => ({ key: x ? x.id : `nn${id}:${j}`, html: x ? face(x) : `<span class="ans nn">${NOTE}</span>`, x: queue(id).x(j), y: queue(id).y + 0.9, lead: id === p.slot })))
    .map((v) => `<i class="ll-rost${v.lead ? ' ledar' : ''}" data-k="v:${esc(v.key)}" style="${xy(v)}">${v.html}</i>`).join('');
  const bets = coins.map((t) => {
    const win = Boolean(home && g.result[t.id]?.stole);
    const at = queue(g.picks[t.id].slot);
    return `<div class="ll-bud${open ? (win ? ' glider' : ' bort') : ''}" data-k="b:${esc(t.id)}" style="${xy({ x: at.x(at.n - 1), y: at.y - 3.4 })}${win ? goal({ x: home.x, y: home.y + f.size / 2 - 4 }) : ''};--c:${esc(t.color)}">${COIN}<b>${initial(s, t.id)}</b></div>`;
  }).join('');
  // Platsen där låten hörde hemma. Snodde någon den landar den där först, och annars ligger den kvar som en skugga.
  const stole = thief(s, g);
  const place = home ? `<div class="ll-hemma" data-k="hemma:${g.round}" style="${xy(home)};--c:${stole ? esc(stole.color) : '#FFD166'}"><div class="${stole ? 'll-snodd' : 'll-hade'}"${stole ? ` data-clip style="${away(s, stole.id, home, f.size, up)}"` : ''}>${disc(g.song, { size: f.size })}</div></div>` : '';
  return `<section class="ll-golv" data-k="golv" data-bred style="--e:${r2(f.size)};--hh:${r2(f.high)};--a:calc(${a}*var(--u))">${cards.join('')}${song}${place}${bets}${small ? `<div class="ll-rosterna${open ? ' klart' : ''}" data-k="roster:${g.round}" data-clip>${small}</div>` : ''}</section>`;
}
// Vägen från platsen i linjen till ett lags skylt, i --u. Skyltarna ligger i spalter: se .ll-skyltar i stilmallen.
function away(s, id, from, size, up) {
  const n = s.teams.length;
  const k = s.teams.findIndex((t) => t.id === id);
  const W = wide();
  const cols = up || n === 2 ? 2 : n === 4 ? 4 : 3;
  const x = n === 2 ? (k ? 1 : -1) * (W / 2 - 23) : ((k % cols) - (cols - 1) / 2) * ((W - 6) / cols);
  return `--tx:${r2(x - from.x)};--ty:${r2(from.y + size / 2 + (up ? 32 : 23) + Math.floor(k / cols) * 9.8 - tall())}`;
}
const homeGap = (line, year, at) => { let k = at; while (k > 0 && line[k - 1].year === year) k -= 1; return k; };

// Svaret: året, låten och domen.
function answer(s, g, up, free) {
  const r = g.result?.[g.spot];
  const stole = thief(s, g);
  const win = g.over ? reached(s, g) : [];
  const got = r?.right ? team(s, g.spot) : stole;
  const what = r?.right ? `${brief(s, g.spot)} ${r.bought ? 'köpte' : 'tar'} ${o(g).den}` : stole ? `${brief(s, stole.id)} snor ${o(g).den}` : 'Ingen fick den';
  const tail = win.length && win.some((t) => t.id === got?.id) ? ' och vinner!' : win.length ? `. ${brief(s, win[0].id)} vinner!` : got ? '!' : '.';
  const more = g.final ? (g.final.lika ? `Lika! Nu gäller det att nå ${g.target}.` : `${brief(s, g.final.chans)} får en sista chans.`) : r?.lost ? `${r.lost === 1 ? `Den olåsta ${o(g).den} är` : `${r.lost} olåsta ${o(g).er} är`} borta.` : '';
  // Året tar det som blir kvar när låten och domen har fått sina rader.
  const W = wide() - 16;
  const verdict = `${what}${tail}`;
  const long = verdict.length > (up ? 21 : 27);
  const title = g.foto ? g.song.artist ?? '' : up ? `${g.song.title}, ${g.song.artist}` : g.song.title;
  const text = lines(title, up ? 5.2 : title.length > 26 ? 5.4 : 6.4, seen(g) ? W - 26 : W) * (up ? 6 : 6.6) + (up || g.foto ? 2.4 : 7.6) + lines(verdict, up ? (long ? 5.6 : 7.6) : long ? 5.8 : 7.4, W) * (long ? 6.2 : 8.2) + 6.6 + (more ? lines(more, 4.6, W) * 5.4 + 2.6 : 0);
  const room = free + (s.teams.length === 2 && !up ? 15 : 0);
  // Fotot står bredvid svaret på en liggande platta, och bredvid året på en stående.
  const beside = g.foto && (!up || room - text < 44); // får inte fotot och året plats över varandra står de sida vid sida
  const year = !g.foto ? clamp(12, room - text, up ? Math.min(31, (wide() - 6) / 3) : s.teams.length === 2 ? Math.min(27, (wide() - 88) / 3) : 27) : up ? (beside ? 14 : 16) : clamp(12, room - Math.max(text, 27), 27);
  const height = g.foto ? clamp(16, up ? room - text - (beside ? 0 : 20) : room - year * 1.06 - 2.4, up && !beside ? 46 : up ? 29 : 34) : 0;
  return `${g.foto ? sun(g, null, height, up && !beside ? ' over' : '') : ''}${odometer(g, year)}<div class="ll-svar" data-solo>${named(s, g)}<h2 class="ll-dom${win.length ? ' vinst' : ''}${long ? ' lang' : ''}" style="--c:${got ? esc(got.color) : '#6B5A86'}">${verdict}</h2>${more ? `<p class="ll-mer">${more}</p>` : ''}</div>`;
}
// Vilka som hade hört rätt, i alla lag. Den som var ensam om det när laget hade fel får stå med namn.
const knew = (g) => [...new Set(Object.values(g.knew?.teams ?? {}).flatMap((x) => x.ids))];
function heard(s, g) {
  const ids = knew(g).filter((id) => person(s, id));
  const crowd = g.knew?.crowd?.n ?? 0;
  if (!ids.length && !crowd) return '<span></span>';
  const by = [...ids.map((id) => ({ ids: [id] }))];
  const text = ids.length > 2 ? 'hade rätt' : `${[...(ids.length ? [esc(names(s, ids))] : []), ...(crowd ? ['publiken'] : [])].join(' och ')} hade rätt`;
  return `<p class="ll-visste" data-k="visste:${g.round}" data-solo>${ids.length ? voters(s, by, g.choice === 'pick' ? 5 : 8) : ''}<span>${text[0].toUpperCase()}${text.slice(1)}</span></p>`;
}
const wishes = (g, what) => (g.wish?.votes ?? []).filter((v) => v.id === what).flatMap((v) => v.by);
// Vem laget väntar på när de andra har röstat. Är det fler än två säger namnen inget.
function waitsFor(s, g) {
  const list = g.wish?.waits ?? [];
  if (!list.length || list.length > 2) return '';
  return `Väntar på ${list.every((by) => by.ids.length) ? esc(names(s, list.flatMap((by) => by.ids))) : list.length > 1 ? 'två mobiler' : 'en mobil'}`;
}
function foot(s, g, now) {
  const n = loose(g);
  const right = g.choice === 'pick'
    ? `<div class="ll-val" data-k="val:${g.round}" data-solo style="--c:${col(s, g.spot)}">${g.endsAt ? ring(g.endsAt, g.total ?? 10_000, now, 'll-liten') : ''}<p>${g.wish?.split ? 'Lika! Enas nu!' : waitsFor(s, g) || 'Rösta i mobilen'}</p><i></i><span class="mer">En till${voters(s, wishes(g, 'more'), 3)}</span><span class="las">Lås ${n}${voters(s, wishes(g, 'bank'), 3)}</span></div>`
    : `<button class="ll-knapp sen" data-k="nasta:${g.round}" data-stage="lok">${g.over ? 'Till slutet' : `Nästa ${o(g).en}`}</button>`;
  return `${heard(s, g)}${right}`;
}

// Alla samtidigt: en rad för varje lag. När svaret kommer syns var varje lag lade låten, och sedan vänds den.
function together(s, g, now, up) {
  const open = g.step === 'reveal';
  const n = s.teams.length;
  const W = wide();
  const placed = (t) => open && (g.result[t.id].right || g.result[t.id].placed);
  const most = Math.max(3, ...s.teams.map((t) => count(g, t.id) + (placed(t) ? 1 : 0)));
  // Överst står frågan och svaret, som behöver lika mycket plats i båda stegen, så att raderna inte flyttar sig.
  const rest = (n > 4 ? 2 : 2.8) + (up ? (n > 4 ? 7.4 : 8.3) : 0); // det som inte är skivor i en rad
  const high = (tall() - 18.2 - (up ? 31 : 28)) / n - rest;
  const size = Math.max(5.8, Math.min(high, up ? 17 : 19, (W - (up ? 9 : n > 4 ? 64 : 55)) / most - 1.1));
  const rows = s.teams.map((t, k) => {
    const p = g.picks[t.id] ?? {};
    const r = g.result?.[t.id];
    const cells = (g.lines[t.id] ?? []).map((c) => `<span data-k="c:${c.i}">${disc(c, { size })}</span>`);
    if (placed(t)) cells.splice(r.right && !r.placed ? r.at : r.slot ?? r.at, 0, `<span class="ll-lat ${r.right ? 'ratt' : 'fel'}" data-k="lat:${g.round}"${r.right ? '' : ' data-clip'} style="--k:${k}"><em class="ll-okand">${r.bought ? COIN : '?'}</em>${disc(g.song, { size: size, cls: ' vands' })}</span>`);
    const win = open && g.over && reached(s, g).some((x) => x.id === t.id);
    return `<li data-k="l:${esc(t.id)}" class="${open ? (r.right ? 'ratt' : 'fel') : p.locked ? 'last' : ''}${longName(s, t.id) ? ' langt' : ''}" style="--c:${esc(t.color)};--k:${k}"><div class="ll-lagrad" data-solo><h3>${esc(t.name)}</h3><p class="ll-antal">${amount(`n:${g.round}:${open ? 1 : 0}`, count(g, t.id), open ? tally(g, t.id) : count(g, t.id))}<small>av ${g.target}</small></p>${tokens(g, t.id) ? `<span class="ll-mynten en">${COIN}<b>${tokens(g, t.id)}</b></span>` : ''}<span class="ll-tecken">${open ? (r.right ? (win ? '🏆' : '✓') : '✕') : p.locked ? LOCK : ''}</span></div><div class="ll-rad" data-bred>${cells.join('')}</div></li>`;
  }).join('');
  const win = open && g.over ? reached(s, g) : [];
  const left = tall() - 18.2 - n * (size + rest);
  const name = `${g.foto ? '' : `${g.song?.title}, `}${g.song?.artist ?? ''}`;
  const year = up ? clamp(11, (left - lines(name, 4.8, W - (seen(g) ? 40 : 14)) * 5.6 - 4) / 1.06, win.length || g.foto ? 14 : Math.min(30, (W - 6) / 3)) : clamp(12, left - 3, seen(g) && name.length > 24 ? 17 : 24);
  // Bilderna till en barnlåt: bredvid frågan på en liggande platta, och under den på en stående.
  const four = !open && seen(g) ? `<div class="ll-bilder rad" data-k="bilder:${g.round}">${g.options.map((id, k) => `<i data-k="b:${esc(id)}" style="--n:${k}">${pic(id)}</i>`).join('')}</div>` : '';
  const lead = open
    ? `${g.foto ? sun(g) : ''}${odometer(g, year)}${named(s, g, ' data-solo')}${win.length ? `<h2 class="ll-dom vinst" data-solo>${win.length === 1 ? `${brief(s, win[0].id)} vinner!` : 'Flera lag når målet!'}</h2>` : ''}`
    : `${sun(g, now)}<div class="ll-fraga" data-solo><p>${g.textOnly && g.music ? 'Musiken hörs inte' : seen(g) ? 'Vilken bild hör till låten?' : `Först till ${g.target}`}</p><h2>${g.textOnly ? o(g).ask : 'Var hamnar den?'}</h2>${up ? four : ''}${g.textOnly && g.song ? `<p class="ll-latnamn"><b class="${g.song.title.length > 26 ? 'lang' : ''}">${esc(g.song.title)}</b><span>${esc(g.song.artist)}</span></p>` : ''}</div>${up ? '' : four}`;
  return `<section class="ll-mitt${win.length ? ' med' : ''}" data-k="mitt:${g.round}:${open ? 1 : 0}">${lead}</section><ol class="ll-rader" data-k="rader" style="--e:${r2(size)}">${rows}</ol>${open ? `<footer class="ll-fot" data-k="fot:${g.round}">${heard(s, g)}<button class="ll-knapp sen" data-stage="lok">${g.over ? 'Till slutet' : `Nästa ${o(g).en}`}</button></footer>` : ''}`;
}

// ---------------- slutet ----------------
// Rubriken, meningen efter namnet eller "Du", och samma sak kort till väggen på plattan.
const SPECIAL = {
  ensam: ['Lyssna på mig!', (g, n) => `hade rätt ${n === 1 ? 'en gång' : `${n} gånger`} när laget hade fel`, (g, n) => `ensam rätt ${n === 1 ? 'en gång' : `${n} gånger`}`],
  tjuv: ['Låttjuven', (g, n) => `snodde ${many(g, n)}`, (g, n) => `snodde ${many(g, n)}`],
  bild: ['Låtdetektiven', (g, n) => `kände igen ${n} barnlåtar`, (g, n) => `${n} barnlåtar`],
  artist: ['Artistkoll', (g, n) => (g.foto ? `visste var ${n} bilder togs` : `kände igen ${n} artister`), (g, n) => `${n} ${g.foto ? 'platser' : 'artister'}`],
  hets: ['Hetsaren', (g, n) => `hetsade ${n} gånger`, (g, n) => `hetsade ${n} gånger`],
  mod: ['Vågade mest', (g, n) => `ville ta en till ${n} gånger`, (g, n) => `en till, ${n} gånger`],
};
const lover = (f, several) => decadeName(f.dec).replace('-talet', several ? '-talister' : '-talist');
const badge = (f) => `<span class="ll-omslag d${decadeOf(f.dec)} v0 marke" data-clip data-bild><img src="${cover(decadeOf(f.dec), 0)}" alt=""><b>${decadeOf(f.dec)}</b></span>`;
function ear(s, g) {
  const b = g.ears?.best;
  const ids = (b?.ids ?? []).filter((id) => person(s, id));
  const n = ids.length;
  if (!n) return '';
  const title = g.foto ? (n > 1 ? 'Kvällens minnen' : 'Kvällens minne') : n > 1 ? 'Kvällens öron' : 'Kvällens öra';
  const score = `${b.right} rätt av ${b.n}`;
  const name = n > 6 ? `${esc(names(s, ids.slice(0, 1)))} och ${n - 1} till` : esc(names(s, ids));
  if (n > 1) return `<li class="guld bred" data-k="ora"><span class="ll-pers rad">${ids.slice(0, 6).map((id) => face(person(s, id))).join('')}</span><p><b>${name}</b><span>${title}, <em>${score}</em></span></p></li>`;
  return `<li class="guld" data-k="ora"><span class="ll-pers utan">${face(person(s, ids[0]))}</span><p><b class="${name.length > 9 ? 'lang' : ''}">${name}</b><span>${title}</span><small>${score}</small></p></li>`;
}
// Var och en på väggen: ansiktet framför en skiva från årtiondet hen kan bäst, och det hen utmärkte sig med.
function wall(s, g, max, brief = false) {
  const best = new Set(g.ears?.best?.ids ?? []);
  const one = new Map((g.ears?.folk ?? []).filter((f) => !best.has(f.id)).map((f) => [f.id, { id: f.id, f }]));
  for (const x of g.ears?.special ?? []) one.set(x.id, { ...one.get(x.id), id: x.id, x });
  return [...one.values()].filter((e) => person(s, e.id)).sort((a, b) => Boolean(b.x) - Boolean(a.x)).slice(0, max).map((e) => {
    const p = person(s, e.id);
    const [title, long, short] = e.x ? SPECIAL[e.x.kind] : [g.foto ? 'Gott minne' : lover(e.f)];
    const line = e.x ? (brief ? short : long)(g, e.x.n) : `${e.f.right} rätt`;
    return `<li data-k="f:${esc(e.id)}" style="--c:${col(s, p.team)}"><span class="ll-pers${e.f && !g.foto ? '' : ' utan'}">${e.f && !g.foto ? badge(e.f) : ''}${face(p)}</span><p><b class="${p.name.length > 9 ? 'lang' : ''}">${esc(p.name)}</b><span${title.length > 11 ? ' class="lang"' : ''}>${esc(title)}</span><small>${esc(line)}</small></p></li>`;
  }).join('');
}
function end(s, g, up) {
  const top = g.standings.filter((r) => r.place === 1);
  const champs = top.map((r) => `<span style="color:${col(s, r.team)}">${brief(s, r.team)}</span>`);
  const title = champs.length > 1 ? `${champs.slice(0, -1).join(', ')} och ${champs[champs.length - 1]} delar segern!` : `${champs[0]} vinner!`;
  const n = s.teams.length;
  const line = g.lines[top[0].team] ?? [];
  const size = Math.min(up ? 14 : 15, (wide() - 14) / Math.max(4, up ? Math.ceil(line.length / 2) : line.length) - 1.2);
  const gold = ear(s, g);
  const cells = !gold ? 0 : gold.includes('guld bred') ? 3 : 1; // en delad titel tar en hel rad
  const people = wall(s, g, (n > 3 && !up ? 8 : 12) - Math.max(1, cells), true);
  const crowd = people.split('<li ').length - 1 + cells; // hur många rutor det är på väggen
  const tight = n > 3 || crowd > (up && n < 3 && top.length < 2 ? 8 : 6); // får de inte plats i full storlek blir de små
  return `${konfetti('slut', s.teams.map((t) => t.color).concat('#FFD166', '#4DE8FF', '#FF5FA8'), 56)}<section class="ll-slut" data-k="slut"><h1 data-solo class="${top.length > 1 ? (title.replace(/<[^>]*>/g, '').length > 44 ? 'flera lang' : 'flera') : ''}">${title}</h1>
    <div class="ll-vinnare" data-bred style="--e:${r2(size)};--c:${col(s, top[0].team)}">${line.map((c, i) => `<span style="--n:${i}">${disc(c, { size })}</span>`).join('')}</div>
    ${crowd
      ? `<ol class="ll-stall" data-solo>${g.standings.map((r) => `<li style="--c:${col(s, r.team)}" class="p${Math.min(3, r.place)}"><b>${esc(team(s, r.team)?.name)}</b><strong>${r.score}</strong></li>`).join('')}</ol><ol class="ll-folk${tight ? ' manga' : ''}" data-solo>${gold}${people}</ol>`
      : `<ol class="ll-pris" data-solo>${g.standings.map((r) => `<li style="--c:${col(s, r.team)}" class="p${Math.min(3, r.place)}"><strong>${r.score}</strong><p><b>${esc(team(s, r.team)?.name)}</b><span>${esc(g.awards[r.team].text)}</span></p></li>`).join('')}</ol>`}</section>`;
}

// ---------------- mobilen ----------------
export function player(s, now) {
  const g = s.latlinjen;
  const mine = s.me.role === 'team' ? s.me.team : null;
  const open = g.step === 'reveal';
  // En lång linje tar plats: då får fotot vara mindre.
  const long = g.foto && (g.lines[g.steal ? g.spot : mine] ?? []).length > 5;
  const mid = { intro: pintro, listen: plisten, steal: psteal, reveal: preveal, end: pend }[g.step](s, g, now, mine);
  return `<div class="lm s-${g.step}${long ? ' lang' : ''}${done(g, now)}" style="--c:${mine ? col(s, mine) : '#8A6BD8'}">
    <div class="lm-bak" data-k="bak" data-clip aria-hidden="true"><img src="${sky(true)}" alt=""><img src="${floor(0, true)}" alt=""></div>${open ? theWorld(g, true) : ''}
    <header class="lm-topp" data-k="topp"><b class="${mine && longName(s, mine) ? 'langt' : ''}">${mine ? esc(team(s, mine)?.name) : 'Publik'}</b>${mine && g.step !== 'intro' ? `${coins(tokens(g, mine))}<span class="ll-antal">${amount(`n:${g.round}:${open ? 1 : 0}`, count(g, mine), open ? tally(g, mine) : count(g, mine))}<small>av ${g.target}</small></span>` : ''}</header>
    ${mid}${hurry(s, g)}</div>`;
}

const shelfRow = (list, { lost = [], extra = null } = {}) => { const n = list.length + (extra ? 1 : 0); const cells = list.map((c) => `<span class="${lost.includes(c.i) ? 'los' : ''}" data-k="h:${c.i}">${disc(c)}</span>`); if (extra) cells.splice(extra.at, 0, `<span class="ny" data-k="h:ny">${disc(extra.c)}</span>`); return `<div class="lm-hylla${n > 10 ? ' full' : ''}">${cells.join('')}</div>`; };

function pintro(s, g, now, mine) {
  return `<h1 class="ll-neon${g.foto ? ' foto' : ''}">${o(g).name}</h1><p class="lm-text">${o(g).ask} Först till ${g.target} vinner.</p>
    ${mine ? `<section class="lm-ruta lm-start" data-k="start">${disc(g.lines[mine][0])}<p><small>Er första ${o(g).en}</small><b>${songName(g, g.lines[mine][0])}</b>${g.foto ? '' : `<span>${esc(g.lines[mine][0].artist)}</span>`}</p></section>` : ''}
    <ol class="lm-sa">${RULES(g).map(([pic, text]) => `<li><span class="${pic.startsWith(COIN + COIN) ? 'tre' : ''}">${pic}</span><p>${esc(text)}</p></li>`).join('')}</ol>
    <p class="lm-text">${mine ? 'Alla i laget röstar på sin mobil. Flest röster gäller.' : g.steal ? 'Du gissar med i smyg, och får hetsa laget som spelar.' : 'Du tittar på.'}</p>${g.nextSpot ? `<p class="lm-borjar">${g.nextSpot === mine ? 'Ni börjar!' : `${lag(s, g.nextSpot)} börjar`}</p>` : ''}`;
}

// Frågan överst, med skivan som klocka. Ett foto får hela bredden, och klockan står för sig. Hörs låten inte står den här.
function ask(g, now, title, text = '') {
  const says = `<div><h2>${title}</h2>${text ? `<p>${text}</p>` : ''}</div>`;
  if (g.foto) return `<section class="lm-fraga" data-k="fraga:${g.round}"><div class="lm-klocka" data-k="klocka">${clock(g, now)}</div>${says}</section>${photo(g)}`;
  return `<section class="lm-fraga" data-k="fraga:${g.round}"><div class="ll-skiva${g.textOnly ? '' : ' snurrar'}" data-k="skiva" data-bred><img src="${record()}" alt="">${clock(g, now)}</div>${says}</section>${g.textOnly && g.song ? `<p class="ll-latnamn" data-k="namn"><b>${esc(g.song.title)}</b><span>${esc(g.song.artist)}</span></p>` : ''}`;
}
const photo = (g) => (g.photo ? `<div class="ll-kort" data-k="foto:${g.round}"><img src="/fotolinjen/${esc(g.photo)}.jpg" alt=""></div>` : '');

// Namnen under en lucka: alla om de ryms, annars den första och hur många till.
function fewer(s, ids) {
  const all = names(s, ids);
  return all.length < 18 || ids.length < 2 ? all : `${names(s, ids.slice(0, 1))} +${ids.length - 1}`;
}
// Luckorna i en linje. Varje knapp visar skivan före och skivan efter, och ansiktena på dem i laget som tror på den.
function gaps(s, g, line, { votes = [], mine = null, lead = null, flags = {}, open = () => true, team: t = '' }) {
  return `<div class="lm-luckor" data-k="luckor:${g.round}">${Array.from({ length: line.length + 1 }, (_, k) => {
    const by = votes.find((v) => v.id === k)?.by ?? [];
    const can = open(k);
    const label = fewer(s, by.flatMap((b) => b.ids));
    const inner = `<span>${k ? disc(line[k - 1]) : `<em>${line.length ? 'Före' : 'Här'}</em>`}</span><span class="mitt">${by.length ? voters(s, by, 3) : flags[k] ?? `<i class="pil" aria-hidden="true"></i>`}</span><span>${k < line.length ? disc(line[k]) : `<em>${line.length ? 'Efter' : ''}</em>`}</span>${label ? `<small>${esc(label)}</small>` : ''}`;
    return can ? `<button class="lm-lucka${k === lead ? ' ledar' : ''}${k === mine ? ' min' : ''}" data-k="g:${k}" data-do="place" data-slot="${k}"${t ? ` data-team="${esc(t)}"` : ''}>${inner}</button>` : `<div class="lm-lucka tagen" data-k="g:${k}">${inner}</div>`;
  }).join('')}</div>`;
}
// Frågan om låten: vem artisten är, eller vilken bild som hör till en barnlåt.
const quiz = (s, g, p, title) => (!g.options.length || g.textOnly ? '' : g.pics ? pictures(s, g, p) : `<section class="lm-vem" data-k="vem:${g.round}"><h3>${o(g).vem} <small>${title}</small></h3><div>${g.options.map((name) => { const by = (p.names ?? []).find((v) => v.id === name)?.by ?? []; return `<button class="${p.artist === name ? 'ledar' : ''}${p.mine?.artist === name ? ' min' : ''}" data-k="a:${esc(name)}" data-do="artist" data-name="${esc(name)}"><b class="${name.length > 18 ? 'lang' : ''}">${esc(name)}</b>${by.length ? voters(s, by, 4) : ''}</button>`; }).join('')}</div></section>`);
const asked = (g, p) => p.quiz || seen(g); // artisten gissar bara de som kan få en pollett, men bilden alla
const pictures = (s, g, p) => `<section class="lm-vem lm-bilder" data-k="vem:${g.round}"><h3>Vilken bild hör till låten? <small>${p.quiz === false ? 'Den yngsta gissar med.' : `Den yngsta svarar. Rätt ger ${COIN}`}</small></h3><div>${g.options.map((id) => { const by = (p.names ?? []).find((v) => v.id === id)?.by ?? []; return `<button class="${p.artist === id ? 'ledar' : ''}${p.mine?.artist === id ? ' min' : ''}" data-k="a:${esc(id)}" data-do="artist" data-name="${esc(id)}">${pic(id)}${by.length ? voters(s, by, 3) : ''}</button>`; }).join('')}</div></section>`;

// Bilderna står före linjen, så att den yngsta ser dem utan att rulla. Artisten är för den som hinner, och står efter.
const both = (g, line, question) => (seen(g) ? `${question}${line}` : `${line}${question}`);

// Låsknappen. Tror alla lika låses det genast. Annars har de andra tre sekunder på sig att säga vänta.
function lockBar(s, g, p, line) {
  if (p.locking) return `<div class="lm-fot lm-laser" data-k="laser:${p.locking.until}"><p>${who(s, p.locking.by)} ${p.buy ? `köper ${o(g).den}` : `låser ${between(line, p.slot)}`}</p><button class="lm-stor vanta" data-do="hold"><b>Vänta!</b></button><i></i></div>`;
  const top = (p.votes ?? []).find((v) => v.id === p.slot)?.by.length ?? 0;
  const all = (p.votes ?? []).reduce((n, v) => n + v.by.length, 0);
  const can = Number.isInteger(p.slot) || p.buy;
  const agree = p.phones < 2 || p.buy || (top === all && all >= p.phones);
  const text = p.buy ? `Köp ${o(g).den}` : agree ? 'Lås' : 'Lås ändå';
  const sub = !can ? '' : p.buy ? 'tre polletter' : p.phones < 2 || agree ? between(line, p.slot) : top < all ? `${top} av ${all} tror ${between(line, p.slot)}` : `${all} av ${p.phones} har röstat`;
  const held = p.held && !p.locking ? `<p class="lm-vanta" data-k="vantade:${p.held.at}">${who(s, p.held.by)}: Vänta!</p>` : '';
  return `<div class="lm-fot" data-k="fot">${held}<button class="lm-stor" data-do="lock"${can ? '' : ' disabled'}>${can ? `${LOCK}<b>${text}</b><small>${sub}</small>` : `<b>Tryck där ${o(g).den} hör hemma</b>`}</button></div>`;
}
const buyButton = (g, mine, p) => (tokens(g, mine) >= g.buy ? `<button class="lm-liten${p.buy ? ' pa' : ''}" data-do="buy" data-on="${p.buy ? 0 : 1}">${COIN}<span>${p.buy ? 'Ångra köpet' : `Köp ${o(g).den} för tre polletter`}</span></button>` : '');

// Hetsa: knappen tänds när laget har hört låten en stund, och slocknar när de redan har bråttom (RUSH i game.js).
function rushBar(g, now, mine) {
  const key = mine ?? 'publik';
  const hen = g.step === 'reveal';
  if (g.rushes >= RUSH_MAX && !g.rushed.includes(key)) return `<div class="lm-fot tunn" data-k="hetsat"><p>De har redan hetsats två gånger på den här låten.</p></div>`;
  if (g.rushed.includes(key)) return `<div class="lm-fot tunn" data-k="hetsat"><p>${mine ? 'Ni' : 'Publiken'} har hetsat i den här turen.</p></div>`;
  const from = hen ? CHOICE_MS - (now - g.revealAt) : RUSH_AFTER_MS - (now - g.at);
  const to = g.endsAt ? g.endsAt - now - (hen ? 4_000 : g.rushes ? RUSH_AGAIN_MS : RUSH_LEAST_MS) : null;
  return `<div class="lm-fot" data-fix="hetsa:${g.round}:${g.endsAt}:${hen}"><button class="lm-stor hetsa" data-do="rush" style="--in:${Math.max(0, Math.round(from))}ms${to == null ? '' : `;--ut:${Math.max(0, Math.round(to))}ms`}">${hen ? HEN : SIREN}<b>${hen ? 'Vågar ni inte?' : 'Hetsa dem!'}</b><small>${hen && !g.endsAt ? 'De får tio sekunder' : 'De får halva tiden'}</small></button></div>`;
}

function plisten(s, g, now, mine) {
  const p = mine ? g.picks[mine] : null;
  if (!g.steal) return mine ? pown(s, g, now, mine, p) : `${ask(g, now, 'Var hamnar den?', 'Alla lag lägger den i sin egen linje.')}${boards(s, g)}`;
  const line = g.lines[g.spot] ?? [];
  if (mine === g.spot) return pown(s, g, now, mine, p, true);
  // Lagen som väntar och publiken gissar i smyg på samma linje.
  const spot = g.picks[g.spot] ?? {};
  const own = mine ? p.mine?.slot ?? null : g.crowd.mine;
  const flags = Number.isInteger(spot.slot) ? { [spot.slot]: `<i class="flagga" style="--c:${col(s, g.spot)}">${NOTE}</i>` } : {};
  const votes = mine ? p.votes ?? [] : own == null ? [] : [{ id: own, by: [{ ids: [], name: '' }] }];
  const text = !mine ? `Gissa du också: var hör ${o(g).den} hemma?` : seen(g) ? 'Gissa i smyg: bilden, och var låten hör hemma.' : `Gissa i smyg: var hör ${o(g).den} hemma?`;
  return `${ask(g, now, `${brief(s, g.spot)} spelar`, text)}${both(g, gaps(s, g, line, { votes, mine: own, lead: mine ? p.guess : own, flags }), mine && asked(g, p) ? quiz(s, g, p, 'Rätt ger en ny pollett') : '')}${rushBar(g, now, mine)}`;
}
// Laget lägger låten i sin egen linje.
function pown(s, g, now, mine, p, turnNow = false) {
  const line = g.lines[mine] ?? [];
  if (p.locked) {
    const ready = Object.values(g.picks).filter((x) => x.locked).length;
    return `${ask(g, now, 'Låst!', p.buy ? `Ni köper ${o(g).den}.` : `Ni lade den ${between(line, p.slot)}.`)}<p class="lm-text">${ready} av ${s.teams.length} lag är klara.</p>${both(g, shelfRow(line), quiz(s, g, p, 'Rätt ger en pollett'))}`;
  }
  const title = turnNow ? 'Er tur!' : 'Var hamnar den?';
  const text = seen(g) ? 'Välj bilden, och var låten hör hemma.' : p.phones > 1 ? 'Rösta på var den hör hemma.' : `Tryck där ${o(g).den} hör hemma.`;
  const own = p.buy ? shelfRow(line) : gaps(s, g, line, { votes: p.votes ?? [], mine: p.mine?.slot ?? null, lead: p.slot });
  return `${ask(g, now, title, p.buy ? `Ni köper ${o(g).den} för tre polletter.` : text)}${both(g, own, quiz(s, g, p, 'Rätt ger en pollett'))}${buyButton(g, mine, p)}${lockBar(s, g, p, line)}`;
}

function psteal(s, g, now, mine) {
  const line = g.lines[g.spot] ?? [];
  const spot = g.picks[g.spot] ?? {};
  const p = mine ? g.picks[mine] : null;
  const flag = (id) => `<i class="flagga" style="--c:${col(s, id)}">${id === g.spot ? NOTE : COIN}</i>`;
  const flags = Object.fromEntries(s.teams.filter((t) => Number.isInteger(g.picks[t.id]?.slot) && !(t.id === g.spot && spot.buy)).map((t) => [g.picks[t.id].slot, flag(t.id)]));
  const laid = Number.isInteger(spot.slot);
  const where = laid ? `De lade den ${between(line, spot.slot)}.` : `De lade inte ${o(g).den} någonstans.`;
  const head = laid ? `Har ${brief(s, g.spot)} rätt?` : `${brief(s, g.spot)} hann inte`;
  const map = (more = {}) => gaps(s, g, line, { flags, open: () => false, ...more });
  if (!mine) return `${ask(g, now, head, where)}${map()}`;
  if (mine === g.spot) return `${ask(g, now, 'Snor de den?', 'De andra får utmana er.')}${quiz(s, g, p, 'Rätt ger en pollett')}${map()}`;
  if (p.locked) return `${ask(g, now, Number.isInteger(p.slot) ? 'Er pollett ligger!' : tokens(g, mine) ? 'Ni står över' : 'Ni har ingen pollett', Number.isInteger(p.slot) ? `Ni tror ${between(line, p.slot)}.` : where)}${both(g, map(), asked(g, p) ? quiz(s, g, p, 'Rätt ger en ny pollett') : '')}`;
  const free = freeGaps(s, g);
  const can = free.includes(p.guess);
  // Tror bara några i laget på en annan plats står det vilka: de andra får avgöra om de litar på dem.
  const count = (list) => list.reduce((n, v) => n + v.by.length, 0);
  const by = (p.votes ?? []).filter((v) => v.id === p.guess);
  const ids = by.flatMap((v) => v.by).flatMap((b) => b.ids);
  const said = can ? `${count(by) === count(p.votes) ? 'Ni gissade' : ids.length ? `${esc(fewer(s, ids))} tror` : 'Någon tror'} ${between(line, p.guess)}.` : p.votes?.length ? 'Ni gissade likadant som de.' : where;
  const steal = wishesOf(p, 'steal');
  const pass = wishesOf(p, 'pass');
  const own = gaps(s, g, line, { votes: p.votes ?? [], mine: p.mine?.slot ?? null, lead: can ? p.guess : null, flags, open: (k) => free.includes(k) });
  return `${ask(g, now, head, said)}${both(g, own, asked(g, p) ? quiz(s, g, p, 'Rätt ger en ny pollett') : '')}<div class="lm-fot tva" data-k="sno"><button class="lm-stor sno${p.mine?.want === 'steal' ? ' min' : ''}" data-do="steal"${can ? '' : ' disabled'}>${COIN}<b>Sno den</b><small>${can ? 'kostar en pollett' : 'välj plats först'}</small>${steal.length ? voters(s, steal, 4) : ''}</button><button class="lm-stor latt${p.mine?.want === 'pass' ? ' min' : ''}" data-do="pass"><b>${laid ? 'De har rätt' : 'Vi vet inte'}</b><small>stå över</small>${pass.length ? voters(s, pass, 4) : ''}</button></div>`;
}
const wishesOf = (p, what) => (p.wants ?? []).find((v) => v.id === what)?.by ?? [];

// Domen på mobilen: rubriken, en rad till, och om det gick bra för det egna laget.
function ruling(s, g, mine) {
  const { den } = o(g);
  const r = mine ? g.result?.[mine] : null;
  const spot = g.result?.[g.spot];
  const stole = thief(s, g);
  const theft = stole ? `${lag(s, stole.id)} snodde den` : '';
  if (r && (!g.steal || mine === g.spot)) {
    const head = r.bought ? 'Köpt!' : r.right ? 'Rätt!' : r.placed ? 'Fel plats' : 'Ingen plats vald';
    if (r.right) return { good: true, head, text: '' };
    if (!g.steal) return { head, text: r.placed ? `Ni lade den ${between(g.lines[mine] ?? [], r.slot)}.` : '' };
    const gone = r.lost === 1 ? `Den olåsta ${den} är borta.` : r.lost ? `${r.lost} olåsta är borta.` : '';
    return { head, text: [theft && `${theft}.`, gone].filter(Boolean).join(' ') || 'Ni förlorade inget.' };
  }
  if (r?.stole) return { good: true, head: `Ni snodde ${den}!`, text: `${lag(s, g.spot)} lade den fel.` };
  const theirs = spot?.right ? `${lag(s, g.spot)} ${spot.bought ? `köpte ${den}` : 'hade rätt'}` : '';
  if (r?.challenged) return { head: 'Polletten låg fel', text: theirs ? `${theirs}.` : '' };
  return { head: g.steal ? theirs || theft || 'Ingen fick den' : 'Svaret', text: '' };
}

// Hur det gick med frågan om låten: artisten, bilden eller platsen.
function known(g, r) {
  const more = r.token ? ': en pollett till' : r.quiz === false ? '!' : ', men ni har redan fem';
  if (r.artist) return `<p class="lm-artist ratt">${COIN}<span>${g.pics ? 'Rätt bild' : o(g).ratt}${more}</span></p>`;
  return g.foto ? '' : `<p class="lm-artist"><span>${g.pics ? `Rätt bild var ${pic(g.right)}` : `Det var ${esc(g.right)}.`}</span></p>`;
}
// Svaret, i samma takt som surfplattan: siffrorna, årtiondet, domen och sedan valet.
function preveal(s, g, now, mine) {
  const r = mine ? g.result?.[mine] : null;
  const isSpot = mine === g.spot;
  const line = mine ? g.lines[mine] ?? [] : [];
  const win = g.over ? reached(s, g) : [];
  const guessed = !mine && g.steal && g.crowd.mine != null; // en i publiken som gissade med
  const { good = guessed && g.crowd.right, head, text } = ruling(s, g, mine);
  const art = r && (g.music || g.foto) && !g.textOnly && (!g.steal || r.quiz || (g.pics && r.artist)) ? known(g, r) : '';
  const ids = mine ? (g.knew?.teams?.[mine]?.ids ?? []).filter((id) => person(s, id)) : [];
  const own = mine ? g.picks[mine]?.votes ?? [] : [];
  const phones = own.reduce((n, v) => n + v.by.length, 0);
  // Mot sitt eget lag: då syns det vem de borde ha lyssnat på.
  const lone = ids.length && phones > 1 && !r.right && (isSpot || !g.steal);
  const k = g.knew?.teams?.[mine];
  const heardIt = k?.n > 1 && k.n === k.of ? 'Alla hade rätt!' : `${esc(names(s, ids))} hade rätt${lone ? `. Lyssna på ${ids.length === 1 ? esc(names(s, ids)) : 'dem'} nästa gång!` : ''}`;
  const ear = ids.length && phones > 1 ? `<p class="lm-visste">${voters(s, ids.map((id) => ({ ids: [id] })), 6)}<span>${heardIt}</span></p>` : '';
  const crowd = guessed ? `<p class="lm-visste"><span>${g.crowd.right ? 'Du gissade rätt!' : `Du gissade ${between(g.lines[g.spot] ?? [], g.crowd.mine)}.`}</span></p>` : '';
  const over = win.length ? `<p class="lm-stort">${win.length === 1 ? lag(s, win[0].id) : `${win.length} lag`} ${win.length === 1 ? 'vinner' : 'når målet'}!</p>` : g.final ? `<p class="lm-stort">${g.final.lika ? `Lika! Nu gäller det att nå ${g.target}.` : g.final.chans === mine ? 'Ni får en sista chans!' : `${lag(s, g.final.chans)} får en sista chans.`}</p>` : '';
  const lost = r?.lost ? g.loose : [];
  return `<section class="lm-ar" data-k="ar:${g.round}">${g.foto ? photo(g) : ''}${odometer(g)}${named(s, g, '', 3)}</section>
    <div class="lm-sen" data-k="sen:${g.round}"><section class="lm-ruta lm-dom${good ? ' ratt' : ''}"><h2>${head}</h2>${text ? `<p>${text}</p>` : ''}${ear}${crowd}${art}${over}</section>
    ${mine ? `<section class="lm-ruta" data-k="linje"><h3>Er linje</h3>${shelfRow(line.filter((c) => !lost.includes(c.i)), { lost: isSpot ? g.loose : [], extra: r.right ? { at: r.at, c: g.song } : null })}</section>` : boards(s, g)}</div>${pchoice(s, g, now, mine, isSpot)}`;
}
// Vem som spelar nästa låt. Det laget startar den i sin mobil. Raden kommer efter domen, så att den inte avslöjar den.
function upnext(s, g, now, mine) {
  if (!g.nextSpot) return '';
  const soon = `style="--in:${Math.max(0, NEXT_AFTER_MS + 200 - (now - g.revealAt))}ms"`;
  return mine === g.nextSpot
    ? `<div class="lm-fot lm-redo" data-fix="redo:${g.round}" ${soon}><button class="lm-stor" data-do="ready"><b>Vi är redo!</b><small>${g.final?.chans === mine ? 'Er sista chans' : `Nästa ${o(g).en} är er`}</small></button></div>`
    : `<div class="lm-fot lm-redo tunn" data-fix="redo:${g.round}" ${soon}><p>${lag(s, g.nextSpot)} spelar nästa ${o(g).en}.</p></div>`;
}
// Valet efter ett rätt svar. Det ligger längst ner, så att knapparna syns utan att bläddra.
function pchoice(s, g, now, mine, isSpot) {
  if (g.choice !== 'pick') return upnext(s, g, now, mine);
  const n = loose(g);
  const tick = g.endsAt ? ring(g.endsAt, g.total ?? 10_000, now, 'll-liten') : '';
  if (!isSpot) return `<section class="lm-ruta lm-vantar lm-val" data-k="vantar">${tick}<p>${lag(s, g.spot)} väljer: ta en till, eller låsa ${many(g, n)}?</p></section>${rushBar(g, now, mine)}`;
  const more = wishes(g, 'more');
  const bank = wishes(g, 'bank');
  const wait = g.wish?.split ? '' : g.wish?.mine ? waitsFor(s, g) : g.wish?.waits?.length === 1 ? 'De andra väntar på dig!' : '';
  const risk = n === 1 ? `Har ni fel på nästa är den här ${o(g).den} borta.` : `Har ni fel på nästa är alla ${n} olåsta borta.`;
  return `<div class="lm-fot tva lm-val" data-k="valj:${g.round}"><div class="lm-varfor">${tick}<p>${wait ? `<b class="vem">${wait}</b>` : `<b>${g.wish?.split ? 'Ni står lika. Enas!' : 'Vågar ni ta en till?'}</b>`}${risk}</p></div>
    <button class="lm-stor mer${g.wish?.mine === 'more' ? ' min' : ''}" data-do="more"><b>En till</b><small>${g.tempo === 'lugn' ? 'allt eller inget' : `på ${g.moreMs / 1000} sekunder`}</small>${more.length ? voters(s, more, 4) : ''}</button>
    <button class="lm-stor bank${g.wish?.mine === 'bank' ? ' min' : ''}" data-do="bank">${LOCK}<b>Lås ${n}</b><small>${n === 1 ? 'säker för alltid' : 'säkra för alltid'}</small>${bank.length ? voters(s, bank, 4) : ''}</button></div>`;
}
const boards = (s, g) => `<ol class="lm-stall" data-k="stall">${s.teams.map((t) => `<li style="--c:${esc(t.color)}"><b>${esc(t.name)}</b><span>${tally(g, t.id)} av ${g.target}</span></li>`).join('')}</ol>`;

function pend(s, g, now, mine) {
  const own = (s.people ?? []).filter((p) => p.team === mine && p.mine);
  const ids = own.length ? own.map((p) => p.id) : [];
  const f = g.ears?.folk?.find((x) => ids.includes(x.id));
  const spec = (g.ears?.special ?? []).filter((x) => ids.includes(x.id));
  const won = mine && g.standings.some((r) => r.team === mine && r.place === 1);
  const several = ids.length > 1;
  return `${won ? konfetti('slut', [col(s, mine), '#FFD166', '#4DE8FF', '#FF5FA8'], 36) : ''}<h1 class="lm-vinst">${winners(s, g.standings)}!</h1>
    ${f && !g.foto ? `<section class="lm-ruta lm-talist" data-k="talist">${badge(f)}<p><small>${several ? 'Ni är' : 'Du är'}</small><b>${lover(f, several)}</b><span>${f.in} rätt från ${decadeName(f.dec)}, <em>${f.right} rätt i allt</em></span></p></section>` : ''}
    ${spec.map((x) => `<section class="lm-ruta lm-pris" data-k="pris:${esc(x.id)}">${face(person(s, x.id))}<p><b>${SPECIAL[x.kind][0]}</b><span>${several ? esc(person(s, x.id).name) : 'Du'} ${SPECIAL[x.kind][1](g, x.n)}</span></p></section>`).join('')}
    ${mine ? `<p class="lm-text"><b>${esc(g.awards[mine].text)}</b></p>` : ''}
    <section class="lm-ruta" data-k="folk"><ol class="lm-folk">${ear(s, g)}${wall(s, g, 24)}</ol>${boards(s, g)}</section>
    ${mine ? `<section class="lm-ruta" data-k="linje"><h3>Er linje</h3>${shelfRow(g.lines[mine] ?? [])}</section>` : ''}
    ${g.foto ? '' : `<details class="lm-ruta lm-lista" data-fix="lista:${g.played.length}"><summary>Kvällens ${many(g, g.played.length)}</summary><ol>${g.played.map((c) => `<li>${disc(c)}<p><b>${esc(c.title)}</b><span>${esc(c.artist)}, ${c.year}</span></p></li>`).join('')}</ol></details>`}`;
}

// Mobilen skakar till när det händer något som rör den som håller i den.
const felt = onceAt();
export function after(app, s, link) {
  const g = s.latlinjen;
  if (!g || s.phase !== 'game') return;
  const now = link.now();
  const mine = s.me.role === 'team' ? s.me.team : null;
  const p = mine ? g.picks[mine] : null;
  if (g.step === 'listen' && g.steal && mine === g.spot) felt(`tur:${g.round}`, g.at, now, () => buzz([60, 40, 60]), 4000);
  if (p?.locking && !p.locking.by.ids.some((id) => (s.people ?? []).some((x) => x.id === id && x.mine))) felt(`laser:${p.locking.until}`, null, now, () => buzz([40, 60, 40, 60, 40]));
  if (heckled(g) && mine === g.spot) felt(`hets:${g.round}:${g.rush.n}`, g.rush.at, now, () => buzz([200, 60, 200, 60, 200]));
  if (g.step === 'steal' && mine && mine !== g.spot && !p.locked) felt(`sno:${g.round}`, g.at, now, () => buzz([80, 50, 80]));
  if (g.step === 'reveal' && mine) felt(`svar:${g.round}`, g.revealAt, now, (t) => setTimeout(() => buzz(g.result?.[mine]?.right ? [60, 40, 60, 40, 200] : 60), t(VERDICT_MS) * 1000), 3000);
}

// ---------------- värden ----------------
export function admin(s, now, armed) {
  const g = s.latlinjen;
  const speaker = (s.speakers ?? []).find((h) => h.id === s.settings?.hogtalare)?.name;
  const secret = g.secret ? `<details class="ll-hemlig"><summary>Visa ${o(g).den} (bara för dig)</summary><p>${songName(g, g.secret)}${g.foto ? '' : ` · ${esc(g.secret.artist)}`}, ${g.secret.year}</p></details>` : '';
  const again = g.music ? `<button class="btn ghost" data-do="replay">Spela låten igen</button>` : '';
  let main = '';
  if (g.step === 'intro') {
    main = `<p class="muted">${g.foto ? 'Fotona visas på surfplattan och i mobilerna, utan datum.' : g.music ? `Låtarna spelas i ${esc(speaker ?? 'högtalaren')}.` : 'Ingen högtalare är vald. Låtarna står som text, och lagen gissar året.'} Surfplattan har egna knappar för att starta och gå vidare.</p>
      <button class="btn big2" data-do="next">Första ${o(g).en}</button>`;
  } else if (g.step === 'steal') {
    main = `<p class="muted">${lag(s, g.spot)} har lagt ${o(g).den}, och de andra lagen får lägga en pollett.</p>${secret}
      <button class="btn big2" data-do="next">Visa svaret nu</button><p class="muted">Svaret kommer av sig självt när alla har valt eller tiden är ute.</p>`;
  } else if (g.step === 'listen') {
    main = `<p class="muted">${g.left} kvar i högen.${g.textOnly && g.music ? ' Låten gick inte att spela och står som text.' : ''}</p>${secret}
      <button class="btn big2" data-do="next">${g.steal ? 'Vidare: får de andra sno den?' : 'Visa svaret nu'}</button>${again}
      <button class="btn ghost" data-do="skip"${g.left ? '' : ' disabled'}>Byt ${o(g).en}</button>
      <p class="muted">${g.foto ? '' : 'Byt låt om högtalaren spelar fel version eller om låten inte passar. '}${g.steal ? 'De andra lagen får utmana när laget i tur har låst eller tiden är ute.' : 'Svaret kommer av sig självt när alla har låst eller tiden är ute.'}</p>`;
  } else if (g.step === 'reveal') {
    main = `<p class="muted">${songName(g, g.song)}${g.foto ? '' : ` · ${esc(g.song.artist)}`}, ${g.song.year}.</p>${g.choice === 'pick'
      ? `<p class="muted">${lag(s, g.spot)} väljer på mobilen. Du kan välja åt laget här.</p><button class="btn big2" data-do="more">En till</button><button class="btn big2" data-do="bank">Lås ${loose(g)} och lämna över</button>`
      : `<button class="btn big2" data-do="next">${g.over ? 'Till slutet' : `Nästa ${o(g).en}`}</button>`}${again}`;
  } else main = `<p class="muted">${winners(s, g.standings)}</p>`;
  const row = (t, extra = '') => `<div class="rowx" style="--c:${esc(t.color)}"><div class="dot"></div><div class="grow">${lag(s, t.id)}${extra}</div></div>`;
  const pick = (t, what, list, line, on) => `<div class="ll-aslots">${list.map((k) => `<button class="btn ghost${on === k ? ' on' : ''}" data-do="${what}" data-slot="${k}" data-team="${esc(t.id)}">${between(line, k)}</button>`).join('')}`;
  const all = (line) => Array.from({ length: line.length + 1 }, (_, k) => k);
  const turnLine = g.lines[g.spot] ?? [];
  const help = g.step === 'steal'
    ? rivals(s, g).filter((t) => !g.picks[t.id]?.locked).map((t) => `<div class="gproxy">${row(t, ` · ${tokens(g, t.id)} polletter`)}${pick(t, 'steal', freeGaps(s, g), turnLine)}<button class="btn ghost" data-do="pass" data-team="${esc(t.id)}">Stå över</button></div></div>`).join('')
    : g.step === 'listen' ? s.teams.filter((t) => !g.picks[t.id]?.locked && (!g.steal || t.id === g.spot)).map((t) => { const line = g.lines[t.id] ?? []; const slot = g.picks[t.id]?.slot; return `<div class="gproxy">${row(t)}${pick(t, 'place', all(line), line, slot)}</div><button class="btn ghost" data-do="lock" data-team="${esc(t.id)}"${Number.isInteger(slot) ? '' : ' disabled'}>Lås</button></div>`; }).join('') : null;
  const proxy = help == null ? '' : `<section class="card"><h2>${g.step === 'steal' ? 'Utmana åt ett lag' : 'Placera åt ett lag'}</h2>${help || `<p class="muted">Alla har ${g.step === 'steal' ? 'valt' : 'låst'}.</p>`}<p class="muted">För lag utan mobil. Det gäller direkt, utan omröstning.</p></section>`;
  const score = g.step === 'intro' ? '' : `<section class="card"><h2>Ställning</h2>${s.teams.map((t) => row(t, ` · ${tally(g, t.id)} av ${g.target}, ${tokens(g, t.id)} polletter`)).join('')}</section>`;
  return `<section class="card"><h2>${['intro', 'end'].includes(g.step) ? o(g).name : `${o(g).En} ${g.round + 1}`}</h2>${main}</section>${proxy}${score}${endButton(armed)}`;
}

// Hur bråttom laget har. Tiderna är desamma som TEMPO i games/latlinjen/game.js.
function tempoPick(s, steal, w) {
  const now = s.settings.tempo ?? 'lugn';
  const text = {
    lugn: `60 sekunder att placera${steal ? ', och 30 att välja mellan att ta en till och låsa' : ''}.`,
    snabb: steal ? `30 sekunder att placera och 10 att välja. Väljer laget inte i tid låses ${w.erna}.` : '30 sekunder att placera.',
    hets: steal ? `30 sekunder för första ${w.en === 'låt' ? 'låten' : 'bilden'}, sedan 25, 20 och 15 för varje i rad. 8 sekunder att välja, annars låses ${w.erna}.` : '20 sekunder att placera.',
  }[now];
  return `<div class="gthree">${Object.entries({ lugn: 'Lugnt', snabb: 'Snabbt', hets: 'Hets' }).map(([k, t]) => `<button class="btn ghost${now === k ? ' on' : ''}" data-do="setTempo" data-tempo="${k}">${t}</button>`).join('')}</div><p class="muted">${text}${steal && now !== 'hets' ? ' Lagen som väntar får ändå hetsa.' : ''}</p>`;
}
// Lobbyn: låtar eller foton, sättet att spela, hur bråttom och hur långt. Högtalaren väljs under Ljud och lampor.
export function lobby(s) {
  const { settings } = s;
  const foto = settings.kort === 'foton';
  const w = foto ? BILD : LAT;
  const steal = settings.turns ?? s.teams.length < TOGETHER_FROM;
  const mal = settings.mal ?? 8;
  const lage = settings.lage ?? 'blandat';
  const photos = s.fotokort ?? 0;
  const pick = (list, what, now) => `<div class="g${list.length === 2 ? 'two' : 'three'}">${list.map(([v, text]) => `<button class="btn ghost${now === v ? ' on' : ''}" data-do="${what[0]}" data-${what[1]}="${v}">${text}</button>`).join('')}</div>`;
  const songs = { blandat: 'Alla låtar, och var tredje är en som barnen känner igen. Då svarar den yngsta på en bild i stället för artisten.', vuxen: 'Alla låtar, från 1950-talet till i år.', barn: 'Bara låtar som barnen känner igen. Den yngsta svarar på en bild i stället för artisten.' }[lage];
  // En i taget tar längre tid ju fler lag som spelar: ungefär tre av fyra låtar ger ett lag en låt (tools/storm/latlinjen.js),
  // och en låt tar drygt en minut. Tiden är en uppskattning, inte uppmätt med folk i rummet.
  const turns = Math.min(45, Math.max(10, Math.round((s.teams.length * (mal - 1) * 1.25) / 5) * 5));
  const min = steal ? `ungefär ${turns}` : { 6: '7–10', 8: '10–15', 10: '13–18' }[mal];
  return `${pick([['latar', 'Låtar'], ['foton', 'Familjens foton']], ['setKort', 'kort'], foto ? 'foton' : 'latar')}
    ${foto ? `<p class="muted">${photos ? `${photos} foton ur familjens album finns på servern. Lagen gissar året de togs, och var.` : 'Inga foton finns på servern än. De läggs dit med deploy/fotolinjen-exportera-v1.sh.'}</p>` : ''}
    ${pick([['0', 'Alla samtidigt'], ['1', 'En i taget, med stöld']], ['setSteal', 'on'], steal ? '1' : '0')}
    <p class="muted">${steal ? `Lagen turas om att lägga en ${w.en} så att alla ser. Rätt: ta en till eller lås. Fel: allt olåst är borta, och de andra kan sno ${w.den} med en pollett. De som väntar gissar i smyg och får hetsa.` : `Varje lag lägger ${w.den} i sin egen linje. Går fortast, men lagen möts inte.${settings.turns == null ? ` Valt för att ni är ${s.teams.length} lag: turas ni om blir det lång väntan.` : ''}`} Alla i ett lag röstar på sin mobil.</p>
    ${tempoPick(s, steal, w)}
    ${foto ? '' : `${pick([['blandat', 'Blandat'], ['vuxen', 'Bara vuxna'], ['barn', 'Bara barn']], ['setLage', 'lage'], lage)}<p class="muted">${songs}</p>`}
    ${pick([6, 8, 10].map((n) => [n, `Först till ${n}`]), ['setMal', 'n'], mal)}
    <p class="muted">Räkna med ${min} minuter.${foto ? '' : settings.hogtalare ? ' Låtarna spelas från Spotify via Music Assistant.' : ' Välj en högtalare under Ljud och lampor, så att låten hörs. Utan högtalare står låten på skärmen och lagen gissar året.'}</p>`;
}

// ---------------- ljudet på surfplattan ----------------
const once = onceAt();
let ticking = null;
// De sista fem sekunderna tickar när laget har bråttom. Slagen hörs bara om klockan fortfarande syns, så ett lag som
// låser i tid tystar dem.
function countdown(g, now) {
  if (g.endsAt == null || g.endsAt === ticking || typeof document === 'undefined') return;
  if (g.step === 'steal' || (g.tempo === 'lugn' && !g.rush)) return;
  ticking = g.endsAt;
  for (let k = 5; k >= 1; k--) {
    const wait = g.endsAt - k * 1000 - now;
    if (wait > 0) setTimeout(() => { if (ticking === g.endsAt && document.querySelector(`.ll [data-fix="ring:${g.endsAt}"]`)) L.tick(0, k === 1); }, wait);
  }
}
let votes = '';
export function onStage(s, now = Date.now()) {
  const g = s.latlinjen;
  if (!g) return;
  countdown(g, now);
  const p = g.picks[g.spot] ?? {};
  const quiet = g.music && !g.textOnly && !g.foto; // låten spelas i högtalaren: då låter bara det som inte har en ton
  if (g.step === 'listen') {
    once(`start:${g.round}`, g.at, now, (t) => L.needle(t()));
    // En ton för varje röst, högre ju senare i linjen den ligger.
    const key = JSON.stringify((p.votes ?? []).map((v) => [v.id, v.by.length]));
    if (g.steal && key !== votes && key !== '[]') L.vote(p.slot ?? 0, count(g, g.spot));
    votes = key;
    if (p.locking) once(`laser:${p.locking.until}`, null, now, () => L.locking());
    if (p.held) once(`vanta:${p.held.at}`, p.held.at, now, () => L.held());
    for (const [id, x] of Object.entries(g.picks)) if (x.locked) once(`lock:${g.round}:${id}`, x.at, now, (t) => L.lock(t()));
  }
  if (heckled(g)) once(`hets:${g.round}:${g.rush.n}`, g.rush.at, now, (t) => (g.step === 'reveal' ? L.hen(t()) : L.siren(t())));
  if (g.step === 'steal') {
    once(`open:${g.round}`, g.stealAt, now, (t) => { L.lock(t()); L.dare(t(300)); });
    for (const [id, x] of Object.entries(g.picks)) if (id !== g.spot && x.locked && Number.isInteger(x.slot)) once(`coin:${g.round}:${id}`, x.at, now, (t) => L.coin(t()));
  }
  if (g.step === 'reveal') once(`svar:${g.round}`, g.revealAt, now, (t) => {
    const right = g.steal ? g.result[g.spot].right : Object.values(g.result).some((r) => r.right);
    const stole = s.teams.find((x) => g.result[x.id].stole);
    DIGITS.forEach((ms, k) => L.digit(t(ms), k, k ? t(ms) - t(DIGITS[k - 1]) : t(ms)));
    if (!quiet) L.era(decadeOf(g.song.year), t(DIGITS[2]));
    if (right) L.right(t(VERDICT_MS)); else if (stole) { L.scratch(t(VERDICT_MS)); L.coin(t(VERDICT_MS + 500)); L.right(t(VERDICT_MS + 800)); } else L.scratch(t(VERDICT_MS));
    if (g.result[g.spot]?.lost) L.crash(t(LOST_MS));
    if (g.over) L.fanfare(t(LOST_MS + 700));
  }, 3000);
  if (g.step === 'end') once('slut', null, now, () => L.fanfare(0));
  if (g.step === 'intro') { votes = ''; once('intro', null, now, () => {}); }
}
