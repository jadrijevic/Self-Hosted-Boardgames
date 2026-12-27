// Tullen i Slutstation: mellan två resor smugglar varje lag en sak ur väskan som just packades upp. Laget gömmer den i en
// av tre väskor, och nästa lag får öppna en. Hittar de den blir det beslag, annars kom smugglarna undan.
// Ren logik utan nätverk.

import { draw, pick, remember, shuffle } from '../kit.js';
import { BAGS, JUNK, isFlag } from './vaska.js';

export const HIDE_MS = 20_000; // så länge har lagen på sig att gömma
export const LAST_HIDE_MS = 10_000; // och så länge har det sista laget kvar när de andra är klara: det räcker med ett tryck
export const SEARCH_MS = 30_000; // så länge har de på sig att fråga ut varandra och välja väska
export const STARE_MS = 9000; // så länge väntar väskorna minst, så att det blir ett förhör och inte bara ett tryck

// Vem som gömmer vad och vem som öppnar. Lagen går igenom varandras bagage i en ring: med två lag varandras.
// Alla smugglar olika saker så långt de räcker. I de tomma väskorna ligger det skräp.
export function pack(room, rng) {
  const g = room.slutstation;
  const ids = Object.keys(g.scores);
  const things = shuffle(g.trip.things.map((t) => t.id).filter((id) => !isFlag(id)), rng);
  const out = {};
  ids.forEach((id, i) => {
    const junk = draw(room, 'slutstation-skrap', Object.keys(JUNK), BAGS.length - 1, rng, (x) => x);
    junk.forEach((j) => remember(room, 'slutstation-skrap', j));
    out[id] = { thing: things[i % things.length], by: ids[(i + 1) % ids.length], junk, hid: null, opened: null };
  });
  return out;
}

// Laget som inte hann gömma får saken lagd i en väska av packmästaren.
export function closeBags(bags, rng) {
  for (const b of Object.values(bags)) if (b.hid == null) { b.hid = pick(BAGS, rng).id; b.auto = true; }
}

// Vad som ligger i varje väska, när de öppnas.
export function contents(b) {
  const junk = [...b.junk];
  return Object.fromEntries(BAGS.map(({ id }) => [id, id === b.hid ? b.thing : junk.shift()]));
}

// Hur det gick för varje lags smuggling: beslag, eller undan. En väska som ingen öppnade är också undan.
export const outcome = (bags) => Object.fromEntries(Object.entries(bags).map(([team, b]) => [team, { ...b, found: b.opened === b.hid }]));
