# Slutstation – regler

Ett tåg går mot ett hemligt resmål. Vid varje station kommer en ledtråd, och lagen gissar vart tåget ska. Formen är inspirerad av tv-program med tåg och ledtrådar. Namnet, ledtrådarna och bilderna är egna.

## Kvällen

- Kvällen har sex resor, eller fyra om värden väljer det i lobbyn.
- Värden väljer läge i lobbyn. Blandat varvar resorna: barnresa, vuxenresa, barnresa och så vidare. Bara vuxna och bara barn har en sorts resor hela kvällen.
- Sista resan ger dubbla poäng.
- Efter varje resa kommer en fråga på plats (går att slå av i lobbyn).
- Tåget går av sig självt. Värden kan stoppa det en stund eller gå vidare fortare.

## En resa

1. Resan har fem stationer. Vid varje station kommer en ny ledtråd, och den är värd 10, 8, 6, 4 och sist 2 poäng. Ledtrådarna blir lättare och lättare.
2. Laget väljer på mobilen vart det tror att tåget ska. Valet går att ändra.
3. När laget vill låsa sitt svar håller det in spaken. Svaret låses på stationens poäng. Det går inte att ändra efteråt.
4. De andra lagen ser en flagga vid stationen där laget drog i spaken, men inte svaret.
5. Har alla lag dragit i spaken går tåget fram direkt.
6. Ett lag som har valt men inte drog i spaken får sitt val låst vid sista stationen (2 poäng).
7. Framme visas resmålet och alla lags svar på kartan, med hur långt bort ett fel svar var.

## Barnresan

- Barnen väljer bland sex bildbiljetter. De vuxna får bara peka.
- Ledtrådarna är enkla påståenden: om resmålet ligger i Europa, om det är varmt på julafton, om det ligger snö. Vid 6 poäng öppnas fönstret och visar landskapet.
- En biljett som en ledtråd utesluter stryks vid nästa station. Den som förstår ledtråden själv kan alltså bromsa tidigare.
- Den sista ledtråden pekar ut resmålet.

## Vuxenresan

- Laget väljer en ort ur en lista: först bokstaven, sedan orten. Ingen behöver stava.
- Ledtrådarna vid 10 och 8 poäng är fakta om platsen.
- Ledtråden vid 6 poäng räknas ut för dagen man spelar: hur länge solen är uppe där jämfört med Säffle, vad klockan är där, eller hur många Säffle det ryms i platsens folkmängd.
- Vid 4 poäng kommer en känd uppgift och en ring på kartan som resmålet ligger någonstans i.
- Vid 2 poäng: avstånd och riktning från Säffle, och vad platsen är.

## På plats

Efter varje resa kommer en fråga som alla lag svarar på samtidigt. Tre sorter turas om:

- **Peka på kartan:** en ort i närheten av resmålet. Laget trycker på kartan, och nålen går att flytta tills laget är klart.
- **Gissa året:** ett årtal, gärna ett som hör till resmålet. Laget ställer in året med knappar.
- **Låten:** har värden valt en högtalare i lobbyn spelas en riktig låt på den (via Home Assistant och Music Assistant). Frågan är antingen vilket år låten kom eller var artisten kommer ifrån, och laget svarar med årsknapparna eller på kartan. Låtens namn syns först med svaret.
- **Bara barn:** frågan på plats är att peka ut ett av barnresmålen på en världskarta, eller låten och melodin på kartan. Inga årtal.
- **Melodin:** utan högtalare spelar storbilden en gammal melodi (folkvisor och klassiskt från före 1900), och laget pekar på kartan var den kommer ifrån. Mobilen kan spela den igen. Går låten inte att spela blir frågan en melodi i stället, med full tid. Värden har också en knapp för det, om det blir tyst.

Närmast får 2 poäng, och lag som är lika nära delar. Svaren syns för alla först när tiden är slut (30 sekunder, 45 för låten och melodin), eller när alla lag har tryckt Klart. Samma fråga kommer inte två gånger samma kväll.

## Foton

Finns Kiwix (Wikipedia offline) på servern visas ett foto ur resmålets artikel: från 4 poäng i vuxenresorna, som ett vykort över kartan, och från 6 poäng i barnresorna, i tågets fönster. Fotot visas också när tåget är framme. Artikeln står vid varje resmål (`wiki`). Fotot är artikelns första bild som är ett foto, inte en flagga, karta eller vapensköld. Finns inget foto syns fönstret eller kartan som vanligt.

