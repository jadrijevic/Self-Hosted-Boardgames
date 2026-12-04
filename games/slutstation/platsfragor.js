// "På plats": en snabb fråga efter varje resa, där alla lag svarar samtidigt och närmast vinner.
// Tre sorter turas om: peka ut en ort på kartan, gissa året och melodin (peka ut var den kommer ifrån).

// Gissa året. near: resmålet frågan hör till, om den gör det. Årtalen är allmänt kända och granskade.
export const AR = [
  { text: 'Vilket år landade de första människorna på månen?', year: 1969 },
  { text: 'Vilket år föll Berlinmuren?', year: 1989, near: 'berlin' },
  { text: 'Vilket år byggdes Berlinmuren?', year: 1961, near: 'berlin' },
  { text: 'Vilket år sjönk Titanic?', year: 1912 },
  { text: 'Vilket år visades Kalle Anka på julafton i svensk tv för första gången?', year: 1960 },
  { text: 'Vilket år vann ABBA Eurovision med Waterloo?', year: 1974 },
  { text: 'Vilket år öppnade Öresundsbron?', year: 2000, near: 'kopenhamn' },
  { text: 'Vilket år kom den första Iphonen?', year: 2007 },
  { text: 'Vilket år kom den första boken om Pippi Långstrump?', year: 1945 },
  { text: 'Vilket år bytte Sverige till högertrafik?', year: 1967 },
  { text: 'Vilket år gick Sverige med i EU?', year: 1995 },
  { text: 'Vilket år kördes Vasaloppet för första gången?', year: 1922 },
  { text: 'Vilket år kom Columbus till Amerika?', year: 1492 },
  { text: 'Vilket år blev Eiffeltornet klart?', year: 1889, near: 'paris' },
  { text: 'Vilket år brann katedralen Notre-Dame?', year: 2019, near: 'paris' },
  { text: 'Vilket år spelades fotbolls-VM i Sverige?', year: 1958 },
  { text: 'Vilket år valdes Gustav Vasa till kung?', year: 1523 },
  { text: 'Vilket år delades Nobelpriset ut för första gången?', year: 1901, near: 'stockholm' },
  { text: 'Vilket år nådde människor toppen av Mount Everest för första gången?', year: 1953 },
  { text: 'Vilket år for den första människan ut i rymden?', year: 1961 },
  { text: 'Vilket år hölls olympiska sommarspelen i Stockholm?', year: 1912, near: 'stockholm' },
  { text: 'Vilket år grundades IKEA?', year: 1943 },
  { text: 'Vilket år hölls olympiska spelen i Tokyo för första gången?', year: 1964, near: 'tokyo' },
  { text: 'Vilket år öppnade nöjesparken Liseberg?', year: 1923, near: 'goteborg' },
  { text: 'Vilket år kom den första boken om Harry Potter?', year: 1997, near: 'london' },
  { text: 'Vilket år öppnade det första Disneyland?', year: 1955 },
  { text: 'Vilket år vann Björn Borg Wimbledon för första gången?', year: 1976, near: 'london' },
  { text: 'Vilket år blev Carl XVI Gustaf kung?', year: 1973 },
  { text: 'Vilket år fick Alexander Graham Bell patent på telefonen?', year: 1876 },
];

// Orter att peka ut: huvudstäder och kända städer, som de flesta har en aning om var de ligger.
export const PEKA = ['stockholm', 'goteborg', 'malmo', 'kiruna', 'visby', 'oslo', 'bergen', 'kopenhamn', 'helsingfors',
  'reykjavik', 'tallinn', 'riga', 'moskva', 'warszawa', 'london', 'edinburgh', 'dublin', 'amsterdam', 'bryssel', 'paris',
  'marseille', 'berlin', 'hamburg', 'munchen', 'zurich', 'wien', 'prag', 'budapest', 'rom', 'venedig', 'milano', 'neapel',
  'madrid', 'barcelona', 'lissabon', 'aten', 'istanbul', 'kairo', 'marrakech', 'kapstaden', 'nairobi', 'dubai', 'delhi',
  'bangkok', 'peking', 'tokyo', 'sydney', 'new-york', 'los-angeles', 'chicago', 'mexico-city', 'rio', 'buenos-aires', 'toronto'];

