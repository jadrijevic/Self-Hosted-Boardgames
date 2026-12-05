// Resmålen i vuxenresorna. Varje resmål har fakta på fyra nivåer:
//   1 och 2: för 10 och 8 poäng, svåra och utan namn som avslöjar
//   4: för 4 poäng, det de flesta känner till
//   sista: vad platsen är, efter avståndet från Säffle i 2-poängsledtråden
// 6-poängsledtråden räknas ut (sol, klocka eller Säffle-måttet) och 2-poängsledtråden börjar med
// avstånd och riktning. När en nivå har flera fakta väljs en av dem, så att stegen varierar.
//
// Fakta är skrivna ur allmänt kända uppgifter och kontrollerade mot svenska Wikipedia (Kiwix,
// juli 2026) där artikeln säger något om saken. De får inte innehålla
// resmålets namn eller former av det (kontrolleras i test/slutstation.test.js).
// landskap styr fönstret: sno, hav, stad, berg, oken, skog.
// wiki: artikeln i svenska Wikipedia vars första foto visas från 4 poäng, när Kiwix finns på servern.

export const RESMAL = [
  {
    id: 'kiruna', wiki: 'Kiruna', tz: 'Europe/Stockholm', pop: 17_000, landskap: 'sno', former: ['kirunabo'],
    1: ['Här grundades en rymdbas på 1960-talet.', 'Staden grundades år 1900 kring en gruva i berget intill.'],
    2: ['Malmen härifrån fraktas med tåg till hamnarna i Luleå och Narvik.', 'Stadens kyrka flyttades i ett stycke till ett nytt centrum år 2025.'],
    4: ['Gruvan får marken att spricka, så stadens centrum flyttas.', 'Nära staden byggs ett hotell av is varje vinter.'],
    sista: 'i kommunen med Sveriges högsta berg',
  },
  {
    id: 'visby', wiki: 'Visby', tz: 'Europe/Stockholm', pop: 24_000, landskap: 'hav', former: [],
    1: ['Ringmuren runt staden är över tre kilometer lång och från medeltiden.', 'Staden var en av Östersjöns viktigaste handelsplatser under Hansan.'],
    2: ['Varje sommar klär sig tusentals människor här i medeltidskläder under en hel vecka.'],
    4: ['Staden kallas rosornas och ruinernas stad.', 'Hit åker man färja från Nynäshamn eller Oskarshamn.'],
    sista: 'på Sveriges största ö',
  },
  {
    id: 'goteborg', wiki: 'Göteborg', tz: 'Europe/Stockholm', pop: 600_000, landskap: 'hav', former: ['göteborgare', 'göteborgsk'],
    1: ['Här grundades ett ostindiskt handelskompani år 1731.', 'Staden grundades av Gustav II Adolf år 1621.'],
    2: ['Här rullade den första serietillverkade Volvon ut år 1927.', 'Här finns en fiskhall som ser ut som en kyrka.'],
    4: ['Här ligger nöjesparken Liseberg.', 'Här mynnar Göta älv ut i havet.'],
    sista: 'i Sveriges näst största stad',
  },
  {
    id: 'stockholm', wiki: 'Stockholm', tz: 'Europe/Stockholm', pop: 1_000_000, landskap: 'stad', former: ['stockholmare', 'stockholmsk'],
    1: ['Staden är byggd på fjorton öar.', 'Tunnelbanan här kallas världens längsta konstutställning.'],
    2: ['Här delas Nobelpriset ut den 10 december, utom fredspriset.', 'Här står ett regalskepp som sjönk på sin första resa år 1628.'],
    4: ['Här ligger Gamla stan och friluftsmuseet Skansen.', 'Här sitter Sveriges riksdag.'],
    sista: 'i Sveriges huvudstad',
  },
  {
    id: 'oslo', wiki: 'Oslo', tz: 'Europe/Oslo', pop: 700_000, landskap: 'berg', former: [],
    1: ['Staden hette Kristiania i ungefär 300 år.', 'Här står en park med över 200 skulpturer av samma konstnär.'],
    2: ['Här delas Nobels fredspris ut varje år i december.', 'Operahuset här har ett tak som man kan promenera upp på.'],
    4: ['Holmenkollens hoppbacke syns över hela staden.', 'Staden ligger längst in i en lång fjord.'],
    sista: 'i Norges huvudstad',
  },
  {
    id: 'kopenhamn', wiki: 'Köpenhamn', tz: 'Europe/Copenhagen', pop: 1_300_000, landskap: 'hav', former: ['köpenhamnare'],
    1: ['En nöjespark som öppnade här år 1843 finns fortfarande kvar.', 'En stadsdel här har styrt sig själv sedan 1971.'],
    2: ['Sagoförfattaren H.C. Andersen bodde här större delen av sitt liv.', 'Kungafamiljen bor här i ett slott med fyra likadana palats.'],
    4: ['En liten sjöjungfru av brons sitter här på en sten vid vattnet.', 'Längs kanalen Nyhavn står färgglada gamla hus.'],
    sista: 'i Danmarks huvudstad',
  },
  {
    id: 'reykjavik', wiki: 'Reykjavik', tz: 'Atlantic/Reykjavik', pop: 140_000, landskap: 'berg', former: [],
    1: ['Här möttes Reagan och Gorbatjov år 1986 i ett vitt trähus.', 'Staden värms till stor del med varmt vatten ur marken.'],
    2: ['En hög vit kyrka här är formad efter pelare av stelnad lava.', 'Härifrån åker man på dagsturer till gejsrar och vattenfall.'],
    4: ['Det här är världens nordligaste huvudstad.', 'Från staden ser man norrsken på klara vinternätter.'],
    sista: 'på en vulkanisk ö i Nordatlanten',
  },
  {
    id: 'rom', wiki: 'Rom', tz: 'Europe/Rome', pop: 2_800_000, landskap: 'stad', former: ['romare', 'romersk', 'romar'],
    1: ['Här står en nästan 1 900 år gammal kupol av betong utan armering.', 'Staden sägs vara byggd på sju kullar.'],
    2: ['Enligt sägnen grundades staden år 753 före vår tideräkning.', 'Här kastar man ett mynt över axeln i en fontän för att få komma tillbaka.'],
    4: ['Mitt i staden ligger världens minsta land.', 'Här står en arena där gladiatorer slogs.'],
    sista: 'i Italiens huvudstad',
  },
  {
    id: 'paris', wiki: 'Paris', tz: 'Europe/Paris', pop: 2_100_000, landskap: 'stad', former: ['parisisk', 'parisare'],
    1: ['Här ligger en kyrkogård där både Chopin och Jim Morrison är begravda.', 'Stadens tunnelbana öppnade år 1900, under en världsutställning.'],
    2: ['Här finns ett konstmuseum i en gammal järnvägsstation.', 'En katedral här brann år 2019 och har byggts upp igen.'],
    4: ['Ett järntorn byggdes här till en världsutställning år 1889.', 'Här hänger Mona Lisa på museum.'],
    sista: 'i Frankrikes huvudstad',
  },
  {
    id: 'london', wiki: 'Tower Bridge', tz: 'Europe/London', pop: 9_000_000, landskap: 'stad', former: ['londonbo'],
    1: ['Nollmeridianen går genom en av stadens stadsdelar.', 'Här har olympiska sommarspelen hållits tre gånger.'],
    2: ['Här går världens äldsta tunnelbana, öppnad år 1863.', 'Kronjuvelerna förvaras här i en gammal borg vid floden.'],
    4: ['Här kör röda dubbeldäckade bussar.', 'Här står klocktornet med den stora klockan Big Ben.'],
    sista: 'i Storbritanniens huvudstad',
  },
  {
    id: 'lissabon', wiki: 'Lissabon', tz: 'Europe/Lisbon', pop: 550_000, landskap: 'hav', former: [],
    1: ['Staden byggdes upp igen efter en jordbävning och en flodvåg år 1755.'],
    2: ['Härifrån seglade Vasco da Gama år 1497 för att hitta sjövägen till Indien.', 'Här går en av Europas längsta broar över en flodmynning.'],
    4: ['Gamla gula spårvagnar kör här genom branta, smala gator.', 'Härifrån kommer de små bakelserna med äggkräm, pastéis de nata.'],
    sista: 'i Portugals huvudstad',
  },
  {
    id: 'berlin', wiki: 'Berlin', tz: 'Europe/Berlin', pop: 3_700_000, landskap: 'stad', former: ['berlinare'],
    1: ['Här hölls olympiska sommarspelen år 1936.', 'Stadens tv-torn är över 360 meter högt.'],
    2: ['Mitt i staden ligger en ö i floden som är full av museer.'],
    4: ['En mur delade staden mellan 1961 och 1989.', 'Mitt i staden står Brandenburger Tor.'],
    sista: 'i Tysklands huvudstad',
  },
  {
    id: 'venedig', wiki: 'Venedig', tz: 'Europe/Rome', pop: 250_000, landskap: 'hav', former: ['venetiansk', 'venetian'],
    1: ['Glas har tillverkats på en ö här i över 700 år.', 'Marco Polo föddes här på 1200-talet.'],
    2: ['Under karnevalen här bär man masker.', 'Staden står på träpålar i en lagun.'],
    4: ['Här finns inga bilar. Man åker gondol eller båt.', 'Staden har kanaler i stället för gator.'],
    sista: 'i norra Italien',
  },
  {
    id: 'barcelona', wiki: 'Barcelona', tz: 'Europe/Madrid', pop: 1_600_000, landskap: 'hav', former: [],
    1: ['Här hölls olympiska sommarspelen år 1992.', 'Här har man byggt på samma kyrka sedan år 1882.'],
    2: ['Gatan La Rambla går genom staden ner till hamnen.', 'Fotbollsarenan här är den största i Europa.'],
    4: ['Här ritade Antoni Gaudí både en park och en kyrka.'],
    sista: 'i Spanien, vid Medelhavet',
  },
  {
    id: 'amsterdam', wiki: 'Amsterdam', tz: 'Europe/Amsterdam', pop: 900_000, landskap: 'stad', former: [],
    1: ['Många av stadens hus står på träpålar i leran.', 'Här målade Rembrandt tavlan Nattvakten.'],
    2: ['Här gömde sig en flicka som skrev dagbok under andra världskriget.', 'Staden har över hundra kilometer kanaler.'],
    4: ['Här cyklar nästan alla, längs kanaler och smala gamla hus.'],
    sista: 'i Nederländernas huvudstad',
  },
  {
    id: 'aten', wiki: 'Aten', tz: 'Europe/Athens', pop: 650_000, landskap: 'stad', former: ['atensk', 'atenare'],
    1: ['Staden har fått sitt namn efter en gudinna för visdom.', 'Här hölls de första moderna olympiska spelen, år 1896.'],
    2: ['Här föddes demokratin för ungefär 2 500 år sedan.'],
    4: ['Ett tempel med pelare står på en klippa mitt i staden.'],
    sista: 'i Greklands huvudstad',
  },
  {
    id: 'wien', wiki: 'Wien', tz: 'Europe/Vienna', pop: 2_000_000, landskap: 'stad', former: ['wienerbröd', 'wienervals', 'wienare', 'wiener'],
    1: ['Här bodde Sigmund Freud i nästan 50 år.', 'Här finns världens äldsta djurpark som fortfarande är öppen.'],
    2: ['Nyårskonserten som sänds över hela världen spelas här varje år.'],
    4: ['Mozart, Beethoven och Strauss bodde alla här.', 'Här äter man sachertårta på gamla kaféer.'],
    sista: 'i Österrikes huvudstad',
  },
  {
    id: 'new-york', wiki: 'New York', tz: 'America/New_York', pop: 8_300_000, landskap: 'stad', former: [],
    1: ['Här finns en park som är större än landet Monaco.', 'Staden hette Nya Amsterdam innan engelsmännen tog över år 1664.'],
    2: ['Tunnelbanan här går dygnet runt.'],
    4: ['En staty som Frankrike skänkte står vid hamninloppet.', 'Här står skyskrapan Empire State Building.'],
    sista: 'i USA:s största stad',
  },
  {
    id: 'tokyo', wiki: 'Tokyo', tz: 'Asia/Tokyo', pop: 14_000_000, landskap: 'stad', former: [],
    1: ['Staden hette Edo fram till år 1868.', 'Här ligger världens folkrikaste storstadsområde.'],
    2: ['Här hölls sommar-OS år 2021, ett år senare än planerat.', 'Vid en gatukorsning här går tusentals människor över samtidigt.'],
    4: ['På klara dagar syns ett snöklätt vulkanberg från staden.', 'Här äter man sushi och åker supersnabba tåg.'],
    sista: 'i Japans huvudstad',
  },
  {
    id: 'kairo', wiki: 'Kairo', tz: 'Africa/Cairo', pop: 10_000_000, landskap: 'oken', former: [],
    1: ['Staden ligger där en lång flod börjar dela sig i ett delta.', 'Här finns ett av världens äldsta universitet, grundat på 900-talet.'],
    2: ['Här finns ett museum fullt av mumier och faraoners skatter.'],
    4: ['Utanför staden står tre stora pyramider och en sfinx.'],
    sista: 'i Egyptens huvudstad',
  },
  {
    id: 'sydney', wiki: 'Sydney', tz: 'Australia/Sydney', pop: 5_300_000, landskap: 'hav', former: [],
    1: ['Hit kom en flotta med fångar från England år 1788.', 'Här firar man jul på stranden, mitt i sommaren.'],
    2: ['Hamnbron här kallas för klädgalgen.', 'Här hölls olympiska sommarspelen år 2000.'],
    4: ['Ett operahus med tak som ser ut som segel ligger vid hamnen.'],
    sista: 'i Australiens största stad',
  },
  {
    id: 'rio', wiki: 'Rio de Janeiro', tz: 'America/Sao_Paulo', pop: 6_700_000, landskap: 'hav', former: ['janeiro'],
    1: ['Staden har fått sitt namn efter en månad.'],
    2: ['Här hölls olympiska sommarspelen år 2016.', 'Fotbollsarenan Maracanã ligger här.'],
    4: ['En stor Kristusstaty står på ett berg över staden.', 'Här ligger stranden Copacabana.'],
    sista: 'i Brasilien',
  },
];
