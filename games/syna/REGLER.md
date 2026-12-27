# Syna – regler

Syna är en auktion på vad lagen klarar. Ett nummer ropas ut, lagen höjer varandra tills någon synar, och den som gapade störst får visa det inför alla. Det här är reglerna som koden ska följa. Spelet är provat i webbläsare och i masstester, men inte med ett sällskap.

## Förutsättningar

- 2–6 lag och minst en mobil per lag. Fler mobiler i laget röstar tillsammans, och alla får kasta efter numret. Två lag räcker för att allt i spelet ska finnas med.
- En surfplatta på bordet visar scenen och går att trycka på. Mobilerna visar samma sak och räcker om surfplattan saknas.
- 10–15 minuter. Inga regler läses före start. Klubban säger vad som gäller i varje steg, och ett nummer förklaras med en mening.
- Ingen kontrollant behövs. Laget som synade räknar.
- Tre nummer behöver något ur huset: en strumpa, en kudde eller en bit papper. Alla andra klarar sig utan.

## Ett nummer

1. **Välja.** Tre kort ligger på scenen: ett med kroppen, ett med rösten och ett med huvudet. Lagen turas om att välja, och det sista numret väljer laget som ligger under.
   - På kortet står numrets namn och vad man gör, med några få ord. Ingen behöver känna till numren för att välja.
   - Har laget flera mobiler röstar det. Rösterna syns på korten med ansikten, på alla skärmar. När mer än hälften av laget vill samma sak är kortet valt. En person är en röst: delar flera på en mobil räknas den som så många.
   - Har laget en ansluten mobil väljer det bara i den. Då kan ingen annan runt bordet välja åt laget. Har det ingen väljer det med ett tryck på kortet på surfplattan.
   - Tiden är 15 sekunder. Sedan gäller det kort som har flest röster, vid lika den senaste rösten. Har ingen röstat väljer slumpen.
2. **Ropa ut.** Ridån går upp och numret läses.
3. **Auktionen.** Alla lag bjuder öppet, när de vill, på hur mycket de klarar. Mobilen har två knappar: ett steg upp, eller ett hopp förbi. Efter varje bud räknar klubban första, andra, tredje på 8 sekunder.
   - Vågar ingen börja inom 16 sekunder får ett lag det lägsta budet av klubban.
   - Ett lag kan inte höja sig självt.
4. **Syna.** Tror ett annat lag inte på budet trycker det på Syna. Då är auktionen slut direkt. Synar ingen går budet till den som bjöd sist.
5. **Rösta.** Med tre lag eller fler säger de som varken bjöd eller synade om det går vägen, ja eller nej, på 9 sekunder. Svaren är hemliga till domen.
6. **Visa.** Laget väljer själv vem eller vilka som går upp på scenen, och startar i sin mobil eller på surfplattan. Laget som synade räknar: en av mobilerna i laget tar jobbet, och en annan kan ta över. Synade ingen räknar nästa lag i ordningen. Har ingen gått upp på 35 sekunder börjar publiken klappa i takt. Det kostar ingenting.
7. **Dom.** Klarade de det eller inte. Det syns och hörs direkt. Är rummet oense med mobilen ändras domen med ett tryck på surfplattan, tills nästa nummer börjar.
8. **Kasta.** Medan domen står kvar kastar alla rosor och tomater på scenen från sina mobiler, publiken också. Var och en har sex saker. Den som inte har någon mobil trycker på surfplattan i stället. Några rosor kommer av sig själva när det gick vägen. Tomater kommer bara från någon i rummet, aldrig från spelet. Det ger inga poäng. Nästa nummer börjar efter 12 sekunder, men ridån väntar i högst 8 sekunder till på den som fortfarande kastar.

En kväll är fem nummer med två lag, sex med tre eller fyra, sju med fem och åtta med sex.

## Poäng

| Vad som händer | Poäng |
|---|---|
| Laget på scenen klarar sitt bud | 3 till laget |
| Laget på scenen missar och någon synade | 3 till laget som synade |
| Laget på scenen missar och ingen synade | ingen får något |
| Ett lag i salongen svarade rätt | 1 till laget |

- Sista numret ger tre gånger så mycket med två lag, och dubbelt med fler. Skärmarna säger hur många poäng som står på spel.
- Ingen förlorar poäng, vad som än händer.
- Slutet visar alla lag, vinnaren först. Varje lag får en utmärkelse för något det var bäst på.

## De yngsta

- Det andra och det fjärde numret är de yngstas, och det sjätte när det är fler än sex nummer. Då går lagets yngsta upp på scenen, oavsett ålder. Bara nummer som går att göra utan att läsa delas ut.
- Sista numret är aldrig de yngstas, eftersom det ger mest.
- I de yngstas nummer kastas bara rosor, också när det inte går vägen.
- Värden kan välja Bara vuxna eller Bara barn i lobbyn. Med Bara vuxna finns inga nummer för de yngsta. Med Bara barn är alla kort sådana som barn klarar.

## Hur ett nummer mäts

