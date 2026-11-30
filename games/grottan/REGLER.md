# Grottan – regler

Alla lag går in i en grotta efter skatter. Efter varje kort väljer varje lag i hemlighet: stanna kvar eller gå hem. Förebilden är brädspelet Diamant.

## Kort

- Leken har 15 skatter (1, 2, 3, 4, 5, 5, 7, 7, 9, 11, 11, 13, 14, 15 och 17) och 15 faror: Ras, Orm, Spindel, Eld och Vatten, tre av varje.
- Leken blandas inför varje expedition. Kvällen har fyra expeditioner.

## En expedition

1. Alla lag går in i grottan. Det första kortet vänds.
2. En skatt delas lika mellan lagen som är kvar i grottan. Det som inte går jämnt ut blir kvar på stigen.
3. En fara gör ingenting första gången. Kommer samma fara en andra gång i samma expedition tappar lagen i grottan allt de bär, och expeditionen är slut. Den faran tas bort ur leken till nästa expedition.
4. Efter varje kort väljer lagen som är kvar, i hemlighet: stanna kvar eller gå hem. Valen visas när alla har valt, eller efter 25 sekunder. Den som inte har valt stannar.
5. Lagen som går hem delar lika på det som ligger kvar på stigen. Det de bär och det de får från stigen bärs hem.
6. Expeditionen är slut när alla har gått hem, eller vid andra faran av samma sort.

## Poäng

- Det som har burits hem kan aldrig försvinna. Ingen ställning sjunker.
- Mest burit hem efter fyra expeditioner vinner. Vid lika avgör det största fyndet som burits hem på en gång. Är det också lika delar lagen segern.
- Slutet visar vinnaren. Övriga lag visas med sina skatter, utan plats.

## Roller

- Lagen väljer på sin mobil: två knappar med bilder, ingen läsning.
- Värden startar varje expedition och kan välja åt ett lag utan mobil. Storbilden går vidare av sig själv efter varje val.
- Det finns ingen kontrollant.
- Medan laget väljer går det inte att byta lag på mobilen.

## Simulering

`node tools/storm/grottan.js` spelar kvällar genom spellogiken med lag som väljer på olika sätt. Lagens sätt att välja och tiderna är antaganden, inte mätningar. Med 1 500 kvällar per uppställning och lagens risknivå slumpad per kväll:

| Lag | Minuter, snitt | Kort per expedition | Ras per kväll | Lika i topp |
|---|---|---|---|---|
| 2 | 8,8 | 4,6 | 1,5 | 16 % |
| 3 | 9,9 | 5,4 | 2,0 | 16 % |
| 4 | 10,6 | 5,8 | 2,4 | 21 % |
| 5 | 10,8 | 6,0 | 2,6 | 26 % |
| 6 | 10,9 | 6,1 | 2,8 | 36 % |

Ett lag som går hem tidigt (vid 6 skatter) vinner 57 % mot tre lag som går hem vid 12. Fyra lag som väljer på fyra olika sätt vinner 15–29 % var. Försiktighet lönar sig, men inget sätt vinner alltid.

Lika i topp är vanligt eftersom lag som går hem samtidigt får lika mycket. Då delar de segern.

## Principer

P11: två knappar, inget att läsa. P8: alla lag väljer samtidigt, ingen väntar. P7: det som burits hem kan inte försvinna. P14: slumpen ger ett svagare lag en chans. P4: sista expeditionen kan vända allt.
