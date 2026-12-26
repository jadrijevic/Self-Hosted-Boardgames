# Slutstation – regler

Ett tåg går mot ett hemligt resmål. Vid varje station kommer en ledtråd, och lagen gissar vart tåget ska. Formen är inspirerad av tv-program med tåg och ledtrådar. Namnet, ledtrådarna och bilderna är egna.

## Kvällen

- Kvällen har sex resor, eller fyra om värden väljer det i lobbyn.
- Värden väljer läge i lobbyn. Blandat varvar resorna: barnresa, vuxenresa, barnresa och så vidare. Bara vuxna och bara barn har en sorts resor hela kvällen.
- Sista resan ger dubbla poäng.
- Efter varje resa kommer en fråga på plats (går att slå av i lobbyn).
- Tåget går av sig självt. Värden kan stoppa det en stund eller gå vidare fortare.

## Kvällens program

I lobbyn väljer värden mellan lottade resmål och ett program. Programmet Julafton 2026 har fyra bestämda resor: barnresa, vuxenresa, barnresa och vuxenresa. Resmålen står bara på servern (`games/slutstation/program.js`), så att värden kan spela med.

- En vuxenresa i programmet har skrivna ledtrådar för 10, 8, 6 och 4 poäng. Varje ledtråd har tre trådar, en mening var, som var för sig pekar åt flera håll och tillsammans åt ett, så att laget har något att resonera om. Ledtråden för 2 poäng är avståndet från Säffle, som vanligt.
- När tåget är framme förklaras ledtrådarna, en i taget, på storbilden och av rösten. Sedan visas lagens svar.
- En barnresa i programmet har de vanliga ledtrådarna med biljetter som stryks. Vid ankomsten berättar rösten något om platsen.
- Varje uppgift i programmet är kontrollerad mot Wikipedia på svenska i Kiwix på servern. Artikeln står vid varje ledtråd.
- Med ett program gäller inte valen av sort och antal resor. Sista resan ger dubbla poäng, som alltid.
- Programmets resmål lottas aldrig. En kväll med lottade resor går till de andra resmålen, så att den som provspelar före programmet inte får se dem i förväg.

## En resa

1. Resan har fem stationer. Vid varje station kommer en ny ledtråd, och den är värd 10, 8, 6, 4 och sist 2 poäng. Ledtrådarna blir lättare och lättare.
2. Under resan har laget en enda sak på mobilen: nödbromsen. Laget lyssnar, tittar på storbilden och pratar ihop sig.
3. När laget tror att det vet håller det in nödbromsen. Tåget stannar för alla, och laget har stationens poäng i handen.
4. Sedan svarar laget: det väljer resmål på mobilen och trycker klart. Valet går att ändra tills laget har tryckt klart. Laget har 20 sekunder på sig. Går tiden ut gäller det laget har valt, och har det inte valt något blir det inget svar.
5. Tåget står stilla tills de som bromsade har svarat. Ingen ny ledtråd kommer under tiden, så ingen får höra mer än den station laget bromsade vid.
6. De andra lagen kan bromsa medan tåget står, för samma poäng. Tåget väntar då på dem också.
7. När alla som bromsade har svarat rullar tåget vidare, med lika mycket kvar av stationen som före bromsen.
8. De andra lagen ser en flagga vid stationen där laget bromsade, men inte svaret.
9. Har alla lag svarat går tåget fram direkt.
10. Sista chansen: när sista stationen är slut får de lag som aldrig bromsade svara, för 2 poäng. Tåget står vid perrongen under tiden.
11. Framme visas resmålet. Sedan visas lagens svar ett i taget: lag utan svar först, sedan det som bromsade senast, och sist det som bromsade först. Fel svar visas med hur långt bort de var, och på kartan.

## Barnresan

- Barnen svarar med en av sex bildbiljetter. Biljetterna syns hela resan, men går att välja först när laget har dragit i nödbromsen. De vuxna får bara peka.
- Ledtrådarna är enkla påståenden: om resmålet ligger i Europa, om det är varmt på julafton, om det ligger snö. Vid 6 poäng byter landskapet utanför tåget till resmålets.
- En biljett som en ledtråd utesluter stryks vid nästa station. Den som förstår ledtråden själv kan alltså bromsa tidigare.
- Den sista ledtråden pekar ut resmålet.

