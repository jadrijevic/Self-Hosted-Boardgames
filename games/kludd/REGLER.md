# Kludd – regler

Viskleken, fast med bilder. En tokig bild går genom laget, ritad ur minnet av en person i taget, och till sist ska laget säga vad det var från början. Två till sex lag, minst två i varje lag, 10–20 minuter.

## En runda

1. **Bilden.** Varje lag får en egen bild: någon som åker på något, med något på huvudet. I andra rundan håller figuren något i handen, och i tredje är den på en plats. Tre, fyra och fem saker att minnas.
2. **Första tecknaren** bestämmer laget själv. Den tar lagets mobil och tittar på bilden i fem sekunder. Sedan är den borta, och tecknaren har 35 sekunder på sig att rita av den ur minnet.
3. **Plumpen.** Varje lag ger motståndarna en plump, en av tre på mobilen. Den gäller deras nästa tecknare.
4. **Nästa tecknare** får mobilen, tittar på teckningen i fem sekunder och ritar av den. Mobilen visar vilka som redan har sett bilden, och är det bara en kvar säger den vems tur det är. Så fortsätter det tills alla i kedjan har ritat. Två, tre eller fyra ritar varje bild. Det ställs in på surfplattan.
5. **Vad är det här?** Den sista teckningen visas för alla. Laget säger högt vad det ser och svarar i mobilen med bilder: vem, vad den åker på, vad den har på huvudet. Sex svar att välja bland för varje del, 45 sekunder. Den som ritade först håller tyst.
6. **Kedjan visas** på surfplattan: bilden, varje teckning som ritas upp på nytt, konstkritikerns utlåtande och till sist vad laget såg. Rummet får leta efter var i kedjan en sak försvann, inte efter vem som ritade fel.

Med två lag är två bilder i gång samtidigt i varje lag, om båda lagen har minst två mobiler anslutna. Då har fler något att göra. En mobil per lag räcker annars.

Den som väntar på sin tur får gärna gå och titta på hur det går för de andra lagen.

## Plumparna

Laget gör själv de fyra första, och motståndarna vaktar. Mobilen sköter resten.

| Plump | Så ritar nästa tecknare |
|---|---|
| Rita med näsan | Näsan mot skärmen, inga fingrar. |
| Fel hand | Med handen man aldrig ritar med. |
| Bara prata | Den som tittar får inte rita utan berättar för en annan, som ritar. |
| Blunda | Titta först, blunda sedan och rita. |
| Tjock pensel | Pennan är bred som en tumme. |
| Osynligt bläck | Strecken försvinner medan man ritar. |
| Spegelvänt | Höger blir vänster. |
| Halt papper | Papperet glider hit och dit. |
| Ett enda streck | När fingret lyfts är teckningen klar. |
| Frimärke | Allt ska få plats på ett frimärke. |

Minst en av de tre att välja bland görs med kroppen och minst en sköts av mobilen. Samma lag får inte samma plump två gånger på en kväll. Med fler än två lag byts det för varje runda vem som ger till vem. Den som inte hinner välja får en lottad.

## Poäng

- Varje sak som laget såg rätt ger 1 poäng.
- **Rundans tavla** ger 1 poäng till. Medan kedjan visas ger de andra lagen och publiken hjärtan i mobilen, och tavlan är den teckning som fick hjärtan av störst andel av dem som kunde ge. Man kan inte ge till sitt eget lag. Är två lags teckningar lika omtyckta får båda poängen.
- Inga avdrag, och ingen ställning sjunker.
- Tre rundor. Flest poäng vinner. Lika många poäng är delad seger.

## Slutet

- Surfplattan visar placeringarna, en utmärkelse till varje lag och lagens mest omtyckta teckningar i guldram.
- Varje lags bästa kedja från varje runda hängs i galleriet på `/galleri`. De 30 senaste sparas.

## Konstkritikern

En katt med monokel säger en torr mening om varje teckning. Den talar om bilden och aldrig om den som har ritat, för det kan vara en sexåring. Med en plump gäller plumpens egna repliker. En replik kommer inte tillbaka förrän de andra har sagts.

## Bilderna

Sakerna står i `SAKER` i `public/kludd-bilder.js`: 16 figurer, 12 fordon, 10 huvudbonader, 10 saker och 8 platser. De sätts ihop på nytt varje gång, och en sak som har varit framme kommer inte tillbaka förrän de andra har varit det. Att lägga till en sak är att lägga till en rad där.

## När något blir fel

- Tar ingen i laget bilden på 30 sekunder går kedjan vidare utan den tecknaren. Har laget ingen mobil ansluten väntar spelet i 12 sekunder.
- Ett lag utan ansluten mobil håller inte kvar de andra när plumpar väljs och svar ges. När alla lag med mobil är klara går det 8 sekunder till, så att värden hinner svara åt laget.
- När någon svarar byts frågan i lagets alla mobiler. De nya svaren går att trycka på först efter en halv sekund, så att ett tryck på förra frågan inte hamnar på nästa.
- En tom teckning räknas inte, och nästa får se samma bild en gång till.
- Laddas en mobil om mitt i ritandet är teckningen kvar.
- Värden kan låna ut sin egen mobil till ett lag utan, bryta en omgång som drar ut på tiden och gå vidare från sin sida.
- Medan lagen ritar och svarar går det inte att byta lag, eftersom bilderna är hemliga.
- Spelet går att pausa. Då står klockorna stilla.

## Varför reglerna ser ut så här

Principerna (P1–P17) står i `FORSKNING-sallskapsspel.md` i drift-repot. Kludd ersätter Gubben, där varje lag ritade tre kroppsdelar efter hemliga ord och de andra gissade orden.

| | Gubben | Kludd |
|---|---|---|
| Att förstå | Tre hemliga ord per lag, poäng till både den som gissar och den som ritat | Titta, rita av, skicka vidare |
| Var skrattet kommer | När gubben visas, en gång per lag | I varje led av kedjan, och i svaret |
| Vad de andra gör under tiden | Ritar sin egen del | Smygtittar, ger en plump och delar ut hjärtan |
| Dåligt ritat | Gör gubben svårare att gissa | Är det roliga |

- **Felen är poängen (P1).** Den som ritar illa förstör inget. Det är där skrattet kommer.
- **Barn och vuxna ritar på samma villkor (P3).** Fem sekunder och ur minnet gör alla ungefär lika dåliga. Den som inte kan läsa svarar med bilder.
- **Ett elakt val i varje runda (P15).** Plumpen är ett litet rygghugg. Alla lag får en, och vem som ger till vem byts, så att ingen kan pekas ut.
- **Plumpen är också ett alibi (P10).** Den som har ritat med näsan behöver inte skämmas för hur det blev.
- **Alla har något att göra (P8).** Alla lag ritar samtidigt, den som väntar får smygtitta, och publiken delar ut hjärtan.
- **Mobilen går mellan händer (P12).** Den är ett papper som skickas runt. När det roliga visas tittar alla på samma skärm.
- **Ett lag som ligger under kan ha rundans tavla (P4).**
- **Inga avdrag (P7).**
- **Tavlorna finns kvar (P17).** Galleriet är kvällens minne.

Hur svårt det är att minnas och hur roligt det är att se går inte att räkna fram. Spelet är provat med påhittade teckningar i en riktig webbläsare, inte med människor.
