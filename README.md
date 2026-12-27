# Self-Hosted-Boardgames

Egna sällskapsspel som körs på en server hemma och spelas i mobilens webbläsare, med en surfplatta på bordet. Man skannar en QR-kod och är med, utan app och utan konto.

## Läget just nu

Spelen är installerade på Unraid och spelas av familjen. Låtlinjen är spelad flera gånger. Slutstation spelades tre gånger med sina gamla regler. Slutstation, Syna, Grottan, Rummet svarar och Kludd är omgjorda från grunden och är inte provspelade med människor i den formen. Låtlinjens regler är desamma som när den spelades, men att varje mobil röstar, att de som väntar gissar i smyg, att de får hetsa och att barnlåtarna har en bildfråga är nytt och inte heller provspelat.

Det här fungerar:

- Startsida som länkar till allt och visar hur kvällen startas (`/start`). Det är den enda adressen att minnas.
- Lobbyn är en biofoajé: varje spel har en affisch, och surfplattan visar koden, lagen och vilka som är med. Där väljer man affisch och antal lag och startar, med fingret. Värdsidan kan göra samma sak.
- Sällskapet: mobilen frågar vem man är så fort laget är valt. De som sitter vid den skriver in sina namn och tar en bild av sig, eller får en egen figur. Ansiktena följer med in i spelen. De ligger kvar till nästa kväll, så att ett tryck på det egna ansiktet räcker då, och går att ta bort på värdsidan.
- Omröstning om spelet: i lobbyn röstar varje mobil på en affisch, och surfplattan visar en prick per röst i lagets färg. Pekar rösterna på ett annat spel än det valda står det Räkna rösterna där Starta annars står. Flest röster vinner; vid lika lottar servern. Den som hellre väljer en affisch för hand gör det, och då gäller den tills någon röstar igen. Vem som röstade på vad syns inte.
- Efter varje spel frågar mobilerna om man vill spela det igen: ja, kanske eller nej. Svaren syns på surfplattan, som har två knappar: En gång till och Välj spel. De sparas per spel, och `/logg` visar vilka spel som går hem.
- Syna: en auktion på vad lagen klarar. Ett nummer ropas ut, lagen höjer varandra tills någon synar, och den som gapade störst får visa det på scenen. 31 nummer med kroppen, rösten och huvudet, varav flera för de yngsta. Lagen turas om att välja nummer, och efter domen kastar alla rosor och tomater på scenen. Två lag räcker. Reglerna står i `games/syna/REGLER.md`.
- Grottan: alla i sällskapet kryper ner i samma grotta, var och en för sig, och bär hem ädelstenar till sitt lag. Efter varje fynd väljer man i hemlighet: djupare, eller hem med det man bär. Samma fara två gånger, och då rasar allt för dem som är kvar. Den som är hemma har sett något av det som väntar, och får ropa ner det till dem som är kvar, sant eller lögn. I lägret efteråt stämplas var och en med SANT eller LJÖG, och alla får se vem som gick på det. Fyra grottor med var sin färg, och en guldstaty som bara den får som går hem ensam. Reglerna står i `games/grottan/REGLER.md`.
- Rummet svarar: en serietidning om dem som är i rummet. Var och en gissar i sin mobil hur många det är och laget får talet i mitten, sedan svarar alla på samma gång: händer upp, peka, prova eller blunda. Den yngsta räknar händerna på surfplattan. Reglerna står i `games/rummet/REGLER.md`.
- Kludd: viskleken med bilder. Varje lag får en tokig bild. Den första tittar i fem sekunder och ritar av den ur minnet, nästa ritar av teckningen, och till sist svarar var och en i laget på en fråga om vad bilden föreställer. Den som inte ritar smygtittar på motståndarnas teckningar i sin mobil. Motståndarna ger en plump på vägen: rita med näsan, fel hand eller osynligt bläck. En konstkritiker kommenterar, och tavlorna hänger i galleriet på `/galleri`. Reglerna står i `games/kludd/REGLER.md`.
- Slutstation: någon har glömt sin resväska på nattåget. Lagen packar upp den, sak för sak, och listar ut vart den ska, för 10, 8, 6, 4 eller 2 poäng. Den som tror att den vet drar i nödbromsen, och den som inte vet kan bluffa: de andra tittar laget i ögonen och stämplar biljetten Giltig eller Tjuvåkare. Laget som har bromsat kan tuta med ångvisslan, så att de andra får bråttom. Varje mobil i laget röstar, och namnen syns vid förslagen. Mellan resorna är det tull, där alla gömmer något i en väska och letar i de andras, eller karta och musik. Barnens resa har bildbiljetter och allas resa ledtrådar att resonera om. Ställningen är ett tågrace på perrongen. Kvällens program (Julafton 2026) har fyra bestämda resor med egna ledtrådar, och ett foto per resa som klarnar station för station. Övriga resor får foton ur Wikipedia via Kiwix när tåget är framme. Reglerna står i `games/slutstation/REGLER.md`.
- Låtlinjen: en låt spelas i husets högtalare och lagen lägger den på rätt plats i en tidslinje, som i Hitster. Två sätt att spela: ett lag i taget medan de andra kan lägga en pollett på en annan plats och sno låten (så blir det med två och tre lag), eller alla lag samtidigt i var sin linje (från fyra lag). Varje mobil i laget har en röst, och ansiktena visar vem som tror vad. Ett lag i taget: de som väntar gissar i smyg, och varje lag får hetsa laget i tur en gång per tur. När en barnlåt spelas svarar den yngsta i varje lag på vilken av fyra bilder som hör till den. Den som har hört rätt flest gånger blir kvällens öra. Rätt artist bland fyra ger en pollett, och tre polletter köper en låt. 560 låtar från 1950-talet till 2025. Blandat, bara vuxna eller bara barn, och först till 6, 8 eller 10. Tempot är lugnt, snabbt eller hets, där laget i tur får kortare tid för varje låt i rad. En låt som har spelats kommer inte tillbaka förrän de andra har spelats. Utan högtalare står låten som text och lagen gissar året. Med familjens foton i stället för låtar gissar lagen året fotot togs och var. Reglerna står i `games/latlinjen/REGLER.md`.
- Storbild med QR-kod och lagens status (`/scen`), för en eller flera surfplattor, tv eller projektor. Med ett gästnät inställt visar den två koder: först wifi, sedan spelet.
- Mobilvy där man väljer lag eller publik (`/`). I lobbyn väljer varje lag sitt eget namn. Två lag är det vanliga.
- Värdvy bakom pinkod: antal lag (2–6), rätta ett namn, ta bort mobiler och personer, nollställ (`/admin`). Ett lag färre tar i första hand bort ett lag utan folk, och frågar om det sitter folk i alla.
- En mobil som tappar kontakten eller laddas om får tillbaka sin plats.
- Läget sparas på disk och överlever en omstart.
- Servern för en händelselogg: en rad per steg med tid, bud, syn och resultat. `/logg` visar den som text, med tid per steg för varje kväll.
- Rekordboken: högsta klarade bud per nummer i Syna sparas mellan kvällarna.
- Husets röst läser upp det som händer, i webbläsaren där den har talsyntes och annars i husets högtalare.
- Mobilen visar allt som storbilden visar. Spelen går att spela utan storbild, och då läser värden upp från sin sida.
- Installation på Unraid med en rad, och uppdatering varje timme som aldrig startar om mitt i ett spel.