| Sort | Så går det till | Budet är |
|---|---|---|
| Räkna | Den i laget som räknar trycker +1 för varje som räknas. Budet är klarat när antalet är nått. | antal inom tiden |
| Hålla ut | Klockan räknar ner. Laget som dömer håller in knappen om det brister, så att ingen fälls av misstag. Går tiden ut är budet klarat. | sekunder |
| Orden | Ordet syns bara i mobilen hos den på scenen. Den trycker Rätt eller hoppar över, högst tre gånger. | antal ord inom tiden |
| Kims lek | Tolv saker visas i 8 sekunder och försvinner. Laget som dömer bockar av dem som sägs. | antal saker inom tiden |

- Ett tryck som är på väg när tiden tar slut hinner fram i 0,7 sekunder.
- Numren står i `tasks.js`: 31 stycken, med lägsta bud, hur mycket ett steg är och högsta bud. Att lägga till ett nummer är att lägga till en rad där.
- Nummer, ord och ämnen som har varit framme kommer inte tillbaka förrän de andra har varit det. Det gäller också nästa kväll.

## Rekordboken

- Ett klarat bud som är högre än det gamla rekordet skrivs in med lagets namn och datum. Numrets rekord visas när det ropas ut.
- De yngstas nummer har egna rekord.

## När något blir fel

- Värden kan gå vidare i varje steg, bjuda, syna, räkna och döma åt ett lag utan mobil, och byta nummer före första budet.
- En mobil som laddas om, somnar eller byts ut får tillbaka sin plats. Lagen får byta mobil och plats när som helst, för inga bud är hemliga.
- Orden i mobilen följer mobilen som startade numret. Startades det på värdens sida ser alla lagets mobiler ordet.
- Spelet går att pausa. Då står alla klockor stilla.

## Varför reglerna ser ut så här

Principerna (P1–P17) står i `FORSKNING-sallskapsspel.md` i drift-repot.

- **Öppna bud i stället för hemliga (P1, P11).** Den gamla regeln var två hemliga bud, sedan syn, sedan dubbla försök, och åtta steg per rond. Nu är det roliga ögonblicket själva budgivningen: man hör varandra skryta. Ett val i taget på mobilen.
- **Bara ett lag på scenen, alla andra har något att göra (P8, P9).** Laget som synade räknar, och de andra har sagt vad de tror.
- **Fungerar med två lag (P8).** I den gamla versionen fanns ingen som kunde syna när bara två lag spelade, och det var så familjen spelade.
- **Lagen turas om att välja kort (P8), och laget som ligger under väljer det sista (P5).** Förut valde alltid laget med minst poäng. Då fick ett lag som ledde från början kanske aldrig välja.
- **Laget röstar med ansikten (P13).** Då syns det vem som vill vad, och ingen behöver vara den som håller i mobilen.
- **Alla kastar efter numret (P1, P8).** Den som inte stod på scenen har något att göra när det roligaste har hänt, och den som gapade får veta vad salongen tyckte. Det är en gliring utan poäng (P15), och den är rolig för att den kommer från någon man känner. Därför kastar spelet självt bara rosor.
- **Korten säger vad man gör (P11).** Namn som Kronan och Kims lek säger inget till den som inte har spelat förut, och då är valet en gissning.
- **Tre poäng står på spel i varje nummer (P1).** De går till laget på scenen eller till laget som synade. Det är den enda siffran att komma ihåg.
- **Sista numret ger mer (P4).** Det går att vinna från sista plats, men inte utan att våga. Med två lag blir det fem nummer och nio poäng i det sista: då är det nästan alltid öppet inför sista numret, och kvällen slutar aldrig lika när alla bud synas.
- **Inga avdrag (P7).** En miss kostar bara möjligheten.
- **Laget väljer själv vem som går upp (P10),** och regeln om de yngsta ger barnen egna nummer inför publik som är på deras sida (P3).
- **Lagen sätter själva svårigheten (P16).** Ett nummer som är för lätt bjuds upp, och ett som är för svårt synas.

## Vad simuleringen visar

`tools/storm/balance.js` spelar 1 500 kvällar per uppställning med lag som är olika bra på kropp, röst och huvud och som väljer det kort där de har störst övertag. Siffrorna bygger på antaganden om hur lag bjuder och presterar. De är inte mätningar.

| | Laget med minst poäng väljer (förut) | Lagen turas om |
|---|---|---|
| Kvällar då något lag aldrig fick välja, två lag | 10 % | 0 % |
| Samma sak med fyra lag | 74 % | 0 % |
| Kvällar som är öppna inför sista numret, två lag | 94 % | 89 % |
| Samma sak med fyra lag | 92 % | 93 % |
| Laget som ledde inför sista numret vann, två lag | 51 % | 52 % |
| Minuter, två lag (median) | 8,4 | 8,4 |

Väljaren tar i snitt 63 % av poängen i numret med två lag. Valet är alltså värt något, och därför ska alla få det. Priset är att ett lag oftare hinner dra ifrån före sista numret när bara två lag spelar.
