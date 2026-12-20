// Resmålen i vuxenresorna. Varje resmål har fakta på fem nivåer:
//   1 och 2: för 10 och 8 poäng, svåra och utan namn som avslöjar
//   3: för 6 poäng, efter ledtråden som räknas ut (sol, klocka eller Säffle-måttet)
//   4: för 4 poäng, det de flesta känner till
//   sista: vad platsen är, efter avståndet från Säffle i 2-poängsledtråden
// En ledtråd består av upp till tre fakta ur sin nivå, som visas och läses som trådar, en i taget
// (THREADS och THREAD_WORDS i game.js). Vilka fakta som kommer med lottas, så att resan varierar.
// Varje faktum är en mening på högst 16 ord. Tre fakta ur nivå 1, 2 och 4 ska rymmas på 30 ord, och
// ett faktum ur nivå 3 ska rymmas bredvid den uträknade ledtråden.
//
// Fakta är kontrollerade mot resmålets artikel i svenska Wikipedia (Kiwix, juli 2026). De flesta som
// lades till i december 2026 skrevs först av den lokala modellen (Gemma) ur artikeln, med den mening
// som uppgiften bygger på. Varje sådan uppgift är läst mot sin mening och vid behov omskriven.
// Från 10 december 2026 granskas utkasten också av en annan Claude-modell (Haiku) mot sin mening, och
// den lokala modellen får gissa resmålet ur varje faktum för 10 poäng. Gissar den rätt flyttas faktumet till 8 poäng.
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
      'Här finns ett institut för rymdfysik.',
      'Förr fraktades malmen härifrån med renslädar.',
    ],
    2: [
      'Malmen härifrån fraktas med tåg till hamnarna i Luleå och Narvik.',
      'Stadens kyrka flyttades i ett stycke till ett nytt centrum år 2025.',
      'Vinnaren av Idol år 2006 kom härifrån.',
      'Hjalmar Lundbohm räknas som stadens grundare.',
      'Orten blev municipalsamhälle den 23 december 1908.',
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
      'En av stadens tidiga skolor låg vid S:t Jacobs kapell.',
    ],
    2: [
      'Varje sommar klär sig tusentals människor här i medeltidskläder under en hel vecka.',
      'Här präglades egna mynt redan omkring år 1140.',
      'En dansk kung brandskattade staden år 1361.',
      'År 1161 bekräftade Henrik Lejonet av Sachsen handelsrättigheter för öns köpmän.',
      'Stadens äldsta kända byggnad är ett torn vid gamla hamnen från 1100-talet.',
    ],
    3: [
      'Staden är en av Skandinaviens bäst bevarade medeltidsstäder.',
      'Staden finns på Unescos världsarvslista sedan 1995.',
    ],
    4: [
      'Staden kallas rosornas och ruinernas stad.',
      'Hit åker man färja från Nynäshamn eller Oskarshamn.',
      'Här hölls den första Almedalsveckan år 1968.',
      'Staden är residensstad i Gotlands län.',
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
      'Här finns elva platser med hällristningar.',
      'Staden är ensam i sitt land om ett vedertaget engelskt namn.',
    ],
    2: [
      'Här rullade den första serietillverkade Volvon ut år 1927.',
      'Här finns en fiskhall som ser ut som en kyrka.',
      'Här har Hasselblad och SKF sitt ursprung.',
      'Under 1800-talet fick staden smeknamnet Lilla London.',
      'Postgatan, förr Sillgatan, var emigranternas stora samlingsplats här.',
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
      'Kommunens högsta punkt heter Högdalstoppen.',
    ],
    2: [
      'Här delas Nobelpriset ut den 10 december, utom fredspriset.',
      'Här står ett regalskepp som sjönk på sin första resa år 1628.',
      'Enligt traditionen grundades staden av Birger jarl.',
      'Under Gustav III grundades Kungliga Operan här.',
      'Klimatet ger samma odlingszon som i Skånes inland.',
      'Med 1634 års regeringsform blev staden formellt huvudstad.',
      'Staden växte tidigt på handel med järn från Bergslagens gruvor.',
      'En förkastningsbrant löper vid Skinnarviksbergen och Stadsgården.',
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
      'Efter en brand år 1624 flyttades staden västerut.',
      'Arkeologer har hittat kristna gravar här från före år 1000.',
      'Stadens namn kan betyda ungefär slätten vid åsen.',
      'Hamnen har en sammanlagd kajlängd på drygt 13 kilometer.',
    ],
    2: [
      'Här delas Nobels fredspris ut varje år i december.',
      'Operahuset här har ett tak som man kan promenera upp på.',
      'Skolfartyget från tv-serien Onedinlinjen har sin hemmahamn här.',
      'Staden grundades omkring år 1000.',
      'Norr om staden ligger det stora skogsområdet Nordmarka.',
    ],
    3: [
      'År 2007 bedömdes staden vara världens dyraste.',
      'Staden blev huvudstad redan år 1299.',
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
      'Ett planeringsunderlag för staden, Fingerplanen, togs fram redan 1947.',
    ],
    2: [
      'Sagoförfattaren H.C. Andersen bodde här större delen av sitt liv.',
      'Kungafamiljen bor här i ett slott med fyra likadana palats.',
      'Staden brann ned både år 1728 och år 1795.',
      'Staden blev officiellt landets huvudstad år 1536.',
      'En pestepidemi drabbade staden år 1711.',
      'Engelska flottan bombarderade staden år 1807.',
    ],
    3: [
      'Här grundades ett universitet år 1479.',
      'Rester av en borg från 1160-talet ligger under ett slott.',
    ],
    4: [
      'En liten sjöjungfru av brons sitter här på en sten vid vattnet.',
      'Längs kanalen Nyhavn står färgglada gamla hus.',
      'Sedan år 2000 går en bro härifrån till Malmö.',
      'Staden ligger vid Öresund, på öarna Själland och Amager.',
      'Här sitter landets parlament, Folketinget.',
    ],
    sista: 'i Danmarks huvudstad',
  },
  {
    id: 'reykjavik', wiki: 'Reykjavik', tz: 'Atlantic/Reykjavik', pop: 140_000, landskap: 'berg', former: [],
    1: [
      'Här möttes Reagan och Gorbatjov år 1986 i ett vitt trähus.',
      'Staden värms till stor del med varmt vatten ur marken.',
      'Staden grundades som en officiell handelsstad år 1786.',
      'En flod här är ett av landets främsta laxfiskeområden.',
      'På 1750-talet byggdes här flera hus för ylleindustrin.',
      'Två kullar mitt i staden verkar vara rester av sköldvulkaner.',
    ],
    2: [
      'En hög vit kyrka här är formad efter pelare av stelnad lava.',
      'Härifrån åker man på dagsturer till gejsrar och vattenfall.',
      'Under 1920- och 1930-talen var torskfisket stadens huvudnäring.',
      'Staden ligger på södra stranden av bukten Faxaflói.',
      'År 1904 flyttades den verkställande makten till ön där staden ligger.',
    ],
    3: [
      'Stadens namn betyder ungefär rökarnas vik.',
      'Här återupprättades Alltinget år 1845.',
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
      'Här ligger Europas näst största stadspark.',
    ],
    2: [
      'Enligt sägnen grundades staden år 753 före vår tideräkning.',
      'Här kastar man ett mynt över axeln i en fontän för att få komma tillbaka.',
      'Här finns Europas största universitet, grundat år 1303.',
      'Staden är säte för tre av FN:s fackorgan.',
      'Staden plundrades och brändes år 1527 av Karl V:s styrkor.',
      'Kejsar Konstantin vann ett slag vid en bro norr om staden år 312.',
    ],
    3: [
      'Staden kallas den eviga staden.',
      'Enligt traditionen är apostlarna Petrus och Paulus begravda här.',
      'Stadens främsta järnvägsstation heter Stazione Termini.',
    ],
    4: [
      'Mitt i staden ligger världens minsta land.',
      'Här står en arena där gladiatorer slogs.',
      'Floden Tibern rinner genom staden.',
      'Staden har varit landets huvudstad sedan 1871.',
    ],
    sista: 'i Italiens huvudstad',
  },
  {
    id: 'paris', wiki: 'Paris', tz: 'Europe/Paris', pop: 2_100_000, landskap: 'stad', former: ['parisisk', 'parisare'],
    1: [
      'Här ligger en kyrkogård där både Chopin och Jim Morrison är begravda.',
      'Stadens tunnelbana öppnade år 1900, under en världsutställning.',
      'Staden delas in i 20 arrondissement.',
      'Romarna grundade staden under namnet Lutetia.',
    ],
    2: [
      'Här finns ett konstmuseum i en gammal järnvägsstation.',
      'En katedral här brann år 2019 och har byggts upp igen.',
      'Här finns huvudkontoren för OECD och Unesco.',
      'Här finns en botanisk trädgård som heter Jardin des Plantes.',
      'Universitetet här grundades tidigt på 1100-talet och är ett av världens äldsta.',
      'Staden befriades av motståndsrörelsen och amerikanska styrkor den 25 augusti 1944.',
      'Under 1600- och 1700-talen var staden Europas kulturella huvudstad.',
      'Här ligger en park som heter Parc Montsouris.',
    ],
    3: [
      'Staden anses vara modets och gastronomins huvudstad.',
      'Franska revolutionen började här när Bastiljen stormades.',
    ],
    4: [
      'Ett järntorn byggdes här till en världsutställning år 1889.',
      'Här hänger Mona Lisa på museum.',
      'Staden ligger vid floden Seine.',
      'Här ligger parken Jardin du Luxembourg.',
      'Staden har långa, breda och raka boulevarder.',
    ],
    sista: 'i Frankrikes huvudstad',
  },
  {
    id: 'london', wiki: 'Tower Bridge', tz: 'Europe/London', pop: 9_000_000, landskap: 'stad', former: ['londonbo'],
    1: [
      'Nollmeridianen går genom en av stadens stadsdelar.',
      'Här har olympiska sommarspelen hållits tre gånger.',
      'Ett av stadens smeknamn är The Big Smoke.',
      'En klaffbro här väger cirka 11 000 ton.',
    ],
    2: [
      'Här går världens äldsta tunnelbana, öppnad år 1863.',
      'Kronjuvelerna förvaras här i en gammal borg vid floden.',
      'En brand förstörde en tredjedel av stadskärnan år 1666.',
      'En känd bro här fick sitt kungliga öppnande den 30 juni 1894.',
      'Klaffarna på en bro här drevs först med ånga och är nu eldrivna.',
      'I ena tornet på en bro här finns ett museum för ångmaskiner.',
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
      'År 45 f.Kr. blev staden municipium under namnet Felicitas Julia.',
    ],
    2: [
      'Härifrån seglade Vasco da Gama år 1497 för att hitta sjövägen till Indien.',
      'Här går en av Europas längsta broar över en flodmynning.',
      'Staden blev landets huvudstad år 1256.',
      'Under 400-talet erövrades staden av alaner, sveber och visigoter.',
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
      'Det äldsta kända omnämnandet av en ort här gäller Cölln år 1237.',
      'En teori säger att namnet kommer från ett slaviskt ord för björnens ande.',
    ],
    2: [
      'Mitt i staden ligger en ö i floden som är full av museer.',
      'Efter 1685 flyttade många franska hugenotter hit.',
      'Den första järnvägen härifrån gick till Potsdam år 1838.',
      'Stadens universitet grundades år 1810.',
      'Vid mitten av 1300-talet blev staden medlem av hansan.',
      'Den lutherska reformationen genomfördes här år 1539.',
    ],
    3: [
      'Staden var känd för kabaréer och nattliv kring Alexanderplatz.',
      'Floden Spree rinner genom staden.',
    ],
    4: [
      'En mur delade staden mellan 1961 och 1989.',
      'Mitt i staden står Brandenburger Tor.',
      'Gränsstationen Checkpoint Charlie låg här.',
      'Längs boulevarden Unter den Linden står många monumentalbyggnader.',
    ],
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
    1: [
      'Här hölls olympiska sommarspelen år 1992.',
      'Här har man byggt på samma kyrka sedan år 1882.',
      'Där katedralen står byggde romarna ett militärläger.',
    ],
    2: [
      'Gatan La Rambla går genom staden ner till hamnen.',
      'Fotbollsarenan här är den största i Europa.',
      'Landets första ångdrivna väveri öppnade här år 1833.',
      'Under en kort tid var staden visigoternas huvudstad.',
      'På 1300-talet var staden ett av Medelhavets största handelscentra.',
      'Staden blev en lydstat under frankerriket.',
      'Staden breder ut sig mellan mynningarna av floderna Llobregat och Besòs.',
    ],
    3: [
      'Här är både katalanska och spanska officiella språk.',
      'Staden är en av västvärldens mest tätbefolkade storstäder.',
      'År 2015 besökte drygt 8 miljoner turister staden.',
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
      'Stadens botaniska trädgård heter Hortus Botanicus.',
      'Här ligger Artis, en av världens äldsta djurparker.',
    ],
    2: [
      'Här gömde sig en flicka som skrev dagbok under andra världskriget.',
      'Staden har över hundra kilometer kanaler.',
      'Under 1600-talet var staden Europas rikaste.',
      'Många köpmän flyttade hit när Spanien intog Antwerpen år 1585.',
      'Portugisiska judar spelade en stor roll för stadens ekonomi på 1600-talet.',
      'Staden blev ett av världens viktigaste finansiella centra.',
    ],
    3: [
      'Staden räknas som världens mest liberala stad.',
      'Här finns ungefär 165 coffee shops.',
      'Vid torget Waterlooplein finns en stor loppmarknad.',
    ],
    4: [
      'Här cyklar nästan alla, längs kanaler och smala gamla hus.',
      'Stadens kanske mest kända område är red light-distriktet De Wallen.',
      'Här finns van Gogh-museet med många av hans tavlor.',
      'Det finns fler än 700 000 cyklar i staden.',
    ],
    sista: 'i Nederländernas huvudstad',
  },
  {
    id: 'aten', wiki: 'Aten', tz: 'Europe/Athens', pop: 650_000, landskap: 'stad', former: ['atensk', 'atenare'],
    1: [
      'Staden har fått sitt namn efter en gudinna för visdom.',
      'Här hölls de första moderna olympiska spelen, år 1896.',
      'Staden är omgiven av bergen Pateras, Parnes och Pentelikon.',
    ],
    2: [
      'Här föddes demokratin för ungefär 2 500 år sedan.',
      'Inför sommar-OS 2004 byggdes många nya tunnelbanelinjer här.',
      'En antik teater här är delvis uthuggen ur klippan.',
      'Lagstiftaren Solon avskaffade skuldslaveriet här.',
      'Runt staden har en modern ringled, Attiki Odos, byggts.',
      'En tunnelbanestation här pryds av fynd från förhistorisk och antik tid.',
    ],
    3: [
      'Staden är Europas tredje mest befolkningstäta stad.',
      'I antiken förband långa murar staden med hamnen Pireus.',
    ],
    4: [
      'Ett tempel med pelare står på en klippa mitt i staden.',
      'Här ligger det grekiska parlamentet.',
      'Här ligger den gamla stadsdelen Plaka.',
      'Staden ligger nära Saroniska bukten vid Egeiska havet.',
    ],
    sista: 'i Greklands huvudstad',
  },
  {
    id: 'wien', wiki: 'Wien', tz: 'Europe/Vienna', pop: 2_000_000, landskap: 'stad', former: ['wienerbröd', 'wienervals', 'wienare', 'wiener'],
    1: [
      'Här bodde Sigmund Freud i nästan 50 år.',
      'Här finns världens äldsta djurpark som fortfarande är öppen.',
      'Romarna grundade staden på en keltisk bosättning.',
      'Här finns terrassberg som används för vinodling.',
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
      'En av stadens fem stadsdelar kallas också Richmond County.',
    ],
    2: [
      'Tunnelbanan här går dygnet runt.',
      'Mellan 1785 och 1790 var staden landets huvudstad.',
      'En storbrand ödelade 674 byggnader här år 1835.',
      'Vid mitten av 1700-talet var staden centrum för motståndet mot brittiskt styre.',
      'Den stora börskraschen ägde rum här den 24 oktober 1929.',
      'De tidiga invånarna här kallade sig Lenape, områdets folk.',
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
      'Här finns bara en spårvagnslinje kvar, Toden Arakawa.',
    ],
    2: [
      'Här hölls sommar-OS år 2021, ett år senare än planerat.',
      'Vid en gatukorsning här går tusentals människor över samtidigt.',
      'En stor jordbävning drabbade staden år 1923.',
      'Sony och Honda är exempel på företag med säte här.',
      'Rainbow Bridge leder till konstgjorda öar här.',
      'Shinagawa är en av stadens viktiga trafiknoder.',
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
      'En del av staden består av resterna av en befästning från första århundradet.',
    ],
    2: [
      'Här finns ett museum fullt av mumier och faraoners skatter.',
      'Staden anses vara den mest förorenade huvudstaden efter Mexico City.',
      'Med över 500 moskéer kallas staden ibland minareternas stad.',
      'Muslimer tog makten här år 640 efter romarna.',
      'Ahmad ibn Tulun byggde här en ny stadsdel som han kallade Al-Qatai.',
    ],
    3: [
      'Sedan 1980-talet har staden en tunnelbana.',
      'Staden har heta somrar och milda vintrar.',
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
      'År 1842 blev detta landets första officiella stad.',
    ],
    3: [
      'Här finns världens största naturliga hamn.',
      'Väster om staden ligger Blue Mountains.',
    ],
    4: [
      'Ett operahus med tak som ser ut som segel ligger vid hamnen.',
      'Här ligger den berömda stranden Bondi Beach.',
      'Staden ligger vid Tasmanhavet på kontinentens sydöstra kust.',
      'Det här är den folkrikaste staden i sitt land.',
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
    1: ['Staden grundades av greker på 600-talet före Kristus.', 'Nordiska krigare tjänade här som kejsarens livgarde.', 'Staden var huvudstad från år 330 ända till 1923.'],
    2: ['Staden föll efter en belägring år 1453.', 'En järnvägstunnel under sundet här invigdes 2013.', 'Här finns en stor kryddbasar.'],
    4: ['Kyrkan Hagia Sofia byggdes här på 500-talet.', 'Blå moskén invigdes här år 1616.', 'Staden ligger på gränsen mellan Europa och Asien.'],
    sista: 'i Turkiet',
  },
  {
    id: 'bergen', wiki: 'Bergen', tz: 'Europe/Oslo', pop: 290_000, landskap: 'hav', former: ['bergensare', 'bergensk'],
    1: [
      'Staden har två rådhus, och det gamla är från 1500-talet.',
      'En stavkyrka här är återuppbyggd efter en brand år 1992.',
      'Här finns en mätstation för solstrålning vid Langevannet.',
    ],
    2: [
      'Här finns en bergbana som heter Fløibanen.',
      'Här finns en byggnad som heter Håkonshallen.',
      'Enligt traditionen grundades staden år 1070 av kung Olav Kyrre.',
      'Fram till 1200-talet var staden residensstad för landets kungar.',
      'Ett hanseatiskt handelskontor inrättades här år 1360.',
      'På 1600-talet var staden Nordens främsta sjöstad.',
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
      'Staden har omkring 8 000 officiella gatunamn.',
      'Stadens symbolväxt är lönnen och symboldjuret är ekorren.',
      'Här finns över 300 öar och 130 kilometer strandlinje.',
      'Här betecknar ändelsen -skvär en liten stadspark.',
    ],
    2: [
      'Gustav Vasa grundade staden år 1550.',
      'Staden grundades som en rival till hansestaden Reval.',
      'Pesten dödade två tredjedelar av invånarna år 1710.',
      'År 1808 erövrade ryssarna staden, och en brand förstörde stora delar.',
      'Många gatunamn från 1820- och 1830-talen återspeglar den ryska tiden.',
    ],
    3: [
      'Stadens metro öppnade år 1982.',
      'År 2000 var staden en av Europas kulturhuvudstäder.',
    ],
    4: [
      'Staden ligger i landskapet Nyland vid Finska viken.',
      'Här finns en stor affärsgata som heter Alexandersgatan.',
      'Många gator här är uppkallade efter medlemmar av tsarfamiljen.',
    ],
    sista: 'i Finlands huvudstad',
  },
  {
    id: 'tallinn', wiki: 'Tallinn', tz: 'Europe/Tallinn', pop: 440_000, landskap: 'hav', former: ['tallinnare'],
    1: [
      'Här finns ett område med gamla trähus som heter Kalamaja.',
      'En kalkstensklippa löper genom staden.',
      'Staden är indelad i åtta administrativa distrikt.',
    ],
    2: [
      'Kollektivtrafiken här är gratis för stadens invånare.',
      'År 1232 bosatte sig ett hundratal hanseatiska köpmän från Visby här.',
      'Hotell Viru blev ett nytt landmärke här år 1972.',
      'Ett tv-torn byggdes här i samband med olympiska spelen 1980.',
    ],
    3: [
      'Här samlades 300 000 människor för den sjungande revolutionen 1988.',
      'Gamla staden här kom upp på Unescos världsarvslista 1997.',
    ],
    4: [
      'Staden var Europas kulturhuvudstad år 2011.',
      'Färjor går härifrån till Stockholm och Sankt Petersburg.',
      'Staden ligger vid Finska viken.',
    ],
    sista: 'i Estlands huvudstad',
  },
  {
    id: 'sankt-petersburg', wiki: 'Sankt Petersburg', tz: 'Europe/Moscow', pop: 5_600_000, landskap: 'stad', former: ['petersburgare', 'leningrad', 'petrograd'],
    1: [
      'En skola här grundades av Handelshögskolan i Stockholm.',
      'Fotbollslaget här vann Uefacupen säsongen 2007–2008.',
      'Ford började utveckla bilar här år 2002.',
    ],
    2: [
      'Ishockeyklubben här vann Gagarin Cup 2015 och 2017.',
      'Staden är slutpunkt för vattenvägen mellan Volga och Östersjön.',
      'Från 1712 till 1918 var staden landets maktcentrum, med ett uppehåll.',
    ],
    3: [
      'Tsar Peter den store grundade staden år 1703.',
      'Staden var landets centrum för moderna västerländska idéer.',
    ],
    4: [
      'Staden ligger där floden Neva mynnar i Finska viken.',
      'Tunnelbanan här öppnade år 1955.',
      'Staden är en av Östersjöns största hamnar.',
    ],
    sista: 'i Rysslands näst största stad',
  },
  {
    id: 'krakow', wiki: 'Kraków', tz: 'Europe/Warsaw', pop: 800_000, landskap: 'stad', former: ['krakow', 'krakau'],
    1: [
      'Staden blev biskopssäte år 1000.',
      'Enligt sägnen grundades staden sedan en drake hade dödats.',
      'En motorväg förbinder staden med grannstaden Katowice.',
    ],
    2: [
      'Här hänger Leonardo da Vincis porträtt av Cecilia Gallerani.',
      'Ett universitet grundades här år 1364, Centraleuropas näst äldsta.',
      'På 1400- och 1500-talen hade staden sin storhetstid som landets huvudstad.',
    ],
    3: [
      'Här finns ett av Europas största torg.',
      'Staden var en gång en del av den österrikiska monarkin.',
    ],
    4: [
      'Här står Mariakyrkan och borgen Wawel.',
      'Stadens gamla kärna finns på Unescos världsarvslista.',
      'Staden är Polens näst största stad.',
    ],
    sista: 'i Polens gamla kungastad',
  },
  {
    id: 'edinburgh', wiki: 'Edinburgh', tz: 'Europe/London', pop: 510_000, landskap: 'stad', former: [],
    1: [
      'Arkitekten James Craig var 22 år när han vann tävlingen om New Town här.',
      'Walter Scott kallade staden Empress of the North.',
      'Ben Jonson kallade staden Britain\'s other eye.',
    ],
    2: [
      'En svensk runsten står i parken Princes Street Gardens.',
      'Filosofen David Humes mausoleum finns här.',
      'Ett gammalt smeknamn är Auld Reekie, efter stanken från öppna kloaker.',
      'Staden har varit huvudstad sedan 1437, då den ersatte Scone.',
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
      'Spårvägen här heter Luas.',
      'Omkring år 140 beskrevs en boplats här som Eblana Civitas.',
      'En vägtull på 1,90 euro infördes på vägen West-Link år 2007.',
    ],
    2: [
      'Stadens namn på iriska är Baile Átha Cliath.',
      'Staden grundades som en vikingabosättning.',
      'Parlamentet flyttades permanent hit efter 1504.',
    ],
    3: [
      'Guinness har bryggts här sedan 1759.',
      'Det äldsta universitetet på ön grundades här på 1500-talet.',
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
      'Här hålls en av världens största ungdomsturneringar i innebandy.',
    ],
    2: [
      'En arena här var värd för VM i ishockey 2004.',
      'Strahovstadion här har plats för 220 000 åskådare.',
      'Franz Kafka föddes här.',
      'En svår översvämning drabbade staden i augusti 2002.',
      'Ett tekniskt universitet grundades här år 1707.',
    ],
    3: [
      'Här finns ett medeltida astronomiskt ur.',
      'Här står en byggnad som kallas det dansande huset.',
    ],
    4: [
      'Staden ligger vid floden Vltava.',
      'Kung Karl IV grundade ett universitet här.',
      'Flygplatsen här kallas Ruzyně.',
    ],
    sista: 'i Tjeckiens huvudstad',
  },
  {
    id: 'budapest', wiki: 'Budapest', tz: 'Europe/Budapest', pop: 1_700_000, landskap: 'stad', former: [],
    1: [
      'Ett svenskt honorärkonsulat öppnade här år 1873.',
      'Här finns en labyrint av grottor som grävdes på medeltiden.',
      'Här finns resterna av en romersk stad från 100-talet.',
    ],
    2: [
      'Tre städer slogs samman till en enda år 1873.',
      'Ett hus här visar historien om två terrorregimer.',
      'Från en kuggstångsbana här kan man byta till Barntåget.',
    ],
    3: [
      'Här finns Europas största synagoga, med plats för 3 000 personer.',
      'Staden är indelad i 23 distrikt efter parisiskt mönster.',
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
      'En stor fotbollsarena ligger i stadsdelen Fröttmaning.',
      'Pendeltågsnätet här har tio linjer.',
    ],
    2: [
      'Hertig Henrik Lejonet grundade en tullstation här vid floden Isar.',
      'Salthandeln fick staden att växa snabbt.',
      'Flera stora teknik- och fordonsföretag har sina huvudkontor här.',
    ],
    3: [
      'Olympiska sommarspelen hölls här år 1972.',
      'Här finns Deutsches Museum.',
    ],
    4: [
      'Fotbollsarenan Allianz Arena ligger här.',
      'Staden är känd för en stor folkfest som hålls varje år.',
      'Staden är huvudstad i förbundslandet Bayern.',
    ],
    sista: 'i södra Tyskland',
  },
  {
    id: 'hamburg', wiki: 'Hamburg', tz: 'Europe/Berlin', pop: 1_900_000, landskap: 'hav', former: ['hamburgare'],
    1: [
      'Fiskmarknaden här har hållits varje söndagsmorgon sedan 1703.',
      'Stadens tv-torn är 271,5 meter högt.',
      'Modeskaparen Jil Sander öppnade sin första butik här.',
    ],
    2: [
      'Staden har 2 500 broar, fler än Venedig och Amsterdam tillsammans.',
      'Stadens handelskammare från 1665 är landets äldsta.',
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
      'Stadens förste martyr halshöggs här omkring år 250.',
      'Staden har varit säte för en ärkebiskop sedan 1420.',
      'Staden byggdes efter mönster av ett militärläger.',
    ],
    2: [
      'Valutan floriner infördes här år 1252.',
      'En högskola inrättades här redan år 1349.',
      'Under 1200- och 1300-talen drev husen Peruzzi och Bardi stor bankverksamhet här.',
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
      'En motorväg som kallas Solens motorväg går hit.',
    ],
    2: [
      'Härföraren Belisarius erövrade staden år 536.',
      'År 1501 förenades staden med Spanien.',
      'Tunnelbanan här är landets äldsta.',
    ],
    3: [
      'År 1816 blev staden en del av kungariket Bägge Sicilierna.',
      'Staden ligger nära vulkanen Vesuvius.',
    ],
    4: [
      'Staden räknas traditionellt som pizzans hemstad.',
      'Det här är landets tredje största stad.',
      'Staden ligger i regionen Kampanien.',
    ],
    sista: 'i södra Italien',
  },
  {
    id: 'madrid', wiki: 'Madrid', tz: 'Europe/Madrid', pop: 3_300_000, landskap: 'stad', former: ['madrilen'],
    1: [
      'Staden grundades på 800-talet som en morisk by.',
      'Staden var Europas kulturhuvudstad år 1992.',
      'Under Karl V var staden tillfälligt residensstad.',
    ],
    2: [
      'Staden ligger på vänstra stranden av floden Manzanares.',
      'År 1606 blev staden officiellt huvudstad för ett världsimperium.',
      'Under inbördeskriget var staden republikanernas starkaste fäste.',
    ],
    3: [
      'Staden har ett av världens tio största tunnelbanesystem.',
      'Staden är navet i landets nät för höghastighetståg.',
    ],
    4: [
      'Här finns några av Europas förnämsta konstmuseer.',
      'En av världens främsta fotbollsklubbar har sitt hem här.',
      'Staden är en av de folkrikaste städerna i EU.',
    ],
    sista: 'i Spaniens huvudstad',
  },
  {
    id: 'sevilla', wiki: 'Sevilla', tz: 'Europe/Madrid', pop: 680_000, landskap: 'stad', former: ['sevillan'],
    1: [
      'Enligt mytologin grundades staden av halvguden Herkules.',
      'Författaren Fernando de Herrera kom härifrån.',
      'Staden ligger i genomsnitt sju meter över havet.',
    ],
    2: [
      'Christofer Columbus gravvård finns här.',
      'Staden ligger på floden Guadalquivirs slätt, mitt i dalen.',
      'I väster gränsar staden till Tomares och Camas.',
    ],
    3: [
      'Staden hade monopol på handeln med kolonierna i Nya världen.',
      'Operorna Figaros bröllop och Carmen utspelar sig här.',
    ],
    4: [
      'Världsutställningen hölls här år 1992.',
      'Fotbollsklubben Real Betis har sitt hem här.',
      'Giraldatornet är stadens mest kända byggnad.',
    ],
    sista: 'i Andalusiens huvudstad',
  },
  {
    id: 'porto', wiki: 'Porto', tz: 'Europe/Lisbon', pop: 230_000, landskap: 'hav', former: [],
    1: [
      'Visigoterna erövrade staden år 540.',
      'Hamnen i centrum kan bara nås av mindre fartyg.',
      'Staden har två universitet, grundade 1911 och 1986.',
    ],
    2: [
      'Under romartiden hette platsen Portus Cale.',
      'Henrik Sjöfararen föddes här.',
      'År 2001 var staden Europas kulturhuvudstad tillsammans med Rotterdam.',
    ],
    3: [
      'Stadens historiska centrum finns på Unescos världsarvslista.',
      'Staden har två gånger utsetts till Europas bästa semesterort.',
    ],
    4: [
      'Staden är känd för sin export av portvin.',
      'Staden ligger nära floden Douros mynning.',
      'Staden är centrum för handel och industri i landets norra del.',
    ],
    sista: 'i Portugals näst största stad',
  },
  {
    id: 'marseille', wiki: 'Marseille', tz: 'Europe/Paris', pop: 870_000, landskap: 'hav', former: [],
    1: [
      'Stadens stora järnvägsstation öppnade år 1848.',
      'Under järnvägsstationen har man hittat bosättningar från omkring 6000 före Kristus.',
      'Staden har 111 kvarter med officiella namn.',
    ],
    2: [
      'Grekiska kolonisatörer grundade staden under namnet Massalia.',
      'Upptäcktsresanden Pytheas hade sin hemmahamn här.',
      'Staden var Europas kulturhuvudstad år 2013.',
    ],
    3: [
      'En känd tvål har tillverkats här i mer än 600 år.',
      'Den äldsta stadsdelen här heter Le Panier.',
    ],
    4: [
      'Fotbollslaget här är ett av landets mest framgångsrika.',
      'Staden är en av landets tre kommuner med arrondissement.',
      'Det här är landets näst största stad.',
    ],
    sista: 'i Frankrikes största hamnstad',
  },
  {
    id: 'dubrovnik', wiki: 'Dubrovnik', tz: 'Europe/Zagreb', pop: 42_000, landskap: 'hav', former: [],
    1: [
      'Här finns en fontän som heter Onofrios lilla fontän.',
      'Här finns både en synagoga och en serbisk-ortodox kyrka.',
      'Här låg en gång en bosättning som kallades Dubrava.',
    ],
    2: [
      'Här finns en fästning som heter Minčeta.',
      'Staden var en gång en aristokratisk republik.',
      'Staden gav skydd åt flyktingar av alla nationer.',
    ],
    3: [
      'Huvudgatan här heter Stradun.',
      'Stadsmuren är upp till sex meter tjock.',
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
      'Spår av bosättning från före 4 000 före Kristus har hittats här.',
      'Stadens största fotbollsarena har plats för 21 600 åskådare.',
    ],
    2: [
      'Den första vägen till Jaffa byggdes härifrån.',
      'Romarna byggde om staden under namnet Aelia Capitolina.',
      'Staden blev en del av Osmanska riket år 1517.',
      'Klippdomen byggdes här mellan åren 687 och 691.',
    ],
    3: [
      'Den gamla staden och dess murar kom upp på Unescos lista år 1981.',
      'Här lät kung Salomo bygga templet.',
    ],
    4: [
      'Al-Aqsamoskén byggdes här år 638.',
      'Fotbollsklubben Beitar har sitt hem här.',
      'Här finns Jesu tårars kyrka.',
    ],
    sista: 'i staden med Klagomuren',
  },
  {
    id: 'marrakech', wiki: 'Marrakech', tz: 'Africa/Casablanca', pop: 930_000, landskap: 'oken', former: [],
    1: [
      'Söder och öster om staden finns oliv- och palmlundar.',
      'Staden grundades år 1062.',
      'Den gamla staden kom upp på Unescos världsarvslista år 1985.',
    ],
    2: [
      'El-Badi-palatset här byggdes på 1500-talet.',
      'Stadens stora moské har ett 68 meter högt torn.',
      'Staden är handelscentrum för ett fruktbart bevattningsområde.',
    ],
    3: [
      'Mellan 1912 och 1956 stod staden under fransk kontroll.',
      'Staden är en av landets fyra kungastäder.',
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
      'Staden har nästan 2500 arter av inhemska växter.',
      'Här finns en station för den lyxiga Blue Train.',
    ],
    2: [
      'Nederländaren Jan van Riebeeck etablerade en spaningsstation här.',
      'Staden har hög täthet av kapnederländsk byggnadsstil.',
      'Staden är vänort med Nice i Frankrike.',
      'Staden är den lagstiftande huvudstaden i landet.',
    ],
    3: [
      'Här revs District Six år 1965.',
      'Staden kallas även för moderstaden.',
    ],
    4: [
      'Här finns University of Cape Town.',
      'Staden är huvudort för Västra Kapprovinsen.',
      'Staden ligger på Atlantkusten.',
    ],
    sista: 'i Sydafrika, vid foten av Taffelberget',
  },
  {
    id: 'dubai', wiki: 'Dubai', tz: 'Asia/Dubai', pop: 3_600_000, landskap: 'oken', former: [],
    1: [
      'Här finns en vattenpark med tema från arabisk mytologi.',
      'En tunnelbana här byggdes mest på pelare ovan mark.',
      'Här är urdu, hindi och farsi vanliga språk.',
    ],
    2: [
      'Här har ätten Al Maktoum regerat sedan år 1833.',
      'En motorväg här är på vissa sträckor 14-filig.',
      'Här byggdes världens största byggda hamn på 1970-talet.',
    ],
    3: [
      'Här hölls en världsutställning för första gången i Mellanöstern.',
      'Här finns flera golfbanor av hög internationell standard.',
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
      'Staden annekterades av kungadömet Gujarat år 1343.',
      'Här finns en judisk grupp kallad Bene Israel.',
    ],
    2: [
      'Området gavs i hemgift till kung Karl II av England 1661.',
      'Här betalas 35 % av all bolagsskatt i landet.',
      'Kungen hyrde ut området till Ostindiska kompaniet 1668.',
    ],
    3: [
      'Staden är delstatshuvudstad i Maharashtra.',
      'Staden var huvudstad i ett presidentskap under britterna.',
    ],
    4: [
      'Här är den indiska filmindustrin Bollywood koncentrerad.',
      'Här finns en stor slum som heter Dharavi.',
      'Staden har Indiens mest trafikerade internationella flygplats.',
    ],
    sista: 'i Indiens största stad',
  },
  {
    id: 'bangkok', wiki: 'Bangkok', tz: 'Asia/Bangkok', pop: 10_500_000, landskap: 'stad', former: [],
    1: [
      'Staden ligger i genomsnitt 5 meter över havet.',
      'Stadens vapen visar guden Indra på en vit elefant.',
      'Stadens officiella träd är benjaminfikus.',
    ],
    2: [
      'Staden fungerade förr som en tullstation med befästningar.',
      'Ett buddhistiskt universitet här ligger i templet Wat Mahathat.',
      'Här finns landets kungs officiella residens.',
    ],
    3: [
      'Här finns kanaler som kallas klong.',
      'Här finns ett stort torg som heter Sanam Luang.',
    ],
    4: [
      'Staden ligger vid floden Chao Phraya.',
      'Staden är en av Sydostasiens ekonomiskt viktigaste städer.',
      'Staden är ett av världens populäraste turistmål.',
    ],
    sista: 'i Thailands huvudstad',
  },
  {
    id: 'hanoi', wiki: 'Hanoi', tz: 'Asia/Ho_Chi_Minh', pop: 8_000_000, landskap: 'stad', former: [],
    1: [
      'Platsen har arton landsbygdsdistrikt.',
      'Staden består av tio urbana distrikt.',
      'Varje skrå hade förr sin egen gata för sina varor.',
    ],
    2: [
      'Staden slogs samman med provinsen Ha Tay.',
      'Här finns landets äldsta medicinska universitet, grundat 1902.',
      'Ett tekniskt universitet här byggdes 1956 med stöd från Sovjet.',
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
      'Här finns 55 stadsplaneringsområden.',
      'Här sjungs nationalsången på malajiska.',
      'Mer än 40 % av invånarna är buddhister.',
    ],
    2: [
      'Här bor 84 procent av invånarna i offentligägda bostäder.',
      'Här finns en ö som heter Sentosa.',
      'Tan Howe Liang vann silver i tyngdlyftning i Rom 1960.',
    ],
    3: [
      'Landet arrangerade de olympiska sommarspelen för ungdomar 2010.',
      'Här finns dödsstraff för mord och narkotikahandel.',
    ],
    4: [
      'Platsen kallas Lejonstaden.',
      'Här finns shoppinggatan Orchard Road.',
      'Platsen ligger vid Malackahalvöns sydspets.',
    ],
    sista: 'i en stadsstat i Sydostasien',
  },
  {
    id: 'hongkong', wiki: 'Hongkong', tz: 'Asia/Hong_Kong', pop: 7_500_000, landskap: 'hav', former: ['hong kong'],
    1: [
      'Platsen har en yta något mindre än Ölands.',
      'Filippiner utgör omkring 2,5 procent av befolkningen här.',
      'Tunnelbanan här har 174 kilometer spår.',
    ],
    2: [
      'Högsta berget här är Tai Mo Shan med 958 meter.',
      'Stadens biskop Joseph Zen blev kardinal 2006.',
      'Namnet på platsen betyder den doftande hamnen.',
    ],
    3: [
      'Här infördes en hårt kritiserad säkerhetslag i juni 2020.',
      'Officiella språk är kantonesiska och engelska.',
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
      'Staden bar namnet Zhongdu under Jindynastin.',
      'Staden hette Jicheng under Västra Zhoudynastin.',
      'Staden har en marknad för glasögon.',
    ],
    2: [
      'Här finns en antikmarknad vid Panjiayuan.',
      'Här finns ett klocktorn med en över 50 ton tung klocka.',
      'Stadens gamla gränder kallas hutong.',
    ],
    3: [
      'Staden var värdstad för de olympiska sommarspelen 2008.',
      'Staden kallades Beiping från 1928 till 1949.',
    ],
    4: [
      'Här finns Himmelska fridens torg.',
      'Här ligger Förbjudna staden, ett kejsarpalats från Mingdynastin.',
      'Stadens tunnelbana är ett av världens största system.',
    ],
    sista: 'i Kinas huvudstad',
  },
  {
    id: 'seoul', wiki: 'Seoul', tz: 'Asia/Seoul', pop: 9_400_000, landskap: 'stad', former: [],
    1: [
      'Det finns inga kinesiska tecken bakom stadens namn.',
      'Tunnelbanan har 19 olika linjer.',
      'Staden är indelad i 25 stadsdistrikt.',
    ],
    2: [
      'Staden har ett gemensamt betalmedel kallat T-money.',
      'Staden blev den första i Östasien med elektricitet.',
      'Staden var en spelplats för fotbolls-VM 2002.',
    ],
    3: [
      'Här hölls olympiska sommarspelen 1988.',
      'Här har World Taekwondo Federation sitt säte.',
    ],
    4: [
      'Staden ligger i en sänka vid Hanfloden.',
      'Staden är den näst dyraste i Asien.',
      'Staden ligger nära gränsen mot Nordkorea.',
    ],
    sista: 'i Sydkoreas huvudstad',
  },
  {
    id: 'kyoto', wiki: 'Kyoto', tz: 'Asia/Tokyo', pop: 1_450_000, landskap: 'stad', former: ['kioto'],
    1: [
      'Här finns 37 institutioner med högre utbildning.',
      'Staden har en tunnelbana med två linjer.',
      'Ett universitet här har utbytesavtal med Lunds universitet.',
    ],
    2: [
      'Staden skonades i stort från bombräder under andra världskriget.',
      'Staden är en av landets stora vallfartsorter.',
      'Ett klimatavtal från 1997 har fått namn efter staden.',
    ],
    3: [
      'Här finns mer än 1 600 buddhisttempel och shintohelgedomar.',
      'Staden var huvudstad före Tokyo från 794 till 1868.',
    ],
    4: [
      'Staden ingår i storstadsområdet Keihanshin.',
      'Här ligger templet Guldpaviljongen.',
      'I stadsdelen Gion kan man se geishor.',
    ],
    sista: 'i Japans gamla kejsarstad',
  },
  {
    id: 'melbourne', wiki: 'Melbourne', tz: 'Australia/Melbourne', pop: 5_000_000, landskap: 'hav', former: [],
    1: [
      'Gatorna i centrum är raka och jämnt fördelade.',
      'En hästkapplöpning här får landet att stanna varje november.',
      'Grundaren köpte mark av aboriginer genom ett omstritt fördrag.',
    ],
    2: [
      'Guldrushen gjorde staden viktig under andra halvan av 1800-talet.',
      'Staden var landets huvudstad från 1901 till 1927.',
      'Här finns en byggnad som heter Eureka Tower.',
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
      'Här finns en vik som heter Manukau Harbour.',
      'Staden ligger 37 grader syd om ekvatorn.',
      'Staden var tidigare fyra fristående städer.',
    ],
    2: [
      'Staden ligger mellan Haurakigolfen och bergen Hunua Ranges.',
      'Staden grundades 1840 och fick sitt namn efter George Eden.',
      'Staden var huvudstad i den brittiska kolonin.',
    ],
    3: [
      'Bergen Waitakere Ranges ligger väster om staden.',
      'Maorierna kom hit runt år 1350.',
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
      'Staden blev huvudstad i kungariket år 1845.',
      'Här finns en viktig container- och oljehamn.',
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
      'En gammal tjeckisk stadsdel här bebos numera mest av mexikaner.',
      'Här finns en stadsdel med flera svenska butiker.',
    ],
    2: [
      'Här möts 41 järnvägslinjer med omkring 1500 tåg per dygn.',
      'En stor brand förstörde en stor del av staden.',
      'Härifrån kommer alternativbandet The Smashing Pumpkins.',
    ],
    3: [
      'Här uppstod musikstilen house.',
      'Här arrangerades en världsutställning år 1893.',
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
      'Staden återgick till Frankrike genom fördraget i San Ildefonso.',
      'Kanalen Industrial Canal leder båtar mellan floden och en sjö.',
    ],
    2: [
      'Staden ingick i det så kallade Louisianaköpet år 1803.',
      'Staden blev huvudstad för franska Louisiana år 1722.',
      'Staden ligger delvis under havsytans nivå.',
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
      'Staden har kallats Ciudad de los palacios.',
    ],
    2: [
      'Här finns huset där Lev Trotskij mördades år 1940.',
      'Universitetet här grundades 1551 och är bland Amerikas äldsta.',
      'Markytan sjunker här när grundvattnet pumpas upp.',
    ],
    3: [
      'Staden var värdort för olympiska sommarspelen 1968.',
      'Staden grundlades 1326 med namnet Tenochtitlán.',
    ],
    4: [
      'Enligt legenden såg aztekerna en örn äta en orm här.',
      'Här finns basilikan Vår fru av Guadalupe.',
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
      'Britterna tog staden 1762 och öppnade en hamn för frihandel.',
      'Santo Traficante kom att styra insatserna i hotell Sevilla.',
      'Staden blev känd som Latinamerikas Las Vegas.',
    ],
    3: [
      'Här tillverkas de berömda Habanos-cigarrerna.',
      'Många barer och spelhus stängdes efter revolutionen.',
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
      'Här finns en könsneutral lag för sambor.',
      'Evert Taube skrev om Fritiof Anderssons äventyr på avenyn Paseo Colón.',
    ],
    2: [
      'Stadens mest berömda fotbollslag spelar i svenska färger.',
      'Staden ockuperades 1806 av brittiska trupper.',
      'Staden blev huvudstad i vicekungadömet Río de la Plata 1776.',
    ],
    3: [
      'Staden anlades 1536 av spanjoren Pedro de Mendoza.',
      'Här finns en av världens viktigaste operascener.',
    ],
    4: [
      'Här hålls en stor tangofestival varje år i februari.',
      'Staden är en av Sydamerikas främsta kulturstäder.',
      'Presidentpalatset här heter Casa Rosada och är rosa.',
    ],
    sista: 'i Argentinas huvudstad',
  },
  {
    id: 'vancouver', wiki: 'Vancouver', tz: 'America/Vancouver', pop: 660_000, landskap: 'hav', former: [],
    1: [
      'En spansk utforskare nådde kustremsan här år 1791.',
      'Staden fick sitt namn år 1885.',
      'Ett bibliotek här efterliknar Colosseum i Rom.',
    ],
    2: [
      'Här finns en byggnad inspirerad av New Yorks Chrysler Building.',
      'Den transkanadensiska järnvägen fick sin ändstation här.',
      'Här finns Nordamerikas tredje största centrum för filmproduktion.',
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