## Så hänger det ihop

Servern äger hela spelläget. Mobilerna skickar avsikter över en WebSocket ("vi väljer lag Röd") och får tillbaka hela läget, filtrerat efter sin roll. Eftersom hela läget skickas varje gång, och inte bara ändringar, är en mobil som varit borta ikapp så fort den ansluter igen.

| Mapp | Innehåll |
|---|---|
| `server/` | Webbserver, WebSocket-synk och spelläget för kvällen (`room.js`). Delas av alla spel. |
| `games/<spel>/` | Det som bara gäller ett spel: reglerna, spelmotorn och innehållet. `games/kit.js` är det spelen delar. |
| `public/` | Sidorna för mobil, storbild och värd. Ren HTML och JavaScript, inget byggsteg. |
| `deploy/` | Det som behövs på Unraid: compose-filen, installations- och uppdateringsskriptet och kontrollen. Följer med avbilden. |
| `test/` | Tester som körs med `npm test`. `test/stubs/` är en låtsas-docker för skripten. |
| `tools/` | Layoutkontroll i webbläsare. Används inte när spelet körs. |

Nya spel får en egen mapp under `games/` och återanvänder servern och lobbyn. Ett spel läggs till i `server/games.js` och exporterar `meta` (ikon, namn, en rad, beskrivning, antal lag), `start`, `apply`, `view` och `tick`. Sidorna hämtar spelets vyer från `public/<id>.js`, som exporterar `stage`, `player`, `admin` och `action`, och kan exportera `lobby` (inställningar i lobbyn), `speech` (husets röst), `locked` (när mobilen inte får byta plats), `onStage` (storbildens ljud), `stageKey` (storbildens egna knappar) och `adminAfter` (värdsidans egna fält). Spelet kan exportera `effect` (musik, röst och lampor via Home Assistant), `picture` (fotot ur Kiwix som får visas), `fotoNow` (värdens foto och hur skarp version som får visas) och `told` (spelet har redan fått svar på om man vill spela igen). `meta.facts` är orden bredvid affischen, som ritas i `public/affischer.js`. Vilka som sitter i ett lag ger `seatedIn` i `games/kit.js`, och ansiktena ritas med `public/ansikten.js`. Att avsluta ett spel sköts av servern för alla spel.

