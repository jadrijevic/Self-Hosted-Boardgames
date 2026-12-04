// Resmålen i barnresorna. Barnen väljer bland sex bildbiljetter. Ledtrådarna är påståenden om
// egenskaper (ligger i Europa, varmt på julafton …) och en biljett som en ledtråd utesluter stryks
// först vid nästa station, så att det lönar sig att förstå ledtråden själv.
//
// Egenskaperna är true, false eller null. null betyder att svaret inte är självklart (olika i olika
// delar av landet, eller beroende på år), och då utesluter ledtråden aldrig den biljetten.
// Bara säkra påståenden används som ledtrådar: ett resmål med null får ingen ledtråd om den egenskapen.
// wiki: artikeln i svenska Wikipedia vars första foto visas i fönstret från 6 poäng, när Kiwix finns.
// Artikeln är vald så att fotot är ett landskap eller en byggnad, inte barnens sista ledtråd (en koala
// avslöjar Australien) och inte en målning eller karta. Kontrollerat mot Kiwix i december 2026.

export const BARNMAL = [
  { id: 'lappland', wiki: 'Lappland, Sverige', name: 'Lappland', pic: '🦌', bg: '#A9B8D0', lat: 67.86, lon: 20.23, landskap: 'sno',
    europa: true, sverige: true, varmt: false, sno: true, sommar: false, morker: null, // solen går upp i södra Lappland
    sista: 'Där vallar samerna sina renar i snön.' },
  { id: 'svalbard', wiki: 'Longyearbyen', name: 'Svalbard', pic: '🐻‍❄️', bg: '#BFD6E6', lat: 78.22, lon: 15.65, landskap: 'sno',
    europa: true, sverige: false, varmt: false, sno: true, sommar: false, morker: true,
    sista: 'Där kan man möta isbjörnar.' },
  { id: 'egypten', wiki: 'Egypten', name: 'Egypten', pic: '🐪', bg: '#F2CF8C', lat: 30.04, lon: 31.24, landskap: 'oken',
    europa: false, sverige: false, varmt: true, sno: false, sommar: null, morker: false,
    sista: 'Där står stora pyramider av sten i öknen.' },
  { id: 'australien', wiki: 'Uluru', name: 'Australien', pic: '🦘', bg: '#F0B48A', lat: -25.3, lon: 133.8, landskap: 'oken',
    europa: false, sverige: false, varmt: true, sno: false, sommar: true, morker: false,
    sista: 'Där hoppar kängurur.' },
  { id: 'brasilien', wiki: 'Brasilien', name: 'Brasilien', pic: '🦜', bg: '#9FD8A8', lat: -10.0, lon: -55.0, landskap: 'skog',
    europa: false, sverige: false, varmt: true, sno: false, sommar: true, morker: false,
    sista: 'Där finns en jättestor regnskog full av papegojor.' },
  { id: 'kenya', wiki: 'Kenya', name: 'Kenya', pic: '🦒', bg: '#E8C77E', lat: 0.0, lon: 37.9, landskap: 'savann',
    europa: false, sverige: false, varmt: true, sno: null, sommar: null, morker: false,
    sista: 'Där går giraffer och lejon på savannen.' },
  { id: 'kina', wiki: 'Kina', name: 'Kina', pic: '🐼', bg: '#CFE3C0', lat: 35.0, lon: 104.0, landskap: 'berg',
    europa: false, sverige: false, varmt: null, sno: null, sommar: false, morker: false,
    sista: 'Där bor pandor som äter bambu.' },
  { id: 'japan', wiki: 'Japan', name: 'Japan', pic: '🍣', bg: '#F3C6CF', lat: 36.2, lon: 138.3, landskap: 'berg',
    europa: false, sverige: false, varmt: false, sno: null, sommar: false, morker: false,
    sista: 'Därifrån kommer sushi, som man äter med pinnar.' },
  { id: 'indien', wiki: 'Taj Mahal', name: 'Indien', pic: '🐘', bg: '#F5D27A', lat: 22.0, lon: 79.0, landskap: 'skog',
    europa: false, sverige: false, varmt: null, sno: null, sommar: null, morker: false,
    sista: 'Där lever både tigrar och elefanter.' },
  { id: 'hawaii', wiki: 'Hawaii', name: 'Hawaii', pic: '🌋', bg: '#9FD3D9', lat: 19.9, lon: -155.6, landskap: 'hav',
    europa: false, sverige: false, varmt: true, sno: null, sommar: null, morker: false, // vinter, men varmt
    sista: 'Där finns vulkaner, och lavan rinner ut i havet.' },
  { id: 'mexiko', wiki: 'Chichén Itzá', name: 'Mexiko', pic: '🌵', bg: '#E9C29A', lat: 23.6, lon: -102.5, landskap: 'oken',
    europa: false, sverige: false, varmt: null, sno: null, sommar: null, morker: false,
    sista: 'Där växer jättestora kaktusar i öknen.' },
  { id: 'usa', wiki: 'New York', name: 'New York', pic: '🗽', bg: '#B9C7E3', lat: 40.71, lon: -74.01, landskap: 'stad',
    europa: false, sverige: false, varmt: false, sno: null, sommar: false, morker: false,
    sista: 'Där står Frihetsgudinnan med en fackla i handen.' },
  { id: 'italien', wiki: 'Italien', name: 'Italien', pic: '🍕', bg: '#F6C7A8', lat: 41.9, lon: 12.5, landskap: 'stad',
    europa: true, sverige: false, varmt: false, sno: null, sommar: false, morker: false,
    sista: 'Därifrån kommer pizzan.' },
  { id: 'nederlanderna', wiki: 'Nederländerna', name: 'Holland', pic: '🌷', bg: '#F4B6C2', lat: 52.37, lon: 4.9, landskap: 'stad',
    europa: true, sverige: false, varmt: false, sno: null, sommar: false, morker: false,
    sista: 'Där finns väderkvarnar och massor av tulpaner.' },
  { id: 'frankrike', wiki: 'Paris', name: 'Paris', pic: '🥐', bg: '#C9D2EC', lat: 48.86, lon: 2.35, landskap: 'stad',
    europa: true, sverige: false, varmt: false, sno: null, sommar: false, morker: false,
    sista: 'Där står ett högt torn av järn.' },
];

// Ledtrådarna som går att säga om en egenskap: första texten om den är sann, andra om den är falsk.
// null betyder att det påståendet inte används (det säger inget som barn förstår).
export const EGENSKAPER = {
  europa: ['Det ligger i Europa.', 'Det ligger inte i Europa. Dit måste man flyga långt.'],
  sverige: ['Det ligger i Sverige.', 'Det ligger i ett annat land än Sverige.'],
  varmt: ['Där är det varmt ute på julafton.', 'Där behöver man jacka ute på julafton.'],
  sno: ['Där ligger det ofta snö på julafton.', 'Där finns ingen snö på julafton.'],
  sommar: ['Där är det sommar när vi firar jul.', 'Där är det vinter när vi firar jul, precis som hos oss.'],
  morker: ['Där går solen inte upp alls på julafton.', null],
};
