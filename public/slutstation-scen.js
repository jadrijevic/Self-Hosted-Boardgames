// Slutstation på surfplattan. Under resan är plattan fönstret i kupén, med den glömda resväskan på bordet framför.
// Varje steg har sin egen plats: perrongen, kupén, stationen, tullen och kartrummet. Allt hålls i enheten --u.
import { esc } from './common.js';
import { face, person } from './ansikten.js';
import { konfetti, ring } from './kit.js';
import { anyLong, col, fmt, longName, mute, team, wide } from './vy.js';
import * as D from './slutstation-delar.js';
import { BAG, CLUE_AT, NAME_AT, REVEAL, THING_AT, bagPlan, bagShown, gains, namedAt, revealEnd, revealOrder, whyPlan } from './slutstation-tider.js';
import { CALLS, answerText, bagText, brakeText, kindName, kindRule, milText, names, wrongText } from './slutstation-repliker.js';

const { chip, chips, crowd, saker, steady } = D;
const bags = ['portfolj', 'ryggsack', 'rullvaska'];
const wood = '<i class="tg-vagg"></i>';

// Lokföraren trycker och tåget går. Knappen kommer när allt har hunnit visas (servern avgör när den gäller).
function lokButton(g, text) {
  if (g.lokAt == null) return '';
  return `<button class="tg-lok" data-stage="lok" data-k="lok:${g.since}" style="--d:${steady(`lok:${g.since}`, g.lokAt - g.now)}">${text}</button>`;
}

export function stage(s, now) {
  const g = { ...s.slutstation, now };
  const body = { intro, ride, arrive, hide: customs, search: customs, bags: customs, quiz, quizend: quiz, platform, end }[g.step] ?? intro;
  return body(s, g);
}

// ---- avgången ----

function intro(s, g) {
  const p = person(s, g.crew?.driver);
  return `<div class="tg s-intro">${D.stillView('intro', 'skog', 0)}<i class="tg-perrong"></i>
    <h1 class="tg-titel">Slutstation</h1><p class="tg-under">Någon har glömt sin resväska på tåget. Vart ska den?</p>
    ${how()}
    <div class="tg-angloket" aria-hidden="true">${saker('lok')}</div><div class="tg-forare" data-solo>${p ? `${face(p)}<p><small>Kör tåget</small><b>${esc(p.name)}</b></p>` : ''}${lokButton(g, 'Avgång!')}</div>${g.endsAt ? ring(g.endsAt, 30_000, g.now, 'hornet') : ''}</div>`;
}

// Hela regeln i tre bilder.
export const how = () => `<ol class="tg-hur" data-solo><li><span>${saker('nyckel')}${saker('hatt')}</span><b>Packa upp väskan, sak för sak</b></li><li><i class="tg-dragspak"></i><b>Vet ni? Dra i nödbromsen!</b></li><li>${D.stampMark(false)}<b>Bluffar de? Stämpla biljetten!</b></li></ol>`;

// ---- resan ----