## Köra lokalt

```
npm install
npm start
```

Öppna sedan `http://localhost:8080/start`. Sidan länkar till storbilden (`/scen`), värdsidan (`/admin`) och mobilvyn (`/`). Värdens pinkod skrivs ut när servern startar.

## Komma igång en spelkväll

Startsidan `/start` är den enda adressen att minnas. På Unraid öppnas den också med länken WebUI på containern `boardgames` i Docker-fliken. Den länken är inte provad på Unraid.

1. Öppna `/scen` på surfplattan och tryck på skärmen. Då blir den helskärm, hålls tänd och får spela ljud. Fler plattor går bra: den första låter, de andra är tysta.
2. Öppna värdpanelen från surfplattans meny (tryck på strecket längst upp), eller skanna startsidans kod och styr från en mobil. Med en dator öppnas värdsidan i ett eget fönster.
3. Skanna koden på storbilden och välj lag. Mobilen frågar vem du är: tryck på ditt ansikte om du varit med förut, annars skriv ditt namn och ta gärna en bild. Är ni flera om mobilen lägger ni till resten. Den som inte vill spela väljer att titta på.
4. Välj affisch på surfplattan, eller rösta i mobilerna och räkna rösterna. Tryck på Starta.

Efter kvällen, eller efter ett provspel, finns händelseloggen på `/logg`, med en länk från startsidan. Den visar hur lång tid varje steg tog, vad lagen budade och vad de klarade. Texten går att markera och klistra in där den ska läsas.

Pinkoden skrivs in en gång per webbläsare och ligger sedan kvar där. Den står i projektets `.env` på servern, och startsidan visar kommandot som läser ut den. Storbilden länkar aldrig bort, för en surfplatta i helskärm har ingen knapp tillbaka. Värdsidan öppnas i plattans egen meny.

## Storbilden

Storbilden är en vanlig webbsida. Den visas på en surfplatta på bordet, på flera, eller från en dator kopplad till en tv eller projektor.

