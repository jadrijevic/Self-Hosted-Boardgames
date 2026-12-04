// Orterna lagen kan gissa på i vuxenresorna, med svenska namn och koordinater (grader, ungefär 0,05°).
// Alla resmål finns här, och dessutom orter som ligger nära eller lätt förväxlas med dem.
// Delas av servern och sidorna. [id, namn, land, lat, lon]

const RAW = [
  // Sverige
  ['stockholm', 'Stockholm', 'Sverige', 59.33, 18.07], ['goteborg', 'Göteborg', 'Sverige', 57.71, 11.97],
  ['malmo', 'Malmö', 'Sverige', 55.61, 13.0], ['uppsala', 'Uppsala', 'Sverige', 59.86, 17.64],
  ['karlstad', 'Karlstad', 'Sverige', 59.38, 13.5], ['saffle', 'Säffle', 'Sverige', 59.13, 12.93],
  ['amal', 'Åmål', 'Sverige', 59.05, 12.7], ['arvika', 'Arvika', 'Sverige', 59.65, 12.59],
  ['kristinehamn', 'Kristinehamn', 'Sverige', 59.31, 14.11], ['trollhattan', 'Trollhättan', 'Sverige', 58.28, 12.29],
  ['orebro', 'Örebro', 'Sverige', 59.27, 15.21], ['vasteras', 'Västerås', 'Sverige', 59.61, 16.55],
  ['linkoping', 'Linköping', 'Sverige', 58.41, 15.62], ['norrkoping', 'Norrköping', 'Sverige', 58.59, 16.18],
  ['jonkoping', 'Jönköping', 'Sverige', 57.78, 14.16], ['vaxjo', 'Växjö', 'Sverige', 56.88, 14.81],
  ['kalmar', 'Kalmar', 'Sverige', 56.66, 16.36], ['visby', 'Visby', 'Sverige', 57.64, 18.3],
  ['lund', 'Lund', 'Sverige', 55.7, 13.19], ['helsingborg', 'Helsingborg', 'Sverige', 56.05, 12.69],
  ['ystad', 'Ystad', 'Sverige', 55.43, 13.82], ['gavle', 'Gävle', 'Sverige', 60.67, 17.14],
  ['falun', 'Falun', 'Sverige', 60.61, 15.63], ['mora', 'Mora', 'Sverige', 61.0, 14.54],
  ['sundsvall', 'Sundsvall', 'Sverige', 62.39, 17.31], ['ostersund', 'Östersund', 'Sverige', 63.18, 14.64],
  ['are', 'Åre', 'Sverige', 63.4, 13.08], ['umea', 'Umeå', 'Sverige', 63.83, 20.26],
  ['lulea', 'Luleå', 'Sverige', 65.58, 22.15], ['kiruna', 'Kiruna', 'Sverige', 67.86, 20.23],
  ['gallivare', 'Gällivare', 'Sverige', 67.13, 20.66], ['jokkmokk', 'Jokkmokk', 'Sverige', 66.61, 19.82],
  ['abisko', 'Abisko', 'Sverige', 68.35, 18.83], ['stromstad', 'Strömstad', 'Sverige', 58.94, 11.17],
  // Norden
  ['oslo', 'Oslo', 'Norge', 59.91, 10.75], ['bergen', 'Bergen', 'Norge', 60.39, 5.32],
  ['trondheim', 'Trondheim', 'Norge', 63.43, 10.4], ['stavanger', 'Stavanger', 'Norge', 58.97, 5.73],
  ['tromso', 'Tromsø', 'Norge', 69.65, 18.96], ['narvik', 'Narvik', 'Norge', 68.44, 17.43],
  ['longyearbyen', 'Longyearbyen', 'Norge (Svalbard)', 78.22, 15.65], ['lillehammer', 'Lillehammer', 'Norge', 61.12, 10.47],
  ['alesund', 'Ålesund', 'Norge', 62.47, 6.15], ['kopenhamn', 'Köpenhamn', 'Danmark', 55.68, 12.57],
  ['aarhus', 'Aarhus', 'Danmark', 56.16, 10.2], ['odense', 'Odense', 'Danmark', 55.4, 10.39],
  ['skagen', 'Skagen', 'Danmark', 57.72, 10.58], ['billund', 'Billund', 'Danmark', 55.73, 9.11],
  ['helsingfors', 'Helsingfors', 'Finland', 60.17, 24.94], ['abo', 'Åbo', 'Finland', 60.45, 22.27],
  ['tammerfors', 'Tammerfors', 'Finland', 61.5, 23.76], ['rovaniemi', 'Rovaniemi', 'Finland', 66.5, 25.73],
  ['mariehamn', 'Mariehamn', 'Finland (Åland)', 60.1, 19.94], ['reykjavik', 'Reykjavik', 'Island', 64.15, -21.94],
  ['akureyri', 'Akureyri', 'Island', 65.68, -18.09], ['torshamn', 'Torshamn', 'Färöarna', 62.01, -6.77],
  ['nuuk', 'Nuuk', 'Grönland', 64.18, -51.72],
  // Östersjön och österut
  ['tallinn', 'Tallinn', 'Estland', 59.44, 24.75], ['riga', 'Riga', 'Lettland', 56.95, 24.11],
  ['vilnius', 'Vilnius', 'Litauen', 54.69, 25.28], ['sankt-petersburg', 'Sankt Petersburg', 'Ryssland', 59.94, 30.32],
  ['moskva', 'Moskva', 'Ryssland', 55.76, 37.62], ['warszawa', 'Warszawa', 'Polen', 52.23, 21.01],
  ['krakow', 'Kraków', 'Polen', 50.06, 19.94], ['gdansk', 'Gdańsk', 'Polen', 54.35, 18.65],
  ['kyiv', 'Kyiv', 'Ukraina', 50.45, 30.52], ['minsk', 'Minsk', 'Belarus', 53.9, 27.56],
  // Brittiska öarna
  ['london', 'London', 'Storbritannien', 51.51, -0.13], ['edinburgh', 'Edinburgh', 'Storbritannien', 55.95, -3.19],
  ['manchester', 'Manchester', 'Storbritannien', 53.48, -2.24], ['liverpool', 'Liverpool', 'Storbritannien', 53.41, -2.98],
  ['oxford', 'Oxford', 'Storbritannien', 51.75, -1.26], ['cardiff', 'Cardiff', 'Storbritannien', 51.48, -3.18],
  ['belfast', 'Belfast', 'Storbritannien', 54.6, -5.93], ['dublin', 'Dublin', 'Irland', 53.35, -6.26],
  // Västeuropa
  ['amsterdam', 'Amsterdam', 'Nederländerna', 52.37, 4.9], ['rotterdam', 'Rotterdam', 'Nederländerna', 51.92, 4.48],
  ['haag', 'Haag', 'Nederländerna', 52.08, 4.3], ['bryssel', 'Bryssel', 'Belgien', 50.85, 4.35],
  ['antwerpen', 'Antwerpen', 'Belgien', 51.22, 4.4], ['luxemburg', 'Luxemburg', 'Luxemburg', 49.61, 6.13],
  ['paris', 'Paris', 'Frankrike', 48.86, 2.35], ['marseille', 'Marseille', 'Frankrike', 43.3, 5.37],
  ['lyon', 'Lyon', 'Frankrike', 45.76, 4.84], ['nice', 'Nice', 'Frankrike', 43.7, 7.27],
  ['bordeaux', 'Bordeaux', 'Frankrike', 44.84, -0.58], ['strasbourg', 'Strasbourg', 'Frankrike', 48.57, 7.75],
  ['monaco', 'Monaco', 'Monaco', 43.74, 7.42],
  // Centraleuropa
  ['berlin', 'Berlin', 'Tyskland', 52.52, 13.4], ['hamburg', 'Hamburg', 'Tyskland', 53.55, 9.99],
  ['munchen', 'München', 'Tyskland', 48.14, 11.58], ['koln', 'Köln', 'Tyskland', 50.94, 6.96],
  ['frankfurt', 'Frankfurt', 'Tyskland', 50.11, 8.68], ['dresden', 'Dresden', 'Tyskland', 51.05, 13.74],
  ['zurich', 'Zürich', 'Schweiz', 47.38, 8.54], ['geneve', 'Genève', 'Schweiz', 46.2, 6.14],
  ['bern', 'Bern', 'Schweiz', 46.95, 7.45], ['wien', 'Wien', 'Österrike', 48.21, 16.37],
  ['salzburg', 'Salzburg', 'Österrike', 47.81, 13.06], ['innsbruck', 'Innsbruck', 'Österrike', 47.27, 11.4],
  ['prag', 'Prag', 'Tjeckien', 50.08, 14.44], ['budapest', 'Budapest', 'Ungern', 47.5, 19.04],
  ['bratislava', 'Bratislava', 'Slovakien', 48.15, 17.11], ['ljubljana', 'Ljubljana', 'Slovenien', 46.06, 14.51],
  ['zagreb', 'Zagreb', 'Kroatien', 45.81, 15.98], ['split', 'Split', 'Kroatien', 43.51, 16.44],
  ['dubrovnik', 'Dubrovnik', 'Kroatien', 42.65, 18.09], ['belgrad', 'Belgrad', 'Serbien', 44.79, 20.45],
  ['sofia', 'Sofia', 'Bulgarien', 42.7, 23.32], ['bukarest', 'Bukarest', 'Rumänien', 44.43, 26.1],
  // Italien
  ['rom', 'Rom', 'Italien', 41.9, 12.5], ['vatikanstaten', 'Vatikanstaten', 'Vatikanstaten', 41.9, 12.45],
  ['milano', 'Milano', 'Italien', 45.46, 9.19], ['venedig', 'Venedig', 'Italien', 45.44, 12.32],
  ['florens', 'Florens', 'Italien', 43.77, 11.26], ['pisa', 'Pisa', 'Italien', 43.72, 10.4],
  ['bologna', 'Bologna', 'Italien', 44.49, 11.34], ['turin', 'Turin', 'Italien', 45.07, 7.69],
  ['neapel', 'Neapel', 'Italien', 40.85, 14.27], ['palermo', 'Palermo', 'Italien', 38.12, 13.36],
  // Iberiska halvön och öarna
  ['madrid', 'Madrid', 'Spanien', 40.42, -3.7], ['barcelona', 'Barcelona', 'Spanien', 41.39, 2.17],
  ['valencia', 'Valencia', 'Spanien', 39.47, -0.38], ['sevilla', 'Sevilla', 'Spanien', 37.39, -5.98],
  ['malaga', 'Málaga', 'Spanien', 36.72, -4.42], ['palma', 'Palma', 'Spanien (Mallorca)', 39.57, 2.65],
  ['las-palmas', 'Las Palmas', 'Spanien (Gran Canaria)', 28.12, -15.44], ['lissabon', 'Lissabon', 'Portugal', 38.72, -9.14],
  ['porto', 'Porto', 'Portugal', 41.15, -8.61],
  // Medelhavet österut
  ['aten', 'Aten', 'Grekland', 37.98, 23.73], ['thessaloniki', 'Thessaloniki', 'Grekland', 40.64, 22.94],
  ['istanbul', 'Istanbul', 'Turkiet', 41.01, 28.98], ['ankara', 'Ankara', 'Turkiet', 39.93, 32.86],
  ['valletta', 'Valletta', 'Malta', 35.9, 14.51], ['nicosia', 'Nicosia', 'Cypern', 35.17, 33.36],
  ['jerusalem', 'Jerusalem', 'Israel', 31.77, 35.21],
  // Afrika
  ['kairo', 'Kairo', 'Egypten', 30.04, 31.24], ['alexandria', 'Alexandria', 'Egypten', 31.2, 29.92],
  ['marrakech', 'Marrakech', 'Marocko', 31.63, -8.0], ['casablanca', 'Casablanca', 'Marocko', 33.57, -7.59],
  ['tunis', 'Tunis', 'Tunisien', 36.81, 10.18], ['dakar', 'Dakar', 'Senegal', 14.72, -17.47],
  ['lagos', 'Lagos', 'Nigeria', 6.52, 3.38], ['addis-abeba', 'Addis Abeba', 'Etiopien', 9.03, 38.74],
  ['nairobi', 'Nairobi', 'Kenya', -1.29, 36.82], ['zanzibar', 'Zanzibar', 'Tanzania', -6.16, 39.19],
  ['johannesburg', 'Johannesburg', 'Sydafrika', -26.2, 28.05], ['kapstaden', 'Kapstaden', 'Sydafrika', -33.92, 18.42],
  // Asien
  ['dubai', 'Dubai', 'Förenade Arabemiraten', 25.2, 55.27], ['teheran', 'Teheran', 'Iran', 35.69, 51.39],
  ['mumbai', 'Mumbai', 'Indien', 19.08, 72.88], ['delhi', 'Delhi', 'Indien', 28.61, 77.21],
  ['katmandu', 'Katmandu', 'Nepal', 27.72, 85.32], ['bangkok', 'Bangkok', 'Thailand', 13.76, 100.5],
  ['hanoi', 'Hanoi', 'Vietnam', 21.03, 105.85], ['singapore', 'Singapore', 'Singapore', 1.35, 103.82],
  ['bali', 'Denpasar', 'Indonesien (Bali)', -8.65, 115.22], ['manila', 'Manila', 'Filippinerna', 14.6, 120.98],
  ['hongkong', 'Hongkong', 'Kina', 22.32, 114.17], ['peking', 'Peking', 'Kina', 39.9, 116.4],
  ['shanghai', 'Shanghai', 'Kina', 31.23, 121.47], ['seoul', 'Seoul', 'Sydkorea', 37.57, 126.98],
  ['tokyo', 'Tokyo', 'Japan', 35.68, 139.69], ['kyoto', 'Kyoto', 'Japan', 35.01, 135.77],
  ['osaka', 'Osaka', 'Japan', 34.69, 135.5],
  // Oceanien
  ['sydney', 'Sydney', 'Australien', -33.87, 151.21], ['melbourne', 'Melbourne', 'Australien', -37.81, 144.96],
  ['perth', 'Perth', 'Australien', -31.95, 115.86], ['auckland', 'Auckland', 'Nya Zeeland', -36.85, 174.76],
  ['honolulu', 'Honolulu', 'USA (Hawaii)', 21.31, -157.86],
  // Amerika
  ['new-york', 'New York', 'USA', 40.71, -74.01], ['washington', 'Washington', 'USA', 38.91, -77.04],
  ['boston', 'Boston', 'USA', 42.36, -71.06], ['chicago', 'Chicago', 'USA', 41.88, -87.63],
  ['new-orleans', 'New Orleans', 'USA', 29.95, -90.07], ['miami', 'Miami', 'USA', 25.76, -80.19],
  ['los-angeles', 'Los Angeles', 'USA', 34.05, -118.24], ['san-francisco', 'San Francisco', 'USA', 37.77, -122.42],
  ['las-vegas', 'Las Vegas', 'USA', 36.17, -115.14], ['seattle', 'Seattle', 'USA', 47.61, -122.33],
  ['anchorage', 'Anchorage', 'USA (Alaska)', 61.22, -149.9], ['toronto', 'Toronto', 'Kanada', 43.65, -79.38],
  ['montreal', 'Montréal', 'Kanada', 45.5, -73.57], ['vancouver', 'Vancouver', 'Kanada', 49.28, -123.12],
  ['mexico-city', 'Mexico City', 'Mexiko', 19.43, -99.13], ['cancun', 'Cancún', 'Mexiko', 21.16, -86.85],
  ['havanna', 'Havanna', 'Kuba', 23.11, -82.37], ['lima', 'Lima', 'Peru', -12.05, -77.04],
  ['rio', 'Rio de Janeiro', 'Brasilien', -22.91, -43.17], ['sao-paulo', 'São Paulo', 'Brasilien', -23.55, -46.63],
  ['buenos-aires', 'Buenos Aires', 'Argentina', -34.6, -58.38], ['santiago', 'Santiago', 'Chile', -33.45, -70.67],
];

export const PLACES = RAW.map(([id, name, land, lat, lon]) => ({ id, name, land, lat, lon }));
export const PLACE = Object.fromEntries(PLACES.map((p) => [p.id, p]));

// Bokstaven en ort sorteras under i listan: första bokstaven utan accent, men å, ä och ö för sig.
export function letterOf(name) {
  const c = name[0].toUpperCase();
  return 'ÅÄÖ'.includes(c) ? c : c.normalize('NFD')[0];
}
export const LETTERS = [...new Set(PLACES.map((p) => letterOf(p.name)))].sort((a, b) => a.localeCompare(b, 'sv'));
