// Tiderna i ankomsten i Slutstation. Servern använder dem för hur länge ankomsten varar och när
// konduktören säger vilka som hade rätt. Storbilden och mobilen använder dem för när varje lags svar visas.

export const REVEAL = {
  first: 6000, // så långt efter ankomsten visas det första svaret: namnet har klickat fram och fotot har fallit in
  gap: 1700, // mellan två svar
  blank: 500, // mellan två lag som inte svarade: de går fort
  after: 1500, // från sista svaret till att lokföraren får trycka
};

// Förklaringarna till ledtrådarna i kvällens program visas och läses före svaren, en i taget. Varje
// förklaring står kvar så länge den tar att läsa.
// En ledtråd med flera meningar delas i trådar, en mening var. Den första kommer med ledtråden och de
// andra i den takt rösten läser, så att den som läser fort inte får försprång och nivån byggs upp.
// Tiderna räknas på stationens klocka, som står stilla medan tåget står.
export const THREAD = { word: 420, gap: 500, box: [500, 1100], lead: [3000, 1300] };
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
// När varje tråd kommer, i ms från att stationen började. station är stationens nummer från noll: vid
// den första säger rösten först vilken resa det är, och ledtråden kommer in tidigare.
export function threadPlan(text, station = 0) {
  const first = station === 0 ? 0 : 1;
  let at = THREAD.box[first] + THREAD.lead[first];
  return threads(text).map((part, i) => {
    const row = { text: part, at: i === 0 ? THREAD.box[first] : at };
    at += part.split(/\s+/).length * THREAD.word + THREAD.gap;
    return row;
  });
}

export const WHY_AT = 5600; // första förklaringen: namnet har klickat fram och rösten har sagt var vi är
export const whyMs = (text) => 1500 + String(text).trim().split(/\s+/).length * 400;
export function whyPlan(why) {
  let at = WHY_AT;
  return (why ?? []).map((w) => {
    const row = { ...w, at, ms: whyMs(w.text) };
    at += row.ms;
    return row;
  });
}
// När det första svaret visas: efter förklaringarna, om resan har några.
const firstAt = (why) => {
  const last = whyPlan(why).at(-1);
  return last ? last.at + last.ms + 600 : REVEAL.first;
};

// Ordningen svaren visas i, med tiden efter ankomsten i ms. Lag utan svar kommer först och fort. Sedan
// den som bromsade senast, och sist den som bromsade först: det djärvaste svaret är kvällens spänning.
export function revealOrder(guesses, teams, why = null) {
  const ids = teams.map((t) => t.id);
  // Inget svar väger minst. Sedan väger en tidigare station tyngre, och sista chansen lättare än en broms.
  const weight = (x) => (!x ? -1 : (4 - x.station) * 2 + (x.auto ? 0 : 1));
  const sorted = [...ids].sort((a, b) => weight(guesses[a]) - weight(guesses[b])
    || (guesses[b]?.at ?? 0) - (guesses[a]?.at ?? 0) // samma station: den som bromsade senast först
    || (guesses[a]?.first ? 1 : 0) - (guesses[b]?.first ? 1 : 0) // i samma ögonblick: den som får extrapoängen sist
    || ids.indexOf(a) - ids.indexOf(b));
  let at = firstAt(why);
  return sorted.map((team, i) => {
    if (i > 0) at += guesses[sorted[i - 1]] ? REVEAL.gap : REVEAL.blank;
    return { team, at };
  });
}
// När det sista svaret har visats, och när lokföraren får trycka.
export const revealEnd = (guesses, teams, why = null) => (revealOrder(guesses, teams, why).at(-1)?.at ?? firstAt(why)) + REVEAL.gap;
export const lokAfter = (guesses, teams, why = null) => revealEnd(guesses, teams, why) + REVEAL.after;