## Vuxenresan

- Laget svarar med en ort ur en lista: först bokstaven, sedan orten. Ingen behöver stava. Listan kommer fram när laget har dragit i nödbromsen.
- Ledtrådarna vid 10, 8 och 4 poäng har tre trådar var: tre fakta om platsen, en mening var, som kommer en i taget i takt med rösten. Var för sig pekar de ofta åt olika håll. Tillsammans pekar de åt ett, så att laget har något att resonera om.
- Vid 10 och 8 poäng är fakta svåra. Vid 4 poäng är de kända, och då kommer också en ring på kartan som resmålet ligger någonstans i.
- Ledtråden vid 6 poäng börjar med en uppgift som räknas ut för dagen man spelar: hur länge solen är uppe där jämfört med Säffle, vad klockan är där, eller hur många Säffle det ryms i platsens folkmängd. Sedan kommer en eller två fakta om platsen, så många som ryms.
- Vid 2 poäng: avstånd och riktning från Säffle, och vad platsen är.
- Varje resmål har fler fakta än en resa visar, och vilka som kommer med lottas. Samma resmål blir alltså inte samma resa nästa gång.
- En ledtråd är högst 30 ord, för att rymmas läsbart på storbilden under en station.
- Fakta är kontrollerade mot resmålets artikel i Wikipedia på svenska i Kiwix på servern. De flesta skrevs först av den lokala språkmodellen, med den mening i artikeln som uppgiften bygger på, och lästes sedan mot den meningen. Ingen modell används under spelet.

## På plats

Efter varje resa kommer en fråga som alla lag svarar på samtidigt. Tre sorter turas om:

- **Peka på kartan:** en ort i närheten av resmålet. Laget trycker på kartan, och nålen går att flytta tills laget är klart.
- **Gissa året:** ett årtal, gärna ett som hör till resmålet. Laget ställer in året med knappar.
- **Låten:** har värden valt en högtalare i lobbyn spelas en riktig låt på den (via Home Assistant och Music Assistant). Frågan är antingen vilket år låten kom eller var artisten kommer ifrån, och laget svarar med årsknapparna eller på kartan. Låtens namn syns först med svaret.
- **Bara barn:** frågan på plats är att peka ut ett av barnresmålen på en världskarta, eller låten och melodin på kartan. Inga årtal.
- **Melodin:** utan högtalare spelar storbilden en gammal melodi (folkvisor och klassiskt från före 1900), och laget pekar på kartan var den kommer ifrån. Mobilen kan spela den igen. Går låten inte att spela blir frågan en melodi i stället, med full tid. Värden har också en knapp för det, om det blir tyst.

Närmast får 2 poäng, och lag som är lika nära delar. Svaren syns för alla först när tiden är slut (30 sekunder, 45 för låten och melodin), eller när alla lag har tryckt Klart. Samma fråga kommer inte två gånger samma kväll.

### Tre frågor i kvällens program

I kvällens program har varje resa tre egna frågor på plats, som kommer efter varandra:

1. **Välj bilden:** en fråga och fyra bilder. Laget trycker på en bild och kan byta tills det är klart. Varje lag som väljer rätt får 1 poäng. Har ingen rätt får ingen poäng. Tid: 20 sekunder.
2. **Gissa talet:** laget ställer in ett tal med knapparna −10, −1, +1 och +10. Närmast får 2 poäng, och lag som är lika nära delar. Är svaret ett spann räknas allt i spannet som rätt. Tid: 25 sekunder.
3. **Peka på kartan:** en ort nära resmålet, som ovan. Närmast får 2 poäng. Tid: 30 sekunder.

- På en resa kan ett lag alltså få högst 5 poäng på plats.
- Svaren på en fråga visas i 9 sekunder, och sedan kommer nästa fråga av sig själv. Efter den tredje visas tågracet, och lokföraren kör vidare.
- Bildernas ordning blandas varje gång.
- Stämpeln Närmast på plats räknar talfrågan och kartfrågan, inte bildfrågan.
- Är frågan på plats avslagen i lobbyn kommer ingen av de tre.
- Lottade resor har en fråga på plats, som förut.

## Foton

Ett foto av resmålet kommer från ett av två håll.

### Fotot som klarnar