- Menyn öppnas med strecket längst upp på surfplattan: pausa spelet, ljud på den här plattan, helskärm och värdpanelen. Värdpanelen kräver värdens pinkod en gång per surfplatta.
- Skärmen hålls tänd efter första trycket. Över https används webbläsarens eget skärmlås. Över http, som hemma, spelas en tyst film på 8 sekunder i bakgrunden, eftersom webbläsarna inte släcker medan en film med ljudspår spelas. Mobilerna gör likadant. Det är provat i Chromium men inte på en riktig iPhone eller iPad. Släcks skärmen ändå: ställ in automatiskt lås på en längre tid.
- En surfplatta i taget låter. Den första som någon trycker på får ljudet, och det går att flytta i menyn.
- Pausa stannar alla klockor och all uppläsning, på alla skärmar. Spelet fortsätter där det var.
- Läggs sidan till på hemskärmen öppnas den utan webbläsarens ramar.
- Alla mått räknas i enheten `--u`: 1 % av bildhöjden på en bred skärm, mindre på en surfplatta. Minsta text är 3,5 enheter. På en bred skärm går den att läsa när bilden är minst 15 tum per meter till den som sitter längst bort: 61 tum på 4 meter, 76 tum på 5 meter.
- Layouten är provad i 16:9 och 16:10 och på surfplattor liggande och stående (ner till 600 x 960), med upp till sex lag och lagnamn på 14 tecken.
- Typsnittet (Inter, `public/inter.woff2`) följer med appen. Sidorna ser därför likadana ut på alla skärmar, och layouten som provas är den som visas.
- Saknas storbild räcker mobilerna. Husets röst finns bara på storbilden.
- Spelets kod är en femtedel av bildens bredd på en liggande surfplatta och drygt en fjärdedel på en stående, något mindre när wifi-koden ligger bredvid. På en platta på tio tum är den 4–5 cm och skannas på ungefär en halvmeters håll (tumregeln är tio gånger kodens bredd). Det är inte provat med mobiler mot en riktig platta.

## Köra på Unraid

Varje merge till `main` bygger avbilden `ghcr.io/jadrijevic/self-hosted-boardgames:latest` när testerna är gröna. Installationen följer med avbilden och är en rad i Unraids terminal:

```
docker run --rm --pull always --entrypoint cat ghcr.io/jadrijevic/self-hosted-boardgames:latest \
  /app/deploy/boardgames-installera-v3.sh > /boot/config/scripts/boardgames-installera-v3.sh \
  && bash /boot/config/scripts/boardgames-installera-v3.sh
```

Skriptet visar vad det ska göra och frågar innan något ändras. En ny körning är säker: det som redan stämmer lämnas som det är. Första gången frågar det också efter gästnätet till wifi-koden och efter Home Assistant till musiken. Enter hoppar över.

- **Projektet** är Compose Manager-projektet `boardgames` i `/boot/config/plugins/compose.manager/projects/boardgames/`, med värdena i `.env` (0600).
- **Containern** kör som 99:100 med skrivskyddat filsystem, på nätet `docker_network` och port 8090 mot LAN. Välj en annan port med `PORT=<nr>` framför `bash`.
- **Läget** ligger i `/mnt/system_apps/appdata/boardgames/data/room.json`: kvällens spel och rekordboken.
- **Fotona som klarnar** i Slutstation ligger bredvid, i `foton/`: sex filer per foto, och servern tar emot högst 4 MB per fil. De hämtas från Wikimedia Commons med knappen Hämta fotona i Slutstations lobby på värdsidan. Det är värdens webbläsare som hämtar dem och gör versionerna, så servern behöver varken internet eller något program för bilder.
- **Händelseloggen** ligger bredvid, i `events.jsonl`. En kväll ger ungefär 60 rader. Har filen vuxit över 5 MB läggs den undan som `events.1.jsonl` när servern startar.
- **Värdens pinkod** slumpas vid första installationen, står i `.env` och skrivs ut när skriptet är klart. Välj en egen med `PIN=<4–8 siffror>` framför `bash`.
- **Wifi-koden** bär gästnätets namn och lösenord. Skriptet frågar efter dem första gången, och lösenordet syns inte när det skrivs. Byt nät senare med `WIFI_NAMN=<nätets namn>` framför `bash`, och ta bort koden med `WIFI=av`. Nätet ska ha WPA2 eller WPA2/WPA3 och ett synligt namn. Enkla citattecken och bakstreck går inte att använda i namn eller lösenord.
- **Rösten och lamporna** använder samma token. Rösten läser med Piper (`tts.piper`, ändra med `HA_TTS`) i den högtalare som väljs i lobbyn. Lamporna är de som går att dimma i de rum (områden i Home Assistant) som värden väljer i lobbyn under Ljud och lampor, annars i högtalarens rum. Knappen Prova låter och lyser i sex sekunder. Servern tar en ögonblicksbild (`scene.boardgames_fore`) före första ändringen och återställer den när spelet är slut.
- **Musiken** i Slutstation och Låtlinjen spelas via Home Assistant och Music Assistant. Skriptet frågar efter Home Assistants adress och en token första gången, och provar dem. Token skapas i Home Assistant: profilen, fliken Säkerhet, Långlivade åtkomsttoken. Den syns inte när den skrivs och står bara i `.env`. Byt senare med `HA_ADRESS=<adress>` framför `bash` och ta bort med `HA=av`. Högtalaren väljs i lobbyn; servern hämtar listan från Home Assistant var femte minut.
- **Foton** ur Wikipedia kommer från Kiwix. Ligger containern `kiwix` på `docker_network` hittar skriptet den själv (`http://kiwix:8080`). Finns Kiwix någon annanstans anges adressen med `KIWIX_ADRESS=<adress>`.
- **Familjens foton** till Låtlinjen ligger i `fotolinjen/` bredvid läget, med året och platsen i `kort.json`. De läggs dit med `deploy/fotolinjen-exportera-v1.sh`, som läser ett urval ur Immich (`immich-postgres` och `immich` på samma server) och sparar om varje foto utan EXIF. Torrkörning utan `KOR=ja`, och `LAGE=tillbaka` lägger tillbaka den förra exporten. Servern läser listan när värden startar ett spel.
- **Startsidan** `http://<serverns adress>:8090/start` länkar till storbilden och värdsidan. Länken WebUI på containern i Docker-fliken öppnar samma sida.
- **Kontrollen** i slutet provar sidorna och WebSocket genom porten, att läget hamnar på disk och, inifrån containern, att Home Assistant har högtalare, att Kiwix har foton till alla resmål och om fotona till Slutstations program är hämtade. Samma kontroll när som helst: `docker exec boardgames node deploy/kontroll.js`.

