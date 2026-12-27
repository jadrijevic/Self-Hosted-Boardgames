// Slutstation i mobilen. Mobilen är ett smalt tågfönster: den bygger på samma delar och samma mått som surfplattan
// (--u är här en nittiondel av bredden) och visar allt som plattan visar. Det laget ska göra nu ligger överst, och
// nödbromsen ligger nederst, under tummen.
import { esc } from './common.js';
import { aloud, buzz, canSpeak, onceAt, ring } from './kit.js';
import { face, person } from './ansikten.js';
import { col } from './vy.js';
import { LETTERS, PLACE, PLACES, letterOf } from './slutstation-platser.js';
import { unproject } from './slutstation-projektion.js';
import { playMelody } from './slutstation-ljud.js';
import { THING_AT, revealEnd, revealOrder, threadPlan } from './slutstation-tider.js';
import { CALLS, answerText, kindName, kindRule } from './slutstation-repliker.js';
import * as D from './slutstation-delar.js';
import * as S from './slutstation-scen.js';

const { saker, steady } = D;
const HOLD_MS = 900; // så länge hålls nödbromsen in, så att ingen drar av misstag
const BAGS = { portfolj: 'Portföljen', ryggsack: 'Ryggsäcken', rullvaska: 'Rullväskan' };
const inBag = { portfolj: 'portföljen', ryggsack: 'ryggsäcken', rullvaska: 'rullväskan' };

export function player(s, now) {
  last = s;
  const g = { ...s.slutstation, now };
  const mine = g.mine?.team ?? null;
  const view = { ride, arrive, hide, search, bags, quiz, quizend: quiz, platform, end }[g.step] ?? intro;
  const sub = g.step === 'intro' ? 'snart går tåget' : g.step === 'end' ? 'slut för i kväll' : `Resa ${g.journey + 1} av ${g.journeys}${g.double ? ', dubbla poäng' : ''}`;
  return `<div class="tg tm p-${g.step}" style="--c:${mine ? col(s, mine) : '#34507A'}"><i class="tm-vagg" data-k="vagg"></i>
    <header class="tm-topp" data-k="topp"><b>${mine ? D.teamName(s, mine) : 'Publik'}</b><span>${sub}</span>${mine ? `<em>${S.counted(s, g, mine, ' p')}</em>` : ''}</header>${view(s, g, mine)}</div>`;
}
let last = null; // läget som sidan senast ritades av

// Lokföraren har sin egen knapp i mobilen. Den kommer när allt har hunnit visas. De andra ser vem de väntar på.
function driver(s, g, text) {
  const p = person(s, g.crew?.driver);
  if (g.mine?.drives && g.lokAt != null) return `<div class="tm-fot" data-k="fot"><button class="tg-lok" data-do="lok" data-k="lok:${g.since}" style="--d:${steady(`mlok:${g.since}`, g.lokAt - g.now)}">${text}</button></div>`;
  return p ? `<p class="tm-kor" data-k="kor">${face(p)}<span>${esc(p.name)} kör tåget</span></p>` : '';
}

// ---- avgången ----

function intro(s, g, mine) {
  const p = person(s, g.crew?.driver);
  const you = g.mine?.drives ? `${p ? `${esc(p.name)}, du` : 'Du'} kör tåget. Tryck när alla är redo.` : '';
  return `<h1 class="tg-titel" data-k="titel">Slutstation</h1><p class="tm-text" data-k="under">Någon har glömt sin resväska på tåget. Vart ska den?</p>${S.how()}
    ${!mine && !g.konduktor ? '<p class="tm-text" data-k="publik">Ni är konduktörer. Läs varje telegram högt för alla.</p>' : ''}${you ? `<p class="tm-text" data-k="du">${you}</p>` : ''}${driver(s, g, 'Avgång!')}`;
}

// ---- resan ----

