// Kvällens program i Slutstation: en bestämd kväll i stället för lottade resmål.
//
// DEN SOM SKA SPELA MED LÄSER INTE VIDARE. Här står kvällens resmål och alla ledtrådar.
//
// En vuxenresa i ett program har skrivna ledtrådar för 10, 8, 6 och 4 poäng (steg). Varje ledtråd har
// tre trådar, en mening var, som var för sig pekar åt flera håll och tillsammans åt ett, så att laget
// har något att resonera om. Trådarna visas en i taget, i den takt rösten läser. why är förklaringen
// som visas och läses vid ankomsten. Ledtråden för 2 poäng räknas ut som vanligt: avståndet från Säffle
// och vad platsen är (sista). kalla är artiklarna i svenska Wikipedia där uppgifterna står. Varje
// uppgift är kontrollerad mot artikeln i Kiwix på servern (wikipedia_sv_all_maxi_2026-07) den 5, 6 och
// 7 december 2026. Skriv utan förkortningar: en punkt följd av mellanslag avslutar en tråd.
//
// En barnresa i ett program använder de vanliga ledtrådarna med biljetter som stryks. efter är det
// rösten berättar om platsen vid ankomsten.
//
// plats är resans tre frågor på plats, i den ordning de kommer:
//   bild   fyra bilder (val), en är rätt (ratt). Varje lag som väljer rätt får tre poäng.
//   tal    ett tal att gissa med knappar (min, max, start, enhet). Närmast svar får tre poäng. svar är
//          talet, eller ett spann [från, till] där allt räknas som rätt. visa är svaret som det står på
//          storbilden, sag som rösten läser det och fakta en rad till om svaret.
//   karta  en ort ur ortlistan att peka ut (ort), på en karta som är km bred. Närmast får tre poäng.
//
// foto är resans foto på Wikimedia Commons: filens titel där (titel), och upphovsman (av) och licens
// som gäller om Commons inte svarar med dem. Värdens webbläsare hämtar fotot från lobbyn och gör de
// versioner som visas under resan. steg är versionernas bredd i punkter för de fem stationerna, när
// fotot ska klarna långsammare än vanligt (6, 10, 18, 36, 80): ett motiv som fyller bilden och står mot
// en jämn himmel går annars att känna igen redan vid andra eller tredje stationen, före ledtrådarna.
//
// Fotona finns på Commons (kontrollerat 2026-12-06) och är sedda som små förhandsbilder, 60 till 120
// punkter breda. Stegen är valda efter dem. Ingen har sett fotona i full storlek i spelet.