## Poäng

- Rätt svar ger stationens poäng. Fel svar och inget svar ger noll. Närmast på plats ger 2. Ingen ställning sjunker.
- Laget som drog i spaken först av dem som hade rätt får en poäng extra, också på den sista resan. Ett val som låstes av sig självt vid ankomsten räknas inte. Lag som drar vid samma station får annars samma poäng.
- Mest poäng efter sista resan vinner. Vid lika delar lagen segern.
- Slutet visar vinnaren och kvällens resor på kartan. Övriga lag visas med sina poäng, utan plats.
- Mellan resorna visas ställningen som tåg på var sitt spår som rullar fram till lagets poäng.

## Passet

Varje lag får en stämpel i sitt pass på slutet, räknad ur kvällens svar. Varje utmärkelse går till ett lag, och alla är positiva:

- Tidigast i spaken: rätt svar vid flest poäng.
- Närmast på plats: flest gånger närmast i frågan på plats.
- Barnens stjärnor: flest rätt i barnresorna.
- Flest rätt.
- Bäst kartkänsla: närmast i snitt när svaret var fel.
- Alltid med: svarade på varje resa.

Ett lag som inte får någon av dem får Bästa resesällskapet.

## Hemresan

Kvällen kan sluta med en resa till ett av familjens egna resmål, efter att vinnaren är korad.

- Värden lägger in resmålen i lobbyn på värdsidan: ett namn, ett tryck på kartan och en till tre ledtrådar med egna ord. Högst tio resmål sparas, och ett väljs per kväll, helst ett som inte har varit med förut.
- Värden startar hemresan från slutställningen. Den går att slå av i lobbyn.
- Ledtrådarna börjar med riktning och avstånd från Säffle och slutar med värdens egna. En ledtråd kommer var 25:e sekund.
- Lagen sätter en nål på kartan i mobilen och kan flytta den tills tåget är framme. Ingen ser de andras nålar innan dess.
- Hemresan ger inga poäng. Laget som är närmast får guldnålen.
- Storbilden och mobilerna ser inte resmålen i förväg, bara värden.

## Lokföraren

Ett barn kan vara lokförare. I introt, och när ankomsten och svaren på plats har visats en stund, syns en knapp på storbilden. Ett tryck på den, eller på mellanslag, får tåget att tuta och gå. Trycker ingen går tåget av sig självt som vanligt.

## Ljud, konduktör och lampor

- Storbilden har egna ljud: ångvissla, rälsdunk, ding-dong vid varje station, gnissel när ett lag drar i spaken, trumvirvel och fanfar vid ankomsten. Det finns inga ljud för fel svar. Ljudet slås på med knappen Slå på ljud och röst.
- När ett lag drar i spaken blinkar storbilden i lagets färg och skakar.
- Vid ankomsten klickar namnet fram på en flipptavla, rutten ritas från Säffle, vykortet faller in, och lagen som hade rätt får konfetti.
- Med en högtalare vald läser konduktören upp det storbilden visar, i högtalaren, efter en ding-dong. Storbilden tiger då. Konduktören tiger medan låten eller melodin spelas.
- Lamporna i högtalarens rum kan följa resan: de dimmas när tåget går och lyser upp vid ankomsten. Lampor som kan byta färg blinkar i lagets färg vid nödbromsen. Efter spelet blir lamporna som de var före. Det slås på i lobbyn och är avslaget från början.

## Roller

- Varje lag behöver en mobil. Värden kan välja och bromsa åt ett lag utan mobil.
- Kontrollanten är konduktör: läser ledtrådarna högt och tävlar inte.
- Storbilden läser upp ledtrådarna med husets röst, eller konduktören i högtalaren. Mobilen har en knapp som läser upp ledtråden.

## Resmålen

- Resedagboken sparar vilka resmål som har besökts. Nästa kväll kommer de som inte har besökts först.
- Fakta i vuxenresorna står i `resmal.js` och är skrivna ur allmänt kända uppgifter. Barnens påståenden står i `barn.js`; ett påstående som inte är säkert för hela landet används inte.
- Kartan bygger på Natural Earth (public domain) och byggs med `tools/karta/bygg.mjs`.