function ride(s, g, mine) {
  const t = g.trip;
  const kids = t.kind === 'barn';
  const k = g.mine?.ticket ?? null;
  const done = D.stationDone(g);
  const brakes = Object.entries(g.tickets).filter(([, x]) => x?.at);
  const latest = brakes.sort((a, b) => b[1].at - a[1].at)[0];
  const flash = latest && g.now - latest[1].at < 1200 ? `<i class="tg-blixt" data-fix="blixt:${latest[1].at}" style="--c:${col(s, latest[0])}"></i>` : '';
  const choosing = Boolean(k && !k.done);
  const act = `${choosing ? choose(s, g, k) : ''}${mine ? stampCards(s, g, g.mine) : ''}${k?.done ? ticket(g, k) : ''}`;
  const say = canSpeak() ? '<button class="tm-las" data-do="say" aria-label="Läs högt">🔊</button>' : '';
  const map = t.circle ? D.map({ points: [D.HOME], circle: t.circle, ring: t.ring, labels: [{ ...D.HOME, text: 'Säffle' }], aspect: 1.35, minKm: 900, thick: 1.2, text: 5.4 }) : '';
  const photo = g.photo || g.foto ? `<div class="tm-foto" data-k="foto" data-clip>${D.photo(g)}</div>` : '';
  const older = t.clues.slice(0, -1).map((c, i) => `<li data-k="c:${i}"><b>${g.points[i]}</b>${esc(c.text)}</li>`).reverse().join('');
  // Laget som väljer har klockan på sitt eget kort, och behöver ingen larmskylt om sig självt.
  const alarm = g.stop && !choosing;
  return `${flash}<div class="tm-tavla${alarm ? ' larm' : ''}" data-k="tavla">${alarm ? S.alarm(s, g) : D.track(s, g)}</div>${act}
    <section class="tm-kupe" data-k="kupe"><div class="tg-fonster" data-clip>${D.rideView(g, { id: 'tm' })}<i class="tg-gardin v"></i><i class="tg-gardin h"></i></div>${S.telegram(g, say)}</section>
    <section class="tg-vaska" data-k="vaska">${D.suitcase(t.things, { fresh: t.things.length - 1, at: THING_AT - done, key: g.departed })}</section>
    ${kids && !choosing ? `<section class="tm-lappar" data-k="lappar">${D.tickets(t.tickets)}</section>` : ''}${map ? `<section class="tm-karta" data-k="karta">${map}</section>` : ''}${photo}
    ${older ? `<ul class="tm-aldre" data-k="aldre">${older}</ul>` : ''}<section class="tm-lagen" data-k="lagen">${S.status(s, g, false)}</section>
    ${mine && !k && !g.rush ? lever(g) : ''}`;
}

// Nödbromsen, och knappen för laget som hellre vill ha nästa sak. När alla lag vill det gasar tåget.
function lever(g) {
  const asked = g.mine.hurry;
  return `<div class="tm-fot" data-k="fot">${g.stop ? '' : `<button class="tm-nasta${asked ? ' vald' : ''}" data-do="hurry" data-k="nasta"${asked ? ' disabled' : ''}><b>⏩</b><small>${asked ? 'Ni vill vidare' : 'Nästa sak'}</small></button>`}
    <button class="tm-broms" data-hold="brake" data-k="broms"><i></i><span><b>${g.stop ? 'Vi också!' : 'Nödbroms'}</b><small>håll in, ${g.points[g.station]} poäng</small></span></button></div>`;
}

// Värden svarar åt ett lag utan mobil: då följer lagets id med.
const by = (team) => (team ? ` data-team="${esc(team)}"` : '');