function ride(s, g) {
  const t = g.trip;
  const kids = t.kind === 'barn';
  const done = D.stationDone(g);
  const last = Math.max(0, ...Object.values(g.tickets).map((k) => k?.at ?? 0));
  const flash = last && g.now - last < 1200; // någon har just dragit i bromsen
  const letter = telegram(g);
  const stop = g.stop ? stopPanel(s, g) : '';
  // Barnen väljer bland sex biljetter, som ligger framme hela resan. Annars kommer en karta mot slutet.
  const view = { points: [D.HOME], circle: t.circle, aspect: 1.62, minKm: 900 };
  const cover = !kids && t.circle && g.photo && !g.foto ? D.corner(view) : ''; // hörnet där bilden kan ligga på kartan
  const map = !kids && t.circle ? D.map({ ...view, ring: t.ring, labels: [{ ...D.HOME, text: 'Säffle' }], thick: 1.4, text: 8, cover }) : '';
  const own = g.foto && !kids ? `<div class="tg-fotoram" data-clip>${D.photo(g, 'fyll')}</div>` : ''; // värdens eget foto klarnar station för station
  const pic = g.photo && !g.foto ? `<div class="tg-vykort">${D.photo(g)}</div>` : '';
  const list = kids ? D.tickets(t.tickets) : own ? `<div class="tg-bildkarta">${own}${map}</div>` : map ? `<div class="tg-kartram ${cover}">${map}${pic}</div>`
    : g.journey < 2 && !g.station && s.teams.length < 5 ? '<p class="tg-tips">Vet ni redan? Dra i nödbromsen!</p>' : '';
  const tight = Boolean(kids || map || own); // då finns bara plats för en rad om lagen, och bara om de är två
  // Barnens biljetter ligger kvar när någon har bromsat. Telegrammet delar då plats med frågan om biljetten är giltig,
  // för ledtråden behövs som mest när laget väljer.
  const still = kids && stop ? `<div class="tg-still" data-k="still">${letter}${stop}</div>` : '';
  // Mot slutet av allas resa ligger det sex biljetter med flaggor på bordet, och väskan tar mindre plats.
  const six = t.six ? `<section class="tg-sexrad" data-solo>${D.tickets(t.six)}</section>` : '';
  return `<div class="tg s-ride n${s.teams.length} ${t.kind}${six ? ' sexan' : ''}${six || still ? ' lagvaska' : ''}${g.stop ? ' stopp' : ''}${flash ? ` skak${last % 2}` : ''}">${wood}
    <div class="tg-fonster" data-clip>${kids && g.foto ? `<div class="tg-bak">${D.photo(g, 'fyll')}</div>` : D.rideView(g)}<i class="tg-gardin v"></i><i class="tg-gardin h"></i></div><i class="tg-bord"></i>
    ${g.stop ? alarm(s, g) : board(s, g)}${still || letter}${kids && !still ? pic : ''}
    <section class="tg-sida${list || stop ? '' : ' bara'}" data-solo>${!kids && stop ? stop : `${list}${tight && s.teams.length > 2 ? '' : status(s, g, tight)}`}</section>
    ${six}<section class="tg-vaska" data-solo>${D.suitcase(t.things, { fresh: t.things.length - 1, at: THING_AT - done, key: g.departed })}</section>
    ${flash ? `<i class="tg-blixt" data-fix="blixt:${last}" style="--c:${col(s, Object.entries(g.tickets).find(([, k]) => k?.at === last)[0])}"></i>` : ''}</div>`;
}

// Telegrammet med ledtråden, och poststämpeln med vad den är värd. Det kommer strax efter saken ur väskan.
export function telegram(g, more = '') {
  const { text } = g.trip.clues.at(-1);
  const at = CLUE_AT[g.station ? 1 : 0] - D.stationDone(g);
  const how = at <= -600 ? '' : !g.stop ? ' in' : at > 0 ? ' sen' : '';
  return `<section class="tg-brev ${D.sizeOf(text)}${how}" data-k="brev:${g.since}" data-solo style="--d:${steady(`brev:${g.since}:${g.resumed?.n ?? ''}`, at)}">
    <header><b>Telegram</b>${more}<span>${g.points[g.station]}<small>poäng</small></span></header><p>${D.clueText(g)}</p></section>`;
}

// Tavlan högst upp: vilken resa det är, linjen med tåget, och vad klockan är där vi ska vara.
const SKY = { dag: 'Där är det dag', skymning: 'Där skymmer det', natt: 'Där är det natt' };
// På en stående skärm får bara en av rutorna plats, och då går de dubbla poängen före resans nummer.
const DOUBLE = '<b class="dubbel">Dubbla poäng</b>';
const board = (s, g) => `<header class="tg-tavla${g.double ? ' sista' : ''}" data-k="tavla" data-solo><p><small>Resa</small><b>${g.journey + 1} av ${g.journeys}</b>${g.double ? DOUBLE : ''}</p>${D.track(s, g)}<p>${g.double ? DOUBLE : g.lage === 'blandat' ? `<b>${kindName(g.kind)}</b>` : ''}<small>${SKY[g.trip.sky] ?? ''}</small></p>${D.toot(s, g)}</header>`;

// Biljetterna som det här stoppet gäller.
const atStop = (s, g) => s.teams.map((t) => t.id).filter((id) => g.tickets[id] && (g.stop.final ? g.tickets[id].auto : g.tickets[id].at >= g.stop.at));

// Någon har dragit i nödbromsen: tavlan blir en röd larmskylt, med konduktörens kommentar och klockan.
export function alarm(s, g) {
  const st = g.stop;
  const here = atStop(s, g);
  const from = Math.max(st.at, ...here.map((id) => g.tickets[id].doneAt ?? g.tickets[id].at ?? 0));
  // Sekunderna efter att laget har valt är till för att fråga dem. I lagets egen mobil står det i stället att de ska hålla masken.
  const chose = !st.final && here.length > 0 && here.every((id) => g.tickets[id].done);
  const who = here.length < 2 ? `${esc(names(s.teams, here))} har valt. Fråga dem!` : here.length === s.teams.length ? 'Alla har valt. Fråga varandra!' : `${['Två', 'Tre', 'Fyra', 'Fem'][here.length - 2]} lag har valt. Fråga dem!`;
  const said = st.final ? `Ni som är kvar gissar nu, för ${g.points[g.station]} poäng.` : !chose ? (st.line ? esc(brakeText(st.line, s.teams)) : '')
    : g.mine && here.includes(g.mine.team) ? 'Ni har valt. Håll masken!' : who;
  return `<header class="tg-larm${st.final ? ' final' : ''}" data-k="larm:${st.at}" data-solo>${saker(st.final ? 'klocka' : 'kontrollant')}<b>${st.final ? 'Sista chansen!' : 'Nödbroms!'}</b><p>${said}</p>${ring(st.until, Math.max(1000, st.until - from), g.now)}</header>`;
}

