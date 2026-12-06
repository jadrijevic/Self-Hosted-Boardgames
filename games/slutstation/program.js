// Kvällens program i Slutstation: en bestämd kväll i stället för lottade resmål.
//
// DEN SOM SKA SPELA MED LÄSER INTE VIDARE. Här står kvällens resmål och alla ledtrådar.
//
// En vuxenresa i ett program har skrivna ledtrådar för 10, 8, 6 och 4 poäng (steg). Varje ledtråd har
// tre trådar, en mening var, som var för sig pekar åt flera håll och tillsammans åt ett, så att laget
// har något att resonera om. Trådarna visas en i taget, i den takt rösten läser. why är förklaringen
// som visas och läses vid ankomsten. Ledtråden för 2 poäng räknas ut som vanligt: avståndet från Säffle
// och vad platsen är (sista). kalla är artiklarna i svenska Wikipedia där uppgifterna står. Varje
// uppgift är kontrollerad mot artikeln i Kiwix på servern (wikipedia_sv_all_maxi_2026-07) den 5 och
// 6 december 2026. Skriv utan förkortningar: en punkt följd av mellanslag avslutar en tråd.
//
// En barnresa i ett program använder de vanliga ledtrådarna med biljetter som stryks. efter är det
// rösten berättar om platsen vid ankomsten.
//
// plats är resans tre frågor på plats, i den ordning de kommer:
//   bild   fyra bilder (val), en är rätt (ratt). Varje lag som väljer rätt får en poäng.
//   tal    ett tal att gissa med knappar (min, max, start, enhet). Närmast svar får två poäng. svar är
//          talet, eller ett spann [från, till] där allt räknas som rätt. visa är svaret som det står på
//          storbilden, sag som rösten läser det och fakta en rad till om svaret.
//   karta  en ort ur ortlistan att peka ut (ort), på en karta som är km bred. Närmast får två poäng.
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
          { text: 'Stadens ledare kallades doge och valdes på livstid. En köpman härifrån reste till Kina på 1200-talet, och hans berättelse om resan lästes i hela Europa. Äventyraren Casanova föddes här.',
            why: 'Dogen styrde Venedig. Köpmannen var Marco Polo, och Casanova föddes här 1725.', kalla: ['Doge', 'Marco Polo', 'Giacomo Casanova'] },
          { text: 'Staden står på miljontals träpålar i en lagun. Glasblåsarna flyttades för brandriskens skull till en egen ö år 1291. Kompositören till De fyra årstiderna föddes här.',
            why: 'Pålarna bär Venedig, glaset blåses på Murano, och kompositören var Vivaldi.', kalla: ['Venedig', 'Murano', 'Antonio Vivaldi'] },
          { text: 'Här går inga bilar. Man åker båt på kanalerna, och under karnevalen bär man mask. Fångar fördes förr över Suckarnas bro till fängelset.',
            why: 'Kanalerna, karnevalen och Suckarnas bro i Venedig.', kalla: ['Venedig', 'Karnevalen i Venedig', 'Suckarnas bro'] },
        ],
        sista: 'i gondolernas stad i nordöstra Italien',
        foto: { titel: 'Panorama of Canal Grande and Ponte di Rialto, Venice - September 2017.jpg', av: 'Martin Falbisoner', licens: 'CC BY-SA 4.0' },
        plats: [
          { kind: 'bild', text: 'Vad bär man under karnevalen i Venedig?', val: [['🎭', 'Mask'], ['👑', 'Krona'], ['🎩', 'Hög hatt'], ['🧣', 'Halsduk']], ratt: 0 },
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
        kind: 'vuxen', id: 'rio',
        steg: [
          { text: 'Vi korsar ekvatorn. I januari 1502 seglade upptäcktsresande in i en vik här, tog den för en flod och gav staden dess namn. Hit flydde ett europeiskt kungahus undan Napoleon.',
            why: 'Rio de Janeiro betyder januarifloden. Portugals kungafamilj flydde hit 1808.', kalla: ['Rio de Janeiro'] },
          { text: 'Det här var landets huvudstad ända till 1960, då en helt ny huvudstad invigdes. I landet talar man portugisiska. Stadens invånare kallas cariocas.',
            why: 'Brasília blev Brasiliens huvudstad 1960. Den som bor i Rio är carioca.', kalla: ['Rio de Janeiro', 'Brasília', 'Brasilien'] },
          { text: 'Varje år tävlar sambaskolor mot varandra i en parad genom en egen arena. Här hölls sommar-OS 2016, de första på den här kontinenten. Stadens fotbollsarena var länge världens största.',
            why: 'Karnevalens sambaskolor, OS 2016 som var de första i Sydamerika, och arenan Maracanã.', kalla: ['Karnevalen i Rio de Janeiro', 'Olympiska sommarspelen 2016', 'Estádio do Maracanã'] },
          { text: 'På berget ovanför staden står en jättelik staty med utbredda armar. Nedanför ligger stränderna Copacabana och Ipanema. En linbana går upp på klippan Sockertoppen.',
            why: 'Kristusstatyn på berget Corcovado, stränderna och Sockertoppen.', kalla: ['Cristo Redentor', 'Rio de Janeiro', 'Sockertoppen'] },
        ],
        sista: 'i Brasiliens näst största stad',
        foto: { titel: 'Rio de Janeiro - Cristo Redentor 01.jpg', av: 'Arturdiasr', licens: 'CC BY-SA 4.0', steg: [3, 5, 8, 14, 64] },
        plats: [
          { kind: 'bild', text: 'Vilken årstid är det i Rio på julafton?', val: [['☀️', 'Sommar'], ['❄️', 'Vinter'], ['🍂', 'Höst'], ['🌷', 'Vår']], ratt: 0 },
          { kind: 'tal', text: 'Hur hög är Kristusstatyn, utan sockeln? Svara i meter.', svar: 30, min: 0, max: 200, start: 60, enhet: 'm', visa: '30 m', sag: '30 meter', kalla: ['Cristo Redentor'] },
          { kind: 'karta', ort: 'buenos-aires', km: 3600 },
        ],
      },
    ],
  },
};
