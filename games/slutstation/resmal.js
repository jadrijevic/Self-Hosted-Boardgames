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
];