// Vad ett val är värt, som ett litet mynt bredvid det.
export const coin = (n) => `<u class="tg-mynt">+${n}</u>`;
// Biljetten, vad den är värd, och frågan till de andra lagen: är den giltig?
function stopPanel(s, g) {
  const here = atStop(s, g);
  const open = g.stamp.open;
  const done = Object.keys(g.stamp.done).filter((by) => here.includes(g.stamp.done[by]));
  const cards = here.map((id) => `<li data-k="har:${esc(id)}" class="${g.tickets[id].done ? 'klar' : 'valjer'}" style="--c:${col(s, id)}">${here.length > 1 || s.teams.length > 2 || (g.kind === 'barn' && longName(s, id)) ? '' : crowd(s, id, longName(s, id) ? 3 : 4)}<p><b class="${longName(s, id) ? 'lang' : ''}">${here.length > 2 ? D.brief(s, id) : D.teamName(s, id)}</b>${here.length > 2 ? '' : `<small>${g.tickets[id].done ? 'har valt' : 'väljer …'}</small>`}</p><em>${g.points[g.tickets[id].station]}<small>poäng</small></em></li>`).join('');
  // Är lagen många räcker det med hur många som har stämplat.
  const jurors = s.teams.map((t) => t.id).filter((id) => open.includes(id) || done.includes(id));
  const who = jurors.length > 1 ? `<i class="antal">${done.length} av ${jurors.length} har stämplat</i>` : jurors.map((id) => `<i class="${done.includes(id) ? 'stamplat' : ''}" data-k="j:${esc(id)}" style="--c:${col(s, id)}">${D.teamName(s, id)}${longName(s, id) ? done.includes(id) ? ' är klara' : ' stämplar' : done.includes(id) ? ' har stämplat' : ' stämplar i mobilen'}</i>`).join('');
  const jury = jurors.length ? `<div class="tg-fraga"><p>${here.length > 1 ? 'Är biljetterna giltiga?' : 'Är biljetten giltig?'}</p><div>${D.stampMark(true)}${coin(g.stamp.valid)}${D.stampMark(false)}${coin(g.stamp.trick)}</div><span>${who}</span></div>` : '';
  return `<section class="tg-stopp" data-k="stopp:${g.stop.at}"${g.kind === 'barn' ? ' data-solo' : ''}><ul class="tg-har n${here.length}">${cards}</ul>${jury}</section>`;
}

// Lagen: vilka de är, vem som håller i bromsen och om de har biljett. slim: en rad per lag när platsen behövs till annat.
export function status(s, g, slim) {
  const small = slim || s.teams.length > 2;
  return `<ul class="tg-lagen n${s.teams.length}${slim ? ' smal' : small ? ' rad' : ''}">${s.teams.map((t) => {
    const k = g.tickets[t.id];
    const p = person(s, g.crew?.brake?.[t.id]);
    const line = !k ? (mute(t) ? small ? '📵' : 'ingen mobil' : g.hurry.includes(t.id) ? small ? '⏩' : 'vill ha nästa sak' : p && !small ? `${esc(p.name)} bromsar` : small ? '' : 'letar') : !k.done ? 'väljer …' : 'har biljett';
    // Ett långt namn får inte plats på den smala raden. Då står ansiktena där i stället.
    const long = t.name.length > (slim ? 7 : 10);
    return `<li data-k="lag:${esc(t.id)}" class="${k ? 'har' : ''}${!small && long ? ' langt' : ''}" style="--c:${esc(t.color)}">${small && !(slim && long) ? '' : crowd(s, t.id, slim ? 3 : 4)}${slim && long ? '' : `<b${long ? ' class="lang"' : ''}>${esc(t.name)}</b>`}${slim || (small && k?.done) ? '' : `<small>${line}</small>`}${k ? `<u>${g.points[k.station]} p</u>` : slim && mute(t) ? '<u>📵</u>' : ''}<em>${fmt(g.scores[t.id])}</em></li>`;
  }).join('')}</ul>`;
}

// ---- framme ----