// Laget har dragit i bromsen och väljer vart väskan ska. Alla i laget röstar, och namnen står vid förslagen.
export function choose(s, g, k, team = '') {
  const kids = g.trip.kind === 'barn';
  const st = g.stop;
  const votes = D.votesOn(s, k.votes);
  // Barnens biljetter har bara plats för ansiktena. Vem som säger vad står under dem.
  const said = kids ? Object.entries(votes).filter(([, v]) => v.names).map(([id, v]) => `<span><b>${esc(v.names)}</b> säger ${esc(g.trip.tickets.find((t) => t.id === id)?.name ?? '')}.</span>`).join(' ') : '';
  return `<section class="tm-kort tm-valj" data-k="valj"><header><p><b>Vart ska väskan?</b><small>${k.auto ? 'Sista chansen' : k.re ? 'Ny biljett' : 'Er biljett'}, ${g.points[k.station]} poäng</small></p>${st ? ring(st.until, Math.max(1000, st.until - Math.max(st.at, k.at ?? 0)), g.now) : ''}</header>
    ${kids ? D.tickets(g.trip.tickets, { pick: (id) => `data-do="pick" data-id="${esc(id)}"${by(team)}`, chosen: k.id, votes }) : picker(k, votes, team)}${said ? `<p class="tm-sager" data-k="sager">${said}</p>` : ''}
    <button class="tm-klar" data-do="done" data-k="klar"${by(team)}${k.id ? '' : ' disabled'}>${k.id ? `Klara! ${esc(k.name)}` : kids ? 'Välj en biljett' : 'Välj en ort'}</button></section>`;
}
// Orterna: första bokstaven, sedan orten. Det någon i laget redan har föreslagit ligger överst, ett tryck bort.
let letter = '';
function picker(k, votes, team) {
  const said = Object.entries(votes).map(([id, who]) => `<button data-do="pick" data-id="${esc(id)}"${by(team)} data-k="r:${esc(id)}" class="${id === k.id ? 'vald' : ''}"><b>${esc(PLACE[id]?.name ?? '')}</b><small>${esc(who.names || (who.count > 1 ? `${who.count} röster` : who.count ? 'En röst' : ''))}</small>${who.faces ? `<span class="tm-rost">${who.faces}</span>` : ''}</button>`).join('');
  return `${said ? `<div class="tm-roster" data-k="roster">${said}</div>` : ''}<div class="tm-orter" data-k="orter" data-team="${esc(team)}">${places(team)}</div>`;
}
function places(team) {
  if (!letter) return `<div class="tm-bokstaver">${LETTERS.map((l) => `<button data-ui="letter" data-l="${esc(l)}">${esc(l)}</button>`).join('')}</div>`;
  const list = PLACES.filter((p) => letterOf(p.name) === letter).sort((a, b) => a.name.localeCompare(b.name, 'sv'));
  return `<div class="tm-lista"><button class="tillbaka" data-ui="letter" data-l="">‹ ${esc(letter)}</button>${list.map((p) => `<button data-do="pick" data-id="${esc(p.id)}"${by(team)}><b>${esc(p.name)}</b><small>${esc(p.land)}</small></button>`).join('')}</div>`;
}

// Kontrollanterna: ett annat lag har biljett. Är den giltig? Stämpeln går att ändra så länge tåget står.
function stampable(g, m) {
  const again = m.stamp && g.stop && (g.tickets[m.stamp.on]?.at ?? 0) >= g.stop.at ? [m.stamp.on] : [];
  return [...new Set([...again, ...(m.stampable ?? [])])];
}
export function stampCards(s, g, m, team = '') {
  const list = stampable(g, m);
  // I barnens resa stämplar de vuxna. Är sällskapet blandat stämplar barnen i de andra, annars den som har fått uppdraget.
  const p = person(s, g.crew?.stamp?.[m.team]);
  const who = p ? `${esc(p.name)} stämplar. ` : g.lage !== 'blandat' ? '' : g.kind === 'barn' ? 'De vuxna stämplar. ' : 'Barnen stämplar. ';
  if (!list.length) return m.stamp ? `<p class="tm-text" data-k="stamplat">Ni stämplade ${D.chip(s, m.stamp.on)}: ${m.stamp.ok ? 'giltig' : 'tjuvåkare'}.</p>` : '';
  return list.map((id) => {
    const on = m.stamp?.on === id ? m.stamp.ok : null;
    const key = (ok) => `<button class="${ok ? 'giltig' : 'falsk'}${on === ok ? ' vald' : on == null ? '' : ' inte'}" data-do="stamp" data-ok="${ok ? 1 : 0}" data-on="${esc(id)}"${by(team)}>${D.stampMark(ok)}<small>${ok ? 'de vet' : 'de bluffar'}</small>${S.coin(ok ? g.stamp.valid : g.stamp.trick)}</button>`;
    return `<section class="tm-kort tm-kontroll" data-k="kontroll:${esc(id)}" style="--c:${col(s, id)}"><header><p><b>Är ${D.teamName(s, id)} säkra?</b><small>De drog vid ${g.points[g.tickets[id].station]} poäng. Titta på dem!</small></p>${D.crowd(s, id, 3)}</header>
      <div class="tm-stamplar">${key(true)}${key(false)}</div><p class="tm-liten">${on == null ? `${who}Poängen får ni om ni har rätt.` : 'Ni kan ändra er tills tåget går.'}</p></section>`;
  }).join('');
}