Paketet i GHCR måste vara publikt för att servern ska kunna hämta avbilden utan inloggning. Det ställs in en gång: GitHub → Packages → self-hosted-boardgames → Package settings → Change visibility. Avbilden innehåller bara kod.

### Uppdateringar

`/boot/config/scripts/boardgames-uppdatera-v1.sh` körs varje timme (minut 40) och startar om containern när en ny avbild finns. En merge är alltså i drift inom ungefär en timme. Skriptet väntar till nästa timme

- medan ett spel pågår (ändrat de senaste tre timmarna)
- när någon har varit inne de senaste tio minuterna
- medan 3D-skrivaren skriver ut.

Före omstarten kopieras läget till `room.json.fore-uppdatering`. En stoppad container startas inte. Det som händer loggas i syslog med taggen `boardgames-uppdatera`. Ändras `compose.yaml` krävs installationsskriptet igen.

Containern startar om av sig själv högst tre gånger efter en krasch (`restart: on-failure:3`). Det avviker med flit från övriga containrar: en krasch mitt i en spelkväll ska läka på några sekunder, medan ett bestående fel fortfarande stannar och syns i containerlarmet.

### Inställningar

| Variabel | Standard | Betydelse |
|---|---|---|
| `PORT` | `8080` | Porten servern lyssnar på i containern. Låst i `compose.yaml`. |
| `DATA_DIR` | `./data` (`/data` i Docker) | Där läget sparas. Låst i `compose.yaml`. |
| `ADMIN_PIN` | slumpas vid start | Pinkoden till `/admin`. Installationsskriptet sätter en fast kod. Byts med `PIN=<siffror>` framför `bash`. |
| `WIFI_SSID`, `WIFI_PASSWORD` | tomt | Gästnätet som wifi-koden på storbilden bär. Tomt betyder ingen wifi-kod. Sätts med `WIFI_NAMN=<nätets namn>` framför `bash`. |
| `HA_URL`, `HA_TOKEN` | tomt | Home Assistant för musiken i Slutstation. Tomt betyder de inbyggda melodierna. Sätts med `HA_ADRESS=<adress>` framför `bash`; token frågas efter. |
| `HA_TTS` | `tts.piper` | Talsyntesen som konduktören använder, med svensk röst (`sv_SE`). |
| `KIWIX_URL` | tomt | Kiwix för fotona i Slutstation. Hittas av installationsskriptet, eller sätts med `KIWIX_ADRESS=<adress>`. |
| `PUBLIC_URL` | adressen i anropet | Adressen som QR-koden pekar på, till exempel `https://syna.example.org`. Sätts med `ADRESS=<adress>` framför `bash`. |
| `BOARDGAMES_IMAGE`, `BOARDGAMES_PORT` | – | Avbilden och porten mot LAN. Skrivs av installationsskriptet. |

