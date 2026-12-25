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

// Riktiga låtar, som Home Assistant spelar via Music Assistant (Spotify) när värden har valt en högtalare.
// year: året låten först kom ut. ort: där artisten kommer ifrån (född eller bildad), för kartfrågan.
// fragor: vilka frågor låten passar för. Bara årsfrågan när hemorten är otydlig, inte säger något
// eller ligger utanför kartan, som visar Amerika, Europa och Afrika.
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
  { artist: 'PSY', title: 'Gangnam Style', year: 2012, ort: 'Seoul', lat: 37.57, lon: 126.98, fragor: ['ar'] },
  { artist: 'Avicii', title: 'Wake Me Up', year: 2013, ort: 'Stockholm', lat: 59.33, lon: 18.07 },
  { artist: 'Daft Punk', title: 'Get Lucky', year: 2013, ort: 'Paris', lat: 48.86, lon: 2.35 },
  { artist: 'Måns Zelmerlöw', title: 'Heroes', year: 2015, ort: 'Lund', lat: 55.7, lon: 13.19 },
  { artist: 'Ed Sheeran', title: 'Shape of You', year: 2017, ort: 'England', lat: 52.22, lon: 1.35, fragor: ['ar'] },
  { artist: 'Brenda Lee', title: "Rockin' Around the Christmas Tree", year: 1958, ort: 'Atlanta, USA', lat: 33.75, lon: -84.39 },
  { artist: 'Idina Menzel', title: 'Let It Go', year: 2013, ort: 'New York', lat: 40.71, lon: -74.01, fragor: ['ar'] },
  { artist: 'Inger Nilsson', title: 'Här kommer Pippi Långstrump', year: 1969, ort: 'Stockholm', lat: 59.33, lon: 18.07, fragor: ['ar'] },
];
