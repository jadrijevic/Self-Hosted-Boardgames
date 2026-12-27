# Rummet svarar – regler

Frågor om dem som är i rummet. Alla svarar med kroppen på samma gång, och lagen gissar i förväg hur det blir. Två till sex lag, 2–40 personer, 10–15 minuter.

## En fråga

1. **Kortet** visar hur rummet ska svara den här gången. Fem sekunder.
2. **Alla gissar**, var och en i sin mobil, 35 sekunder. Laget får talet i mitten av sina gissningar (se nedan). Gissningarna är hemliga för de andra lagen. När alla har låst går det vidare direkt. Den som har ställt in ett tal men inte låst får det talet. I Peka räcker ett tryck, och var och en kan ändra sig tills alla har svarat och fyra sekunder till.
3. **Rummet svarar** på samma gång, efter en nedräkning. Frågan står kvar hela tiden, också när alla blundar. Alla är med, också de som inte har något lag.
4. **Räknaren** sitter vid surfplattan och trycker en gång för varje hand. Det är den yngsta som kan räkna.
5. **Svaret** visas med poängen, och plattan ber någon berätta. Den som är vid plattan trycker fram nästa fråga när historien är slut.

## Lagets gissning

- Varje mobil i laget gissar för sig. Delar laget på en mobil är det den som gäller, precis som förut.
- De andra i laget syns med sina ansikten på figuren som de har dragit till, så att det går att prata ihop sig eller låta bli.
- Laget gissar **talet i mitten**. Gissar de 4, 7 och 12 blir det 7. Är de jämnt antal och de två i mitten olika blir det mitt emellan, avrundat uppåt.
- I Peka gäller det lag som flest i laget har tryckt på. Är det lika gäller det som valdes senast.
- Den som har låst kan ändra sig så länge någon i laget inte är klar.
- När ett lag är kvar, eller en eller två mobiler och minst hälften har låst, står det på surfplattan vem det är ("Bara Tyra kvar!" eller "Bara Lag Blå kvar!"). Samtidigt kortas klockan till femton sekunder, och den kortas aldrig utan att det står varför. Alla får ändå minst tjugo sekunder på sig.
- Den som gissade närmast av alla i rummet visas med sitt ansikte efter svaret. Det ger inga poäng. Den som har gjort det flest gånger får kvällens medalj: Känner rummet bäst.

## Fyra sätt att svara

| Sort | Frågan | Så svarar rummet | Lagen gissar |
|---|---|---|---|
| Händer upp | Hur många här har …? | Den det stämmer på räcker upp handen. | antalet händer |
| Alla provar | Hur många här kan …? | Alla provar i tolv sekunder. Den som klarade det räcker upp handen. | antalet händer |
| Peka | Vem av oss …? | Alla pekar på den de tänker på. | vilket lag den med flest fingrar hör till |
| Blunda | Hur många här har …? | Alla blundar och räcker upp handen om det stämmer. Bara räknaren tittar. | antalet händer |

- I Peka känner den som fick flest fingrar det själv, och går fram och trycker på sitt lag. Är det jämnt trycker man på Lika många, och är den utpekade inte med i något lag på Jag har inget lag. Då får ingen poäng.
- I Blunda får rummet bara veta hur många det var, aldrig vilka. Skärmarna är svarta medan handen är uppe. Sedan står det "Öppna ögonen!", mobilerna vibrerar och händerna reser sig en i taget på plattan. Talet och poängen kommer först när den sista är uppe.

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
- En fråga som inte passar byts på plattan innan någon har låst. Den nya är av samma sort.
- Räknade ni fel går det att räkna om innan nästa fråga.
- Slutet visar placeringarna, en utmärkelse till varje lag och det ni har fått veta om rummet, det mest oväntade först.

## Frågorna

Frågorna står i `questions.js`, 152 stycken. Att lägga till en fråga är att lägga till en rad där. En fråga som har varit framme kommer inte tillbaka förrän de andra av samma sort har varit det, inte heller nästa kväll.

En bra fråga har ett svar som ingen vet säkert, leder till en historia och går att svara på inför släkten. Inget om hälsa, pengar, kropp eller tro, och inget som bara kan peka ut en person på ett tråkigt sätt. De små är med, så inget får avslöja var julklapparna kommer ifrån.