`/bild/nu` lämnar fotot till resan som pågår, och bara när det får visas. Adressen säger alltså inget om resmålet i förväg.

Token till Home Assistant ger samma åtkomst som kontot som skapade den. Ett eget konto i Home Assistant utan administratörsrätt räcker för att spela musik (ej provat). Den står bara i `.env` (0600), lämnas aldrig ut till sidorna och används bara för att lista högtalarna och lamporna i deras rum, spela och pausa låtar, läsa upp ledtrådar och styra lamporna i de valda rummen. Den tas bort i Home Assistant under profilen, och här med `HA=av`.

`/halsa` svarar `ok` när servern är uppe. `/lage` visar fas, antal anslutna och tid sedan senaste ändring, utan hemligheter.

`/logg` visar händelseloggen som text och `/logg.jsonl` raderna som de är. Den börjar med en tabell över hur spelen har gått hem: hur ofta de startas, spelas till slut och får ja på frågan om att spela igen. Loggen byggs ur storbildens vy: ett bud står där först när det har visats för alla, och mobilernas token skrivs aldrig dit. Klockslagen visas i tidszonen `TZ`, annars svensk tid. Går filen inte att skriva sägs det en gång i containerns logg, och spelet går vidare.

Wifi-koden (`/wifi.svg`) är gästnätets lösenord i klartext. Den som når servern direkt är redan på nätet hemma och får den. Ett anrop som kommer genom en omvänd proxy, och därför bär rubriker som `X-Forwarded-For`, får den inte. Görs spelet nåbart utifrån genom en sådan proxy följer lösenordet alltså inte med. En port som öppnas rakt mot internet i routern skyddas inte av detta.

Ett kort nätnamn och lösenord ger en grövre kod som går att skanna på längre håll. Upp till 26 tecken tillsammans ger 29 rutor per sida, 27–48 tecken ger 33 och 49–70 ger 37. Spelets kod har 25.

Skärmlåset i mobilen kräver https. Det löses med en omvänd proxy framför containern och är inte uppsatt än. Utan https kan en mobil somna mitt i en rond; den är ikapp när den vaknar.

## Tester

```
npm test
```

Testerna täcker spelläget, spelmotorerna, vad mobilen, storbilden och värden ser i varje steg, och prov med riktiga WebSocket-klienter mot en riktig server. Varje nummer i Syna kontrolleras för sig: buden, tiden i texten och att ord och ämnen når rätt skärmar. Ett slumpprov skickar tusentals trasiga och giltiga meddelanden genom alla spel och alla steg, och kräver att spellogiken aldrig kastar ett undantag. Händelseloggen provas för sig: att en rad skrivs per steg, att inget hemligt står i den, att sammanfattningen räknar tiderna rätt och att servern fortsätter i samma fil efter en omstart.

Installations- och uppdateringsskripten körs i testerna mot en låtsas-docker som startar den riktiga servern. Docker och Unraid själva provas inte där. Avbilden byggs och provas som i drift av CI på varje pull request: 99:100, skrivskyddat filsystem, sidorna, WebSocket, läget på disk och att ett startat spel finns kvar efter en omstart. CI kör också installationsskriptet mot riktig Docker och Compose, med ett wifi-lösenord fullt av specialtecken, och kräver att det kommer fram oförändrat till containern. Unraid och Compose Manager provas inte.

### Masstester

Skripten i `tools/storm/` provar spelen hårdare än testerna, från var sitt håll. `npm run storm` kör dem.