// Lagets egen biljett. Den går att byta en gång per kväll, mot de poäng som gäller nu.
function ticket(g, k) {
  const again = g.mine.rebook && !g.rush && g.station > k.station;
  return `<section class="tm-biljett" data-k="biljett"><p><small>Er biljett</small><b>${k.name ? esc(k.name) : 'Blank'}</b><span>${k.name ? 'Visa ingen, och se säkra ut.' : 'Ni hann inte välja.'}</span></p><em>${g.points[k.station]}<small>poäng</small></em></section>
    ${again ? `<button class="tm-byt" data-hold="re" data-k="byt"><b>Håll in för att byta biljett</b><small>Går en gång i kväll. Den nya ger ${g.points[g.station]} poäng.</small></button>` : ''}`;
}

// ---- framme ----

function arrive(s, g) {
  const a = g.arrived;
  const T = S.timer(g);
  const order = revealOrder(a.guesses, s.teams, a.stamps);
  const end = revealEnd(a.guesses, s.teams, a.stamps);
  const since = g.now - g.since;
  const pins = order.filter((o) => a.guesses[o.team]?.lat != null && !a.guesses[o.team].right && since > o.at).map((o) => ({ lat: a.guesses[o.team].lat, lon: a.guesses[o.team].lon, color: col(s, o.team) }));
  return `${S.arrivalBoard(g, T)}<ol class="tg-vand" data-k="vand">${order.map((o) => S.turned(s, g, o.team, o, T, true)).join('')}</ol>${S.unpacked(g, end, T)}
    ${g.photo || g.foto ? `<div class="tm-foto" data-k="foto" data-clip>${D.photo(g)}</div>${g.foto && D.photoBy(g) ? `<p class="tm-liten" data-k="av">${D.photoBy(g)}</p>` : ''}` : ''}
    <section class="tm-karta" data-k="karta">${D.map({ points: [a, D.HOME, ...pins], pins: [{ ...a, target: true }, ...pins], labels: [{ ...a, text: a.name, big: true }], lines: [{ from: D.HOME, to: a, draw: since < 6000 }], aspect: 1.3, minKm: a.kind === 'barn' ? 3000 : 1200, thick: 1.2 })}</section>${driver(s, g, 'Kör vidare')}`;
}

// ---- tullen ----

export const bagKeys = (what, chosen, team = '') => `<div class="tm-vaskor">${Object.entries(BAGS).map(([id, name]) => `<button class="${chosen === id ? 'vald' : chosen ? 'inte' : ''}" data-do="${what}" data-bag="${id}"${by(team)} data-k="${id}">${saker(id)}<b>${name}</b></button>`).join('')}</div>`;
const sign = (g, ms) => `<header class="tm-tull" data-k="tull"><b>Tull</b><strong>${S.TITLE[g.step]}</strong>${ms ? ring(g.endsAt, ms, g.now) : ''}</header>`;

function hide(s, g) {
  const m = g.mine?.bags;
  if (!m) return `${sign(g, 20_000)}<p class="tm-text" data-k="t">Lagen gömmer sina saker. Titta på dem, så ser ni vem som är nervös.</p><div class="tg-disk" data-k="disk">${S.bagCards(s, g, true)}</div>`;
  const { thing, points } = g.bags[g.mine.team];
  return `${sign(g, 20_000)}<section class="tm-kort tm-gomma" data-k="gomma"><h2>Göm ${esc(their(thing.name))}!</h2>${saker(thing.id, 'stor')}<p>Håll mobilen så att ingen annan ser.</p>${bagKeys('hide', m.hid)}<p class="tm-liten">${m.hid ? `Den ligger i ${inBag[m.hid]}. Säg inget!` : `Kommer den genom tullen får ni ${points} poäng.`}</p></section>`;
}
const their = (name) => name.replace(/^(en|ett|två|några) /, 'er ').replace(/^er par /, 'ert par ');

function search(s, g) {
  const m = g.mine?.bags;
  if (!m) return `${sign(g, 30_000)}<div class="tg-disk" data-k="disk">${S.bagCards(s, g, true)}</div>`;
  const b = g.bags[m.target];
  return `${sign(g, 30_000)}<section class="tm-kort tm-gomma" data-k="leta" style="--c:${col(s, m.target)}"><header>${D.crowd(s, m.target, 5)}${D.chip(s, m.target)}</header><h2>De smugglar ${esc(b.thing.name)}</h2>${saker(b.thing.id, 'stor')}<p>Fråga dem. Titta dem i ögonen. Vilken väska?</p>${bagKeys('open', m.opened)}<p class="tm-liten">${m.opened ? `Ni öppnar ${inBag[m.opened]}. Ni kan ändra er.` : `Hittar ni den får ni ${b.points} poäng.`}</p></section>
    ${m.packed ? `<p class="tm-text" data-k="packad">Ni hann inte gömma er sak. Tullen la den i ${inBag[m.hid]}.</p>` : ''}`;
}
const bags = (s, g) => `${sign(g)}<div class="tg-disk" data-k="disk">${S.bagCards(s, g, true)}</div>${driver(s, g, 'Till perrongen')}`;