// Tåget bromsar in, namnet klickar fram på tavlan och biljetterna vänds en i taget, den djärvaste sist. Tiderna
// räknas från när tåget kom fram.
function arrive(s, g) {
  const a = g.arrived;
  const since = g.now - g.since;
  const T = timer(g);
  const order = revealOrder(a.guesses, s.teams, a.stamps);
  const end = revealEnd(a.guesses, s.teams, a.stamps);
  const pins = s.teams.filter((t) => a.guesses[t.id]?.lat != null && !a.guesses[t.id].right && since > (order.find((o) => o.team === t.id)?.at ?? 0)).map((t) => ({ lat: a.guesses[t.id].lat, lon: a.guesses[t.id].lon, color: esc(t.color) }));
  const map = D.map({ points: [a, D.HOME], pins: [{ ...a, target: true }, ...pins], labels: [{ ...a, text: a.name, big: true }], lines: [{ from: D.HOME, to: a, draw: since < 6000 }], aspect: 1.38, minKm: a.kind === 'barn' ? 3000 : 1200, thick: 1.4 });
  const rolled = g.since - (g.stopped ?? 0);
  const back = g.foto ? `<div class="tg-bak" data-clip>${D.photo(g, 'fyll')}</div>` : D.stillView(`framme:${g.since}`, a.landskap ?? 'skog', 5, { clock: a.sky, rolled, glide: { kind: 'brake', from: rolled, tau: since } });
  const later = `style="--d:${T('efter', namedAt(a.name))}"`;
  const cards = s.teams.map((t) => turned(s, g, t.id, order.find((o) => o.team === t.id), T)).join('');
  return `<div class="tg s-arrive n${s.teams.length}">${back}<i class="tg-skugga"></i>
    ${arrivalBoard(g, T)}
    ${g.foto ? '' : `<div class="tg-vykort efter" ${later}>${D.photo(g)}</div>`}<section class="tg-framkarta efter" ${later} data-solo>${map}</section>
    <ol class="tg-vand">${cards}</ol>
    ${unpacked(g, end, T)}
    ${lokButton(g, 'Kör vidare')}${g.foto && D.photoBy(g) ? `<small class="tg-fotograf">${D.photoBy(g)}</small>` : ''}</div>`;
}

// Flipptavlan med resmålets namn.
export function arrivalBoard(g, T) {
  const a = g.arrived;
  const longest = Math.max(5, ...a.name.split(' ').map((w) => w.length));
  return `<section class="tg-namn" data-solo style="--tecken:${longest}"><small>Framme i</small><h1 aria-label="${esc(a.name)}" style="--d:${T('namn', NAME_AT)}">${a.pic ? `<i class="pic">${a.pic}</i>` : ''}${D.flaps(a.name)}</h1><p class="efter" style="--d:${T('efter', namedAt(a.name))}">${a.land ? `${esc(a.land)}, ` : ''}${milText(a.km)} från Säffle</p></section>`;
}
// Väskans fem saker. När biljetterna är vända byts namnen mot skälen till att sakerna låg där. I kvällens program
// förklaras också ledtrådarna, en i taget.
export function unpacked(g, end, T) {
  const a = g.arrived;
  const whys = whyPlan(a.why, end).map((w, i) => `<p class="tg-varfor" data-k="varfor:${i}" style="--d:${T(`varfor${i}`, w.at)};--ms:${w.ms}ms">${w.p ? `<b>${w.p}</b>` : ''}<span>${esc(w.text)}</span></p>`).join('');
  // Sakerna som inte hade kommit fram under resan kommer när namnet står på tavlan. Flaggan ska inte säga det först.
  const late = (i) => (i > g.station ? ` class="sen" ` : ' ');
  return `<section class="tg-innehall" data-solo>${whys}<ol>${a.things.map((x, i) => `<li data-k="i:${i}"${late(i)}style="--d:${T(`skal${i}`, end + 300 + i * 350)};--e:${T(`sen${i}`, namedAt(a.name) + (i - g.station) * 160)}">${saker(x.id)}<b>${esc(x.label)}</b><span${D.rows(x.why, 11) > 2 ? ' class="lang"' : ''}>${esc(x.why)}</span></li>`).join('')}</ol></section>`;
}

