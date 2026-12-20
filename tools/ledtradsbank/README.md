# Ledtrådsbanken

Så byggs fakta till Slutstations vuxenresmål (`games/slutstation/resmal.js`).

## Kedjan

1. **Utkast:** `bank.mjs utkast` låter den lokala modellen (Gemma via llama-proxy) läsa resmålets artikel i svenska Wikipedia (Kiwix) och skriva utkast på fyra nivåer. Varje utkast har med den mening i artikeln som det bygger på. Artikeln delas i delar om högst 9 000 tecken, och varje del ger en egen omgång.
2. **Koden sållar:** meningen ska stå ordagrant i artikeln, utkastet får inte nämna resmålet eller landet före 4 poäng, ha mer än 14 ord eller tal som saknas i meningen, och får inte likna ett befintligt faktum eller ett annat utkast. Flaggorna står i varje utkast.
3. **Granskning mot källan:** en annan Claude-modell (Haiku) läser varje utkast utan flaggor tillsammans med sin mening och underkänner överdrifter, borttagna förbehåll, ändrade fakta, sådant som gäller en ort intill och ledtrådar som är för allmänna.
4. **Svårigheten:** `bank.mjs gissa` låter modellen gissa resmålet ur ett faktum i taget. Ett faktum för 10 poäng som gissas rätt flyttas till 8 poäng.
5. **Läsning:** Claude läser allt som är kvar, skriver om där det behövs och lägger in det i `resmal.js`. Testerna i `test/slutstation.test.js` kontrollerar namn och längd.

Modellen duger inte som granskare. Den underkände många korrekta utkast i provet i december 2026.

## Körning

Skriptet körs i containern boardgames, som når Kiwix och llama-proxy. Nyckeln till llama-proxy och indata går in som miljövariabler, och skriptet på stdin:

```
docker exec -i -e LLM_KEY="$(cat <nyckelfil>)" -e BANK_IN="$(cat resmal.json)" boardgames \
  node --input-type=module - --kor utkast - 2 < tools/ledtradsbank/bank.mjs > utkast.jsonl
```

`resmal.json` är en lista med `{ "id", "namn", "wiki", "land", "former", "have" }`, där `have` är fakta som redan finns. Sista talet är hur många textdelar som används per resmål.

För gissningen är indata en rad JSON per faktum med `{ "id", "namn", "wiki", "former", "niva", "text" }`:

```
docker exec -i -e LLM_KEY="$(cat <nyckelfil>)" -e BANK_IN="$(cat fakta.jsonl)" boardgames \
  node --input-type=module - --kor gissa - < tools/ledtradsbank/bank.mjs > gissningar.jsonl
```

Utan `--kor` gör skriptet ingenting, så att testerna kan läsa in det.
