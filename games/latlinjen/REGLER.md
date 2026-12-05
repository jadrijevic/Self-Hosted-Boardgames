# Låtlinjen – regler

En låt spelas i högtalaren. Varje lag lägger den på rätt plats i sin egen tidslinje av låtar, ordnade efter år. Hamnar den rätt stannar den kvar. Först till målet vinner. Spelet bygger på Hitster, men alla lag spelar samtidigt på samma låt, så ingen väntar på sin tur.

## Början

- Alla lag börjar med samma låt i linjen, med år, titel och artist synliga. Den är från 1975–1995 (barnläget 1975–2000), så att det finns plats både före och efter.
- Målet är 6, 8 eller 10 låtar i linjen, startlåten inräknad. Värden väljer i lobbyn. Hitster spelas till 10.

## En låt

1. Låten spelas i högtalaren från början. Storbilden visar en snurrande skiva, inte låten.
2. Varje lag trycker på mobilen där låten ska ligga: före den första, mellan två låtar eller efter den sista. Laget kan ändra sig tills det låser.
3. Samtidigt kan laget gissa artisten bland fyra. En av de fyra är från samma årtionde som låten och två från andra, så alternativen säger inget om året.
4. Lagen har 60 sekunder. Svaret visas när alla har låst eller tiden är ute. Ett lag som har valt plats men inte låst behåller sin plats. Ett lag utan plats får ingen låt.
5. Svaret: trumvirvel, året vänds fram, och sedan lag för lag. Rätt plats ger låten i linjen. Fel plats ger ingenting, och låten faller ur linjen där laget lade den.
6. Samma år som en granne räknas som rätt på båda sidor.

## Polletter

- Rätt artist ger en pollett. Ett lag har som mest fem.
- Tre polletter köper låten: laget slipper placera och låten läggs in på rätt plats.
- Med låten som text (se nedan) går det inte att gissa artisten, och då ges inga polletter.

## Slutet

- När minst ett lag har nått målet efter ett svar är spelet slut. Flest låtar vinner, och vid lika flest polletter. Är det också lika delar lagen segern.
- Tar låtarna slut innan någon har nått målet vinner den som har flest.
- Alla lag får en utmärkelse: längsta sviten av rätt placerade låtar i rad, flest rätt artister, den äldsta låten som hamnade rätt, eller bästa lyssnarna. Ingen utmärkelse pekar ut någon som sist.
- Ingen linje blir kortare.

## Låtarna

- Låtarna står i `latar.js`, från 1950-talet till 2025, med minst tio från varje årtionde.
- Året är när inspelningen som spelas först kom ut, som singel eller på album, det som kom först. Låtar där det året är omtvistat är inte med.
- Blandat: var tredje låt är en som barnen känner igen. Bara vuxna: alla låtar. Bara barn: bara låtar som barnen känner igen.
- Music Assistant söker upp låten hos Spotify på titel och artist. En låt med `uri` spelas exakt som den inspelningen. `tools/latlinjen/sla-upp.mjs` slår upp låtarna på servern och visar vilken inspelning som hittas.

## Värden

- Värden ser vilken låt som spelas bakom ett tryck, för att kunna höra om högtalaren spelar fel version.
- Byt låt: en ny låt från högen, medan lagen lyssnar. Placeringarna nollställs.
- Spela igen: låten börjar om.
- Visa svaret nu, och Nästa låt. Storbilden har en egen knapp och mellanslag för att starta och gå vidare, tidigast sex sekunder efter svaret.
- Värden kan placera och låsa åt ett lag utan mobil.

## Utan musik

- Utan högtalare vald i lobbyn står titel och artist på skärmen, och lagen gissar året.
- Går låten inte att spela byts den till text för den låten, och storbilden säger att musiken inte hörs.

## Inte provat

- Att Music Assistant hittar rätt inspelning för varje låt. Uppslagningen på servern är inte körd till slut.
- Hur många låtar en kväll tar. Med ungefär hälften rätt behövs 14 låtar till 8, och med en minut per låt blir det 15–20 minuter. Det är ett antagande, inte en mätning.
