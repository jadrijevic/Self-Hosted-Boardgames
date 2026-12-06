// Tiderna i ankomsten i Slutstation. Servern använder dem för hur länge ankomsten varar och när
// konduktören säger vilka som hade rätt. Storbilden och mobilen använder dem för när varje lags svar visas.

export const REVEAL = {
  first: 6000, // så långt efter ankomsten visas det första svaret: namnet har klickat fram och fotot har fallit in
  gap: 1700, // mellan två svar
  blank: 500, // mellan två lag som inte svarade: de går fort
  after: 1500, // från sista svaret till att lokföraren får trycka
};

// Ordningen svaren visas i, med tiden efter ankomsten i ms. Lag utan svar kommer först och fort. Sedan
// den som bromsade senast, och sist den som bromsade först: det djärvaste svaret är kvällens spänning.
export function revealOrder(guesses, teams) {
  const ids = teams.map((t) => t.id);
  // Inget svar väger minst. Sedan väger en tidigare station tyngre, och sista chansen lättare än en broms.
  const weight = (x) => (!x ? -1 : (4 - x.station) * 2 + (x.auto ? 0 : 1));
  const sorted = [...ids].sort((a, b) => weight(guesses[a]) - weight(guesses[b])
    || (guesses[b]?.at ?? 0) - (guesses[a]?.at ?? 0) // samma station: den som bromsade senast först
    || ids.indexOf(a) - ids.indexOf(b));
  let at = REVEAL.first;
  return sorted.map((team, i) => {
    if (i > 0) at += guesses[sorted[i - 1]] ? REVEAL.gap : REVEAL.blank;
    return { team, at };
  });
}
// När det sista svaret har visats, och när lokföraren får trycka.
export const revealEnd = (guesses, teams) => (revealOrder(guesses, teams).at(-1)?.at ?? REVEAL.first) + REVEAL.gap;
export const lokAfter = (guesses, teams) => revealEnd(guesses, teams) + REVEAL.after;
