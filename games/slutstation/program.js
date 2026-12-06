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

export const PROGRAM = {
  jul2026: {
    name: 'Julafton 2026',
    resor: [
      {
        kind: 'barn', id: 'lappland',
        efter: 'I Lappland vallar samerna sina renar. Längst i norr går solen inte upp alls på julafton.',
        kalla: ['Renskötsel', 'Kiruna'],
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
      },
      {
        kind: 'barn', id: 'kenya',
        efter: 'I Kenya ligger savannen där lejon och giraffer bor. Ekvatorn går rakt genom landet.',
        kalla: ['Masai Mara', 'Ekvatorn'],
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
      },
    ],
  },
};
