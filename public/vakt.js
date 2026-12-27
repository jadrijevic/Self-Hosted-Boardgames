// Vakten vid knapparna: ett tryck gäller det man såg när man satte ner fingret.
//
// Efter ett tryck ritas sidan om på en tiondels sekund, och då kan en annan knapp ligga under fingret. Den som trycker två
// gånger, som små barn gör, svarade förut på nästa fråga utan att ha sett den. Samma sak hände den som tryckte just när
// tiden gick ut. En ny knapp tar därför inte emot tryck förrän den har stått framme en stund, och den stunden är längre om
// någon nyss tryckte på samma ställe.
//
// En knapp är samma knapp så länge den har samma uppgifter (data-…) och spelet är i samma steg. En knapp som ska tryckas på
// fort flera gånger och får ett nytt tal för varje gång, som plus och minus, har data-snabb.

export const NEW_MS = 300; // fortare än så hinner ingen se en knapp och trycka på den
export const TWICE_MS = 700; // så långt kan det vara mellan trycken i ett dubbeltryck
const NEAR = 60; // bildpunkter mellan dem
const BUTTONS = '[data-do],[data-stage],[data-ui],[data-rum],[data-ask]';
// Knapparna som för spelet vidare. Två tryck på samma av dem hoppade över ett steg.
const ONWARD = '[data-stage=go],[data-stage=lok],[data-do=next],[data-do=go],[data-do=lok],[data-do=ready],[data-do=hurry]';

const step = () => { const s = document.documentElement.dataset.step ?? ''; return s.includes(':game:') ? s : ''; };
const name = (b) => JSON.stringify([step(), { ...b.dataset }]);

// Ska trycket räknas? born är när knappen kom fram, och last det senaste trycket som räknades: { at, x, y, id }.
export function counts({ now, x, y, id, born, onward = false, quick = false }, last) {
  if (quick) return true;
  if (now - born < NEW_MS) return false;
  const twice = last && now - last.at < TWICE_MS && Math.hypot(x - last.x, y - last.y) < NEAR;
  return !(twice && (born > last.at || (onward && id === last.id)));
}

// Sätts en gång per sida. Svaret är en funktion som ska köras efter varje ritning.
export function vakt(root) {
  const born = new Map();
  let last = null;
  root.addEventListener('click', (e) => {
    const b = e.target.closest?.(BUTTONS);
    if (!b || !e.detail) return; // detail är 0 när trycket kommer från ett tangentbord
    const tap = { now: performance.now(), x: e.clientX, y: e.clientY, id: name(b) };
    if (counts({ ...tap, born: born.get(tap.id) ?? 0, onward: b.matches(ONWARD), quick: b.dataset.snabb != null }, last)) last = { at: tap.now, x: tap.x, y: tap.y, id: tap.id };
    else { e.stopImmediatePropagation(); e.preventDefault(); }
  }, true);
  return () => {
    const now = performance.now();
    const here = new Set([...root.querySelectorAll(BUTTONS)].map(name));
    for (const id of born.keys()) if (!here.has(id)) born.delete(id);
    for (const id of here) if (!born.has(id)) born.set(id, now);
  };
}
