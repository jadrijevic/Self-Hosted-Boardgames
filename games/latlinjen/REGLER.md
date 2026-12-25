# Låtlinjen – regler

En låt spelas i högtalaren. Lagen lägger den på rätt plats i en tidslinje av låtar, ordnade efter år. Hamnar den rätt stannar den kvar. Först till målet vinner. Spelet bygger på Hitster.

## Två sätt att spela

Värden väljer i lobbyn.

- **Alla samtidigt.** Varje lag lägger samma låt i sin egen linje. Ingen väntar, och en kväll till 8 låtar tar ungefär tio låtar. Lagen möts inte: varje lag spelar mot sin egen linje, och ofta når flera lag målet på samma låt.
- **En i taget, med stöld.** Ett lag står i tur och lägger låten så att alla ser var. Sedan får de andra lagen lägga en pollett där de tror att låten hör hemma. Har laget i tur fel går låten till det lag som lade sin pollett rätt. Högst ett lag får låten, så kvällen slutar med en ensam vinnare. Det tar längre tid: ungefär 15 låtar till 6 med fyra lag.

## Början

- Alla lag börjar med samma låt i linjen, med år, titel och artist synliga. Den är från 1975–1995 (barnläget 1975–2000), så att det finns plats både före och efter.
- Målet är 6, 8 eller 10 låtar i linjen, startlåten inräknad. Hitster spelas till 10.
- En i taget: varje lag börjar med två polletter, och vilket lag som börjar lottas. Storbilden och mobilerna säger vilket.

## En låt när alla lägger samtidigt

1. Låten spelas i högtalaren från början. Storbilden visar en snurrande skiva, inte låten.
2. Varje lag trycker på mobilen där låten ska ligga: före den första, mellan två låtar eller efter den sista. Laget kan ändra sig tills det låser.
3. Samtidigt kan laget gissa artisten bland fyra. En av de fyra är från samma årtionde som låten och två från andra, så alternativen säger inget om året.
4. Lagen har 60 sekunder. Svaret visas när alla har låst eller tiden är ute. Ett lag som har valt plats men inte låst behåller sin plats. Ett lag utan plats får ingen låt.
5. Svaret: trumvirvel, året vänds fram, och sedan lag för lag. Rätt plats ger låten i linjen. Fel plats ger ingenting, och låten faller ur linjen där laget lade den.

## En låt när lagen spelar en i taget

1. Låten spelas. Storbilden visar linjen hos laget i tur, stor, och de andra lagen under.
2. Laget i tur trycker där låten ska ligga. Platsen syns direkt som ett frågetecken i linjen, på storbilden och i de andra lagens mobiler. Laget kan ändra sig tills det låser, och har 60 sekunder. Går tiden ut gäller platsen laget har valt.
3. Stölden: de andra lagen har 20 sekunder på sig att lägga en pollett på en annan plats i samma linje, eller stå över. Det kostar en pollett. Bara en pollett får ligga på varje plats, så den som trycker först får platsen. Ett lag utan pollett står över av sig självt. Steget tar slut när alla har valt.
4. Svaret: trumvirvel och året. Har laget i tur rätt får det låten, och polletterna som lades är förbrukade. Har laget i tur fel går låten till det lag vars pollett ligger rätt, in i det lagets egen linje. Ligger ingen pollett rätt får ingen låten.
5. Turen går vidare. Ordningen går fram och tillbaka: med fyra lag 1 2 3 4, 4 3 2 1, 1 2 3 4. Laget sist i ett varv står alltså i tur två gånger i rad.
6. Har laget i tur inte valt någon plats när tiden går ut står låten öppen för de andra. Köper laget i tur låten blir det ingen stöld.

Samma år som en granne räknas som rätt på båda sidor, i båda sätten att spela.

## Polletter

- Rätt artist bland fyra ger en pollett. Ett lag har som mest fem.
- Tre polletter köper låten: laget slipper placera och låten läggs in på rätt plats. En i taget köper laget bara på sin egen tur.
- Alla samtidigt: alla lag gissar artisten på varje låt.
- En i taget: laget i tur gissar artisten. Ett lag som står helt utan pollett när låten börjar får också gissa, så att inget lag blir sittande utan något att göra. Övriga lag gissar inte. Får alla lag gissa på varje låt fylls polletterna på fortare än de går åt, och då kostar en utmaning ingenting.
- Med låten som text (se nedan) går det inte att gissa artisten, och då ges inga polletter.

## Slutet

- Alla samtidigt: när minst ett lag har nått målet efter ett svar är spelet slut. Flest låtar vinner, och vid lika flest polletter. Är det också lika delar lagen segern.
- En i taget: det lag som först når målet vinner, på sin egen tur eller genom en stöld.
- Tar låtarna slut innan någon har nått målet vinner den som har flest, och vid lika den med flest polletter. Högen har 40 låtar.
- Alla lag får en utmärkelse: flest snodda låtar, längsta sviten av rätt placerade låtar i rad, flest rätt artister, den äldsta låten som hamnade rätt, eller bästa lyssnarna. Ingen utmärkelse pekar ut någon som sist.
- Ingen linje blir kortare. En stöld tar inget från laget i tur: låten hade laget ändå inte fått.

## Låtarna

