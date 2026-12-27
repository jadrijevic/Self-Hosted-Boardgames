# Rummet svarar – regler

Frågor om dem som är i rummet. Alla svarar med kroppen på samma gång, och lagen gissar i förväg hur det blir. Två till sex lag, 2–40 personer, 10–15 minuter.

## En fråga

1. **Kortet** visar hur rummet ska svara den här gången. Fem sekunder.
2. **Lagen gissar** i mobilen, 35 sekunder. Gissningarna är hemliga. När alla lag har låst går det vidare direkt. Den som har ställt in ett tal men inte låst får det talet. I Peka räcker ett tryck, och laget kan ändra sig tills alla har svarat och fyra sekunder till.
3. **Rummet svarar** på samma gång, efter en nedräkning. Frågan står kvar hela tiden, också när alla blundar. Alla är med, också de som inte har något lag.
4. **Räknaren** sitter vid surfplattan och trycker en gång för varje hand. Det är den yngsta som kan räkna.
5. **Svaret** visas med poängen, och plattan ber någon berätta. Den som är vid plattan trycker fram nästa fråga när historien är slut.

## Fyra sätt att svara

| Sort | Frågan | Så svarar rummet | Lagen gissar |
|---|---|---|---|
| Händer upp | Hur många här har …? | Den det stämmer på räcker upp handen. | antalet händer |
| Alla provar | Hur många här kan …? | Alla provar i tolv sekunder. Den som klarade det räcker upp handen. | antalet händer |
| Peka | Vem av oss …? | Alla pekar på den de tänker på. | vilket lag den med flest fingrar hör till |
| Blunda | Hur många här har …? | Alla blundar och räcker upp handen om det stämmer. Bara räknaren tittar. | antalet händer |

- I Peka känner den som fick flest fingrar det själv, och går fram och trycker på sitt lag. Är det jämnt trycker man på Lika många, och är den utpekade inte med i något lag på Jag har inget lag. Då får ingen poäng.
- I Blunda får rummet bara veta hur många det var, aldrig vilka. Skärmarna är svarta medan handen är uppe.

## Poäng

- Närmast får 2 poäng. Är flera lag lika nära får alla det.
- Prick ger 3 poäng i stället.
- Rätt lag i Peka ger 2 poäng.
- Sista frågan ger dubbelt.
- Inga avdrag, och ingen ställning sjunker.
- Flest poäng vinner. Lika många poäng är delad seger.

## Kvällen

- Sju frågor: Händer upp, Peka, Alla provar, Blunda, Peka, Händer upp och sist Blunda.
- Sista frågan är alltid densamma: hur många här vill spela en gång till? Svaret sparas i loggen. Det är måttet på om det var roligt.
- Före första frågan ställer ni in hur många som är i rummet. Kommer någon senare växer antalet när händerna räknas.
- En fråga som inte passar byts på plattan innan något lag har låst. Den nya är av samma sort.
- Räknade ni fel går det att räkna om innan nästa fråga.
- Slutet visar placeringarna, en utmärkelse till varje lag och det ni har fått veta om rummet, det mest oväntade först.

## Frågorna

Frågorna står i `questions.js`, 152 stycken. Att lägga till en fråga är att lägga till en rad där. En fråga som har varit framme kommer inte tillbaka förrän de andra av samma sort har varit det, inte heller nästa kväll.

En bra fråga har ett svar som ingen vet säkert, leder till en historia och går att svara på inför släkten. Inget om hälsa, pengar, kropp eller tro, och inget som bara kan peka ut en person på ett tråkigt sätt. De små är med, så inget får avslöja var julklapparna kommer ifrån.

I lobbyn väljer värden Blandat, Bara vuxna eller Bara barn. Med barn i rummet är högst en av tre frågor något som bara vuxna har hunnit med.

## När något blir fel

- Värden kan gissa åt ett lag utan mobil, räkna, peka ut och gå vidare från sin sida.
- En mobil som laddas om eller byts ut får tillbaka sin gissning.
- Har ett lags mobiler somnat får laget åtta sekunder på sig när de andra är klara. Sedan går det vidare utan lagets gissning.
- Medan lagen gissar går det inte att byta lag, eftersom gissningarna är hemliga.
- Spelet går att pausa. Då står klockan stilla.

## Varför reglerna ser ut så här

Principerna (P1–P17) står i `FORSKNING-sallskapsspel.md` i drift-repot.

- **Fyra sätt att svara i stället för ett (P1, P9).** Med åtta handuppräckningar i rad är frågan rolig men kvällen lika. Nu växlar det mellan att erkänna, peka, prova och smyga.
- **Alla i rummet är med i varje fråga (P8).** Det går inte att vara åskådare till Rummet svarar.
- **Den yngsta räknar (P3).** Uppgiften är på riktigt, och alla väntar på den.
- **Blunda (P10).** Det som är för pinsamt att räcka upp handen för går att svara på när ingen ser.
- **Laget pekas ut, inte personen (P15).** Skärmen säger aldrig ett namn. Det gör rummet själv.
- **Berätta efter varje svar (P1).** Siffran är inte det roliga, det är hur det gick till.
- **Dubbelt på slutet (P4).** Ett lag som ligger under kan fortfarande vinna.
- **Facit skapas på plats (P16).** Inget behöver förberedas, och inget kan läsas på.

`tools/storm/rummet.js` räknar på poängen genom tusentals kvällar. Lagens gissningar i den är antaganden, inte mätningar.
