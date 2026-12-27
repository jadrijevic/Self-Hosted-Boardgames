# Grottan – regler

Alla i sällskapet kryper ner i samma grotta, var och en för sig, och bär hem ädelstenar till sitt lag. Efter varje fynd väljer var och en i hemlighet: djupare, eller hem med det man bär. Samma fara två gånger, och då rasar allt för dem som är kvar. Den som har gått hem vet något om vad som väntar längre ner, och får ljuga om det. Två till sex lag, omkring 10 minuter.

Förebilden är brädspelet Diamant, och guldstatyn kommer från dess föregångare Incan Gold. Spöket, det de hemgångna ser och grottkryparna är spelets egna.

## Vilka som kryper ner

- Var och en som har skrivit sitt namn på en mobil är en egen grottkrypare. Sitter två vid samma mobil väljer de var för sig på den.
- En mobil som ingen har satt sitt namn på är också en grottkrypare, och heter som sin figur: Grisen, Roboten. Figuren är någon som ingen i sällskapet har.
- Alla lag går ner lika många, och minst tre. Fattas det någon följer en hund med, och den styrs av någon i laget. Hundarna byter förare i varje grotta.
- Ett lag utan mobil styrs av värden.

## En grotta

1. **Ner i repet.** Grottans namn och det som är nytt i den.
2. **Två fynd utan val.** Det första är alltid en skatt och det andra alltid en fara, så att alla har något att bära och något att vara rädda för när de väljer första gången.
3. **Välj.** Djupare, eller hem? Var och en väljer på sin mobil, i hemlighet för de andra lagen. I det egna laget syns valen med namn. När alla har valt visas valen strax. Den som inte hinner välja går djupare.
4. **Vem går hem?** De som går hem tar med sig sin del av det laget bär. Det är säkert och kan aldrig försvinna.
5. **Nästa fynd** för dem som är kvar, och sedan ett nytt val. Så går det tills alla är hemma eller det rasar.
6. **Vid tälten.** Alla ser vad lagen har hemma, och vad var och en såg på vägen upp. De visas en i taget, i samma takt på surfplattan och mobilerna. Då syns det vem som ljög.

### Fynden

- **En skatt** delas mellan dem som är kvar. Varje lag får efter hur stor del av laget som är kvar där nere, så ett litet lag får lika mycket som ett stort. Skatterna blir större ju djupare de ligger: omkring 20 för det första fyndet och 128 för det tionde. Är fler än sex personer med växer de lika mycket, så att var och en har något att bära.
- **En fara** vaknar: troll, orm, spindel, eld eller vatten. Första gången händer ingenting. Kommer samma fara en gång till rasar allt. De som är kvar tappar det de bär, och grottan är slut. En fara som har rasat finns det en mindre av i nästa grotta.
- **Guldstatyn** finns från andra grottan. Den ligger kvar där den hittades och går till den som går hem ensam. Går flera hem samtidigt fastnar de i tunneln, och statyn blir kvar.

### Den som är hemma

- **Vet något.** På vägen upp lyser lampan på ett av de tre fynden efter nästa: en skatt med sitt värde, en fara eller statyn. Det står bara på den mobilen. Man får berätta, tiga eller ljuga, för sitt eget lag och för de andra.
- **Skräms.** En gång i varje grotta: ett spöke, fladdermöss eller stenar. De som väljer får tre sekunder mindre på sig, men aldrig mindre än fem. Publiken får också skrämmas en gång i varje grotta.

## De fyra grottorna

| Grotta | Nytt | Tid att välja |
|---|---|---|
| Droppstensgrottan | Bara skatter och faror | 18 sekunder, och 8 till vid kvällens första val |
| Svampgrottan | Guldstatyn, värd 35 | 15 sekunder |
| Isgrottan | Guldstatyn är värd 50 | 12 sekunder |
| Drakens håla | Allt är värt dubbelt, och statyn 120 | 12 sekunder |

## Poäng

- Det som har burits hem räknas. Inga avdrag, och ingen ställning sjunker.
- Mest hemma efter fyra grottor vinner. Vid lika avgör lagets största kap på en gång. Är det också lika delar lagen segern.
- Var och en får en utmärkelse, och alla är goda: Statytjuven, Näsa för fara, Största kapet, Ensam i mörkret, Bästa spöket. Är många med visas de som ryms på surfplattan, och var och en ser sin egen i mobilen.

## När något blir fel

- Den vars mobil sover gör som de flesta i sitt lag, och går hem när ingen annan i laget är kvar. Spelet väntar inte på den.
- Värden kan visa valen i förtid, och välja åt ett lag utan mobil och åt den vars mobil sover. De andras val ser inte värden heller.
- Den som är nere i grottan kan inte byta lag. Den som har gått hem kan det.
- Den som kommer sent är med från nästa grotta.