// Ett lags biljett vid framkomsten: först stängd, sedan vart laget trodde, domen och vad kontrollanterna sa.
export function turned(s, g, id, row, T, full = false) {
  const a = g.arrived;
  const x = a.guesses[id];
  const on = Object.entries(a.stamps).filter(([, k]) => k.on === id);
  const few = full || s.teams.length < 3;
  const t = (name, ms) => T(`${name}:${id}`, row.at + ms * row.fast);
  if (!x || x.empty) return `<li data-k="v:${esc(id)}" class="utan" style="--c:${col(s, id)};--d:${t('v', 0)}"><header>${chip(s, id)}</header><div class="tg-inne"><h3>Ingen biljett</h3></div></li>`;
  const verdict = x.right ? D.stampMark(true) : x.dodged ? '<b class="tg-stampel undan">Undan!</b>' : x.auto ? '<b class="tg-stampel fel">Fel</b>' : D.stampMark(false);
  const say = x.right ? '' : `<small>${wrongText(x.km)}</small>`;
  // Med fler än två lag räcker det med vilka som stämplade rätt. Resten står i mobilerna.
  const who = (by) => (!full && longName(s, by) ? crowd(s, by, 3) : `<i>${D.teamName(s, by)}</i>`);
  const jury = !few ? on.filter(([, k]) => k.right).map(([by, k]) => `<span style="--c:${col(s, by)}"><i>${D.brief(s, by)}</i><b>+${k.points}</b></span>`).join('') : on.map(([by, k]) => `<span style="--c:${col(s, by)}">${who(by)} ${k.right ? `sa ${k.ok ? 'giltig' : 'tjuvåkare'}<b>+${k.points}</b>` : k.ok ? 'gick på det!' : 'ber om ursäkt'}</span>`).join('');
  return `<li data-k="v:${esc(id)}" class="${x.right ? 'ratt' : ''}" style="--c:${col(s, id)};--d:${t('v', 0)};--dd:${t('dom', REVEAL.verdict)};--dk:${t('kontroll', REVEAL.control)}"><header data-solo>${few && (full || !longName(s, id)) ? crowd(s, id, 4) : ''}${chip(s, id)}${few ? `<em>${g.points[x.station]} p</em>` : ''}</header>
    <div class="tg-inne" data-solo><h3 class="${x.name.length > 11 ? 'lang' : ''}">${esc(x.name)}</h3>${few ? say : ''}<div class="tg-dom">${verdict}${x.points ? `<strong>+${x.points}</strong>` : ''}</div></div>${jury ? `<footer data-solo>${jury}</footer>` : ''}<i class="tg-luck"></i></li>`;
}

// ---- tullen ----

// En tid i steget blir en fördröjning från nu, och samma fördröjning varje gång sidan ritas om.
export const timer = (g) => { const since = g.now - g.since; return (name, ms) => steady(`${name}:${g.since}`, ms - since); };

// Lagets poäng där de står medan resultatet visas: det laget får räknas upp i samma stund som det syns.
export function counted(s, g, id, unit = '') {
  const since = g.now - g.since;
  const later = gains(g, s.teams, id).filter((x) => x.at > since).sort((a, b) => a.at - b.at);
  const text = (n) => `${fmt(n)}${unit}`;
  if (!later.length) return text(g.scores[id]);
  const T = timer(g);
  let sum = g.scores[id] - later.reduce((n, x) => n + x.points, 0);
  // Varje siffra står kvar tills nästa kommer. Nyckeln gäller för steget, så att tiden räknas från rätt stund.
  const until = (i) => (later[i] ? `;--e:${T(`poang:${id}:${later[i].at}`, later[i].at)}` : '');
  return `<span class="tg-byts"><i data-k="p:${g.since}" class="bort" style="--d:0ms${until(0)}">${text(sum)}</i>${later.map((x, i) => `<i data-k="p:${g.since}:${Math.round(x.at)}" class="ny${later[i + 1] ? ' bort' : ''}" style="--d:${T(`poang:${id}:${x.at}`, x.at)}${until(i + 1)}">${text(sum += x.points)}</i>`).join('')}</span>`;
}