// Melodierna: gamla och fria att använda (folkvisor och klassiskt, alla från före 1900).
// Toner som "C4:1": ton, oktav och längd i taktslag (standard 1). "R" är paus. tempo i slag per minut.
export const MELODIER = [
  { id: 'jakob', title: 'Broder Jakob (Frère Jacques)', land: 'Frankrike', lat: 48.86, lon: 2.35, tempo: 120,
    notes: 'C4 D4 E4 C4 C4 D4 E4 C4 E4 F4 G4:2 E4 F4 G4:2 G4:.5 A4:.5 G4:.5 F4:.5 E4 C4 G4:.5 A4:.5 G4:.5 F4:.5 E4 C4 C4 G3 C4:2 C4 G3 C4:2' },
  { id: 'bjallerklang', title: 'Bjällerklang (Jingle Bells)', land: 'USA', lat: 42.36, lon: -71.06, tempo: 170,
    notes: 'E4 E4 E4:2 E4 E4 E4:2 E4 G4 C4:1.5 D4:.5 E4:4 F4 F4 F4:1.5 F4:.5 F4 E4 E4 E4:.5 E4:.5 E4 D4 D4 E4 D4:2 G4:2' },
  { id: 'morgon', title: 'Morgonstämning (Grieg)', land: 'Norge', lat: 60.39, lon: 5.32, tempo: 150,
    notes: 'G4 E4 D4 C4 D4 E4 G4 E4 D4 C4 D4:.5 E4:.5 D4:.5 E4:.5 G4 E4 G4 A4 E4 A4 G4 E4 D4 C4:3' },
  { id: 'bergakungen', title: 'I Bergakungens sal (Grieg)', land: 'Norge', lat: 60.39, lon: 5.32, tempo: 150,
    notes: 'B3 C#4 D4 E4 F#4 D4 F#4:2 F4 C#4 F4:2 E4 C4 E4:2 B3 C#4 D4 E4 F#4 D4 F#4 B4 A4 F#4 D4 F#4 A4:3' },
  { id: 'nachtmusik', title: 'Eine kleine Nachtmusik (Mozart)', land: 'Österrike', lat: 48.21, lon: 16.37, tempo: 120,
    notes: 'G4 R:.5 D4:.5 G4 R:.5 D4:.5 G4:.5 D4:.5 G4:.5 B4:.5 D5:2 C5 R:.5 A4:.5 C5 R:.5 A4:.5 C5:.5 A4:.5 F#4:.5 A4:.5 D4:2' },
  { id: 'donau', title: 'An der schönen blauen Donau (Strauss)', land: 'Österrike', lat: 48.21, lon: 16.37, tempo: 190,
    notes: 'D4 D4 F#4 A4:2 A5 A5:2 F#5 F#5:2 D4 D4 F#4 A4:2 A5 A5:2 G5 G5:2 C#4 C#4 E4 B4:2 B5 B5:2 G5 G5:2 C#4 C#4 E4 B4:2 B5 B5:2 F#5 F#5:2' },
  { id: 'greensleeves', title: 'Greensleeves', land: 'England', lat: 51.51, lon: -0.13, tempo: 160,
    notes: 'A4 C5:2 D5 E5:1.5 F5:.5 E5 D5:2 B4 G4:1.5 A4:.5 B4 C5:2 A4 A4:1.5 G#4:.5 A4 B4:2 G#4 E4:2 A4 C5:2 D5 E5:1.5 F5:.5 E5 D5:2 B4 G4:1.5 A4:.5 B4 C5:1.5 B4:.5 A4 G#4:1.5 F#4:.5 G#4 A4:3' },
  { id: 'auldlangsyne', title: 'Auld Lang Syne', land: 'Skottland', lat: 55.95, lon: -3.19, tempo: 110,
    notes: 'C4 F4:1.5 F4:.5 F4 A4 G4:1.5 F4:.5 G4 A4 F4:1.5 F4:.5 A4 C5 D5:3 D5 C5:1.5 A4:.5 A4 F4 G4:1.5 F4:.5 G4 A4 F4:1.5 D4:.5 D4 C4 F4:3' },
  { id: 'cucaracha', title: 'La Cucaracha', land: 'Mexiko', lat: 19.43, lon: -99.13, tempo: 150,
    notes: 'C4:.5 C4:.5 C4:.5 F4:1.5 A4 R C4:.5 C4:.5 C4:.5 F4:1.5 A4:2 F4 F4:.5 E4:.5 E4:.5 D4:.5 D4:.5 C4:2 R C4:.5 C4:.5 C4:.5 E4:1.5 G4 R C4:.5 C4:.5 C4:.5 E4:1.5 G4:2 C5 D5:.5 C5:.5 A#4:.5 A4:.5 G4:.5 F4:2' },
];

// Tonen som frekvens i Hz, eller null för paus. Kastar för en ton som inte finns.
const STEP = { C: -9, D: -7, E: -5, F: -4, G: -2, A: 0, B: 2 };
export function parseNotes(s) {
  return s.trim().split(/\s+/).map((tok) => {
    const [n, len = '1'] = tok.split(':');
    const beats = Number(len);
    if (!(beats > 0)) throw new Error(`ogiltig längd: ${tok}`);
    if (n === 'R') return { hz: null, beats };
    const m = /^([A-G])(#?)(\d)$/.exec(n);
    if (!m) throw new Error(`ogiltig ton: ${tok}`);
    const semis = STEP[m[1]] + (m[2] ? 1 : 0) + (Number(m[3]) - 4) * 12;
    return { hz: 440 * 2 ** (semis / 12), beats };
  });
}