Kvällens program har ett eget foto till varje resa, från Wikimedia Commons. Fotot är en ledtråd som inte kräver läsning: det syns från första stationen och blir skarpare för varje station.

| Poäng | Fotots bredd i punkter | Så ser det ut |
|---|---|---|
| 10 | 6 | Några färgfält |
| 8 | 10 | Färger och ljus |
| 6 | 18 | Stora former |
| 4 | 36 | Former går att tyda |
| 2 | 80 | Motivet syns, utan detaljer |
| Framme | upp till 1600 | Skarpt |

- I vuxenresan står fotot i en ram bredvid ledtråden, lika stort hela resan. Från 4 poäng ligger kartan som en liten ruta i fotots nedre högra hörn.
- I barnresan fyller fotot hela storbilden bakom ledtråden och biljetterna, i stället för landskapet.
- När tåget är framme fyller det skarpa fotot hela storbilden. Resmålets namn står då uppe till vänster, med fotografens namn och licensen under.
- Mobilen visar samma version: i tågfönstret under resan, som ett kort över kartan från 4 poäng i vuxenresan, och skarpt när tåget är framme.
- Servern lämnar aldrig ut en skarpare version än stationen tillåter. Under en nödbroms står fotot still, som resten av resan.
- Fotot beskärs till formatet 16:10 kring mitten.

Fotona hämtas en gång, med knappen Hämta fotona i lobbyn. Datorn eller mobilen som värdsidan visas på hämtar dem från Wikimedia Commons, gör de sex versionerna och lägger upp dem på servern. Den behöver alltså internet just då. Fotona visas inte på värdsidan, så att värden kan spela med. De ligger kvar på servern tills de hämtas igen.

Bredderna i tabellen är de vanliga. Ett motiv som fyller bilden och står mot en jämn himmel går att känna igen tidigare än ett landskap. Ett sådant foto har egna, lägre bredder i programmet (`steg`), så att det inte avslöjar resmålet före ledtrådarna. Två av julaftonens fyra foton har det.

Bredderna är valda efter små förhandsbilder av fotona. Hur tidigt ett lag känner igen ett foto är inte provat med människor.

### Foton ur Wikipedia

En resa utan eget foto, alltså en lottad resa eller en resa i programmet innan fotona är hämtade, får sitt foto ur Kiwix (Wikipedia offline) om det finns på servern. Fotot kommer ur resmålets artikel: från 4 poäng i vuxenresorna, som ett vykort över kartan, och från 6 poäng i barnresorna, som ett vykort över landskapet på storbilden och i fönstret på mobilen. Fotot visas också när tåget är framme. Artikeln står vid varje resmål (`wiki`). Fotot är artikelns första bild som är ett foto, inte en flagga, karta eller vapensköld. Finns inget foto syns landskapet eller kartan som vanligt.

## Poäng

- Rätt svar ger stationens poäng. Fel svar och inget svar ger noll. Närmast på plats ger 2. Ingen ställning sjunker.
- Laget som drog i nödbromsen först av dem som hade rätt får en poäng extra, också på den sista resan. Ett svar i sista chansen räknas inte. Lag som bromsar vid samma station får annars samma poäng.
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

## Storbilden under resan

- Landskapet utanför tåget fyller hela bilden och glider förbi i lager: bergen långt bort långsamt, stolparna vid spåret fort. Mobilen visar samma landskap i ett fönster.
- I introt står tåget på stationen i Säffle. När det går börjar samma landskap rulla, och Säffle-skylten glider undan.
- Tåget rullar genom skog tills resmålets landskap visas: från 6 poäng i barnresorna och från 4 poäng i vuxenresorna. Landskapen är snö, skog, berg, öken, savann, hav och stad.
- Himlen följer resan och inte klockan: gryning vid första stationen, middag mitt på resan och skymning när tåget är framme. Hur ljust det är på resmålet just nu står som text högst upp.
- Vid varje ny station går tåget genom en tunnel, och sedan passerar stationens skylt med poängen.
- Ledtråden står stort nere till vänster. Till höger ligger barnens biljetter, eller kartan med ringen från 4 poäng. Längst ner går linjen med stationerna, tåget som klocka och lagens flaggor.
- En ledtråd med flera meningar kommer en mening i taget, i den takt rösten läser, på storbilden och i mobilen. Den som läser fort får alltså inget försprång. Rutan har sin fulla storlek från början. Medan tåget står stilla kommer ingen ny mening.
- I mobilen ligger nödbromsen direkt under ledtråden och följer med i nederkanten om sidan är högre än skärmen.
- Vid en nödbroms bromsar landskapet in och står stilla tills tåget rullar igen. Detsamma gäller när värden stoppar tåget.