// ---- frågan på plats ----

function quiz(s, g, mine) {
  const { q } = g;
  const open = g.step === 'quizend';
  const own = mine ? g.answers[mine] : null;
  const top = `<section class="tm-fraga" data-k="fraga">${S.quizHead(q)}<h2 class="${q.text.length > 60 ? 'lang' : ''}">${esc(q.text)}</h2>${q.notes ? '<button class="tm-spela" data-ui="play">▶ Spela melodin</button>' : ''}</section>`;
  if (open) {
    const pins = Object.entries(g.answers).filter(([, a]) => a.lat != null).map(([id, a]) => ({ lat: a.lat, lon: a.lon, color: col(s, id) }));
    const target = q.answer.lat != null ? [{ lat: q.answer.lat, lon: q.answer.lon, target: true }] : [];
    const picture = q.input === 'map' ? `<section class="tm-karta" data-k="karta">${D.map({ box: q.box, pins: [...target, ...pins], labels: target.length ? [{ ...q.answer, text: q.answer.name, big: true }] : [], grow: 1.12, aspect: 1.2, thick: 1.1, text: 5 })}</section>`
      : q.input === 'pick' ? tiles(q, q.answer.i, null, true) : `<div class="tm-tal" data-k="tal"><b>${esc(q.answer.text ?? '')}</b></div>`;
    return `${top}<p class="tg-facit" data-k="facit">${esc(answerText(q))}</p>${S.results(s, g)}${picture}${q.n + 1 >= q.of ? driver(s, g, 'Till perrongen') : ''}`;
  }
  return `${top}${mine ? answerBox(s, g, mine, own, g.done[mine]) : `<p class="tm-text" data-k="t">Lagen svarar nu.</p>`}`;
}
const tiles = (q, chosen, attrs, shown = false) => `<ol class="tg-fyra" data-k="fyra">${q.options.map((o, i) => `<li data-k="o:${i}" class="${shown ? (chosen === i ? 'ratt' : 'fel') : chosen === i ? 'vald' : ''}">${attrs ? `<button ${attrs(i)}>` : '<div>'}<i class="pic">${o.pic}</i><b>${esc(o.name)}</b>${attrs ? '</button>' : '</div>'}</li>`).join('')}</ol>`;

// Det laget svarar med: kartan, bilderna eller ett tal. Värden får samma ruta för ett lag utan mobil (team).
export function answerBox(s, g, id, own, done, team = '') {
  const { q } = g;
  const name = own?.by && !team ? D.voterNames(s, [own.by]) : '';
  const who = name ? `${esc(name)} ${q.input === 'map' ? 'satte nålen' : 'svarade'}. ` : '';
  const foot = done ? '<p class="tm-text" data-k="klart">Klart. Svaren visas när tiden är slut.</p>'
    : `<p class="tm-liten" data-k="hjalp">${own ? `${who}Ni kan ändra er.` : { map: 'Tryck på kartan där ni tror.', pick: 'Tryck på bilden ni tror på.', number: 'Ändra talet med knapparna.' }[q.input]}</p>
      <div class="tm-fot" data-k="fot">${ring(g.endsAt, 25_000, g.now)}<button class="tm-klar" data-do="done"${by(team)}${own ? '' : ' disabled'}>Klara!</button></div>`;
  let box = '';
  if (q.input === 'pick') box = tiles(q, own?.pick ?? null, done ? null : (i) => `data-ui="pick" data-i="${i}"`);
  else if (q.input === 'number') {
    const n = own?.n ?? q.start;
    const jumps = q.max - q.min >= 200 ? [-100, -10, -1, 1, 10, 100] : [-10, -1, 1, 10];
    box = `<div class="tm-tal${own ? '' : ' svag'}" data-k="tal"><b>${String(n).replace('-', '−').replace('.', ',')}${q.unit ? ` ${esc(q.unit)}` : ''}</b></div>${done ? '' : `<div class="tm-steg n${jumps.length}" data-k="steg">${jumps.map((d) => `<button data-ui="number" data-n="${Math.min(q.max, Math.max(q.min, n + d))}">${d > 0 ? '+' : '−'}${Math.abs(d)}</button>`).join('')}</div>`}`;
  } else box = `<section class="tm-karta" data-k="karta">${D.map({ box: q.box, pins: own?.lat != null ? [{ ...own, color: col(s, id) }] : [], aspect: 1.05, thick: 1.4, tap: done ? '' : 'data-tap="1"' })}</section>`;
  return `${box}${foot}`;
}

