// Tiderna i Slutstation. Servern använder dem för hur länge ett steg varar och när konduktören säger vad. Plattan och
// mobilen använder dem för när saker syns, så att bild, röst och klocka håller ihop.

// ---- ledtråden ----
// Saken hoppar ur väskan först, och sedan kommer telegrammet. Ett telegram med flera meningar kommer en mening i taget
// i den takt rösten läser, så att den som läser fort inte får försprång. Tiderna räknas på stationens klocka, som
// står stilla medan tåget står.
export const THING_AT = 900; // saken hoppar upp när tåget har kommit ur tunneln
export const CLUE_AT = [2600, 2000]; // telegrammet kommer in, vid resans första station och vid de andra
const THREAD = { word: 420, gap: 500, lead: [3000, 1600] };
const ABBR = new Set(['ca', 't.ex', 'bl.a', 'f.kr', 'e.kr', 'kl', 'nr', 'dvs', 's.k']);
export function threads(text) {
  const s = String(text ?? '').trim();
  const out = [];
  let from = 0;
  for (let i = 0; i < s.length; i++) {
    if ('.!?'.includes(s[i]) && (i + 1 === s.length || s[i + 1] === ' ')) {
      // En punkt efter en initial (H.C. Andersen) eller en förkortning avslutar ingen mening.
      const word = s.slice(from, i).split(' ').at(-1);
      if (s[i] === '.' && i + 1 < s.length && (/(^|\.)[A-ZÅÄÖ]$/.test(word) || ABBR.has(word.toLowerCase()))) continue;
      out.push(s.slice(from, i + 1).trim());
      from = i + 1;
    }
  }
  if (from < s.length) out.push(s.slice(from).trim());
  // En bit på ett eller två ord är en förkortning eller ett utrop, inte en egen tråd: den hör till den före.
  return out.filter(Boolean).reduce((list, part) => {
    if (list.length && part.split(/\s+/).length < 3) list[list.length - 1] += ` ${part}`;
    else list.push(part);
    return list;
  }, []);
}
// När varje mening kommer, i ms från att stationen började. station är stationens nummer från noll.
export function threadPlan(text, station = 0) {
  const first = station === 0 ? 0 : 1;
  let at = CLUE_AT[first] + THREAD.lead[first];
  return threads(text).map((part, i) => {
    const row = { text: part, at: i === 0 ? CLUE_AT[first] : at };
    at += part.split(/\s+/).length * THREAD.word + THREAD.gap;
    return row;
  });
}

// ---- ankomsten ----
// Namnet klickar fram en bokstav i taget på flipptavlan. Kartan, vykortet och avståndet kommer när hela namnet står
// där, så att de inte säger svaret före tavlan.
export const NAME_AT = 1500;
export const NAME_STEP = 70;
export const namedAt = (name) => NAME_AT + String(name).replace(/ /g, '').length * NAME_STEP + 700;

// Biljetterna vänds en i taget. En som de andra har stämplat tar längre tid: först vart laget trodde, sedan om det
// var rätt, och sist vad kontrollanterna hade sagt. Är lagen många går det fortare.
export const REVEAL = {
  first: 5200, // så långt efter ankomsten vänds den första biljetten: namnet har klickat fram på tavlan
  stamped: 4200, // en biljett som någon har stämplat
  plain: 2800, // en biljett som ingen har stämplat
  blank: 1200, // ett lag utan biljett
  verdict: 1100, // så långt efter att biljetten har vänts syns det om den var giltig
  control: 2300, // och vad kontrollanterna hade stämplat
  after: 1500, // från den sista biljetten till att lokföraren får trycka
};

// Ordningen biljetterna vänds i, med tiden efter ankomsten i ms och hur länge varje biljett får. Lag utan biljett
// kommer först och fort, sedan den som bromsade senast, och sist den som bromsade först: det djärvaste svaret är
// det som alla väntar på.
export function revealOrder(guesses, teams, stamps = {}) {
  const ids = teams.map((t) => t.id);
  const fast = ids.length > 3 ? 0.75 : 1;
  const weight = (x) => (!x || x.empty ? -1 : (4 - x.station) * 2 + (x.auto ? 0 : 1));
  const sorted = [...ids].sort((a, b) => weight(guesses[a]) - weight(guesses[b])
    || (guesses[b]?.at ?? 0) - (guesses[a]?.at ?? 0) // samma station: den som bromsade senast först
    || ids.indexOf(a) - ids.indexOf(b));
  let at = REVEAL.first;
  return sorted.map((team) => {
    const x = guesses[team];
    const checked = Object.values(stamps).some((s) => s.on === team);
    const ms = Math.round((checked ? REVEAL.stamped : !x || x.empty ? REVEAL.blank : REVEAL.plain) * fast);
    const row = { team, at, ms, fast };
    at += ms;
    return row;
  });
}
// När den sista biljetten har visats.
export const revealEnd = (guesses, teams, stamps) => { const last = revealOrder(guesses, teams, stamps).at(-1); return last ? last.at + last.ms : REVEAL.first; };

// I kvällens program förklaras ledtrådarna efter biljetterna, en i taget. Varje förklaring står kvar så länge den tar
// att läsa.
export const whyMs = (text) => 1500 + String(text).trim().split(/\s+/).length * 400;
export function whyPlan(why, from) {
  let at = from + 800;
  return (why ?? []).map((w) => {
    const row = { ...w, at, ms: whyMs(w.text) };
    at += row.ms;
    return row;
  });
}
// När allt i ankomsten har visats, och när lokföraren får trycka.
export function shownEnd(guesses, teams, stamps, why) {
  const end = revealEnd(guesses, teams, stamps);
  const last = whyPlan(why, end).at(-1);
  return last ? last.at + last.ms : end;
}
export const lokAfter = (guesses, teams, stamps, why) => shownEnd(guesses, teams, stamps, why) + REVEAL.after;

// ---- tullen ----
// Väskorna öppnas ett lag i taget: först den som tullen valde, sedan den där saken låg.
export const BAG = { first: 1200, each: 4600, open: 900, truth: 2400, after: 1200 };
export const bagPlan = (ids) => { const fast = ids.length > 3 ? 0.7 : 1; return ids.map((team, i) => ({ team, at: Math.round(BAG.first + i * BAG.each * fast), ms: Math.round(BAG.each * fast), fast })); };
export const bagShown = (b, p) => p.at + (b.found ? BAG.open + 500 : BAG.truth + 300) * p.fast;
export const bagsEnd = (ids) => { const last = bagPlan(ids).at(-1); return last ? last.at + last.ms : BAG.first; };

// Vad ett lag får på den här skärmen, och när det visas. Servern räknar poängen direkt när tåget är framme, men lagets
// mobil och värden ska inte se dem i förväg.
export function gains(g, teams, id) {
  if (g.step === 'arrive') {
    const { guesses, stamps } = g.arrived;
    const stamp = stamps[id];
    return revealOrder(guesses, teams, stamps).flatMap((row) => [
      ...(row.team === id && guesses[id]?.points ? [{ at: row.at + REVEAL.verdict * row.fast, points: guesses[id].points }] : []),
      ...(stamp?.on === row.team && stamp.points ? [{ at: row.at + REVEAL.control * row.fast, points: stamp.points }] : []),
    ]);
  }
  if (g.step === 'bags') return bagPlan(Object.keys(g.bags)).map((p) => ({ b: g.bags[p.team], p })).filter(({ b, p }) => (b.found ? b.by : p.team) === id).map(({ b, p }) => ({ at: bagShown(b, p), points: b.points }));
  return [];
}