I lobbyn väljer värden Blandat, Bara vuxna eller Bara barn. Med barn i rummet är högst en av tre frågor något som bara vuxna har hunnit med.

## När något blir fel

- Värden kan gissa åt ett lag utan mobil, räkna, peka ut och gå vidare från sin sida.
- En mobil som laddas om får tillbaka sin gissning.
- En mobil som somnar eller går ur laget väntas inte in. Har den redan gissat och sitter kvar i laget räknas gissningen.
- Har alla mobiler i ett lag somnat får laget åtta sekunder på sig när de andra är klara. Sedan går det vidare utan lagets gissning.
- Medan lagen gissar går det inte att byta lag, eftersom gissningarna är hemliga.
- Spelet går att pausa. Då står klockan stilla.

## Varför reglerna ser ut så här

Principerna (P1–P17) står i `FORSKNING-sallskapsspel.md` i drift-repot.

- **Fyra sätt att svara i stället för ett (P1, P9).** Med åtta handuppräckningar i rad är frågan rolig men kvällen lika. Nu växlar det mellan att erkänna, peka, prova och smyga.
- **Alla i rummet är med i varje fråga (P8).** Det går inte att vara åskådare till Rummet svarar.
- **Var och en gissar (P2, P3, P8).** Med en gissning per lag bestämde den som var snabbast eller hade mobilen. Nu är varje gissning med och drar talet åt sitt håll, och ingen kan ensam förstöra för laget. Talet i mitten går att förklara för ett barn, och en vild gissning flyttar det inte långt.
- **Närmast i rummet visas (P13).** Ett barn som gissade rätt när laget gissade fel får sitt ögonblick, utan att någon annan pekas ut.
- **Kort klocka för den sista (P8).** En mobil som blev liggande ska inte få hela rummet att vänta.
- **Händerna reser sig en i taget (P4).** När ingen har sett vilka som svarade ska svaret växa fram, så att alla hinner hoppas.
- **Den yngsta räknar (P3).** Uppgiften är på riktigt, och alla väntar på den.
- **Blunda (P10).** Det som är för pinsamt att räcka upp handen för går att svara på när ingen ser.
- **Laget pekas ut, inte personen (P15).** Skärmen säger aldrig ett namn. Det gör rummet själv.
- **Berätta efter varje svar (P1).** Siffran är inte det roliga, det är hur det gick till.
- **Dubbelt på slutet (P4).** Ett lag som ligger under kan fortfarande vinna.
- **Facit skapas på plats (P16).** Inget behöver förberedas, och inget kan läsas på.

## Räknat på reglerna

`tools/storm/rummet.js` spelar tusentals kvällar genom den riktiga spellogiken. Tabellen visar tusen kvällar per rad, före och efter att var och en fick gissa i sin egen mobil. Hur bra och hur snabbt folk gissar är antaganden, inte mätningar.

| Uppställning | Egen gissning räknas | Gissningen tar | Öppet inför sista frågan | Hela kvällen |
|---|---|---|---|---|
| 2 lag, en mobil i laget, 14 i rummet | 91 → 90 % | 20,8 → 19,6 s | 84 → 84 % | 9,2 → 9,1 min |
| 2 lag, tre mobiler i laget, 14 i rummet | 33 → 91 % | 13,6 → 25,5 s | 83 → 82 % | 8,4 → 9,8 min |
| 2 lag, sex mobiler i laget, 14 i rummet | 17 → 91 % | 11,8 → 30,3 s | 85 → 80 % | 8,2 → 10,3 min |
| 4 lag, två mobiler i laget, 16 i rummet | 50 → 91 % | 17,3 → 27,7 s | 96 → 95 % | 8,8 → 10,0 min |
| 6 lag, två mobiler i laget, 24 i rummet | 50 → 91 % | 18,5 → 30,5 s | 98 → 98 % | 9,0 → 10,4 min |

Priset är att en fråga tar tio till tjugo sekunder längre när många gissar. Det som återstår upp till hundra procent är mobiler som har blivit liggande.