// ---- perrongen ----

function platform(s, g, mine) {
  const p = person(s, g.crew?.driver);
  const [b, k] = [person(s, g.crew?.brake?.[mine]), person(s, g.crew?.stamp?.[mine])];
  const jobs = !b ? '' : !k ? `${esc(b.name)} håller i bromsen.` : b.id === k.id ? `${esc(b.name)} håller i bromsen och stämpeln.` : `${esc(b.name)} håller i bromsen. ${esc(k.name)} stämplar.`;
  return `<section class="tm-utrop" data-k="utrop"><i class="tg-tratt"></i><p>${esc(CALLS[g.call] ?? CALLS[0])}</p></section>
    <section class="tg-avgang" data-k="stallning"><header><b>Ställningen</b></header>${S.race(s, g, steady(`mrace:${g.since}`, 700 - (g.now - g.since)))}</section>
    <section class="tm-kort" data-k="nasta"><h2>${g.lage === 'blandat' ? kindName(g.kind) : 'Nästa resa'}</h2>${g.lage === 'blandat' ? `<p>${kindRule(g.kind)}</p>` : ''}${g.kind === 'vuxen' && jobs ? `<p>${jobs}</p>` : ''}${g.double ? '<p class="tg-dubbelt">Sista resan: dubbla poäng!</p>' : ''}${g.mine?.drives ? `<p>${p ? `${esc(p.name)}, du` : 'Du'} är lokförare. Tryck när alla är redo.</p>` : ''}</section>${driver(s, g, 'Avgång!')}`;
}

// ---- slutet ----

const end = (s, g) => `<section class="tg-vinnare" data-k="vinnare"><small>Slutstation</small><h1>${S.winner(s, g)}</h1></section>${S.passports(s, g)}<section class="tm-karta" data-k="karta">${S.travels(g)}</section>`;

// ---- det som bara händer i mobilen ----

// Texten som får läsas högt: bara meningarna som har visats när någon trycker.
export function readable(g, now) {
  const done = D.stationDone({ ...g, now });
  return threadPlan(g.trip.clues.at(-1).text, g.station).filter((p, i) => i === 0 || p.at <= done).map((p) => p.text).join(' ');
}

export function action(d) {
  const team = d.team ? { team: d.team } : {}; // värden svarar åt ett lag utan mobil
  switch (d.do) {
    case 'pick': return { t: 'pick', id: d.id, ...team };
    case 'done': case 'hurry': return { t: d.do, ...team };
    case 'stamp': return { t: 'stamp', on: d.on, ok: d.ok === '1', ...team };
    case 'hide': case 'open': return { t: d.do, bag: d.bag, ...team };
    case 'brake': return d.team ? { t: 'brake', ...team } : null; // laget själv håller in spaken, se after
    case 'lok': case 'next': case 'endGame': return { t: d.do };
    case 'say': if (last?.slutstation?.trip) aloud(readable(last.slutstation, last.now ?? Date.now())); return null;
    case 'ljud': return { t: 'ljud', ok: false };
    case 'setResor': return { t: 'setResor', n: Number(d.n) };
    case 'setLage': return { t: 'setLage', lage: d.lage };
    case 'setProgram': return { t: 'setProgram', id: d.id ?? '' };
    default: return null;
  }
}

// Medan biljetten eller väskan är hemlig går det inte att byta lag.
export function locked(s) {
  const g = s.slutstation;
  return Boolean(g?.mine) && (g.step === 'ride' ? Object.values(g.tickets).some(Boolean) : ['hide', 'search'].includes(g.step));
}

// Platsen på kartan där någon tryckte.
export function tapped(svg, e) {
  const pt = svg.createSVGPoint();
  pt.x = e.clientX;
  pt.y = e.clientY;
  const u = pt.matrixTransform(svg.getScreenCTM().inverse());
  return unproject(u.x, u.y);
}

