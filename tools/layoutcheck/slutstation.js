// Spellägen ur Slutstation att prova layouten med: varje steg i kvällen med två, tre och sex lag, de längsta
// ledtrådarna, namnen och resmålen, och kvällens program med värdens foton.
import { BARNMAL } from '../../games/slutstation/barn.js';
import { RESMAL } from '../../games/slutstation/resmal.js';
import { VASKA } from '../../games/slutstation/vaska.js';
import { adultLadder, drawable, sixAt } from '../../games/slutstation/ledtradar.js';
import { drawnQuestion } from '../../games/slutstation/plats.js';
import { rows } from '../../public/slutstation-delar.js';
import { addDevice } from '../../server/room.js';
import { seeded } from '../../test/helpers.js';

const SPEAKER = { id: 'media_player.vardagsrummet', name: 'Vardagsrummets stora högtalare' };

// De längsta ledtrådarna som en lottad resa kan få, station för station, räknat i tecken.
const longest = [0, 1, 2].map((i) => {
  let best = '';
  for (const d of drawable(RESMAL)) for (let k = 0; k < 12; k++) {
    const { text } = adultLadder(d, Date.UTC(2026, k, 15, 9 + (k % 3) * 5), seeded(k + 1)).clues[i];
    if (text.length > best.length) best = text;
  }
  return best;
});
// De skäl till att en sak låg i väskan som tar flest rader.
const longWhy = Object.values(VASKA).flat().map((x) => x.why).sort((a, b) => rows(b, 11) - rows(a, 11) || b.length - a.length).slice(0, 5);
// Barnens resmål med de längsta orden: de ska få plats på var sin biljett.
const word = (b) => Math.max(...b.name.split(/[ -]/).map((w) => w.length));
const LONG_TICKETS = [...BARNMAL].sort((a, b) => word(b) - word(a)).slice(0, 6).map((b) => b.id);
// Orterna med de längsta namnen, för de sex biljetterna i allas resa.
const LONG_SIX = ['sankt-petersburg', 'helsingfors', 'san-francisco', 'mexico-city', 'kopenhamn'];
const longSix = (id, but) => [...LONG_SIX.filter((x) => x !== id && x !== but), 'barcelona', 'buenos-aires'].slice(0, 5).toSpliced(3, 0, id);
// Sakerna med de längsta namnen.
const LONG_THINGS = ['forstoringsglas', 'frihetsgudinnan', 'solglasogon', 'bergodalbana', 'spelkontroll'];

// Det sista lagets mobiler har tappat kontakten.
const tyst = (g, on) => { const last = g.room.teams.at(-1).id; g.room.online = on ? Object.values(g.room.devices).filter((d) => d.team !== last).map((d) => d.id) : undefined; };

// Laget har fyra mobiler för en stund, med var sin person. De tre extra går sedan sin väg igen.
function four(g, team, play) {
  const { room } = g;
  const more = [2, 3, 4].map((k) => `${team}${k}`);
  for (const who of more) { addDevice(room, `tok-${who}`, `dev-${who}`); g.as(who, { t: 'choose', role: 'team', team }); }
  const own = room.people.filter((p) => p.team === team); const was = own.map((p) => p.dev);
  [team, ...more].forEach((who, i) => { own[i].dev = room.devices[`tok-${who}`].id; });
  play(more);
  for (const who of more) delete room.devices[`tok-${who}`];
  own.forEach((p, i) => { p.dev = was[i]; });
}
// De fyra vill olika: två på samma biljett längst till höger, och en på en annan. Ansiktena och namnen står vid förslagen.
const roster = (g, team, look) => four(g, team, (more) => {
  const { trip, station } = g.room.slutstation;
  const list = trip.tickets ?? sixAt(trip, station);
  const [a, b] = list ? [list[2], list[4]] : ['sankt-petersburg', 'rom'];
  for (const [who, id] of [[more[0], a], [more[1], a], [more[2], b]]) g.as(who, { t: 'pick', id });
  look();
  for (const who of more) g.as(who, { t: 'pick', id: '' });
});

