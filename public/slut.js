// När ett spel är slut, lika för alla spel: mobilerna får frågan om de vill spela igen, och surfplattan visar svaren
// och två knappar: en gång till, eller välj ett annat spel. Svaren sparas per spel och säger vilka spel som är roliga.
import { esc } from './common.js';

const MIN = {
  yes: '<path d="M14 25c2 12 24 12 26 0z" fill="#7A2E1C" stroke="#1B2430" stroke-width="3" stroke-linejoin="round"/><path d="M12 19q4-6 8 0M34 19q4-6 8 0" fill="none" stroke="#1B2430" stroke-width="3.4" stroke-linecap="round"/>',
  maybe: '<circle cx="18" cy="20" r="3.2"/><circle cx="36" cy="20" r="3.2"/><path d="M17 35h20" stroke="#1B2430" stroke-width="3.4" stroke-linecap="round"/>',
  no: '<circle cx="18" cy="21" r="3.2"/><circle cx="36" cy="21" r="3.2"/><path d="M16 38q11-10 22 0" fill="none" stroke="#1B2430" stroke-width="3.4" stroke-linecap="round"/>',
};
const COLOR = { yes: '#8BE36B', maybe: '#FFE07A', no: '#FF9E8A' };
export const smiley = (a) => `<svg class="smajl" viewBox="0 0 54 54" fill="#1B2430" aria-hidden="true"><circle cx="27" cy="27" r="25" fill="${COLOR[a]}" stroke="#1B2430" stroke-width="3"/>${MIN[a]}</svg>`;
const NAMN = { yes: 'Ja!', maybe: 'Kanske', no: 'Nej' };

// Raden längst ner på surfplattan.
export function slutrad(s) {
  const f = s.fun;
  if (!f) return '';
  const n = f.yes + f.maybe + f.no;
  const vill = n >= 2 && f.yes > n / 2;
  return `<div class="slut-svar" data-solo><b>Vill ni igen?</b>${['yes', 'maybe', 'no'].map((a) => `<span data-k="${a}">${smiley(a)}<b>${f[a]}</b></span>`).join('')}</div>
    <button class="slut-knapp${vill ? ' vill' : ''}" data-k="again" data-rum="again" data-solo>En gång till</button><button class="slut-knapp ljus" data-k="lobby" data-rum="toLobby" data-solo>Välj spel</button>`;
}
// Frågan i mobilen, längst ner på skärmen.
export function slutfraga(s) {
  const f = s.fun;
  if (!f || f.told || !s.me?.role) return ''; // i Rummet svarar har alla redan svarat med handen
  const name = s.games.find((g) => g.id === s.game)?.name ?? '';
  return `<section class="slut-fraga" data-k="slutfraga"><h2>${f.mine ? 'Tack! Ni kan ändra er.' : `Vill ni spela ${esc(name)} igen?`}</h2>
    <div>${['yes', 'maybe', 'no'].map((a) => `<button data-do="fun" data-a="${a}" class="${f.mine === a ? 'mitt' : f.mine ? 'inte' : ''}">${smiley(a)}<span>${NAMN[a]}</span></button>`).join('')}</div></section>`;
}
