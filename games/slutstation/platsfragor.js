// Frågorna mellan resorna, där alla lag pekar på kartan samtidigt och närmast vinner: peka ut en ort, och peka ut var en
// artist eller en melodi kommer ifrån.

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

// Riktiga låtar, som Home Assistant spelar via Music Assistant (Spotify) när värden har valt en högtalare.
// ort: där artisten kommer ifrån (född eller bildad). year: året låten först kom ut, som sägs med svaret.
// Åren och orterna är skrivna ur allmänt kända uppgifter och inte kontrollerade mot Wikipedia än.
export const LATAR = [
  { artist: 'Lill-Babs', title: 'Är du kär i mej ännu Klas-Göran?', year: 1959, ort: 'Järvsö', lat: 61.71, lon: 16.17 },
  { artist: 'Elvis Presley', title: 'Jailhouse Rock', year: 1957, ort: 'Tupelo, USA', lat: 34.26, lon: -88.7 },
  { artist: 'The Beatles', title: 'Yesterday', year: 1965, ort: 'Liverpool', lat: 53.41, lon: -2.98 },
  { artist: 'Johnny Cash', title: 'Ring of Fire', year: 1963, ort: 'Kingsland, USA', lat: 33.86, lon: -92.3 },
  { artist: 'Édith Piaf', title: 'Non, je ne regrette rien', year: 1960, ort: 'Paris', lat: 48.86, lon: 2.35 },
  { artist: 'José Feliciano', title: 'Feliz Navidad', year: 1970, ort: 'Puerto Rico', lat: 18.3, lon: -66.88 },
  { artist: 'ABBA', title: 'Dancing Queen', year: 1976, ort: 'Stockholm', lat: 59.33, lon: 18.07 },
  { artist: 'Queen', title: 'Bohemian Rhapsody', year: 1975, ort: 'London', lat: 51.51, lon: -0.13 },
  { artist: 'Wham!', title: 'Last Christmas', year: 1984, ort: 'Bushey, England', lat: 51.64, lon: -0.36 },
  { artist: 'Europe', title: 'The Final Countdown', year: 1986, ort: 'Upplands Väsby', lat: 59.52, lon: 17.91 },
  { artist: 'Gipsy Kings', title: 'Bamboleo', year: 1987, ort: 'Arles, Frankrike', lat: 43.68, lon: 4.63 },
  { artist: 'Roxette', title: 'The Look', year: 1989, ort: 'Halmstad', lat: 56.67, lon: 12.86 },
  { artist: 'Madonna', title: 'Like a Prayer', year: 1989, ort: 'Bay City, USA', lat: 43.59, lon: -83.89 },
  { artist: 'Carola', title: 'Fångad av en stormvind', year: 1991, ort: 'Stockholm', lat: 59.33, lon: 18.07 },
  { artist: 'Nirvana', title: 'Smells Like Teen Spirit', year: 1991, ort: 'Aberdeen, USA', lat: 46.98, lon: -123.82 },
  { artist: 'Mariah Carey', title: 'All I Want for Christmas Is You', year: 1994, ort: 'New York', lat: 40.87, lon: -73.43 },
  { artist: 'Céline Dion', title: 'My Heart Will Go On', year: 1997, ort: 'Québec, Kanada', lat: 45.72, lon: -73.49 },
  { artist: 'Lena Philipsson', title: 'Det gör ont', year: 2004, ort: 'Vetlanda', lat: 57.43, lon: 15.08 },
  { artist: 'Shakira', title: "Hips Don't Lie", year: 2006, ort: 'Barranquilla, Colombia', lat: 10.96, lon: -74.8 },
  { artist: 'Adele', title: 'Rolling in the Deep', year: 2010, ort: 'London', lat: 51.6, lon: -0.07 },
  { artist: 'PSY', title: 'Gangnam Style', year: 2012, ort: 'Seoul', lat: 37.57, lon: 126.98 },
  { artist: 'Avicii', title: 'Wake Me Up', year: 2013, ort: 'Stockholm', lat: 59.33, lon: 18.07 },
  { artist: 'Daft Punk', title: 'Get Lucky', year: 2013, ort: 'Paris', lat: 48.86, lon: 2.35 },
  { artist: 'Måns Zelmerlöw', title: 'Heroes', year: 2015, ort: 'Lund', lat: 55.7, lon: 13.19 },
  { artist: 'Ed Sheeran', title: 'Shape of You', year: 2017, ort: 'England', lat: 52.22, lon: 1.35 },
  { artist: 'Brenda Lee', title: "Rockin' Around the Christmas Tree", year: 1958, ort: 'Atlanta, USA', lat: 33.75, lon: -84.39 },
  { artist: 'Idina Menzel', title: 'Let It Go', year: 2013, ort: 'New York', lat: 40.71, lon: -74.01 },
];