- `scenarios.js` spelar tusentals kvällar genom spellogiken i alla spel, där allt krånglar: lag som inte svarar, mobiler som lämnar och byter lag, någon som tjuvkikar, en värd som trycker fel, omstarter mitt i ett steg, pauser och klockor som hoppar. Varje spel har en förare i `tools/storm/drivers/` som vet hur det spelas och vad som alltid ska gälla. Efter varje meddelande kontrolleras att hemligheter är hemliga, också i händelseloggen, att poängen stämmer, att det sparade läget går att läsa tillbaka och att värden ensam kan ta kvällen i mål. Ett spel i taget: `node tools/storm/scenarios.js 500 1 syna`.
- `load.js` stormar en riktig server: tusentals hämtningar, 500 anslutningar på en gång, en flod av meddelanden, trasiga och för stora meddelanden, gissning av pinkoden, en hel kväll medan andra bråkar, och servern dödad femton gånger mitt i spelet.
- `latlinjen.js` spelar Låtlinjen på båda sätten och visar hur många låtar och minuter en kväll tar, hur ofta det slutar lika i topp, hur ofta en låt blir snodd, om polletterna räcker, om platsen i turordningen spelar någon roll, vad flera mobiler i laget betyder och hur länge ett lag som mest väntar. Delarna går att köra var för sig: `node tools/storm/latlinjen.js 2000 2,7`. Lagens kunnande där är antaganden, inte mätningar.
- `slutstation.js` spelar hela kvällar i Slutstation med lag som väntar tills de vet, chansar ibland eller alltid bromsar direkt. Den visar hur lång kvällen blir, hur länge ett lag väntar på de andra, varifrån poängen kommer, om kontrollanterna har något att bedöma, om något sätt att spela vinner för lätt och hur ofta kvällen är öppen inför sista resan. Tiden är utan prat och pauser. Lagens kunnande och fart där är antaganden, inte mätningar.
- `balance.js` spelar kvällar i Syna med lag som bjuder och synar på olika sätt och visar hur ofta någon synar, hur ofta det går vägen, om något knep vinner för lätt, om alla lag får välja nummer, hur ofta kvällen är öppen inför sista numret och hur lång den blir. Lagens prestationer där är antaganden, inte mätningar.
- `rummet.js` spelar kvällar i Rummet svarar med lag som gissar olika bra och en eller flera mobiler i laget. Den visar hur många som får sin egen gissning räknad, hur länge rummet väntar, hur ofta kvällen är öppen inför sista frågan och hur ofta det blir delad seger. Hur bra och hur snabbt folk gissar är antaganden.

De två första körs av CI på varje pull request och avslutar med fel om något inte håller. Fynden de har gett finns som tester i `test/storm.test.js`.

Servern skyddar sig mot en klient som bråkar: en förbindelse kan bara säga hej en gång, ändringar som kommer tätt går ut som en uppdatering, en mobil som inte läser hoppas över, och pausen efter en felaktig pinkod fördubblas upp till en halv minut. Den som öppnar hundratals egna förbindelser kan fortfarande fylla platserna. Det skyddar spelet inte mot.

### Robotspelare

`python3 tools/robots/robots.py` spelar hela kvällar i alla spel genom sidorna, i riktiga webbläsare mot en riktig server. Varje mobil har en roll: den snabba, den långsamma, en sexåring som trycker på allt och byter plats, och en som laddar om och tappar nätet. De skriver in sig med namn och bild, röstar och svarar på om de vill spela igen. Värden väntar oftast in lagen, går ibland vidare för tidigt och trycker ibland fel, och någon trycker på storbilden då och då. Robotarna kontrollerar att inga skriptfel uppstår, att alla skärmar kommer ikapp serverns läge inom tre sekunder, att kvällen aldrig står still, att en mobil får tillbaka sin plats och att mobilens sida ryms i bredd. De sparar en skärmbild per steg och roll. Sist skriver de ut vilka knappar som syntes men aldrig trycktes. CI kör dem på varje pull request, i sex delar samtidigt med två och fyra lag, och sparar bilderna i 14 dagar. Robotarna säger inget om spelet går att förstå eller är roligt.

### Layout

Layouten provas för sig i en riktig webbläsare, och av CI på varje pull request. Kontrollen ritar varje spel i varje steg, plus de trängsta fallen med sex lag, och mäter att inget hamnar utanför bilden, att ingen text på storbilden är för liten och att typsnittet som följer med appen är laddat. Foajén provas med två till sex lag, med wifi-kod och utan, och med fingret: välja affisch, sätta sig i laget, rösta, räkna och starta. Startsidan provas på mobil och dator. Lokalt kräver den Python med Playwright och Chrome eller Chromium:

```
python3 tools/layoutcheck/check.py
```

Kör den när ett uppdrag läggs till eller en text ändras.