// Ett kort per lag: vad det smugglar och de tre väskorna. När väskorna öppnas syns det vad som låg i dem.
export function bagCards(s, g, full = false) {
  const plan = bagPlan(Object.keys(g.bags));
  const T = timer(g);
  const few = full || s.teams.length < 3;
  return Object.entries(g.bags).map(([id, b]) => {
    const p = plan.find((x) => x.team === id);
    const state = g.step === 'hide' ? (b.hidden ? '<em class="ja">Gömd!</em>' : mute(team(s, id)) ? '<em>ingen mobil</em>' : '<em>gömmer …</em>') : g.step === 'search' ? `<em class="${b.chosen ? 'ja' : ''}">${chip(s, b.by)} ${b.chosen ? (few ? 'har valt väska' : 'klara') : mute(team(s, b.by)) ? (few ? 'har ingen mobil' : '📵') : few ? 'öppnar en' : 'letar'}</em>` : '';
    const list = bags.map((bag) => {
      if (g.step !== 'bags') return `<li>${saker(bag)}</li>`;
      const opened = b.opened === bag;
      const here = b.hid === bag;
      // Väskan som öppnades först. Låg saken i en annan hoppar den fram ur den en stund senare.
      const inside = opened ? `<span class="tg-ut" style="--d:${T(`ut:${id}`, p.at + BAG.open * p.fast)}">${saker(b.in)}</span>` : here ? `<span class="tg-ut sann" style="--d:${T(`sann:${id}`, p.at + BAG.truth * p.fast)}">${saker(b.thing.id)}</span>` : '';
      return `<li class="${opened ? 'oppnas' : ''}" style="--d:${T(`vaska:${id}`, p.at)}">${saker(bag)}${inside}</li>`;
    }).join('');
    const verdict = g.step === 'bags' ? `<div class="tg-tulldom" style="--d:${T(`dom:${id}`, bagShown(b, p))}">${b.found ? '<b class="tg-stampel falsk">Beslag!</b>' : '<b class="tg-stampel giltig">Undan!</b>'}<strong style="--c:${col(s, b.found ? b.by : id)}">+${b.points} <i>${s.teams.length > 3 ? D.brief(s, b.found ? b.by : id) : D.teamName(s, b.found ? b.by : id)}</i></strong></div><p class="tg-tulltext" style="--d:${T(`text:${id}`, p.at + BAG.open * p.fast)}">${esc(bagText(b, s.teams, id))}</p>` : '';
    return `<section data-k="tull:${esc(id)}" class="${few && longName(s, id) ? 'langt' : ''}" style="--c:${col(s, id)};--da:${g.step === 'bags' ? T(`tur:${id}`, p.at - 300) : '0ms'}"><header>${few ? crowd(s, id, 4) : ''}${chip(s, id)}</header><div class="tg-vara">${saker(b.thing.id)}<span>smugglar ${esc(b.thing.name)}</span></div><ul class="tg-vaskor">${list}</ul>${state}${verdict}</section>`;
  }).join('');
}

export const TITLE = { hide: 'Tullen kommer!', search: 'Var är den?', bags: 'Öppna väskan!' };
function customs(s, g) {
  const title = TITLE[g.step];
  const help = { hide: 'Göm er sak i en av väskorna. Visa ingen!', search: 'Titta dem i ögonen. Öppna en väska i mobilen!', bags: '' }[g.step];
  return `<div class="tg s-tull s-${g.step} n${s.teams.length}"><div class="tg-hall" data-clip><i class="tg-kagla"></i></div><header class="tg-tullskylt" data-solo><b>Tull</b><p><strong>${title}</strong>${help ? `<span>${help}</span>` : ''}</p>${g.step === 'bags' ? '' : ring(g.endsAt, g.step === 'hide' ? 20_000 : 30_000, g.now)}</header>
    <div class="tg-tullare" data-clip aria-hidden="true">${saker('tullare')}${saker('tullhund')}</div><div class="tg-disk">${bagCards(s, g)}</div>${lokButton(g, 'Till perrongen')}</div>`;
}

// ---- frågan på plats ----

function quiz(s, g) {
  const q = g.q;
  const open = g.step === 'quizend';
  const lastOne = q.n + 1 >= q.of;
  const music = ['melodi', 'musik'].includes(q.kind);
  const answers = Object.entries(g.answers);
  const pins = answers.filter(([, a]) => a.lat != null).map(([id, a]) => ({ lat: a.lat, lon: a.lon, color: col(s, id) }));
  if (open && q.answer.lat != null) pins.unshift({ lat: q.answer.lat, lon: q.answer.lon, target: true });
  const rows = open ? results(s, g) : `<ul class="tg-svarat n${s.teams.length}">${s.teams.map((t) => `<li data-k="s:${esc(t.id)}" class="${g.done[t.id] ? 'klar' : g.answered[t.id] ? 'halv' : ''}" style="--c:${esc(t.color)}"><b>${s.teams.length > 3 ? D.brief(s, t.id) : esc(t.name)}</b><small>${g.done[t.id] ? 'klara' : g.answered[t.id] ? 'nästan' : mute(t) ? (s.teams.length > 3 ? '📵' : 'ingen mobil') : 'letar'}</small></li>`).join('')}</ul>`;
  const facit = open ? `<p class="tg-facit">${esc(answerText(q))}</p>` : '';
  const right = q.input === 'map' ? `<div class="tg-vaggkarta" data-solo>${D.map({ box: q.box, pins, labels: open && q.answer.lat != null ? [{ ...q.answer, text: q.answer.name, big: true }] : [], grow: open ? 1.12 : 1, aspect: wide() > 120 ? 1.2 : 1.36, thick: 0.8 })}</div>`
    : q.input === 'pick' ? `<ol class="tg-fyra">${q.options.map((o, i) => `<li data-k="o:${i}" class="${!open ? '' : q.answer.i === i ? 'ratt' : 'fel'}"><i class="pic">${o.pic}</i><b>${esc(o.name)}</b></li>`).join('')}</ol>`
      : `<div class="tg-tal" data-solo><b>${open ? esc(q.answer.text ?? '') : '?'}</b></div>`;
  return `<div class="tg s-quiz n${s.teams.length} ${q.input}${open ? ' svar' : ''}">${wood}<section class="tg-panel" data-solo>${quizHead(q)}
    <h2 class="${q.text.length > 36 ? 'lang' : ''}">${esc(q.text)}</h2>${facit}${rows}${open ? '' : `<div class="tg-klocka">${music ? `<div class="tg-grammofon" aria-hidden="true">${saker('noter')}<i></i><i></i><i></i></div>` : ''}${ring(g.endsAt, 25_000, g.now)}</div>`}</section>${right}${open && lastOne ? lokButton(g, 'Till perrongen') : ''}</div>`;
}