## Surfplattan och mobilen

- Surfplattan är grottan. Fyndet ligger i ljuset i mitten, de vakna farorna lyser längs väggen, och grottkryparna sitter i mörkret nedanför med tända lampor. Den som går hem släcker sin. Under dem står tälten med det som är hemma. Knappen på surfplattan går ner i grottan och startar nästa.
- Mobilen visar samma sak, och dessutom ens egna knappar, vad man bär och risken i ord: 1 på 6 att det rasar. Det går att spela utan surfplatta.

## Rösten, ljudet och lamporna

- Berättaren säger det nya när det händer. Reglerna är fyra bilder innan man går ner.
- Varje fara har sitt läte och varje grotta sina droppar.
- Rummets lampor är grottkryparnas lampor. Varje grotta har sin färg: orange, grönt, isblått och rött. Det blir mörkare för var och en som går hem. En fara blinkar till i sin färg, en skrämsel får lamporna att fladdra, och när det rasar slocknar allt. Guldstatyn lyser i guld. En lampa som bara går att dimma följer med i ljus och mörker.

## Simulering

`node tools/storm/grottan.js` spelar kvällar genom spellogiken med personer som väljer var för sig. Hur de väljer, och att de tänker i 2–9 sekunder, är antaganden och inte mätningar. Med 1 000 kvällar per uppställning och ett eget mod för varje person:

| Lag och personer | Minuter | Fynd per grotta | Ras per kväll | Egna val | Hemma, minuter | Statyn tagen | Ledaren före sista grottan vinner | Lika |
|---|---|---|---|---|---|---|---|---|
| 2 och 2 | 7,7 | 7,2 | 2,8 | 19 | 1,2 | 2,0 | 73 % | 1 % |
| 4 och 4 | 7,6 | 7,0 | 2,6 | 18 | 1,3 | 1,8 | 72 % | 1 % |
| 6 och 6 | 7,4 | 6,5 | 2,0 | 16 | 1,4 | 1,5 | 73 % | 0 % |
| 8 och 8 | 7,1 | 6,0 | 1,6 | 15 | 1,4 | 1,2 | 75 % | 0 % |
| 3 lag med 4 | 7,5 | 6,6 | 2,1 | 16 | 1,4 | 1,6 | 66 % | 0 % |
| 4 lag med 4 | 7,3 | 6,3 | 1,9 | 15 | 1,5 | 1,3 | 64 % | 0 % |
| 6 lag med 2 | 7,1 | 6,0 | 1,9 | 14 | 1,5 | 1,2 | 61 % | 2 % |

Lönar det sig att våga? Ett lag där alla har samma mod mot ett lag med blandat mod, sex i varje. Hälften är jämnt.

| Lagets mod | Vinner |
|---|---|
| Försiktiga | 6 % |
| Räknar bara på nästa fynd | 22 % |
| Modiga | 65 % |
| Mycket modiga | 73 % |
| Dumdristiga | 64 % |
| Går aldrig hem | 15 % |

Mod lönar sig, men den som aldrig går hem förlorar.

### Före och efter

Med de gamla reglerna var varje lag en enda grottkrypare, och leken var lika farlig från första kortet. Två lag med sex personer i varje:

| | Före | Efter |
|---|---|---|
| Egna val under kvällen | 20 för laget, alltså 3 till 4 för var och en | 16 för var och en |
| Fynd per grotta | 5,4 | 6,5 |
| Ras per kväll | 1,9 | 2,0 |
| Statyn tagen per kväll | 0,4 | 1,5 |
| Delad seger | 33 % | 0 % |
| Ledaren före sista grottan vinner | 74 % | 73 % |
| Minuter | 7,0 | 7,4 |

## Inte provat

- Med människor. Om man ljuger för varandra när man får, om 12 sekunder räcker i den sista grottan, och om sexåringen förstår vad som är hemligt.
- Husets röst och lamporna mot riktig högtalare och riktiga lampor.
- Hur ljuden låter i rummet.

## Principer

Numren hör till forskningsunderlaget.

- P1 och P8: var och en har sitt eget val i varje steg, och den som är hemma har något att göra och något att veta.
- P2: det man bär är lagets, och lagkamraterna ser varandras val.
- P3 och P14: slumpen är lika för alla, och en sexåring kan vara den som smiter med statyn.
- P4: sista grottan är värd dubbelt.
- P6: risken syns. Farorna som är vakna lyser, och mobilen säger hur stor risken är.
- P7: det som är hemma kan inte försvinna.
- P11: två knappar, och varje grotta har en ny sak.
- P13: ett ansikte för var och en, i laget och på surfplattan.
- P15: man får ljuga och skrämmas, men bara en gång i varje grotta, och ingen kan ta något från någon.