export function slutstation({ setup, snap, longNames }) {
  // Två lag är det vanliga: en barnresa och en resa för alla, med tullen och musiken emellan. Lagen har långa namn, för
  // det är då det blir trångt. De korta namnen provas på sista resan och i kvällens program, och med fyra lag där två
  // börjar på samma bokstav. Av de fyra lagen provas bara de steg som ser annorlunda ut än med tre och sex.
  const FOUR = /-(broms|kontroll|station3|framme-klar)$|^(tull-oppnar|tull-klar|slut)$|perrong|musik|melodi/;
  for (const n of [2, 3, 4, 6]) {
    const g = setup(n, 4);
    if (n !== 4) longNames(g);
    const name = `${n}lag`;
    g.admin({ t: 'setGame', game: 'slutstation' });
    if (n === 3) { g.room.speakers = [SPEAKER]; g.admin({ t: 'setHogtalare', id: SPEAKER.id }); }
    g.admin({ t: 'start' });
    const ids = g.room.teams.map((t) => t.id);
    const s = g.room.slutstation;
    const look = (what, ms = 0) => { g.clock.add(ms); if (n !== 4 || FOUR.test(what)) snap(g, `${name}-${what}`); };
    look('intro', 2000);
    g.admin({ t: 'next' });
    for (let k = 0; k < 2; k++) {
      const { kind } = s.trip;
      if (n === 6) {
        if (kind === 'vuxen') s.trip.clues.slice(0, 3).forEach((c, i) => { c.text = longest[i]; });
        s.trip.things.forEach((x, i) => { x.id = LONG_THINGS[i]; });
        if (kind === 'barn') {
          const { trip } = s; const free = LONG_TICKETS.filter((id) => !trip.tickets.includes(id));
          const swap = Object.fromEntries(trip.tickets.filter((id) => id !== trip.id && !LONG_TICKETS.includes(id)).map((id) => [id, free.shift() ?? id]));
          trip.tickets = trip.tickets.map((id) => swap[id] ?? id);
          for (const c of trip.clues) c.rules = c.rules.map((id) => swap[id] ?? id);
        }
      }
      const wrong = kind === 'barn' ? s.trip.tickets.find((x) => x !== s.trip.id) : ['sankt-petersburg', 'rom'].find((x) => x !== s.trip.id);
      look(`${kind}-station1`, 6000);
      g.as(ids[1], { t: 'hurry' });
      // Laget bromsar, och ångrar sig sedan mot slutet av resan.
      g.as(ids[0], { t: 'brake' });
      look(`${kind}-broms`, 600);
      if (n === 6) for (const id of ids.slice(1, 4)) g.as(id, { t: 'brake' });
      g.as(ids[0], { t: 'pick', id: wrong });
      look(`${kind}-valjer`, 2600);
      if (n === 2) roster(g, ids[0], () => look(`${kind}-roster`));
      for (const id of n === 6 ? ids.slice(0, 4) : ids.slice(0, 1)) { g.as(id, { t: 'pick', id: id === ids[2] ? s.trip.id : wrong }); g.as(id, { t: 'done' }); }
      look(`${kind}-kontroll`, 1200);
      g.as(ids.at(-1), { t: 'stamp', on: ids[0], ok: k === 0 });
      g.admin({ t: 'next' });
      look(`${kind}-vidare`, 2500);
      g.admin({ t: 'next' });
      look(`${kind}-station2`, 6000);
      // Från den tredje stationen ligger det sex biljetter framme i allas resa. Med två lag är orten som det första laget
      // har på sin biljett inte med bland dem.
      if (kind === 'vuxen') s.trip.six = longSix(s.trip.id, n === 2 ? wrong : null);
      g.admin({ t: 'next' });
      look(`${kind}-station3`, 6000);
      // Två av fyra i laget vill ha nästa sak: först två andra, sedan den här mobilen och en till.
      if (n === 2) four(g, ids[1], (more) => {
        for (const who of more.slice(1)) g.as(who, { t: 'hurry' });
        look(`${kind}-nasta`);
        s.hurry = {};
        for (const who of [ids[1], more[0]]) g.as(who, { t: 'hurry' });
        look(`${kind}-nasta-jag`);
        s.hurry = {};
      });
      if (kind === 'vuxen') {
        const { sky } = s.trip;
        s.trip.sky = 'skymning';
        tyst(g, true);
        look('vuxen-skymning-tyst');
        s.trip.sky = sky;
        tyst(g, false);
      }
      // Laget som redan har sin biljett tutar, och det andra väljer.
      if (n === 2 && kind === 'vuxen') {
        g.admin({ t: 'next' });
        look('vuxen-station4', 6000);
        g.as(ids[0], { t: 'toot' });
        look('vuxen-tutar', 700);
        g.clock.add(3000);
        g.as(ids[1], { t: 'brake' });
        look('vuxen-sex-broms', 900);
        roster(g, ids[1], () => look('vuxen-sex-roster', 2000));
        g.as(ids[1], { t: 'pick', id: s.trip.id });
        g.as(ids[1], { t: 'done' });
        look('vuxen-sex-kontroll', 1200);
        g.as(ids[0], { t: 'stamp', on: ids[1], ok: true });
        while (s.step === 'ride') g.admin({ t: 'next' });
      } else if (n !== 6) {
        g.as(ids[1], { t: 'brake' });
        g.as(ids[1], { t: 'pick', id: s.trip.id });
        g.as(ids[1], { t: 'done' });
        g.clock.add(1500);
        g.as(ids[0], { t: 'stamp', on: ids[1], ok: true });
        g.admin({ t: 'next' });
      }
      while (s.step === 'ride' && s.station < 3) g.admin({ t: 'next' });
      if (s.step === 'ride') look(`${kind}-station4`, 6000);
      while (s.step === 'ride' && s.station < 4) g.admin({ t: 'next' });
      if (s.step === 'ride') look(`${kind}-station5`, 7000);
      if (s.step === 'ride') { g.admin({ t: 'next' }); if (s.step === 'ride') look(`${kind}-sista`, 3000); }
      while (s.step === 'ride') g.admin({ t: 'next' });
      look(`${kind}-framme`, 3000);
      look(`${kind}-framme-biljett`, 5200);
      look(`${kind}-framme-klar`, 30_000);
      // Det trängsta biljetterna kan få: en falsk biljett som alla gick på, över de längsta skälen.
      if (kind === 'vuxen') {
        const last = s.results.at(-1);
        const kept = structuredClone({ last, things: s.trip.things });
        s.trip.things.forEach((x, i) => { x.why = longWhy[i]; });
        Object.assign(last.guesses[ids[0]], { id: 'paris', name: 'Paris', right: false, auto: false, dodged: true, points: 3, km: 700 });
        for (const by of ids.slice(1)) last.stamps[by] = { on: ids[0], ok: true, right: false, points: 0 };
        look('vuxen-framme-skal');
        s.results.splice(-1, 1, kept.last);
        s.trip.things = kept.things;
      }
      if (n === 6) { const last = s.results.at(-1); last.name = kind === 'barn' ? 'Wallabyland' : 'Köpenhamn Mw'; look(`${kind}-framme-langst`); }
      g.admin({ t: 'next' });
      if (s.step === 'hide') {
        g.as(ids[0], { t: 'hide', bag: 'ryggsack' });
        tyst(g, n === 3);
        look('tull-gommer', 3000);
        tyst(g, false);
        for (const id of ids.slice(1)) g.as(id, { t: 'hide', bag: 'portfolj' });
        g.admin({ t: 'next' });
        g.as(ids[0], { t: 'open', bag: 'portfolj' });
        tyst(g, n === 2);
        look('tull-letar', 5000);
        tyst(g, false);
        for (const id of ids.slice(1)) g.as(id, { t: 'open', bag: 'portfolj' });
        g.admin({ t: 'next' });
        look('tull-oppnar', 4200);
        look('tull-klar', 30_000);
      } else quiz(g, ids, look, s.q.kind);
      g.admin({ t: 'next' });
      if (s.step === 'platform') look(`perrong-${s.kinds[s.journey]}`, 4000);
      g.admin({ t: 'next' });
    }
    // De frågor som inte kom av sig själva: kartan, melodin och låten.
    for (const kind of ['karta', 'musik']) {
      Object.assign(s, { step: 'quiz', since: g.clock.now, endsAt: g.clock.now + 25_000, answers: {}, done: {}, q: { ...drawnQuestion(g.room, kind, seeded(3)), n: 0, of: 1 } });
      quiz(g, ids, look, `extra-${s.q.kind}`);
    }
    s.scores = Object.fromEntries(ids.map((id, i) => [id, [48, 31, 30, 12, 2, 0][i]]));
    Object.assign(s, { step: 'end', since: g.clock.now, endsAt: null });
    look('slut', 3000);
  }

  // Den sista resan, med dubbla poäng och de längsta ledtrådarna.
  {
    const g = setup(2, 4);
    g.admin({ t: 'setGame', game: 'slutstation' });
    g.admin({ t: 'setResor', n: 2 });
    g.admin({ t: 'start' });
    const [a, b] = g.room.teams.map((t) => t.id);
    const s = g.room.slutstation;
    const look = (what, ms = 0) => { g.clock.add(ms); snap(g, `2lag-dubbel-${what}`); };
    while (!(s.step === 'platform' && s.journey === 1)) g.admin({ t: 'next' });
    look('perrong', 4000);
    g.admin({ t: 'next' });
    s.trip.clues.slice(0, 3).forEach((c, i) => { c.text = longest[i]; });
    look('station1', 9000);
    g.as(a, { t: 'brake' });
    look('broms', 900);
    g.as(a, { t: 'pick', id: s.trip.id === 'rom' ? 'sankt-petersburg' : 'rom' });
    g.as(a, { t: 'done' });
    look('kontroll', 1200);
    g.as(b, { t: 'stamp', on: a, ok: false });
    while (s.step === 'ride') g.admin({ t: 'next' });
    look('framme-klar', 40_000);
  }

  // Kvällens program: de skrivna ledtrådarna är de längsta, tre frågor kommer efter varje resa, och två av resorna har
  // värdens foton. Upphovsmannens namn är så långt som servern tar emot.
  const g = setup(2, 4);
  g.admin({ t: 'setGame', game: 'slutstation' });
  g.admin({ t: 'setProgram', id: 'jul2026' });
  for (const n of [2, 3]) g.admin({ t: 'foto', key: `jul2026-${n}`, by: 'Matti&Keti; Lorenz.King at Giessen.university.de och Karl-Johan Andersson-Lindqvist', licens: 'CC BY-SA 4.0' });
  g.admin({ t: 'start' });
  const s = g.room.slutstation;
  const ids = g.room.teams.map((t) => t.id);
  for (let n = 0; n < s.journeys; n++) {
    while (!(s.step === 'ride' && s.journey === n)) g.admin({ t: 'next' });
    const look = (what, ms = 0) => { g.clock.add(ms); snap(g, `program-resa${n + 1}-${what}`); };
    const { kind } = s.trip;
    for (let st = 0; st < 5; st++) {
      look(`station${st + 1}`, 16_000);
      if (st === 1) {
        g.as(ids[0], { t: 'brake' });
        g.as(ids[0], { t: 'pick', id: s.trip.id });
        look('broms', 2500);
        g.as(ids[0], { t: 'done' });
        g.admin({ t: 'next' });
      }
      g.admin({ t: 'next' });
    }
    if (s.step === 'ride') { g.as(ids[1], { t: 'pick', id: kind === 'barn' ? s.trip.id : 'sankt-petersburg' }); g.as(ids[1], { t: 'done' }); }
    while (s.step === 'ride') g.admin({ t: 'next' });
    look('framme-forklaring', 14_500);
    look('framme-klar', 60_000);
    g.admin({ t: 'next' });
    for (let k = 0; k < 3; k++) { quiz(g, ids, look, `fraga${k + 1}`); g.admin({ t: 'next' }); }
  }
}

// En fråga på plats: några lag har svarat och ett är klart, och sedan svaren. Nålarna står inom kartan.
function quiz(g, ids, look, name) {
  const s = g.room.slutstation;
  const { q } = s;
  const target = Array.isArray(q.answer.n) ? q.answer.n[0] : q.answer.n; // svaret kan vara ett spann
  ids.slice(0, Math.max(2, ids.length - 1)).forEach((id, i) => {
    if (q.input === 'pick') g.as(id, { t: 'answer', pick: i % 2 ? (q.answer.i + i) % 4 : q.answer.i });
    else if (q.input === 'number') g.as(id, { t: 'answer', n: Math.round(Math.min(q.max, Math.max(q.min, target + (i - 2) * 7))) });
    else g.as(id, { t: 'answer', lat: q.answer.lat + (i - 1) * 2.4, lon: q.answer.lon + (i - 0.6) * 4 });
  });
  g.as(ids[1], { t: 'done' });
  tyst(g, ids.length > 2);
  look(`${name}-fraga`, 5000);
  tyst(g, false);
  g.admin({ t: 'next' });
  look(`${name}-svar`, 7000);
}
