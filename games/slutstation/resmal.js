// Resmålen i vuxenresorna. Varje resmål har fakta på fem nivåer:
//   1 och 2: för 10 och 8 poäng, svåra och utan namn som avslöjar
//   3: för 6 poäng, efter ledtråden som räknas ut (sol, klocka eller Säffle-måttet)
//   4: för 4 poäng, det de flesta känner till
//   sista: vad platsen är, efter avståndet från Säffle i 2-poängsledtråden
// En ledtråd består av ett eller två fakta ur sin nivå, som visas och läses en i taget (FACTS och FACT_WORDS i
// ledtradar.js). Vilka som kommer med lottas. Varje faktum är en mening på högst 14 ord, och det ska vara något som
// man vill berätta vidare: hellre katterna i museets källare än årtalet då staden blev huvudstad.
//
// De äldre är kontrollerade mot resmålets artikel i svenska Wikipedia (Kiwix, juli 2026), och tools/ledtradsbank skrev
// utkasten. I december 2026 ströks ungefär en tredjedel, de torra, och ett hundratal nya skrevs ur allmän kunskap. De
// nya är inte kontrollerade mot Wikipedia, bara stickprov mot webben.
// Fakta får inte innehålla resmålets namn eller former av det (kontrolleras i test/slutstation.test.js).
// landskap styr fönstret: sno, hav, stad, berg, oken, skog.
// wiki: artikeln i svenska Wikipedia vars första foto visas från 4 poäng, när Kiwix finns på servern.