export const PROGRAM = {
  jul2026: {
    name: 'Julafton 2026',
    resor: [
      {
        kind: 'barn', id: 'lappland',
        efter: 'I Lappland vallar samerna sina renar. Längst i norr går solen inte upp alls på julafton.',
        kalla: ['Renskötsel', 'Kiruna'],
        foto: { titel: 'Reindeers at Lake Torneträsk, Abisko area, Swedish Lapland.jpg', av: 'Matti&Keti; Lorenz.King at Giessen.university.de', licens: 'CC BY-SA 4.0' },
        plats: [
          { kind: 'bild', text: 'Vilket djur drar tomtens släde?', val: [['🦌', 'Ren'], ['🐎', 'Häst'], ['🐕', 'Hund'], ['🐻', 'Björn']], ratt: 0 },
          { kind: 'tal', text: 'Hur kallt var det när Sverige slog sitt köldrekord? Svara i grader.', svar: -52.6, min: -90, max: 0, start: -30, enhet: '°C',
            visa: '−52,6 °C', sag: 'minus 52,6 grader', fakta: 'I Vuoggatjålme i Lappland den 2 februari 1966.', kalla: ['Vuoggatjålme'] },
          { kind: 'karta', ort: 'kiruna', km: 2400 },
        ],
      },
      {
        kind: 'vuxen', id: 'venedig',
        steg: [
          { text: 'Vi åker söderut, över Alperna. Staden var en egen stat i elvahundra år och blev rik på handel österut. Ordet karantän kommer härifrån: skepp fick vänta fyrtio dagar utanför hamnen.',
            why: 'Republiken Venedig fanns från 697 till 1797. Karantän betyder fyrtio dagar.', kalla: ['Republiken Venedig', 'Karantän'] },
          { text: 'Stadens ledare kallades doge och valdes på livstid. Ett lejon, symbol för stadens skyddshelgon, fanns i republikens flagga. Äventyraren Casanova föddes här.',
            why: 'Dogen styrde Venedig. Markuslejonet är Sankt Markus symbol, och Casanova föddes här 1725.', kalla: ['Doge', 'Markuslejonet', 'Giacomo Casanova'] },
          { text: 'Ordet getto sägs komma härifrån, från stadens judiska kvarter. Mot högvattnet började man 2003 bygga en översvämningsbarriär. Kompositören till De fyra årstiderna föddes här.',
            why: 'Gettot i Cannaregio gav ordet, barriären heter MOSE, och kompositören var Vivaldi.', kalla: ['Getto', 'Venedig', 'Antonio Vivaldi'] },
          { text: 'Här går inga bilar. Man åker båt på kanalerna, och under karnevalen bär man mask. Fångar fördes förr över Suckarnas bro till fängelset.',
            why: 'Kanalerna, karnevalen och Suckarnas bro i Venedig.', kalla: ['Venedig', 'Karnevalen i Venedig', 'Suckarnas bro'] },
        ],
        sista: 'i gondolernas stad i nordöstra Italien',
        foto: { titel: 'Panorama of Canal Grande and Ponte di Rialto, Venice - September 2017.jpg', av: 'Martin Falbisoner', licens: 'CC BY-SA 4.0' },
        plats: [
          { kind: 'bild', text: 'Vad bär man under karnevalen i Venedig?', val: [['🎭', 'Mask'], ['👑', 'Krona'], ['🎩', 'Hög hatt'], ['🧣', 'Halsduk']], ratt: 0, kalla: ['Karnevalen i Venedig'] },
          { kind: 'tal', text: 'Hur många öar är Venedig byggt på?', svar: 118, min: 0, max: 500, start: 50, enhet: 'öar', visa: '118 öar', kalla: ['Venedig'] },
          { kind: 'karta', ort: 'rom', km: 2400 },
        ],
      },
      {
        kind: 'barn', id: 'kenya',
        efter: 'I Kenya ligger savannen där lejon och giraffer bor. Ekvatorn går rakt genom landet.',
        kalla: ['Masai Mara', 'Ekvatorn'],
        foto: { titel: 'Giraffes in Masai Mara.jpg', av: 'Paul Mannix', licens: 'CC BY-SA 2.0', steg: [4, 6, 10, 18, 64] },
        plats: [
          { kind: 'bild', text: 'Vilket av djuren bor på savannen i Kenya?', val: [['🦁', 'Lejon'], ['🐧', 'Pingvin'], ['🐼', 'Panda'], ['🦘', 'Känguru']], ratt: 0 },
          // Artikeln säger över fem meter. Både 5 och 6 meter räknas som rätt.
          { kind: 'tal', text: 'Hur många meter hög kan en giraff bli?', svar: [5, 6], min: 0, max: 30, start: 2, enhet: 'm', visa: 'Över 5 m', sag: 'över fem meter', kalla: ['Giraff'] },
          { kind: 'karta', ort: 'nairobi', km: 3600 },
        ],
      },
      {
        kind: 'vuxen', id: 'istanbul',
        steg: [
          { text: 'Vi reser sydost, långt bortom Alperna. Staden grundades av greker på 600-talet före Kristus. Nordiska krigare, mest svear, tog värvning här som livgarde åt kejsaren.',
            why: 'Istanbul grundades som Byzantion. Väringagardet var den bysantinske kejsarens livgarde i Konstantinopel.', kalla: ['Istanbul', 'Väringagardet'] },
          { text: 'Den var huvudstad från år 330 ända till 1923, först för kejsare och sedan för sultaner. Ändå är den inte landets huvudstad i dag. Hit gick Orientexpressen från Paris.',
            why: 'Konstantinopel var Östroms och osmanernas huvudstad. Sedan 1923 är Ankara huvudstad.', kalla: ['Istanbul', 'Orientexpressen'] },
          { text: 'Staden ligger på gränsen mellan två världsdelar, vid ett sund mellan två hav. Den föll efter en belägring år 1453. En järnvägstunnel under sundet invigdes 2013.',
            why: 'Bosporen skiljer Europa och Asien. Konstantinopel föll för osmanerna 1453. Tunneln heter Marmaray.', kalla: ['Istanbul', 'Bosporen', 'Konstantinopels fall', 'Marmaray'] },
          { text: 'Kyrkan Hagia Sofia byggdes här på 500-talet och blev sedan moské. Blå moskén invigdes 1616. Sultanerna bodde i Topkapıpalatset.',
            why: 'Hagia Sofia, Blå moskén och Topkapıpalatset ligger i Istanbul.', kalla: ['Hagia Sofia', 'Blå moskén, Istanbul', 'Topkapıpalatset'] },
        ],
        sista: 'i Turkiets största stad',
        foto: { titel: 'Hagia Sophia Mars 2013.jpg', av: 'Arild Vågen', licens: 'CC BY-SA 3.0', steg: [3, 5, 8, 14, 64] },
        plats: [
          { kind: 'bild', text: 'Istanbul ligger i två världsdelar. Europa och vilken mer?', val: [['🌏', 'Asien'], ['🌍', 'Afrika'], ['🌎', 'Amerika'], ['🐨', 'Oceanien']], ratt: 0, kalla: ['Istanbul', 'Bosporen'] },
          { kind: 'tal', text: 'Hur långt är sundet Bosporen? Svara i kilometer.', svar: [31, 32], min: 0, max: 200, start: 80, enhet: 'km', visa: '31,7 km', sag: 'knappt 32 kilometer', kalla: ['Bosporen'] },
          { kind: 'karta', ort: 'ankara', km: 2400 },
        ],
      },
    ],
  },
};
