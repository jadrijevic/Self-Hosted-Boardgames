# Grottan – regler

Alla lag går in i en grotta efter ädelstenar. Efter varje kort väljer varje lag i hemlighet: gå djupare eller spring hem med det laget bär. Förebilden är brädspelet Diamant, och guldstatyn kommer från dess föregångare Incan Gold.

## Kort

- Leken har 15 skatter (1, 2, 3, 4, 5, 5, 7, 7, 9, 11, 11, 13, 14, 15 och 17) och 15 faror: Ras, Orm, Spindel, Eld och Vatten, tre av varje.
- Från andra expeditionen ligger en guldstaty i leken, värd 5, 7 och 10 i expedition två, tre och fyra.
- Leken blandas inför varje expedition. Kvällen har fyra expeditioner.

## En expedition

1. Alla lag går in i grottan. Det första kortet vänds.
2. En skatt delas lika mellan lagen som är kvar i grottan. Det som inte går jämnt ut blir kvar på stigen.
3. En fara gör ingenting första gången. Kommer samma fara en andra gång i samma expedition tappar lagen i grottan allt de bär, och expeditionen är slut. Den faran tas bort ur leken till nästa expedition.
4. Guldstatyn delas inte ut när den vänds. Den ligger kvar på stigen.
5. Efter varje kort väljer lagen som är kvar, i hemlighet: gå djupare eller spring hem. Valen visas samtidigt när alla har valt, eller efter 20 sekunder. Den som inte har valt går djupare.
6. Lagen som går hem delar lika på det som ligger kvar på stigen. Det de bär och det de får från stigen bärs hem.
7. Guldstatyn går bara till ett lag som går hem ensamt. Går flera lag hem samtidigt ligger den kvar.
8. Expeditionen är slut när alla har gått hem, eller vid andra faran av samma sort.

## Poäng

- Det som har burits hem kan aldrig försvinna. Ingen ställning sjunker.
- Mest burit hem efter fyra expeditioner vinner. Vid lika avgör det största fyndet som burits hem på en gång. Är det också lika delar lagen segern.
- Slutet visar vinnaren. Övriga lag visas med sina skatter, utan plats.
- Alla lag får en utmärkelse: flest guldstatyer, djupast in, största kapet eller flest gånger hem i tid. Ett lag utan någon av dem är bästa grottsällskapet.

## Storbilden

- Storbilden är grottan: korten ligger längs stigen från lägret, och nästa kort ligger med baksidan upp.
- De fem farorna står överst. En fara som har synts lyser. Mätaren Fara visar risken att nästa kort är en fara som redan har synts.
- Varje lag visas med vad det har hemma och vad det bär.
- Ljud: ett kort som vänds, ädelstenar, en fara som vaknar, hjärtslag som går fortare ju större risken är, klockans sista fem sekunder, trumvirvel innan valen vänds, steg när ett lag springer hem, och ras.
- Ljudet kräver ett tryck på skärmen. Introskärmen säger till om ljudet är av.

## Hasse och lamporna

- Hasse berättar vad som händer i stället för att reglerna står på skärmen. Första gången något händer förklarar han det: första faran, guldstatyn.
- Med en högtalare vald i lobbyn talar Hasse där, genom Home Assistant. Utan högtalare läser storbilden själv.
- Med lamporna påslagna blir rummet mörkare för varje kort: ju djupare lagen är, desto mindre ljus. En fara blinkar i sin färg första gången. Vid raset slocknar det. En skatt glimmar till. Efter spelet blir lamporna som förut.

## Roller

- Lagen väljer på sin mobil: två stora knappar med bilder. Mobilen visar vad laget bär, vad det har hemma och vad som ligger på stigen.
- Storbildens knapp går in i grottan och startar nästa expedition. Värden kan göra samma sak, visa valen i förtid och välja åt ett lag utan mobil.
- Korten vänds av sig själva efter varje val.
- Det finns ingen kontrollant.
- Medan laget väljer går det inte att byta lag på mobilen.

## Simulering

`node tools/storm/grottan.js` spelar kvällar genom spellogiken med lag som väljer på olika sätt. Lagens sätt att välja och tiderna är antaganden, inte mätningar. Med 1 500 kvällar per uppställning och lagens risknivå slumpad per kväll:

| Lag | Minuter, snitt | Kort per expedition | Ras per kväll | Lika i topp |
|---|---|---|---|---|
| 2 | 8,9 | 4,7 | 1,5 | 17 % |
| 3 | 10,1 | 5,5 | 2,0 | 15 % |
| 4 | 10,7 | 5,9 | 2,4 | 20 % |
| 5 | 10,9 | 6,1 | 2,5 | 23 % |
| 6 | 11,2 | 6,3 | 2,7 | 33 % |

Ett lag som går hem tidigt (vid 6 skatter) vinner 59 % mot tre lag som går hem vid 12. Fyra lag som väljer på fyra olika sätt vinner 18–30 % var. Försiktighet lönar sig, men inget sätt vinner alltid.

Lagen i simuleringen bryr sig inte om guldstatyn. Hur mycket den ändrar när riktiga lag försöker gå hem ensamma är inte simulerat.

Lika i topp är vanligt eftersom lag som går hem samtidigt får lika mycket. Då delar de segern.

## Inte provat

- Med människor. Om berättelsen räcker som förklaring, om 20 sekunder är lagom och om guldstatyn går att förstå vet ingen än.
- Hasses röst och lamporna mot riktig högtalare och riktiga lampor.
- Ljudet i en riktig högtalare. Det är provat att ljuden schemaläggs, inte hur de låter i rummet.

## Principer

P11: två knappar, och en sak i taget förklaras när den händer. P8: alla lag väljer samtidigt, ingen väntar. P7: det som burits hem kan inte försvinna. P14: slumpen ger ett svagare lag en chans. P4: sista expeditionen kan vända allt, och den har den största guldstatyn. P1 och P12: valen vänds samtidigt på storbilden, så att alla ser dem i samma sekund. P15: guldstatyn är ett litet rygghugg som alla kan göra och ingen kan rikta mot ett visst lag.