- Låtarna står i `latar.js`, från 1950-talet till 2025, med minst tio från varje årtionde.
- Året är när inspelningen som spelas först kom ut, som singel eller på album, det som kom först. Låtar där det året är omtvistat är inte med.
- Blandat: var tredje låt är en som barnen känner igen. Bara vuxna: alla låtar. Bara barn: bara låtar som barnen känner igen.
- Varje låt har en `uri` som pekar ut inspelningen hos Spotify i Music Assistant. De slogs upp på servern den 5 december 2026 med `tools/latlinjen/sla-upp.mjs`: 176 av 181 hittades direkt, 4 med en annan stavning av titeln och 1 inte alls. Nio är valda för hand, där första träffen var en nyinspelning, en remix eller en klubbversion, eller där artisten heter något annat hos Spotify.
- Går en inspelning inte att spela söker Music Assistant på titel och artist i stället. Går inte det heller står låten som text.

## Värden

- Värden ser vilken låt som spelas bakom ett tryck, för att kunna höra om högtalaren spelar fel version.
- Byt låt: en ny låt från högen, medan lagen lyssnar. Placeringarna nollställs, och samma lag står kvar i tur.
- Spela igen: låten börjar om.
- Vidare till stölden, Visa svaret nu och Nästa låt. Storbilden har en egen knapp och mellanslag för att starta och gå vidare, tidigast sex sekunder efter svaret.
- Värden kan placera, låsa, utmana och stå över åt ett lag utan mobil.

## Familjens foton

Värden kan välja familjens foton i stället för låtar i lobbyn. Då är spelet en tidslinje av foton: lagen lägger varje foto där de tror att det hör hemma bland åren.

- Fotot visas på storbilden och i mobilerna, utan datum. Inget ljud spelas.
- Allt annat går som med låtar: båda sätten att spela, stöld, polletter och mål. Samma år som en granne räknas som rätt.
- I stället för artisten gissar laget var fotot togs, bland fyra platser. Rätt plats ger en pollett. Saknar fotot plats blir det ingen gissning för det fotot.
- Startfotot är från den mittersta tredjedelen av åren bland fotona.
- Det behövs minst 12 foton. Lobbyn säger hur många som finns på servern.

Fotona läggs på servern med `deploy/fotolinjen-exportera-v1.sh`, som läser ett urval ur Immich. Varje foto sparas om utan EXIF och får ett slumpat namn, så att varken filen eller namnet säger året. Året och platsen står bara i `fotolinjen/kort.json` bredvid läget. Servern lämnar bara ut fotot som spelas och foton som redan ligger i en linje, och aldrig året förrän svaret visas.

## Utan musik

- Utan högtalare vald i lobbyn står titel och artist på skärmen, och lagen gissar året.
- Går låten inte att spela byts den till text för den låten, och storbilden säger att musiken inte hörs.
- Spotify spelar bara på ett ställe i taget. Spelar huset redan egen musik ur Spotify stoppas den, och spelets låt spelas i den valda högtalaren. Den egna musiken startas inte igen av sig själv.

## Vad simuleringen visar

`node tools/storm/latlinjen.js` spelar tusentals kvällar genom spellogiken. Lagens kunnande där är antaganden, inte mätningar: ett lag gissar året med ett eget fel på 10 år i spridning och ett fel på 4 år som alla lag delar, utmanar sju gånger av tio när det tror att laget i tur har fel, och kan artisten 55 gånger av 100. Tiderna är gissade.

| | Alla samtidigt | En i taget |
|---|---|---|
| Låtar till 6 med fyra lag | 5,5 | 15 |
| Låtar till 8 med fyra lag | 8 | 23 |
| Minuter till 6 med fem lag | 6 | 19 |
| Kvällar som slutar lika i topp, fyra lag till 8 | 36 % | 0 % |
| Ett lag som kan mer vinner (25 % vore slump) | 56 % | 61 % |

En i taget, fyra lag till 6: laget i tur har rätt på 79 % av låtarna (köp inräknat, 6 %), 15 % blir snodda och 6 % går till ingen. Det läggs 0,4 polletter per låt. Ett lag står utan pollett vid 4 % av tillfällena att utmana.

Turordningen fram och tillbaka: med fyra lika lag till 6 vinner lagen 28, 25, 23 och 24 % av kvällarna, räknat från laget som börjar. När turen i stället bara går runt vinner laget som börjar 34 % och laget som står sist 17 %. Med tre lag till 6 finns en skillnad kvar också fram och tillbaka: 39, 35 och 27 %.

Med fem eller sex lag och målet 10 tar de 40 låtarna slut före målet på 22 respektive 62 % av kvällarna. Välj 6 eller 8 då.

## Inte provat

- Inget av de två sätten är spelat med människor. Vad som är roligast går inte att simulera.
- Om 20 sekunder räcker för stölden, och om 60 sekunder är lagom för laget i tur. Båda tiderna är tak: steget tar slut när alla har valt.
- Hur ofta riktiga lag lägger rätt. Simuleringens 79 % bygger på antaganden om hur bra folk är på årtal.
- Att inspelningarna låter som originalen. Ingen är avlyssnad: valet bygger på titel, artist och albumets namn. Samlingsskivor kan innehålla nyinspelningar.
- Att en låt faktiskt spelas i högtalaren. Uppslagningen söker bara.
- Fotoläget är bara provat med påhittade bilder i testerna och layoutkontrollen. Urvalet ur Immich är inte granskat, och året kommer från bildens EXIF utan kontroll.