export const quizHead = (q) => `<header><b>${q.of > 1 ? `Fråga ${q.n + 1} av ${q.of}` : { karta: 'Peka på kartan', melodi: 'Lyssna', musik: 'Lyssna' }[q.kind] ?? 'På plats'}</b><span>${q.input === 'pick' ? 'rätt bild' : 'närmast'} får ${q.points}</span></header>`;

// Lagens svar i ordning, närmast först.
export function results(s, g) {
  const { q } = g;
  const r = q.result;
  const num = (n) => String(n).replace('-', '−').replace('.', ',');
  const list = s.teams.filter((t) => r.off[t.id] != null).sort((a, b) => r.off[a.id] - r.off[b.id]);
  const none = s.teams.filter((t) => r.off[t.id] == null);
  const said = (id) => {
    const a = g.answers[id];
    if (q.input === 'pick') return `${q.options[a.pick].pic} ${esc(q.options[a.pick].name)}`;
    if (q.input === 'number') return `${num(a.n)}${q.unit ? ` ${esc(q.unit)}` : ''}`;
    return r.off[id] < 10 ? 'mitt i prick' : `${milText(r.off[id])} fel`;
  };
  return `<ul class="tg-res n${s.teams.length}${anyLong(s) ? ' langa' : ''}">${list.map((t) => `<li data-k="r:${esc(t.id)}" class="${r.won.includes(t.id) ? 'vann' : ''}" style="--c:${esc(t.color)}"><b>${s.teams.length > 3 ? D.brief(s, t.id) : esc(t.name)}</b><span>${said(t.id)}</span>${r.won.includes(t.id) ? `<em>+${r.points}</em>` : ''}</li>`).join('')}${none.length ? `<li class="inget" data-k="r:inget">${chips(s, none.map((t) => t.id))} svarade inte</li>` : ''}</ul>`;
}

// ---- perrongen ----

// Ställningen som tågrace: lagen är tåg på var sitt spår och rullar från poängen före resan till poängen nu.
export function race(s, g, delay = '0ms') {
  const max = Math.max(1, ...Object.values(g.scores));
  const top = Math.max(...Object.values(g.scores));
  const few = s.teams.length < 4;
  return `<ol class="tg-spar n${s.teams.length}${few ? ' stort' : ''}">${s.teams.map((t, i) => {
    const [a, b] = [g.before?.[t.id] ?? 0, g.scores[t.id] ?? 0];
    return `<li data-k="spar:${esc(t.id)}" class="${longName(s, t.id) ? 'langt' : ''}" style="--c:${esc(t.color)};--x0:${(a / max).toFixed(3)};--x1:${(b / max).toFixed(3)};--d:${delay};--i:${i}">${few ? crowd(s, t.id, longName(s, t.id) ? 3 : 5) : ''}<b>${esc(t.name)}</b><div data-clip><i>${LOCO}</i></div><em>${top > 0 && b === top ? '<u>👑</u>' : ''}${fmt(b)}</em></li>`;
  }).join('')}</ol>`;
}
const LOCO = '<svg viewBox="0 0 150 56" aria-hidden="true"><path d="M4 12h62v30H4z" fill="var(--c)"/><path d="M66 20h52q14 0 18 11l4 11H66z" fill="var(--c)"/><path d="M4 12h62v6H4zM66 20h52v5H66z" fill="#fff" opacity=".28"/><rect x="0" y="6" width="70" height="8" rx="3" fill="#1A130F"/><rect x="104" y="4" width="13" height="18" rx="2" fill="#1A130F"/><rect x="101" y="1" width="19" height="6" rx="2" fill="#E0B25A"/><rect x="12" y="20" width="18" height="12" rx="2" fill="#FFE9AE"/><rect x="38" y="20" width="18" height="12" rx="2" fill="#FFE9AE"/><circle cx="136" cy="33" r="5" fill="#FFF3C4"/><path d="M0 42h144v4H0z" fill="#1A130F"/><g fill="#1A130F" stroke="#E0B25A" stroke-width="3"><circle cx="20" cy="46" r="8"/><circle cx="46" cy="46" r="8"/><circle cx="82" cy="45" r="9"/><circle cx="110" cy="45" r="9"/></g></svg>';