const refill = (app) => { const box = app.querySelector('.tm-orter'); if (box) box.innerHTML = places(box.dataset.team); };

// Ett tryck i listan över orter, på kartan, på en bild eller på ett tal. send skickar svaret, från laget eller värden.
export function pressed(app, e, send) {
  const svg = e.target.closest('svg[data-tap]');
  if (svg) { const [lat, lon] = tapped(svg, e); send({ lat, lon }); return; }
  const b = e.target.closest('[data-ui]');
  if (!b) return;
  if (b.dataset.ui === 'letter') {
    letter = b.dataset.l;
    refill(app);
  } else if (b.dataset.ui === 'number') send({ n: Number(b.dataset.n) });
  else if (b.dataset.ui === 'pick') send({ pick: Number(b.dataset.i) });
  else if (b.dataset.ui === 'play' && last?.slutstation?.q?.notes) playMelody(last.slutstation.q.notes, last.slutstation.q.tempo);
}
export const resetLetter = () => { letter = ''; };

let hold = null; // { what, at, timer } medan någon håller in spaken
let pulled = false; // spaken har löst ut, men fingret ligger kvar
let lifted = 0; // när fingret släppte efter det, tills det sätts ner igen
const once = onceAt();
let choice = '';
export function after(app, state, link) {
  if (!app.dataset.tm) {
    app.dataset.tm = '1';
    // När spaken har löst ut ligger något annat under fingret. Att det lyfts är inget tryck på det.
    app.addEventListener('click', (e) => { if (Date.now() - lifted < 400) { e.stopImmediatePropagation(); e.preventDefault(); } }, true);
    app.addEventListener('click', (e) => pressed(app, e, (a) => link.send({ t: 'answer', ...a })));
    const stop = () => { if (hold) { clearTimeout(hold.timer); hold = null; app.querySelector('.haller')?.classList.remove('haller'); } };
    app.addEventListener('pointerdown', (e) => {
      lifted = 0;
      const b = e.target.closest('[data-hold]');
      if (!b) return;
      e.preventDefault();
      stop();
      const what = b.dataset.hold;
      hold = { what, at: Date.now(), timer: setTimeout(() => { stop(); pulled = true; buzz(120); link.send({ t: 'brake', ...(what === 're' ? { re: true } : {}) }); }, HOLD_MS) };
      b.classList.add('haller');
      buzz(25);
    });
    for (const ev of ['pointerup', 'pointercancel', 'blur']) window.addEventListener(ev, () => { stop(); if (pulled) { pulled = false; lifted = Date.now(); } });
    app.addEventListener('contextmenu', (e) => { if (e.target.closest('[data-hold]')) e.preventDefault(); });
  }
  // Ritades sidan om medan spaken hålls in fortsätter den där den var.
  const b = hold && app.querySelector(`[data-hold="${hold.what}"]`);
  if (b) { b.classList.add('haller'); b.style.setProperty('--held', `${hold.at - Date.now()}ms`); }
  const g = state.slutstation;
  if (!g) return;
  const turn = `${g.journey}:${g.step}:${g.mine?.ticket?.at ?? ''}`;
  if (choice !== turn) { choice = turn; if (letter) { letter = ''; refill(app); } } // listan börjar om vid varje ny biljett
  // Mobilen skakar till när någon drar i bromsen, när biljetten vänds och när det är dags att göra något.
  const now = link.now();
  const mine = g.mine?.team;
  for (const [id, k] of Object.entries(g.tickets ?? {})) if (k?.at) once(`broms:${g.departed}:${id}:${k.at}`, k.at, now, () => buzz(id === mine ? 60 : [90, 60, 90]));
  if (g.step === 'arrive' && mine) {
    const row = revealOrder(g.arrived.guesses, state.teams, g.arrived.stamps).find((o) => o.team === mine);
    const x = g.arrived.guesses[mine];
    if (x && !x.empty) once(`dom:${g.since}`, g.since, now, () => setTimeout(() => buzz(x.points ? [60, 50, 60, 50, 220] : 300), Math.max(0, g.since + row.at + 1100 - now)));
  }
  if (g.step === 'hide' || g.step === 'search') once(`tull:${g.since}`, g.since, now, () => buzz([50, 40, 50]));
}