export const RESMAL = [
  {
    id: 'kiruna', wiki: 'Kiruna', tz: 'Europe/Stockholm', pop: 17_000, landskap: 'sno', former: ['kirunabo'],
    1: [
      'Här grundades en rymdbas på 1960-talet.',
      'Staden grundades år 1900 kring en gruva i berget intill.',
      'Stadens namn kommer från ett berg vars namn betyder fjällripeberget.',
      'År 1948 blev detta världens till ytan största stad.',
      'Förr fraktades malmen härifrån med renslädar.',
    ],
    2: [
      'Malmen härifrån fraktas med tåg till hamnarna i Luleå och Narvik.',
      'Stadens kyrka flyttades i ett stycke till ett nytt centrum år 2025.',
      'Vinnaren av Idol år 2006 kom härifrån.',
    ],
    3: [
      'Staden ska bli Europas kulturhuvudstad år 2029.',
      'Under sommaren har staden fem veckor med midnattssol.',
      'Under vintern råder här tre veckors polarnatt.',
    ],
    4: [
      'Gruvan får marken att spricka, så stadens centrum flyttas.',
      'Nära staden byggs ett hotell av is varje vinter.',
      'Staden ligger norr om polcirkeln.',
      'Turister söker sig hit för att uppleva norrsken.',
    ],
    sista: 'i kommunen med Sveriges högsta berg',
  },
  {
    id: 'visby', wiki: 'Visby', tz: 'Europe/Stockholm', pop: 24_000, landskap: 'hav', former: [],
    1: [
      'Ringmuren runt staden är över tre kilometer lång och från medeltiden.',
      'Staden var en av Östersjöns viktigaste handelsplatser under Hansan.',
      'I en saga från 1200-talet kallas platsen Wi, helig plats.',
    ],
    2: [
      'Varje sommar klär sig tusentals människor här i medeltidskläder under en hel vecka.',
      'Här präglades egna mynt redan omkring år 1140.',
      'En dansk kung brandskattade staden år 1361.',
      'Filmerna om Pippi Långstrump spelades in här och strax utanför.',
    ],
    3: [
      'Staden är en av Skandinaviens bäst bevarade medeltidsstäder.',
      'Staden finns på Unescos världsarvslista sedan 1995.',
    ],
    4: [
      'Staden kallas rosornas och ruinernas stad.',
      'Hit åker man färja från Nynäshamn eller Oskarshamn.',
      'Här hölls den första Almedalsveckan år 1968.',
    ],
    sista: 'på Sveriges största ö',
  },
  {
    id: 'goteborg', wiki: 'Göteborg', tz: 'Europe/Stockholm', pop: 600_000, landskap: 'hav', former: ['göteborgare', 'göteborgsk'],
    1: [
      'Här grundades ett ostindiskt handelskompani år 1731.',
      'Staden grundades av Gustav II Adolf år 1621.',
      'Holländarna kallade länge staden för Nya Amsterdam.',
      'Karl Gerhard kallade staden för Skandinaviens Marseille.',
      'Staden är ensam i sitt land om ett vedertaget engelskt namn.',
    ],
    2: [
      'Här rullade den första serietillverkade Volvon ut år 1927.',
      'Här finns en fiskhall som ser ut som en kyrka.',
      'Här har Hasselblad och SKF sitt ursprung.',
      'Under 1800-talet fick staden smeknamnet Lilla London.',
    ],
    3: [
      'Här ligger Nordens största hamn.',
      'Härifrån reste många emigranter till Amerika.',
    ],
    4: [
      'Här ligger nöjesparken Liseberg.',
      'Här mynnar Göta älv ut i havet.',
      'Längst upp på gatan Avenyn står skulpturen Poseidon.',
    ],
    sista: 'i Sveriges näst största stad',
  },
  {
    id: 'stockholm', wiki: 'Stockholm', tz: 'Europe/Stockholm', pop: 1_000_000, landskap: 'stad', former: ['stockholmare', 'stockholmsk'],
    1: [
      'Staden är byggd på fjorton öar.',
      'Tunnelbanan här kallas världens längsta konstutställning.',
      'Här invigdes världens första nationalstadspark år 1994.',
      'Programmerare var regionens vanligaste yrke år 2015.',
    ],
    2: [
      'Här delas Nobelpriset ut den 10 december, utom fredspriset.',
      'Här står ett regalskepp som sjönk på sin första resa år 1628.',
      'Enligt traditionen grundades staden av Birger jarl.',
    ],
    3: [
      'Ett av stadens smeknamn är Nordens Venedig.',
      'Den mest kända arenan här är Globen.',
    ],
    4: [
      'Här ligger Gamla stan och friluftsmuseet Skansen.',
      'Här sitter Sveriges riksdag.',
      'Staden ligger där Mälaren rinner ut i Östersjön.',
    ],
    sista: 'i Sveriges huvudstad',
  },
  {
    id: 'oslo', wiki: 'Oslo', tz: 'Europe/Oslo', pop: 700_000, landskap: 'berg', former: [],
    1: [
      'Staden hette Kristiania i ungefär 300 år.',
      'Här står en park med över 200 skulpturer av samma konstnär.',
      'Stadens namn kan betyda ungefär slätten vid åsen.',
    ],
    2: [
      'Här delas Nobels fredspris ut varje år i december.',
      'Operahuset här har ett tak som man kan promenera upp på.',
      'Skolfartyget från tv-serien Onedinlinjen har sin hemmahamn här.',
    ],
    3: [
      'År 2007 bedömdes staden vara världens dyraste.',
      'Härifrån kommer popgruppen a-ha.',
    ],
    4: [
      'Holmenkollens hoppbacke syns över hela staden.',
      'Staden ligger längst in i en lång fjord.',
      'Slottet och parlamentet ligger längs gatan Karl Johan.',
    ],
    sista: 'i Norges huvudstad',
  },
  {
    id: 'kopenhamn', wiki: 'Köpenhamn', tz: 'Europe/Copenhagen', pop: 1_300_000, landskap: 'hav', former: ['köpenhamnare'],
    1: [
      'En nöjespark som öppnade här år 1843 finns fortfarande kvar.',
      'En stadsdel här har styrt sig själv sedan 1971.',
      'Mitt i staden ligger en annan kommun som en enklav.',
    ],
    2: [
      'Sagoförfattaren H.C. Andersen bodde här större delen av sitt liv.',
      'Kungafamiljen bor här i ett slott med fyra likadana palats.',
      'Engelska flottan bombarderade staden år 1807.',
    ],
    3: [
      'Rester av en borg från 1160-talet ligger under ett slott.',
    ],
    4: [
      'En liten sjöjungfru av brons sitter här på en sten vid vattnet.',
      'Längs kanalen Nyhavn står färgglada gamla hus.',
      'Sedan år 2000 går en bro härifrån till Malmö.',
      'Staden ligger vid Öresund, på öarna Själland och Amager.',
    ],
    sista: 'i Danmarks huvudstad',
  },
  {
    id: 'reykjavik', wiki: 'Reykjavik', tz: 'Atlantic/Reykjavik', pop: 140_000, landskap: 'berg', former: [],
    1: [
      'Här möttes Reagan och Gorbatjov år 1986 i ett vitt trähus.',
      'Staden värms till stor del med varmt vatten ur marken.',
      'En flod här är ett av landets främsta laxfiskeområden.',
      'I telefonkatalogen här står alla sorterade på förnamn.',
    ],
    2: [
      'En hög vit kyrka här är formad efter pelare av stelnad lava.',
      'Härifrån åker man på dagsturer till gejsrar och vattenfall.',
      'Under 1920- och 1930-talen var torskfisket stadens huvudnäring.',
    ],
    3: [
      'Stadens namn betyder ungefär rökarnas vik.',
      'Här återupprättades Alltinget år 1845.',
      'Härifrån kommer sångerskan Björk.',
    ],
    4: [
      'Det här är världens nordligaste huvudstad.',
      'Från staden ser man norrsken på klara vinternätter.',
      'Konserthuset Harpa öppnade här år 2011.',
    ],
    sista: 'på en vulkanisk ö i Nordatlanten',
  },
  {
    id: 'rom', wiki: 'Rom', tz: 'Europe/Rome', pop: 2_800_000, landskap: 'stad', former: ['romare', 'romersk', 'romar'],
    1: [
      'Här står en nästan 1 900 år gammal kupol av betong utan armering.',
      'Staden sägs vara byggd på sju kullar.',
      'Staden räknas som Europas grönaste stad.',
      'Här finns världens äldsta musikakademi.',
    ],
    2: [
      'Enligt sägnen grundades staden år 753 före vår tideräkning.',
      'Den som vill komma tillbaka hit kastar ett mynt i en fontän.',
      'Här finns Europas största universitet, grundat år 1303.',
    ],
    3: [
      'Staden kallas den eviga staden.',
      'Enligt traditionen är apostlarna Petrus och Paulus begravda här.',
      'Den som sätter sig på en berömd trappa här får böter.',
    ],
    4: [
      'Mitt i staden ligger världens minsta land.',
      'Här står en arena där gladiatorer slogs.',
      'Floden Tibern rinner genom staden.',
    ],
    sista: 'i Italiens huvudstad',
  },
  {
    id: 'paris', wiki: 'Paris', tz: 'Europe/Paris', pop: 2_100_000, landskap: 'stad', former: ['parisisk', 'parisare'],
    1: [
      'Här ligger en kyrkogård där både Chopin och Jim Morrison är begravda.',
      'Stadens tunnelbana öppnade år 1900, under en världsutställning.',
      'Romarna grundade staden under namnet Lutetia.',
      'Under gatorna här ligger benen efter sex miljoner människor.',
    ],
    2: [
      'Här finns ett konstmuseum i en gammal järnvägsstation.',
      'En katedral här brann år 2019 och har byggts upp igen.',
      'Staden befriades av motståndsrörelsen och amerikanska styrkor den 25 augusti 1944.',
    ],
    3: [
      'Staden anses vara modets och gastronomins huvudstad.',
      'Franska revolutionen började här när Bastiljen stormades.',
    ],
    4: [
      'Ett järntorn byggdes här till en världsutställning år 1889.',
      'Här hänger Mona Lisa på museum.',
      'Staden ligger vid floden Seine.',
    ],
    sista: 'i Frankrikes huvudstad',
  },
  {
    id: 'london', wiki: 'Tower Bridge', tz: 'Europe/London', pop: 9_000_000, landskap: 'stad', former: ['londonbo'],
    1: [
      'Nollmeridianen går genom en av stadens stadsdelar.',
      'Här har olympiska sommarspelen hållits tre gånger.',
      'Ett av stadens smeknamn är The Big Smoke.',
    ],
    2: [
      'Här går världens äldsta tunnelbana, öppnad år 1863.',
      'Kronjuvelerna förvaras här i en gammal borg vid floden.',
      'En brand förstörde en tredjedel av stadskärnan år 1666.',
      'Klaffarna på en bro här drevs först med ånga och är nu eldrivna.',
      'Taxiförarna här måste lära sig 25 000 gator utantill.',
    ],
    3: [
      'En bro här har en gångbana mellan sina två torn.',
      'Romarna grundade staden som huvudstad i provinsen Britannia.',
    ],
    4: [
      'Här kör röda dubbeldäckade bussar.',
      'Här står klocktornet med den stora klockan Big Ben.',
      'Floden Themsen rinner genom staden.',
    ],
    sista: 'i Storbritanniens huvudstad',
  },
  {
    id: 'lissabon', wiki: 'Lissabon', tz: 'Europe/Lisbon', pop: 550_000, landskap: 'hav', former: [],
    1: [
      'Staden byggdes upp igen efter en jordbävning och en flodvåg år 1755.',
      'Stadens historiska centrum ligger på sju kullar.',
      'Stadens branta gator har tre bergbanor och en hiss.',
      'En av världens största stadsparker ligger i stadens västra del.',
      'Här finns ett museum med praktvagnar från 1500- och 1600-talen.',
    ],
    2: [
      'Härifrån seglade Vasco da Gama år 1497 för att hitta sjövägen till Indien.',
      'Här går en av Europas längsta broar över en flodmynning.',
      'Morerna härskade här fram till år 1147.',
    ],
    3: [
      'Idrottsklubbarna Benfica och Sporting har sitt hem här.',
      'Staden ligger där floden Tejo mynnar i Atlanten.',
      'Bara Aten är äldre än denna stad i Europa.',
    ],
    4: [
      'Gamla gula spårvagnar kör här genom branta, smala gator.',
      'Härifrån kommer de små bakelserna med äggkräm, pastéis de nata.',
      'Det här är fastlandseuropas västligaste huvudstad.',
    ],
    sista: 'i Portugals huvudstad',
  },
  {
    id: 'berlin', wiki: 'Berlin', tz: 'Europe/Berlin', pop: 3_700_000, landskap: 'stad', former: ['berlinare'],
    1: [
      'Här hölls olympiska sommarspelen år 1936.',
      'Stadens tv-torn är över 360 meter högt.',
      'Stadens namn kommer troligen av ett ord för träsk.',
    ],
    2: [
      'Mitt i staden ligger en ö i floden som är full av museer.',
      'Efter 1685 flyttade många franska hugenotter hit.',
      'Staden har fler broar än Venedig.',
      'Här uppfanns currywursten år 1949.',
    ],
    3: [
      'Staden var känd för kabaréer och nattliv kring Alexanderplatz.',
      'Floden Spree rinner genom staden.',
    ],
    4: [
      'En mur delade staden mellan 1961 och 1989.',
      'Mitt i staden står Brandenburger Tor.',
      'Gränsstationen Checkpoint Charlie låg här.',
    ],
    sista: 'i Tysklands huvudstad',
  },
  {
    id: 'venedig', wiki: 'Venedig', tz: 'Europe/Rome', pop: 250_000, landskap: 'hav', former: ['venetiansk', 'venetian'],
    1: [
      'Glas har tillverkats på en ö här i över 700 år.',
      'Marco Polo föddes här på 1200-talet.',
      'Världens första kasino öppnade här år 1638.',
    ],
    2: [
      'Under karnevalen här bär man masker.',
      'Staden står på träpålar i en lagun.',
    ],
    3: [
      'Flera gånger om året står torgen här under vatten.',
    ],
    4: [
      'Här finns inga bilar, utan man åker gondol eller båt.',
      'Staden har kanaler i stället för gator.',
    ],
    sista: 'i norra Italien',
  },
  {
    id: 'barcelona', wiki: 'Barcelona', tz: 'Europe/Madrid', pop: 1_600_000, landskap: 'hav', former: [],
    1: [
      'Här hölls olympiska sommarspelen år 1992.',
      'Här har man byggt på samma kyrka sedan år 1882.',
      'En jättestor guldfärgad fisk glittrar vid stranden här.',
    ],
    2: [
      'Gatan La Rambla går genom staden ner till hamnen.',
      'Fotbollsarenan här är den största i Europa.',
      'Kvarteren här har avsågade hörn, så att alla blir åttkantiga.',
    ],
    3: [
      'Här är både katalanska och spanska officiella språk.',
      'Staden är en av västvärldens mest tätbefolkade storstäder.',
    ],
    4: [
      'Här ritade Antoni Gaudí både en park och en kyrka.',
      'Staden är huvudstad i Katalonien.',
      'Ett museum här visar Picassos tidiga verk.',
    ],
    sista: 'i Spanien, vid Medelhavet',
  },
  {
    id: 'amsterdam', wiki: 'Amsterdam', tz: 'Europe/Amsterdam', pop: 900_000, landskap: 'stad', former: [],
    1: [
      'Många av stadens hus står på träpålar i leran.',
      'Här målade Rembrandt tavlan Nattvakten.',
      'Staden grundades på 1200-talet som en fiskarby.',
      'Här bor folk från minst 172 nationaliteter, flest i världen.',
      'Här ligger Artis, en av världens äldsta djurparker.',
    ],
    2: [
      'Här gömde sig en flicka som skrev dagbok under andra världskriget.',
      'Staden har över hundra kilometer kanaler.',
      'Under 1600-talet var staden Europas rikaste.',
    ],
    3: [
      'Staden räknas som världens mest liberala stad.',
      'Vid torget Waterlooplein finns en stor loppmarknad.',
      'Varje år fiskas tusentals cyklar upp ur vattnet här.',
    ],
    4: [
      'Här cyklar nästan alla, längs kanaler och smala gamla hus.',
      'Här finns van Gogh-museet med många av hans tavlor.',
      'Det finns fler än 700 000 cyklar i staden.',
    ],
    sista: 'i Nederländernas huvudstad',
  },
  {
    id: 'aten', wiki: 'Aten', tz: 'Europe/Athens', pop: 650_000, landskap: 'stad', former: ['atensk', 'atenare'],
    1: [
      'Här hölls de första moderna olympiska spelen, år 1896.',
      'Vakterna framför parlamentet här har tofsar på skorna.',
      'I antiken var ugglan stadens symbol.',
    ],
    2: [
      'Här föddes demokratin för ungefär 2 500 år sedan.',
      'En antik teater här är delvis uthuggen ur klippan.',
      'En tunnelbanestation här pryds av fynd från förhistorisk och antik tid.',
      'Staden har fått sitt namn efter en gudinna för visdom.',
    ],
    3: [
      'Staden är Europas tredje mest befolkningstäta stad.',
      'I antiken förband långa murar staden med hamnen Pireus.',
    ],
    4: [
      'Ett tempel med pelare står på en klippa mitt i staden.',
      'Här ligger det grekiska parlamentet.',
      'Här ligger den gamla stadsdelen Plaka.',
    ],
    sista: 'i Greklands huvudstad',
  },
  {
    id: 'wien', wiki: 'Wien', tz: 'Europe/Vienna', pop: 2_000_000, landskap: 'stad', former: ['wienerbröd', 'wienervals', 'wienare', 'wiener'],
    1: [
      'Här bodde Sigmund Freud i nästan 50 år.',
      'Här finns världens äldsta djurpark som fortfarande är öppen.',
      'Romarna grundade staden på en keltisk bosättning.',
      'Snögloben uppfanns här omkring år 1900.',
    ],
    2: [
      'Nyårskonserten som sänds över hela världen spelas här varje år.',
      'Osmanerna belägrade staden år 1529 och 1683.',
      'År 1979 blev staden den tredje FN-staden, efter New York och Genève.',
      'Konstnären Hundertwasser har ritat ett av stadens största turistmål.',
      'Oljeorganisationen Opec har sitt säte här.',
    ],
    3: [
      'Staden ligger vid floden Donau.',
      'Ungefär halva stadens yta består av grönområden.',
    ],
    4: [
      'Mozart, Beethoven och Strauss bodde alla här.',
      'Här äter man sachertårta på gamla kaféer.',
      'I slottet Hofburg finns Habsburgarnas skattkammare.',
    ],
    sista: 'i Österrikes huvudstad',
  },
  {
    id: 'new-york', wiki: 'New York', tz: 'America/New_York', pop: 8_300_000, landskap: 'stad', former: [],
    1: [
      'Här finns en park som är större än landet Monaco.',
      'Staden hette Nya Amsterdam innan engelsmännen tog över år 1664.',
      'Stadskärnan består sedan 1898 av fem stadsdelar.',
      'En gata här följer en gammal vandringsled från Lenapefolket.',
    ],
    2: [
      'Tunnelbanan här går dygnet runt.',
      'Mellan 1785 och 1790 var staden landets huvudstad.',
      'Den stora börskraschen ägde rum här den 24 oktober 1929.',
    ],
    3: [
      'Staden har kallats staden som aldrig sover.',
      'Här ligger FN:s högkvarter.',
    ],
    4: [
      'En staty som Frankrike skänkte står vid hamninloppet.',
      'Här står skyskrapan Empire State Building.',
      'Stadens mest kända smeknamn är The Big Apple.',
      'Här ligger Broadways teaterdistrikt och Times Square.',
    ],
    sista: 'i USA:s största stad',
  },
  {
    id: 'tokyo', wiki: 'Tokyo', tz: 'Asia/Tokyo', pop: 14_000_000, landskap: 'stad', former: [],
    1: [
      'Staden hette Edo fram till år 1868.',
      'Här ligger världens folkrikaste storstadsområde.',
      'Här finns fler skyskrapor än i New York.',
      'Hit hör också öar mer än tusen kilometer ut i Stilla havet.',
    ],
    2: [
      'Här hölls sommar-OS år 2021, ett år senare än planerat.',
      'Vid en gatukorsning här går tusentals människor över samtidigt.',
      'En stor jordbävning drabbade staden år 1923.',
      'Sony och Honda är exempel på företag med säte här.',
      'Här knuffar vakter in folk i tågen när det är trångt.',
    ],
    3: [
      'Den största arenan för sumobrottning ligger här.',
      'Staden är världens största ekonomiska centrum.',
      'Här finns både landets parlament och den kejserliga familjen.',
    ],
    4: [
      'På klara dagar syns ett snöklätt vulkanberg från staden.',
      'Här äter man sushi och åker supersnabba tåg.',
      'Här finns teknikstaden Akihabara och affärsdistriktet Ginza.',
    ],
    sista: 'i Japans huvudstad',
  },
  {
    id: 'kairo', wiki: 'Kairo', tz: 'Africa/Cairo', pop: 10_000_000, landskap: 'oken', former: [],
    1: [
      'Staden ligger där en lång flod börjar dela sig i ett delta.',
      'Här finns ett av världens äldsta universitet, grundat på 900-talet.',
      'Här regnar det bara 20 millimeter per år.',
      'Här står ett torn med Afrikas första roterande restaurang.',
    ],
    2: [
      'Här finns ett museum fullt av mumier och faraoners skatter.',
      'Staden anses vara den mest förorenade huvudstaden efter Mexico City.',
      'Med över 500 moskéer kallas staden ibland minareternas stad.',
    ],
    3: [
      'Stadens namn betyder segraren.',
    ],
    4: [
      'Utanför staden står tre stora pyramider och en sfinx.',
      'Staden ligger vid Nilen.',
      'Basarerna här heter Khan el-Khalili.',
    ],
    sista: 'i Egyptens huvudstad',
  },
  {
    id: 'sydney', wiki: 'Sydney', tz: 'Australia/Sydney', pop: 5_300_000, landskap: 'hav', former: [],
    1: [
      'Hit kom en flotta med fångar från England år 1788.',
      'Här firar man jul på stranden, mitt i sommaren.',
      'Staden är uppkallad efter en brittisk inrikesminister.',
      'Här finns en park som heter Hyde Park.',
      'Upptäckter av svensken Daniel Solander gav en vik här dess namn.',
    ],
    2: [
      'Hamnbron här kallas för klädgalgen.',
      'Här hölls olympiska sommarspelen år 2000.',
      'Ett hus här blev fjorton gånger dyrare än planerat.',
    ],
    3: [
      'Här finns världens största naturliga hamn.',
      'Väster om staden ligger Blue Mountains.',
    ],
    4: [
      'Ett operahus med tak som ser ut som segel ligger vid hamnen.',
      'Här ligger den berömda stranden Bondi Beach.',
      'Staden ligger vid Tasmanhavet på kontinentens sydöstra kust.',
    ],
    sista: 'i Australiens största stad',
  },
  {
    id: 'rio', wiki: 'Rio de Janeiro', tz: 'America/Sao_Paulo', pop: 6_700_000, landskap: 'hav', former: ['janeiro'],
    1: [
      'Staden har fått sitt namn efter en månad.',
      'Upptäcktsresande tog 1502 viken här för en flod.',
      'Hit flydde ett europeiskt kungahus undan Napoleon.',
    ],
    2: [
      'Här hölls olympiska sommarspelen år 2016.',
      'Staden var landets huvudstad fram till 1960.',
      'Stadens invånare kallas cariocas.',
    ],
    3: [
      'Sambaskolor tävlar här i en parad genom en egen arena.',
      'Fotbollsarenan Maracanã var länge världens största.',
    ],
    4: [
      'En stor Kristusstaty står på ett berg över staden.',
      'Här ligger stränderna Copacabana och Ipanema.',
      'En linbana går upp på klippan Sockertoppen.',
    ],
    sista: 'i Brasilien',
  },
  {
    // Bara i kvällens program, och lottas därför inte.
    id: 'istanbul', wiki: 'Istanbul', tz: 'Europe/Istanbul', pop: 13_800_000, landskap: 'stad', former: ['konstantinopel', 'miklagård', 'byzantion'],
    1: [
      'Staden grundades av greker på 600-talet före Kristus.',
      'Nordiska krigare tjänade här som kejsarens livgarde.',
      'Tulpanen kom till Europa härifrån.',
    ],
    2: [
      'Staden föll efter en belägring år 1453.',
      'En järnvägstunnel under sundet här invigdes 2013.',
      'Här finns en stor kryddbasar.',
    ],
    3: [
      'Här bor katterna på gatan och matas av alla.',
    ],
    4: [
      'Kyrkan Hagia Sofia byggdes här på 500-talet.',
      'Blå moskén invigdes här år 1616.',
      'Staden ligger på gränsen mellan Europa och Asien.',
    ],
    sista: 'i Turkiet',
  },
  {
    id: 'bergen', wiki: 'Bergen', tz: 'Europe/Oslo', pop: 290_000, landskap: 'hav', former: ['bergensare', 'bergensk'],
    1: [
      'Staden har två rådhus, och det gamla är från 1500-talet.',
      'En stavkyrka här är återuppbyggd efter en brand år 1992.',
      'Varje jul bakas här en hel stad av pepparkakor.',
    ],
    2: [
      'Här finns en bergbana som heter Fløibanen.',
      'På 1600-talet var staden Nordens främsta sjöstad.',
      'Här regnar det mer än 200 dagar om året.',
    ],
    3: [
      'Gamla trähus vid hamnen finns på Unescos världsarvslista.',
      'Kompositören Edvard Griegs hem här är i dag ett museum.',
    ],
    4: [
      'Staden ligger vid slutet av en fjord.',
      'Fotbollslaget SK Brann har sitt hem här.',
      'Här står de gamla hanseatiska husen på Bryggen.',
    ],
    sista: 'i Norges näst största stad',
  },
  {
    id: 'helsingfors', wiki: 'Helsingfors', tz: 'Europe/Helsinki', pop: 670_000, landskap: 'hav', former: ['helsingforsare'],
    1: [
      'Stadens symbolväxt är lönnen och symboldjuret är ekorren.',
      'Här finns över 300 öar och 130 kilometer strandlinje.',
      'En hamburgerrestaurang här har haft en egen bastu.',
    ],
    2: [
      'Gustav Vasa grundade staden år 1550.',
      'Här finns en kyrka som är insprängd i berget.',
      'Härifrån kommer Linus Torvalds, som skrev Linux.',
      'Här hölls olympiska sommarspelen år 1952.',
    ],
    3: [
      'Mumintrollens skapare Tove Jansson föddes här.',
    ],
    4: [
      'Staden ligger i landskapet Nyland vid Finska viken.',
      'Färjor från Stockholm lägger till här varje morgon.',
    ],
    sista: 'i Finlands huvudstad',
  },
  {
    id: 'tallinn', wiki: 'Tallinn', tz: 'Europe/Tallinn', pop: 440_000, landskap: 'hav', former: ['tallinnare'],
    1: [
      'Här finns ett område med gamla trähus som heter Kalamaja.',
      'Ett apotek här har varit öppet sedan år 1422.',
      'Skype utvecklades här.',
    ],
    2: [
      'Kollektivtrafiken här är gratis för stadens invånare.',
      'År 1232 bosatte sig ett hundratal hanseatiska köpmän från Visby här.',
      'Ett tv-torn byggdes här i samband med olympiska spelen 1980.',
    ],
    3: [
      'Här samlades 300 000 människor för den sjungande revolutionen 1988.',
      'Gamla staden här kom upp på Unescos världsarvslista 1997.',
    ],
    4: [
      'Färjor går härifrån till Stockholm och Sankt Petersburg.',
      'Staden ligger vid Finska viken.',
      'Många svenskar åker hit på kryssning.',
    ],
    sista: 'i Estlands huvudstad',
  },
  {
    id: 'sankt-petersburg', wiki: 'Sankt Petersburg', tz: 'Europe/Moscow', pop: 5_600_000, landskap: 'stad', former: ['petersburgare', 'leningrad', 'petrograd'],
    1: [
      'Fotbollslaget här vann Uefacupen säsongen 2007–2008.',
      'I källaren på stadens konstmuseum bor det katter som jagar möss.',
    ],
    2: [
      'Från 1712 till 1918 var staden landets maktcentrum, med ett uppehåll.',
      'Staden har bytt namn tre gånger på hundra år.',
      'På somrarna fälls broarna här upp mitt i natten.',
    ],
    3: [
      'Tsar Peter den store grundade staden år 1703.',
    ],
    4: [
      'Staden ligger där floden Neva mynnar i Finska viken.',
      'Här ligger konstmuseet Eremitaget.',
    ],
    sista: 'i Rysslands näst största stad',
  },
  {
    id: 'krakow', wiki: 'Kraków', tz: 'Europe/Warsaw', pop: 800_000, landskap: 'stad', former: ['krakow', 'krakau'],
    1: [
      'Enligt sägnen grundades staden sedan en drake hade dödats.',
      'En trumpetare spelar här varje timme och slutar mitt i en ton.',
    ],
    2: [
      'Här hänger Leonardo da Vincis porträtt av Cecilia Gallerani.',
      'På 1400- och 1500-talen hade staden sin storhetstid som landets huvudstad.',
      'Nära staden finns en gruva med ett helt kapell av salt.',
    ],
    3: [
      'Här finns ett av Europas största torg.',
      'Påven Johannes Paulus II var ärkebiskop här.',
    ],
    4: [
      'Här står Mariakyrkan och borgen Wawel.',
      'Staden är Polens näst största stad.',
      'Filmen Schindlers list utspelar sig här.',
    ],
    sista: 'i Polens gamla kungastad',
  },
  {
    id: 'edinburgh', wiki: 'Edinburgh', tz: 'Europe/London', pop: 510_000, landskap: 'stad', former: [],
    1: [
      'Walter Scott kallade staden Empress of the North.',
      'Klockan vid stationen här går tre minuter före, så att ingen missar tåget.',
      'Nästan varje dag klockan ett skjuts det med kanon här.',
    ],
    2: [
      'En svensk runsten står i parken Princes Street Gardens.',
      'Ett gammalt smeknamn är Auld Reekie, efter stanken från öppna kloaker.',
      'Enligt sägnen vaktade en hund sin husses grav här i fjorton år.',
    ],
    3: [
      'Unesco utsåg staden till världens första litteraturstad.',
      'Staden har smeknamnet Athens of the North.',
    ],
    4: [
      'Här ligger gatan Royal Mile och hamnområdet Leith.',
      'Här sitter det skotska parlamentet.',
      'Författaren till Harry Potter bor här.',
    ],
    sista: 'i Skottlands huvudstad',
  },
  {
    id: 'dublin', wiki: 'Dublin', tz: 'Europe/Dublin', pop: 590_000, landskap: 'hav', former: ['dubliner'],
    1: [
      'Filmbolaget MGM:s första lejon föddes på djurparken här.',
      'Han som skrev Dracula föddes här.',
    ],
    2: [
      'Stadens namn på iriska är Baile Átha Cliath.',
      'Staden grundades som en vikingabosättning.',
      'Härifrån kommer rockbandet U2.',
    ],
    3: [
      'Guinness har bryggts här sedan 1759.',
      'Det äldsta universitetet på ön grundades här på 1500-talet.',
      'Den 17 mars klär sig hela staden i grönt.',
    ],
    4: [
      'Här ligger Trinity College och den stora Phoenixparken.',
      'Staden ligger på öns östkust.',
      'Staden ligger vid floden Liffeys mynning.',
    ],
    sista: 'i Irlands huvudstad',
  },
  {
    id: 'prag', wiki: 'Prag', tz: 'Europe/Prague', pop: 1_300_000, landskap: 'stad', former: ['praha'],
    1: [
      'Spårvagnslinje 41 här är en nostalgilinje som bara går på sommaren.',
      'Här finns en stollift i djurparken.',
      'Ordet robot kommer från en pjäs som hade premiär här.',
    ],
    2: [
      'En arena här var värd för VM i ishockey 2004.',
      'Strahovstadion här har plats för 220 000 åskådare.',
      'Franz Kafka föddes här.',
    ],
    3: [
      'Här finns ett medeltida astronomiskt ur.',
      'Här står en byggnad som kallas det dansande huset.',
    ],
    4: [
      'Staden ligger vid floden Vltava.',
      'Här går Karlsbron över floden.',
      'Staden kallas de hundra tornens stad.',
    ],
    sista: 'i Tjeckiens huvudstad',
  },
  {
    id: 'budapest', wiki: 'Budapest', tz: 'Europe/Budapest', pop: 1_700_000, landskap: 'stad', former: [],
    1: [
      'Här finns en labyrint av grottor som grävdes på medeltiden.',
      'Här finns resterna av en romersk stad från 100-talet.',
    ],
    2: [
      'Tre städer slogs samman till en enda år 1873.',
      'Här finns en järnväg där barn sköter nästan allt.',
    ],
    3: [
      'Här finns Europas största synagoga, med plats för 3 000 personer.',
    ],
    4: [
      'Staden består av stadshalvorna Buda och Pest.',
      'Här finns det kända badhuset Széchenyi.',
      'Här finns en väl bevarad turkisk badtradition.',
    ],
    sista: 'i Ungerns huvudstad',
  },
  {
    id: 'munchen', wiki: 'München', tz: 'Europe/Berlin', pop: 1_500_000, landskap: 'stad', former: ['munich', 'münchner'],
    1: [
      'Stadsvapnet visar ett barn i munkkåpa.',
      'Mitt i staden har folk surfat på en å i många år.',
    ],
    2: [
      'Biltillverkaren BMW har sitt huvudkontor här.',
      'Klockspelet på rådhuset här har 32 figurer i naturlig storlek.',
    ],
    3: [
      'Olympiska sommarspelen hölls här år 1972.',
      'Här finns Deutsches Museum.',
    ],
    4: [
      'Fotbollsarenan Allianz Arena ligger här.',
      'Staden är huvudstad i förbundslandet Bayern.',
      'Oktoberfest hålls här, och den börjar i september.',
    ],
    sista: 'i södra Tyskland',
  },
  {
    id: 'hamburg', wiki: 'Hamburg', tz: 'Europe/Berlin', pop: 1_900_000, landskap: 'hav', former: ['hamburgare'],
    1: [
      'Fiskmarknaden här har hållits varje söndagsmorgon sedan 1703.',
      'Världens största modelljärnväg finns här.',
      'The Beatles spelade på klubbarna här innan de blev kända.',
    ],
    2: [
      'Staden har 2 500 broar, fler än Venedig och Amsterdam tillsammans.',
      'Ansgar sändes bland annat härifrån ut på mission.',
    ],
    3: [
      'Nyhetsmagasinet Der Spiegel görs här.',
      'Härifrån reste många emigranter till Amerika.',
    ],
    4: [
      'Konserthuset Elbphilharmonie ligger här.',
      'Nöjesgatan Reeperbahn ligger här.',
      'Staden ligger vid floden Elbe i norra delen av landet.',
    ],
    sista: 'i Tysklands största hamnstad',
  },
  {
    id: 'florens', wiki: 'Florens', tz: 'Europe/Rome', pop: 360_000, landskap: 'stad', former: ['firenze', 'florentinsk', 'florentin'],
    1: [
      'En berömd sjuksköterska föddes här och fick stadens namn.',
      'Glassen sägs ha uppfunnits vid hovet här.',
    ],
    2: [
      'Han som skrev Pinocchio föddes här.',
      'Här står Michelangelos staty av David.',
      'En bro här är full av små guldsmedsbutiker.',
    ],
    3: [
      'Bankirfamiljen Medici kom till makten här år 1434.',
      'Mellan 1865 och 1870 var staden landets huvudstad.',
    ],
    4: [
      'Staden räknas som renässansens och humanismens vagga.',
      'Floden Arno rinner genom staden.',
      'Fotbollslaget Fiorentina grundades här år 1926.',
    ],
    sista: 'i Toscanas huvudstad',
  },
  {
    id: 'neapel', wiki: 'Neapel', tz: 'Europe/Rome', pop: 910_000, landskap: 'hav', former: ['napoli', 'napolitansk'],
    1: [
      'Staden grundades av greker från Kyme.',
      'Härifrån går färjor till Tunisien.',
      'Under gatorna ligger gamla grekiska tunnlar som går att besöka.',
    ],
    2: [
      'Här kan man betala en kaffe åt en okänd.',
      'Fotbollsarenan här är uppkallad efter Maradona.',
    ],
    3: [
      'Staden ligger nära vulkanen Vesuvius.',
      'Härifrån går båten till ön Capri.',
    ],
    4: [
      'Staden räknas traditionellt som pizzans hemstad.',
      'Det här är landets tredje största stad.',
    ],
    sista: 'i södra Italien',
  },
  {
    id: 'madrid', wiki: 'Madrid', tz: 'Europe/Madrid', pop: 3_300_000, landskap: 'stad', former: ['madrilen'],
    1: [
      'Staden grundades på 800-talet som en morisk by.',
      'Staden var Europas kulturhuvudstad år 1992.',
      'Världens äldsta restaurang ligger här, öppen sedan 1725.',
      'Stadens symbol är en björn vid ett träd.',
    ],
    2: [
      'Under inbördeskriget var staden republikanernas starkaste fäste.',
      'På nyår äter alla tolv vindruvor till klockslagen på torget här.',
      'Alla vägar i landet mäts från en platta på ett torg här.',
    ],
    3: [
      'Staden har ett av världens tio största tunnelbanesystem.',
      'Staden är navet i landets nät för höghastighetståg.',
    ],
    4: [
      'Här finns några av Europas förnämsta konstmuseer.',
      'En av världens främsta fotbollsklubbar har sitt hem här.',
      'Här ligger konstmuseet Pradomuseet.',
    ],
    sista: 'i Spaniens huvudstad',
  },
  {
    id: 'sevilla', wiki: 'Sevilla', tz: 'Europe/Madrid', pop: 680_000, landskap: 'stad', former: ['sevillan'],
    1: [
      'Enligt mytologin grundades staden av halvguden Herkules.',
      'En enorm träkonstruktion här kallas svamparna.',
    ],
    2: [
      'Christofer Columbus gravvård finns här.',
      'Gatorna här kantas av apelsinträd med sur frukt.',
      'På somrarna blir det ofta över 40 grader här.',
    ],
    3: [
      'Staden hade monopol på handeln med kolonierna i Nya världen.',
      'Operorna Figaros bröllop och Carmen utspelar sig här.',
    ],
    4: [
      'Världsutställningen hölls här år 1992.',
      'Fotbollsklubben Real Betis har sitt hem här.',
      'Giraldatornet är stadens mest kända byggnad.',
      'Staden är känd för flamenco och tapas.',
    ],
    sista: 'i Andalusiens huvudstad',
  },
  {
    id: 'porto', wiki: 'Porto', tz: 'Europe/Lisbon', pop: 230_000, landskap: 'hav', former: [],
    1: [
      'Författaren till Harry Potter jobbade som lärare här.',
      'En bokhandel här är så populär att den tar inträde.',
    ],
    2: [
      'Henrik Sjöfararen föddes här.',
      'Invånarna här kallas komagsätare.',
      'En av broarna här ritades av Gustave Eiffels kompanjon.',
    ],
    3: [
      'Stadens historiska centrum finns på Unescos världsarvslista.',
    ],
    4: [
      'Staden är känd för sin export av portvin.',
      'Staden ligger nära floden Douros mynning.',
    ],
    sista: 'i Portugals näst största stad',
  },
  {
    id: 'marseille', wiki: 'Marseille', tz: 'Europe/Paris', pop: 870_000, landskap: 'hav', former: [],
    1: [
      'Under järnvägsstationen har man hittat bosättningar från omkring 6000 före Kristus.',
      'I en roman sitter greven av Monte Cristo fången på en ö här.',
    ],
    2: [
      'Grekiska kolonisatörer grundade staden under namnet Massalia.',
      'Staden var Europas kulturhuvudstad år 2013.',
      'Fotbollsspelaren Zinédine Zidane växte upp här.',
    ],
    3: [
      'En känd tvål har tillverkats här i mer än 600 år.',
      'Fisksoppan bouillabaisse kommer härifrån.',
    ],
    4: [
      'Fotbollslaget här är ett av landets mest framgångsrika.',
      'Det här är landets näst största stad.',
      'Härifrån går färjor till Korsika och Algeriet.',
    ],
    sista: 'i Frankrikes största hamnstad',
  },
  {
    id: 'dubrovnik', wiki: 'Dubrovnik', tz: 'Europe/Zagreb', pop: 42_000, landskap: 'hav', former: [],
    1: [
      'Här finns både en synagoga och en serbisk-ortodox kyrka.',
      'Ett apotek här öppnade redan år 1317.',
      'Slavhandeln förbjöds här redan år 1416.',
    ],
    2: [
      'Staden var en gång en aristokratisk republik.',
      'Staden gav skydd åt flyktingar av alla nationer.',
      'Lord Byron kallade staden Adriatiska havets pärla.',
    ],
    3: [
      'Stadsmuren är upp till sex meter tjock.',
      'Här går man runt hela stan uppe på muren.',
    ],
    4: [
      'Tv-serien Game of Thrones spelades in här.',
      'En linbana går upp till berget Srđ.',
      'Staden ligger i sydligaste Dalmatien.',
    ],
    sista: 'i Kroatien, vid Adriatiska havet',
  },
  {
    id: 'jerusalem', wiki: 'Jerusalem', tz: 'Asia/Jerusalem', pop: 980_000, landskap: 'berg', former: [],
    1: [
      'Olivträden här kan vara över 2 000 år gamla.',
      'Husen här måste enligt lag kläs i stadens egen ljusa sten.',
    ],
    2: [
      'Klippdomen byggdes här mellan åren 687 och 691.',
      'Den gamla staden här är delad i fyra kvarter.',
    ],
    3: [
      'Här lät kung Salomo bygga templet.',
      'I en mur här sticker folk in lappar med önskningar.',
    ],
    4: [
      'Al-Aqsamoskén byggdes här år 638.',
      'Här finns Jesu tårars kyrka.',
      'Staden är helig för tre religioner.',
    ],
    sista: 'i staden med Klagomuren',
  },
  {
    id: 'marrakech', wiki: 'Marrakech', tz: 'Africa/Casablanca', pop: 930_000, landskap: 'oken', former: [],
    1: [
      'Söder och öster om staden finns oliv- och palmlundar.',
      'Modeskaparen Yves Saint Laurent räddade en blå trädgård här.',
    ],
    2: [
      'El-Badi-palatset här byggdes på 1500-talet.',
      'Stadens stora moské har ett 68 meter högt torn.',
      'På torget här sitter ormtjusare och berättare varje kväll.',
    ],
    3: [
      'Staden är en av landets fyra kungastäder.',
      'Staden kallas den röda staden.',
    ],
    4: [
      'Marknadsplatsen Djema el-Fna ligger här.',
      'Medinan omges av en 12 kilometer lång ringmur.',
      'Staden ligger vid foten av Atlasbergen.',
      'Staden har smeknamnet Söderns pärla.',
    ],
    sista: 'i Marocko',
  },
  {
    id: 'kapstaden', wiki: 'Kapstaden', tz: 'Africa/Johannesburg', pop: 4_700_000, landskap: 'hav', former: [],
    1: [
      'Här finns en koloni av glasögonpingviner.',
      'Här finns en station för den lyxiga Blue Train.',
      'Här fick en människa för första gången ett nytt hjärta.',
    ],
    2: [
      'Nederländaren Jan van Riebeeck etablerade en spaningsstation här.',
      'Staden är den lagstiftande huvudstaden i landet.',
      'Nelson Mandela satt fången på en ö utanför staden.',
    ],
    3: [
      'Staden kallas även för moderstaden.',
    ],
    4: [
      'Staden är huvudort för Västra Kapprovinsen.',
      'Staden ligger på Atlantkusten.',
      'Berget ovanför staden är platt som ett bord.',
    ],
    sista: 'i Sydafrika, vid foten av Taffelberget',
  },
  {
    id: 'dubai', wiki: 'Dubai', tz: 'Asia/Dubai', pop: 3_600_000, landskap: 'oken', former: [],
    1: [
      'En tunnelbana här byggdes mest på pelare ovan mark.',
      'Här är urdu, hindi och farsi vanliga språk.',
      'Polisen här har kört Lamborghini och Ferrari.',
      'Här går det att åka skidor inomhus när det är 40 grader ute.',
    ],
    2: [
      'En motorväg här är på vissa sträckor 14-filig.',
      'Här byggdes världens största byggda hamn på 1970-talet.',
    ],
    3: [
      'Här hölls en världsutställning för första gången i Mellanöstern.',
    ],
    4: [
      'Här står världens högsta byggnad, 828 meter hög.',
      'Här ligger konstgjorda öar formade som palmer.',
      'Det här är det folkrikaste emiratet.',
    ],
    sista: 'i Förenade Arabemiraten, vid Persiska viken',
  },
  {
    id: 'mumbai', wiki: 'Mumbai', tz: 'Asia/Kolkata', pop: 12_500_000, landskap: 'hav', former: ['bombay'],
    1: [
      'Staden bestod ursprungligen av sju mindre öar.',
      'Här har bud kört hemlagad lunch till kontoren i över hundra år.',
    ],
    2: [
      'Området gavs i hemgift till kung Karl II av England 1661.',
      'Här står ett hus med 27 våningar för en enda familj.',
    ],
    3: [
      'Staden är delstatshuvudstad i Maharashtra.',
      'Staden bytte namn år 1995.',
    ],
    4: [
      'Här är den indiska filmindustrin Bollywood koncentrerad.',
      'Här finns en stor slum som heter Dharavi.',
    ],
    sista: 'i Indiens största stad',
  },
  {
    id: 'bangkok', wiki: 'Bangkok', tz: 'Asia/Bangkok', pop: 10_500_000, landskap: 'stad', former: [],
    1: [
      'Stadens vapen visar guden Indra på en vit elefant.',
      'Stadens fulla namn är ett av världens längsta, med 168 bokstäver.',
    ],
    2: [
      'Här finns landets kungs officiella residens.',
      'Utanför staden ligger en marknad mitt på ett järnvägsspår.',
    ],
    3: [
      'Här finns kanaler som kallas klong.',
      'Här finns ett stort torg som heter Sanam Luang.',
    ],
    4: [
      'Staden ligger vid floden Chao Phraya.',
      'Det här är en av världens mest besökta städer.',
    ],
    sista: 'i Thailands huvudstad',
  },
  {
    id: 'hanoi', wiki: 'Hanoi', tz: 'Asia/Ho_Chi_Minh', pop: 8_000_000, landskap: 'stad', former: [],
    1: [
      'Varje skrå hade förr sin egen gata för sina varor.',
      'På en gata här går tåget en halvmeter från husväggarna.',
      'Här dricker man kaffe med vispat ägg.',
    ],
    2: [
      'I en sjö här bodde länge en helig jättesköldpadda.',
      'Här spelas dockteater i vatten.',
    ],
    3: [
      'Staden var huvudstad i det franska protektoratet Tonkin från 1883.',
      'Staden är landets näst största stad.',
    ],
    4: [
      'Här ligger Ho Chi Minhs mausoleum.',
      'Sjön Hoan Kiem ligger mitt i staden.',
      'Staden ligger vid Röda floden.',
    ],
    sista: 'i Vietnams huvudstad',
  },
  {
    id: 'singapore', wiki: 'Singapore', tz: 'Asia/Singapore', pop: 5_900_000, landskap: 'hav', former: ['singaporian'],
    1: [
      'Här sjungs nationalsången på malajiska.',
      'Vanligt tuggummi får inte säljas här.',
    ],
    2: [
      'Här bor 84 procent av invånarna i offentligägda bostäder.',
      'På flygplatsen här rinner ett vattenfall inomhus.',
      'Ett hotell här har en pool på 57:e våningen.',
    ],
    3: [
      'Landet arrangerade de olympiska sommarspelen för ungdomar 2010.',
    ],
    4: [
      'Platsen kallas Lejonstaden.',
      'Här finns shoppinggatan Orchard Road.',
      'Platsen ligger vid Malackahalvöns sydspets.',
      'Det här är både en stad och ett land.',
    ],
    sista: 'i en stadsstat i Sydostasien',
  },
  {
    id: 'hongkong', wiki: 'Hongkong', tz: 'Asia/Hong_Kong', pop: 7_500_000, landskap: 'hav', former: ['hong kong'],
    1: [
      'Platsen har en yta något mindre än Ölands.',
      'Här finns världens längsta rulltrappa utomhus.',
      'Här finns fler skyskrapor än i någon annan stad.',
    ],
    2: [
      'Namnet på platsen betyder den doftande hamnen.',
      'Filmstjärnan Bruce Lee växte upp här.',
    ],
    3: [
      'Officiella språk är kantonesiska och engelska.',
      'Staden var brittisk fram till 1997.',
    ],
    4: [
      'En bergbana går härifrån upp till Victoria Peak.',
      'Staden ligger vid Pärlflodens mynning.',
      'Staden är en av Kinas två särskilda administrativa regioner.',
    ],
    sista: 'i en före detta brittisk koloni i södra Kina',
  },
  {
    id: 'peking', wiki: 'Peking', tz: 'Asia/Shanghai', pop: 21_000_000, landskap: 'stad', former: ['beijing'],
    1: [
      'Här har både sommar-OS och vinter-OS hållits.',
      'En arena här ser ut som ett fågelbo.',
    ],
    2: [
      'Här finns ett klocktorn med en över 50 ton tung klocka.',
      'Stadens gamla gränder kallas hutong.',
    ],
    3: [
      'Här äter man anka i tunna pannkakor.',
    ],
    4: [
      'Här finns Himmelska fridens torg.',
      'Här ligger Förbjudna staden, ett kejsarpalats från Mingdynastin.',
      'Stadens tunnelbana är ett av världens största system.',
      'Härifrån åker turister till den kinesiska muren.',
    ],
    sista: 'i Kinas huvudstad',
  },
  {
    id: 'seoul', wiki: 'Seoul', tz: 'Asia/Seoul', pop: 9_400_000, landskap: 'stad', former: [],
    1: [
      'Det finns inga kinesiska tecken bakom stadens namn.',
      'På 1400-talet uppfann kungen här ett eget alfabet.',
    ],
    2: [
      'Staden blev den första i Östasien med elektricitet.',
      'Staden var en spelplats för fotbolls-VM 2002.',
      'En låt om en stadsdel här fick först en miljard visningar på Youtube.',
    ],
    3: [
      'Här hölls olympiska sommarspelen 1988.',
      'Här har World Taekwondo Federation sitt säte.',
      'Härifrån kommer popgruppen BTS.',
    ],
    4: [
      'Staden ligger i en sänka vid Hanfloden.',
      'Staden ligger nära gränsen mot Nordkorea.',
    ],
    sista: 'i Sydkoreas huvudstad',
  },
  {
    id: 'kyoto', wiki: 'Kyoto', tz: 'Asia/Tokyo', pop: 1_450_000, landskap: 'stad', former: ['kioto'],
    1: [
      'Nintendo grundades här år 1889 och gjorde kortlekar.',
      'I ett slott här kvittrar golvet när någon smyger.',
    ],
    2: [
      'Staden skonades i stort från bombräder under andra världskriget.',
      'Ett klimatavtal från 1997 har fått namn efter staden.',
      'Här finns en promenad som heter Filosofens väg.',
    ],
    3: [
      'Här finns mer än 1 600 buddhisttempel och shintohelgedomar.',
      'Staden var huvudstad före Tokyo från 794 till 1868.',
    ],
    4: [
      'Här ligger templet Guldpaviljongen.',
      'I stadsdelen Gion kan man se geishor.',
      'Tusentals röda portar leder upp till en helgedom här.',
    ],
    sista: 'i Japans gamla kejsarstad',
  },
  {
    id: 'melbourne', wiki: 'Melbourne', tz: 'Australia/Melbourne', pop: 5_000_000, landskap: 'hav', former: [],
    1: [
      'En hästkapplöpning här får landet att stanna varje november.',
      'Grundaren köpte mark av aboriginer genom ett omstritt fördrag.',
      'Träden här har egna mejladresser, och folk skriver till dem.',
    ],
    2: [
      'Guldrushen gjorde staden viktig under andra halvan av 1800-talet.',
      'Staden var landets huvudstad från 1901 till 1927.',
      'Världens första långfilm spelades in här år 1906.',
    ],
    3: [
      'Staden är huvudstad i delstaten Victoria.',
      'Här finns världens största spårvägsnät.',
    ],
    4: [
      'Staden ligger vid Port Phillip Bay.',
      'Tennisturneringen Australian Open spelas här varje januari.',
      'Staden ligger vid floden Yarra.',
    ],
    sista: 'i Australiens näst största stad',
  },
  {
    id: 'auckland', wiki: 'Auckland', tz: 'Pacific/Auckland', pop: 1_700_000, landskap: 'hav', former: [],
    1: [
      'Staden ligger 37 grader syd om ekvatorn.',
      'Härifrån är det närmare till Sydpolen än till Sverige.',
      'Staden är byggd på ungefär femtio vulkaner.',
    ],
    2: [
      'Han som var först på Mount Everest föddes här.',
      'Från ett torn här kan man hoppa i lina från 192 meter.',
    ],
    3: [
      'Maorierna kom hit runt år 1350.',
      'Rugbylaget All Blacks spelar ofta här.',
    ],
    4: [
      'Staden ligger på en smal landtunga mellan två hav.',
      'Staden ligger på den nordvästra delen av Nordön.',
      'Staden kallas seglens stad.',
    ],
    sista: 'i Nya Zeelands största stad',
  },
  {
    id: 'honolulu', wiki: 'Honolulu', tz: 'Pacific/Honolulu', pop: 350_000, landskap: 'hav', former: [],
    1: [
      'Ett svenskt konsulat upprättades här sommaren 1852.',
      'Här öppnade Nordamerikas första roterande restaurang.',
      'Stadsbussarna här heter helt enkelt TheBus.',
    ],
    2: [
      'Det kungliga palatset finns fortfarande kvar här.',
      'Här står landets enda kungliga palats.',
      'En simmare härifrån gjorde surfing känt i hela världen.',
    ],
    3: [
      'Staden är huvudstad och största stad i sin delstat.',
      'Barack Obama föddes här.',
    ],
    4: [
      'Flottbasen Pearl Harbor ligger strax väster om staden.',
      'Här ligger stranden Waikiki.',
      'Vulkankratern Diamond Head reser sig vid stranden.',
    ],
    sista: 'på Hawaii, mitt i Stilla havet',
  },
  {
    id: 'san-francisco', wiki: 'San Francisco', tz: 'America/Los_Angeles', pop: 810_000, landskap: 'hav', former: [],
    1: [
      'Firman som började sälja jeans grundades här.',
      'Stadens kinesiska kvarter är ett av Nordamerikas äldsta.',
      'Lyckokakan sägs ha serverats först i en japansk trädgård här.',
    ],
    2: [
      'En jordbävning och bränder förstörde stora delar av staden 1906.',
      'Staden växte snabbt under guldrushen 1849.',
      'FN-stadgan undertecknades här 1945.',
    ],
    3: [
      'Här ligger fängelseön Alcatraz.',
      'Här går kabelspårvagnar uppför branta backar.',
    ],
    4: [
      'Staden är byggd på ett fyrtiotal kullar.',
      'Silicon Valley ligger söder om staden.',
      'Gatan Lombard Street är känd för sina tvära kurvor.',
    ],
    sista: 'i Kalifornien, vid Golden Gate',
  },
  {
    id: 'chicago', wiki: 'Chicago', tz: 'America/Chicago', pop: 2_700_000, landskap: 'stad', former: [],
    1: [
      'Stadens flagga har fyra röda stjärnor.',
      'Här finns en stadsdel med flera svenska butiker.',
      'En gång om året färgas floden här grön.',
      'Här byggdes en av världens första skyskrapor.',
    ],
    2: [
      'Här möts 41 järnvägslinjer med omkring 1500 tåg per dygn.',
      'En stor brand förstörde en stor del av staden.',
      'Det första pariserhjulet snurrade här år 1893.',
    ],
    3: [
      'Här uppstod musikstilen house.',
      'Här arrangerades en världsutställning år 1893.',
      'Basketlaget Bulls spelar här.',
    ],
    4: [
      'Stadens centrum kallas the Loop.',
      'Staden ligger vid Lake Michigan.',
      'Staden är ett av USA:s främsta centrum för blues.',
    ],
    sista: 'i USA:s tredje största stad',
  },
  {
    id: 'new-orleans', wiki: 'New Orleans', tz: 'America/Chicago', pop: 380_000, landskap: 'hav', former: [],
    1: [
      'Staden skyddas av stora vallar och kraftiga pumpar.',
      'Här begravs de döda ovan jord, för marken är så blöt.',
    ],
    2: [
      'Staden ingick i det så kallade Louisianaköpet år 1803.',
      'Staden ligger delvis under havsytans nivå.',
      'På väg hem från en begravning spelar orkestern glad musik här.',
    ],
    3: [
      'Staden är känd som jazzens och Louis Armstrongs födelseort.',
      'Staden anlades 1718 mellan Mississippifloden och Lake Pontchartrain.',
    ],
    4: [
      'Här finns den historiska stadsdelen French Quarter.',
      'Här firas den stora karnevalen Mardi Gras.',
      'Orkanen Katrina översvämmade staden år 2005.',
    ],
    sista: 'i Louisiana, nära Mississippiflodens mynning',
  },
  {
    id: 'mexico-city', wiki: 'Mexico City', tz: 'America/Mexico_City', pop: 9_200_000, landskap: 'berg', former: [],
    1: [
      'Tunnelbanans stationer har symboler för att hjälpa analfabeter.',
      'Staden har omkring 160 museer.',
      'Staden är byggd på en uttorkad sjö.',
    ],
    2: [
      'Här finns huset där Lev Trotskij mördades år 1940.',
      'Markytan sjunker här när grundvattnet pumpas upp.',
    ],
    3: [
      'Staden var värdort för olympiska sommarspelen 1968.',
      'Staden grundlades 1326 med namnet Tenochtitlán.',
      'Efter en Bond-film började staden ha en parad för de döda.',
    ],
    4: [
      'Enligt legenden såg aztekerna en örn äta en orm här.',
      'Staden ligger på en platå omkring 2 300 meter över havet.',
    ],
    sista: 'i Mexikos huvudstad',
  },
  {
    id: 'havanna', wiki: 'Havanna', tz: 'America/Havana', pop: 2_100_000, landskap: 'hav', former: ['habana'],
    1: [
      'Här finns bussar som kallas kameler.',
      'Här finns en gata med beläggning av trä.',
      'Staden brändes av sjörövare 1538 och plundrades 1553.',
    ],
    2: [
      'Staden blev känd som Latinamerikas Las Vegas.',
      'Ernest Hemingway bodde och skrev här i många år.',
    ],
    3: [
      'Många barer och spelhus stängdes efter revolutionen.',
      'Härifrån kommer världens mest kända cigarrer.',
    ],
    4: [
      'Strandpromenaden Malecón löper längs havet här.',
      'Gamla amerikanska bilar från 1950-talet är vanliga på gatorna.',
      'Staden är landets största stad.',
    ],
    sista: 'i Kubas huvudstad',
  },
  {
    id: 'buenos-aires', wiki: 'Buenos Aires', tz: 'America/Argentina/Buenos_Aires', pop: 3_100_000, landskap: 'stad', former: [],
    1: [
      'Här finns gatstenar som segelfartyg använde som barlast.',
      'Evert Taube skrev om Fritiof Anderssons äventyr på avenyn Paseo Colón.',
      'En bokhandel här ligger i en gammal teater.',
    ],
    2: [
      'Stadens mest berömda fotbollslag spelar i svenska färger.',
      'En gata här är 14 filer bred.',
    ],
    3: [
      'Här finns en av världens viktigaste operascener.',
      'Påven Franciskus föddes här.',
    ],
    4: [
      'Presidentpalatset här heter Casa Rosada och är rosa.',
      'Tangon växte fram i hamnkvarteren här.',
    ],
    sista: 'i Argentinas huvudstad',
  },
  {
    id: 'vancouver', wiki: 'Vancouver', tz: 'America/Vancouver', pop: 660_000, landskap: 'hav', former: [],
    1: [
      'Ett bibliotek här efterliknar Colosseum i Rom.',
      'Miljöorganisationen Greenpeace grundades här.',
      'En klocka här går på ånga och visslar varje kvart.',
    ],
    2: [
      'Den transkanadensiska järnvägen fick sin ändstation här.',
      'Här finns Nordamerikas tredje största centrum för filmproduktion.',
      'Sushirullen med avokado sägs ha uppfunnits här.',
    ],
    3: [
      'Här hölls olympiska vinterspelen 2010.',
      'Hamnen här är den största i Kanada.',
    ],
    4: [
      'Staden har smeknamnet Hollywood North.',
      'Staden ligger i Kanadas sydvästra hörn.',
      'Här ligger den stora stadsparken Stanley Park.',
    ],
    sista: 'i Kanada, vid Stilla havet',
  },
];