function platform(s, g) {
  const p = person(s, g.crew?.driver);
  const jobs = g.kind === 'vuxen' ? s.teams.map((t) => {
    const [b, k] = [person(s, g.crew?.brake?.[t.id]), person(s, g.crew?.stamp?.[t.id])];
    return b ? `<li style="--c:${esc(t.color)}">${chip(s, t.id)}<span>${esc(b.name)} bromsar${!k ? '' : b.id === k.id ? ' och stämplar' : `, ${esc(k.name)} stämplar`}</span></li>` : '';
  }).join('') : '';
  return `<div class="tg s-platform n${s.teams.length}"><i class="tg-hall kvall"></i>
    <section class="tg-avgang" data-solo><header><b>Ställningen</b>${g.double ? '<span class="tg-dubbelt">Sista resan: <br>dubbla poäng!</span>' : `<span>${g.journeys - g.journey} resor kvar. <i>Den sista ger dubbelt.</i></span>`}</header>${race(s, g, steady(`race:${g.since}`, 700 - (g.now - g.since)))}</section>
    <section class="tg-uppdrag" data-solo>${p ? `<div class="tg-forare">${face(p)}<p><small>Lokförare</small><b>${esc(p.name)}</b></p></div>` : `<div class="tg-forare">${saker('lok')}<p><small>Lokförare</small><b>Den som vill</b></p></div>`}${g.lage === 'blandat' ? `<p class="tg-regel"><b>${kindName(g.kind)}</b>${kindRule(g.kind)}</p>` : ''}${jobs ? `<ul>${jobs}</ul>` : ''}</section>
    <section class="tg-utrop" data-solo><i class="tg-tratt"></i><p>${esc(CALLS[g.call] ?? CALLS[0])}</p></section>${lokButton(g, 'Avgång!')}</div>`;
}

// ---- slutet ----

// Kvällens resor på kartan, och ett pass per lag med sina poäng och det laget var bäst på.
export const travels = (g) => D.map({ points: [D.HOME, ...g.history], lines: g.history.map((h) => ({ from: D.HOME, to: h })), labels: g.history.map((h) => ({ ...h, text: h.name })), pins: g.history.map((h) => ({ ...h, target: true })), aspect: 1.5, minKm: 2500 });
export const passports = (s, g) => `<ol class="tg-pass n${s.teams.length}">${g.standings.map((r) => {
  const a = g.awards[r.team];
  return `<li data-k="pass:${esc(r.team)}" class="${r.place === 1 ? 'etta' : ''}" style="--c:${col(s, r.team)}"><header data-solo>${chip(s, r.team)}<b>${fmt(r.score)} p</b></header>${saker(a.pic)}<p data-solo><b>${esc(a.title)}</b><small>${esc(a.text)}</small></p></li>`;
}).join('')}</ol>`;
export function winner(s, g) {
  const top = g.standings.filter((r) => r.place === 1).map((r) => r.team);
  return top.length === 1 ? `${D.teamName(s, top[0])} vinner!` : `${esc(names(s.teams, top)).replace(/Lag /g, '')} delar segern!`;
}

function end(s, g) {
  const top = g.standings.filter((r) => r.place === 1).map((r) => r.team);
  const title = winner(s, g);
  // Långa namn, och en delad seger, tar fler rader. Passen under ska ändå få plats.
  const size = ['', '', 'lang', 'langst'][Math.min(3, D.rows(title, 13))];
  return `<div class="tg s-end n${s.teams.length} ${size}">${wood}<section class="tg-vinnare" data-solo><small>Slutstation</small><div>${top.map((id) => crowd(s, id, top.length > 1 ? 4 : 6)).join('')}</div><h1>${title}</h1>${g.best ? `<p>Kvällens djärvaste biljett: ${esc(g.best.name)} för&nbsp;${g.best.points}&nbsp;poäng, ${chip(s, g.best.team)}</p>` : ''}</section>
    <section class="tg-resor" data-solo>${travels(g)}</section>${passports(s, g)}${konfetti(`tag:${g.since}`, top.map((id) => col(s, id)).concat('#F3CE7A', '#F8EBCB'))}</div>`;
}