## Ankomsten

1. Tåget bromsar in vid perrongen under en trumvirvel.
2. Namnet klickar fram på en flipptavla, rutten ritas från Säffle och vykortet faller in.
3. I kvällens program förklaras ledtrådarna först, en i taget. Varje förklaring står kvar så länge den tar att läsa.
4. Sedan visas lagens svar ett i taget, med 1,7 sekunder emellan. Utan förklaringar kommer det första svaret efter 6 sekunder. Ett rätt svar får poängen, en klang och konfetti. Lag utan svar går fort förbi.
5. När alla svar har visats säger rösten vilka som hade rätt, och vem som drog i nödbromsen först av dem.
6. Sedan får lokföraren trycka. Trycker ingen går det vidare av sig självt efter 9 sekunder, eller efter 15 när ställningen visas som tågrace (utan fråga på plats).

Mobilen visar förklaringarna och svaren i samma ordning och vid samma tid som storbilden, överst på sidan. Fotot och kartan ligger under. Lagets eget resultat kommer när dess svar visas, inte före.

## Lokföraren

Ett barn kan vara lokförare. I introt, och när ankomsten eller svaren på plats har visats klart, syns en knapp på storbilden. Ett tryck på den får tåget att tuta och gå. Trycker ingen går tåget av sig självt som vanligt.

## Ljud, konduktör och lampor

- Storbilden har egna ljud: ångvissla, rälsdunk, ding-dong vid varje station, gnissel när ett lag drar i nödbromsen, trumvirvel och fanfar vid ankomsten. Rälsdunket tystnar medan tåget står stilla, och visslan hörs när det rullar igen. Det finns inga ljud för fel svar. Ljudet slås på med ett tryck på skärmen.
- När ett lag drar i nödbromsen blinkar storbilden till i lagets färg och skakar, och landskapet bromsar in. En skylt över bildens överkant säger Nödbroms, vilka lag som svarar och hur många sekunder tåget väntar, och frågar om fler vill bromsa. Svarar fler än två lag står antalet där. Flaggorna för de lag som svarar blinkar, och bildens kanter lyser rött så länge tåget står.
- Konduktören ropar ut nödbromsen och vilket lag som svarar. När tåget rullar igen säger konduktören det, och läser om ledtråden om bromsen kom innan den var uppläst.
- Med en högtalare vald läser konduktören upp det storbilden visar, i högtalaren, efter en ding-dong. Storbilden tiger då. Konduktören tiger medan låten eller melodin spelas.
- Lamporna i de rum värden väljer följer himlen utanför tåget: ljust på dagen, varmt i skymningen och nästan mörkt på natten. Vid varje station sveper en tunnel förbi, vid nödbromsen blinkar de till i lagets färg och framme lyser de upp. Efter spelet blir lamporna som de var före. Det slås på i lobbyn och är avslaget från början.

## Roller

- Varje lag behöver en mobil. Värden kan dra i nödbromsen och svara åt ett lag utan mobil, både under resan, på plats och på hemresan, under Ett lag utan mobil på värdsidan.
- Värdsidan visar att ett lag har svarat, men inte vad. Värden kan alltså spela med i ett lag.
- En mobil i publiken är konduktör när ingen högtalare är vald: den visar ledtrådarna och ber den som håller i den att läsa högt.
- Storbilden läser upp ledtrådarna med husets röst, eller konduktören i högtalaren. Mobilen har en knapp som läser upp ledtråden.

## Resmålen

- Resedagboken sparar vilka resmål som har besökts. Nästa kväll kommer de som inte har besökts först.
- Fakta i vuxenresorna står i `resmal.js` och är skrivna ur allmänt kända uppgifter. Barnens påståenden står i `barn.js`; ett påstående som inte är säkert för hela landet används inte.
- Kartan bygger på Natural Earth (public domain) och byggs med `tools/karta/bygg.mjs`.
