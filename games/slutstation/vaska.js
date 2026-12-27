// Resväskan: fem saker för varje resmål, en vid varje station. Den första säger lite och den sista säger nästan allt,
// så att också den som inte läser ledtråden har något att gissa på. När tåget är framme står det varför saken låg där.
//
// Bilderna ligger i public/saker/<sak>.webp och är Microsofts Fluent Emoji (MIT, se public/saker/LICENS.txt). De följer
// med spelet, så att en gammal surfplatta visar samma saker som en ny mobil.

// Sakerna, med namnet som rösten säger. En flagga heter bara en flagga: vems den är får man se själv.
export const SAKER = {
  ficklampa: 'en ficklampa', raket: 'en raket', is: 'en isbit', ren: 'en ren', hacka: 'en hacka', mynt: 'ett mynt',
  pilbage: 'en pilbåge', ros: 'en ros', far: 'ett får', mur: 'en mur', bil: 'en bil', paraply: 'ett paraply',
  sparvagn: 'en spårvagn', raka: 'en räka', bergodalbana: 'en bergochdalbana', mikrofon: 'en mikrofon',
  segelbat: 'en segelbåt', medalj: 'en medalj', ankare: 'ett ankare', krona: 'en krona', skold: 'en sköld',
  duva: 'en duva', skidor: 'ett par skidor', skrik: 'ett skrik', cykel: 'en cykel', bok: 'en bok', korv: 'en korv',
  sjojungfru: 'en sjöjungfru', garn: 'ett garnnystan', val: 'en val', hast: 'en häst', vulkan: 'en vulkan',
  varg: 'en varg', vespa: 'en moped', arena: 'en arena', snigel: 'en snigel', palett: 'en palett',
  baguette: 'en baguette', forstoringsglas: 'ett förstoringsglas', tekanna: 'en tekanna', vakt: 'en vakt',
  kompass: 'en kompass', gitarr: 'en gitarr', paj: 'en paj', horlurar: 'ett par hörlurar', bjorn: 'en björn',
  glas: 'ett vinglas', mask: 'två masker', kanot: 'en kanot', odla: 'en ödla', kyrka: 'en kyrka',
  fotboll: 'en fotboll', diamant: 'en diamant', tulpan: 'en tulpan', uggla: 'en uggla', sko: 'en löparsko',
  oliv: 'en oliv', tempel: 'ett tempel', pariserhjul: 'ett pariserhjul', fiol: 'en fiol', tarta: 'en tårtbit',
  bagel: 'en bagel', apple: 'ett äpple', taxi: 'en taxi', frihetsgudinnan: 'en staty med fackla', hund: 'en hund',
  spelkontroll: 'en spelkontroll', snabbtag: 'ett snabbtåg', sushi: 'en sushi', katt: 'en katt',
  papper: 'en pappersrulle', krokodil: 'en krokodil', kamel: 'en kamel', fyrverkeri: 'ett fyrverkeri',
  surf: 'en surfare', noter: 'ett notblad', koala: 'en koala', bikini: 'en bikini', trumma: 'en trumma',
  fjader: 'en fjäder', te: 'en kopp te', oga: 'ett blått öga', moske: 'en moské', piano: 'ett piano',
  fisk: 'en fisk', fartyg: 'ett fartyg', kaffe: 'en kopp kaffe', penna: 'en penna', bastu: 'en bastu',
  farja: 'en färja', dator: 'en dator', borg: 'en borg', balettsko: 'ett par balettskor', agg: 'ett ägg',
  tavla: 'en tavla', sol: 'en sol', matrjosjka: 'en rysk docka', salt: 'ett saltkar', trumpet: 'en trumpet',
  drake: 'en drake', piroger: 'en pirog', enhorning: 'en enhörning', trollstav: 'en trollstav', ol: 'ett glas öl',
  klover: 'en klöver', robot: 'en robot', skalbagge: 'en skalbagge', klocka: 'ett gammalt ur',
  pussel: 'en pusselbit', badkar: 'ett badkar', bro: 'en bro', kringla: 'en kringla', lok: 'ett ånglok',
  hamburgare: 'en hamburgare', handvaska: 'en handväska', biff: 'en biff', pizza: 'en pizzabit', sax: 'en sax',
  apelsin: 'en apelsin', tjur: 'en tjur', dansare: 'en dansare', bocker: 'en trave böcker', tval: 'en tvål',
  gryta: 'en gryta', slips: 'en slips', nyckel: 'en gammal nyckel', ljus: 'ett ljus', toffla: 'en toffel',
  orm: 'en orm', druvor: 'en druvklase', rugby: 'en rugbyboll', pingvin: 'en pingvin', berg: 'ett berg',
  ring: 'en ring', pasar: 'två shoppingpåsar', palm: 'en palm', matlada: 'en matlåda', kricket: 'ett kricketträ',
  tuktuk: 'en mopedtaxi', filmklappa: 'en filmklappa', boxhandske: 'en boxhandske', chili: 'en chilifrukt',
  skoldpadda: 'en sköldpadda', nudlar: 'en skål nudlar', godis: 'en godisbit', racerbil: 'en racerbil',
  trad: 'ett träd', lejon: 'ett lejon', drakt: 'en kampdräkt', skyskrapor: 'några skyskrapor',
  pappersdrake: 'en pappersdrake', lykta: 'en röd lykta', anka: 'en anka', mobil: 'en mobil', kal: 'ett kålhuvud',
  kimono: 'en kimono', torii: 'en röd port', tennis: 'en tennisboll', kiwi: 'en kiwi', ananas: 'en ananas',
  hibiskus: 'en röd blomma', jeans: 'ett par jeans', sal: 'en säl', las: 'ett hänglås', vind: 'en vindpust',
  saxofon: 'en saxofon', basket: 'en basketboll', hummer: 'en kräfta', parlor: 'ett pärlhalsband', orn: 'en örn',
  dodskalle: 'en dödskalle', taco: 'en taco', drink: 'en drink', mate: 'en kopp mate',
  hockey: 'en ishockeyklubba', vantar: 'ett par vantar', pulka: 'en pulka', halsduk: 'en halsduk',
  isbjorn: 'en isbjörn', solglasogon: 'ett par solglasögon', solkram: 'en flaska solkräm', haj: 'en haj',
  kanguru: 'en känguru', apa: 'en apa', papegoja: 'en papegoja', kamera: 'en kamera', zebra: 'en zebra',
  giraff: 'en giraff', pinnar: 'ett par ätpinnar', panda: 'en panda', tiger: 'en tiger', elefant: 'en elefant',
  badtoffla: 'en badtoffla', majs: 'en majskolv', pinata: 'en piñata', kaktus: 'en kaktus', glass: 'en glass',
  spagetti: 'en tallrik spagetti', ost: 'en ostbit', ko: 'en ko', bat: 'en båt', croissant: 'en croissant',
};
export const isFlag = (id) => id.startsWith('flagga-');
// Flaggan för varje land som ett resmål kan ligga i, till biljetterna i allas resa (ledtradar.js).
export const FLAGS = {
  Sverige: 'se', Norge: 'no', Danmark: 'dk', Island: 'is', Finland: 'fi', Estland: 'ee', Ryssland: 'ru', Polen: 'pl',
  Tyskland: 'de', Nederländerna: 'nl', Storbritannien: 'gb', Irland: 'ie', Frankrike: 'fr', Spanien: 'es', Portugal: 'pt',
  Italien: 'it', Österrike: 'at', Tjeckien: 'cz', Ungern: 'hu', Kroatien: 'hr', Grekland: 'gr', Turkiet: 'tr', Israel: 'il',
  Egypten: 'eg', Marocko: 'ma', Sydafrika: 'za', 'Förenade Arabemiraten': 'ae', Indien: 'in', Thailand: 'th', Vietnam: 'vn',
  Singapore: 'sg', Kina: 'cn', Sydkorea: 'kr', Japan: 'jp', Australien: 'au', 'Nya Zeeland': 'nz', USA: 'us', 'USA (Hawaii)': 'us',
  Kanada: 'ca', Mexiko: 'mx', Kuba: 'cu', Brasilien: 'br', Argentina: 'ar',
};
export const thingName = (id) => (isFlag(id) ? 'en flagga' : SAKER[id]);
// Namnet utan artikel, till lappen under saken: Ficklampa, Skidor. Fem lappar ska få plats i rad, så långa namn kortas.
const SHORT = { forstoringsglas: 'Lupp', bergodalbana: 'Berg & dal', frihetsgudinnan: 'Staty', hockey: 'Hockeyklubba', pasar: 'Påsar' };
export const label = (id) => { if (SHORT[id]) return SHORT[id]; const t = thingName(id).replace(/^(en|ett|två|några)( (par|kopp|skål|tallrik|trave|flaska|glas))? /, ''); return t[0].toUpperCase() + t.slice(1); };

// En rad per resmål: saken, och varför den låg i väskan. Skälet står på storbilden och är högst 32 tecken.
const PACKAT = `
kiruna: ficklampa Tre veckor utan sol; raket Rymdbasen Esrange; is Ishotellet i Jukkasjärvi; ren Renarna på fjället; hacka Järngruvan
visby: mynt Eget mynt på 1100-talet; pilbage Medeltidsveckan; ros Rosornas stad; far Gotlands lamm; mur Ringmuren
goteborg: bil Volvo kommer härifrån; paraply Det regnar ofta; sparvagn Spårvagnarna; raka Räkorna i Feskekörka; bergodalbana Liseberg
stockholm: mikrofon Abbamuseet; segelbat Skärgården; medalj Nobelpriset; ankare Vasaskeppet; krona Kungens slott
oslo: skold Vikingaskeppen; duva Fredspriset; skidor Holmenkollen; skrik Munchs målning Skriet; flagga-no Norges flagga
kopenhamn: cykel Cyklar överallt; bok H.C. Andersens sagor; korv De röda korvarna; sjojungfru Den lilla sjöjungfrun; flagga-dk Danmarks flagga
reykjavik: garn Islandströjan; val Valarna utanför; hast Islandshästarna; vulkan Vulkanerna; flagga-is Islands flagga
rom: varg Romulus och Remus; mynt Fontana di Trevi; vespa Vesporna; arena Colosseum; flagga-it Italiens flagga
paris: cykel Tour de France; snigel Vitlökssniglarna; palett Konsten på Louvren; baguette Baguetten; flagga-fr Frankrikes flagga
london: forstoringsglas Sherlock Holmes; tekanna Eftermiddagsteet; paraply Regnet; vakt Vakterna vid slottet; flagga-gb Storbritanniens flagga
lissabon: kompass Vasco da Gama; gitarr Fadon; paj Pastel de nata; sparvagn Den gula spårvagnen; flagga-pt Portugals flagga
berlin: horlurar Technoklubbarna; korv Currywursten; bjorn Björnen i vapnet; mur Berlinmuren; flagga-de Tysklands flagga
venedig: duva Duvorna på torget; glas Glaset från Murano; mask Karnevalen; kanot Gondolerna; flagga-it Italiens flagga
barcelona: medalj OS 1992; odla Gaudís mosaiködla; kyrka Sagrada Família; fotboll FC Barcelona; flagga-es Spaniens flagga
amsterdam: diamant Diamantsliperierna; palett Rembrandt och van Gogh; tulpan Tulpanerna; cykel Cyklar överallt; flagga-nl Nederländernas flagga
aten: uggla Gudinnan Athenas uggla; sko Maratonloppet; oliv Olivträden; tempel Akropolis; flagga-gr Greklands flagga
wien: hast Spanska ridskolan; pariserhjul Hjulet i Prater; fiol Mozart och Strauss; tarta Sachertårtan; flagga-at Österrikes flagga
new-york: bagel Frukosten; mask Teatrarna på Broadway; apple The Big Apple; taxi De gula taxibilarna; frihetsgudinnan Frihetsgudinnan
tokyo: hund Hunden Hachiko; spelkontroll Spelhallarna; snabbtag Snabbtågen; sushi Sushin; flagga-jp Japans flagga
kairo: katt Katten var helig; papper Papyrusrullarna; krokodil Nilen; kamel Kamelerna; flagga-eg Egyptens flagga
sydney: fyrverkeri Nyårsfyrverkeriet; surf Bondi Beach; noter Operahuset; koala Koalorna; flagga-au Australiens flagga
rio: bikini Copacabana; fotboll Maracanã; trumma Samban; fjader Karnevalen; flagga-br Brasiliens flagga
istanbul: katt Gatukatterna; te Teet i små glas; oga Skyddar mot det onda ögat; moske Blå moskén; flagga-tr Turkiets flagga
bergen: piano Edvard Grieg; fisk Fisktorget; fartyg Hurtigruten; paraply Det regnar nästan jämt; flagga-no Norges flagga
helsingfors: kaffe Mest kaffe i världen; penna Tove Jansson och Mumin; bastu Bastun; farja Finlandsfärjan; flagga-fi Finlands flagga
tallinn: dator Skype gjordes här; mikrofon Sångfesterna; farja Färjan från Stockholm; borg Den medeltida staden; flagga-ee Estlands flagga
sankt-petersburg: balettsko Baletten; agg Fabergés ägg; tavla Konsten på Eremitaget; sol Vita nätter; matrjosjka Den ryska dockan
krakow: salt Saltgruvan; trumpet Trumpetaren i tornet; drake Draken under slottet; piroger Pierogi; flagga-pl Polens flagga
edinburgh: hund Den trogna hunden Bobby; mask Teaterfestivalen; trollstav Harry Potter skrevs här; enhorning Skottlands djur; borg Borgen på klippan
dublin: gitarr U2 kommer härifrån; bok Joyce och Wilde; ol Guinness; klover Sankt Patricks dag; flagga-ie Irlands flagga
prag: robot Ordet robot är tjeckiskt; skalbagge Kafkas saga; ol Ölet; klocka Det gamla uret på torget; flagga-cz Tjeckiens flagga
budapest: pussel Rubiks kub; badkar De varma baden; bro Broarna över Donau; chili Paprikan i maten; flagga-hu Ungerns flagga
munchen: bil BMW; fotboll Bayern München; kringla Kringlorna; ol Oktoberfest; flagga-de Tysklands flagga
hamburg: gitarr Beatles första tid; lok Modelljärnvägen; fisk Fiskmarknaden; ankare Den stora hamnen; hamburgare Namnet säger allt
florens: handvaska Gucci startade här; biff Den stora biffen; palett Leonardo da Vinci; kyrka Domen; flagga-it Italiens flagga
neapel: fotboll Maradona; kaffe Espresson; vulkan Vesuvius; pizza Pizzans hemstad; flagga-it Italiens flagga
madrid: bjorn Björnen i vapnet; tavla Pradomuseet; krona Kungens slott; fotboll Real Madrid; flagga-es Spaniens flagga
sevilla: sax Barberaren i Sevilla; apelsin Apelsinträden; tjur Tjurfäktningen; dansare Flamencon; flagga-es Spaniens flagga
porto: bocker Den vackra bokhandeln; bro Broarna över Douro; fotboll FC Porto; glas Portvinet; flagga-pt Portugals flagga
marseille: tval Tvålen härifrån; fotboll Zidane växte upp här; gryta Fisksoppan; noter Marseljäsen; flagga-fr Frankrikes flagga
dubrovnik: slips Slipsen är kroatisk; segelbat Öarna utanför; mur Stadsmuren; drake Game of Thrones; flagga-hr Kroatiens flagga
jerusalem: nyckel Nyckeln till Gravkyrkan; oliv Olivberget; ljus Helig för tre religioner; moske Klippmoskén; mur Klagomuren
marrakech: apelsin Juicen på torget; toffla Skinntofflorna; te Myntateet; orm Ormtjusarna; flagga-ma Marockos flagga
kapstaden: druvor Vingårdarna; rugby Rugbyn; pingvin Pingvinerna på stranden; berg Taffelberget; flagga-za Sydafrikas flagga
dubai: skidor Skidbacken inomhus; ring Guldmarknaden; pasar De enorma varuhusen; palm Ön som liknar en palm; flagga-ae Emiratens flagga
mumbai: matlada Lunchlådorna; kricket Kricketen; tuktuk Mopedtaxin; filmklappa Bollywood; flagga-in Indiens flagga
bangkok: boxhandske Thaiboxningen; kanot Flytande marknader; chili Den starka maten; tuktuk Tuktuken; flagga-th Thailands flagga
hanoi: skoldpadda Sköldpaddans sjö; kaffe Kaffe med ägg; vespa Mopederna; nudlar Nudelsoppan pho; flagga-vn Vietnams flagga
singapore: godis Tuggummi får inte säljas; racerbil Formel 1 på natten; trad Superträden; lejon Lejonstaden; flagga-sg Singapores flagga
hongkong: drakt Bruce Lee; piroger Dim sum; drake Drakbåtarna; skyskrapor Skyskraporna; flagga-hk Hongkongs flagga
peking: pappersdrake Drakflygarna på torget; lykta Röda lyktor; anka Pekingankan; mur Kinesiska muren; flagga-cn Kinas flagga
seoul: drakt Taekwondon; mobil Samsung; kal Kimchin; mikrofon K-popen; flagga-kr Sydkoreas flagga
kyoto: spelkontroll Nintendo; te Teceremonin; kimono Geishorna; torii De röda portarna; flagga-jp Japans flagga
melbourne: kaffe Kaféerna; pingvin Pingvinparaden; racerbil Formel 1; tennis Australian Open; flagga-au Australiens flagga
auckland: vulkan Byggd på vulkaner; segelbat Segelstaden; rugby All Blacks; kiwi Kiwin; flagga-nz Nya Zeelands flagga
honolulu: ankare Pearl Harbor; gitarr Ukulelen; ananas Ananasen; surf Surfningens hem; hibiskus Blomsterkransen
san-francisco: jeans Levis jeans; sal Sjölejonen vid piren; las Fängelseön Alcatraz; sparvagn Kabelspårvagnen; bro Golden Gate-bron
chicago: pizza Den djupa pizzan; vind Den blåsiga staden; saxofon Jazzen och bluesen; basket Michael Jordan; flagga-us USA:s flagga
new-orleans: hummer Kräftkoken; krokodil Alligatorerna; parlor Karnevalen Mardi Gras; trumpet Louis Armstrong; flagga-us USA:s flagga
mexico-city: palett Frida Kahlo; orn Örnen i flaggan; dodskalle De dödas dag; taco Tacon; flagga-mx Mexikos flagga
havanna: bok Hemingway bodde här; trumma Rumban; drink Daiquirin; bil Gamla amerikanska bilar; flagga-cu Kubas flagga
buenos-aires: mate Mate dricks överallt; biff Biffarna; fotboll Boca Juniors; dansare Tangon; flagga-ar Argentinas flagga
vancouver: filmklappa Hollywood i norr; val Späckhuggarna; medalj Vinter-OS 2010; hockey Ishockeyn; flagga-ca Kanadas flagga

lappland: vantar Kallt ute; skidor Fjällen; is Ishotellet; pulka All snö; ren Renarna
svalbard: halsduk Kallt ute; ficklampa Mörkt hela dagen; fartyg Båten dit; is Glaciärerna; isbjorn Isbjörnarna
egypten: solglasogon Sol nästan jämt; katt Katten var helig; krokodil Nilen; papper Papyrusrullarna; kamel Kamelerna i öknen
australien: solkram Den starka solen; surf De stora vågorna; haj Hajarna i havet; koala Koalorna; kanguru Kängurun
brasilien: bikini Stränderna; fotboll Fotbollen; trumma Samban; apa Aporna i regnskogen; papegoja Papegojorna
kenya: kamera Safarin; sko De snabba löparna; zebra Zebrorna; lejon Lejonen; giraff Girafferna
kina: pinnar Man äter med pinnar; pappersdrake Drakarna i luften; lykta Röda lyktor; drake Drakdansen; panda Pandorna
japan: spelkontroll Nintendo; pinnar Man äter med pinnar; snabbtag Snabbtågen; kimono Kimonon; sushi Sushin
indien: te Teet; kricket Kricketen; chili Den starka maten; tiger Tigrarna; elefant Elefanterna
hawaii: badtoffla Stränderna; ananas Ananasen; surf Surfningen; hibiskus Blomsterkransen; vulkan Vulkanerna
mexiko: majs Majsen; pinata Kalasens piñata; gitarr Musiken på torget; taco Tacon; kaktus Kaktusarna
usa: bagel Frukosten; basket Basketen; taxi De gula taxibilarna; apple The Big Apple; frihetsgudinnan Frihetsgudinnan
italien: glass Glassen; fotboll Fotbollen; vespa Vesporna; spagetti Spagettin; pizza Pizzan
nederlanderna: ko Korna; bat Kanalerna; ost Osten; cykel Alla cyklar; tulpan Tulpanerna
frankrike: palett Konsten; snigel Vitlökssniglarna; ost Ostarna; baguette Baguetten; croissant Croissanten`;

export const VASKA = Object.fromEntries(PACKAT.trim().split(/\n+/).map((row) => {
  const [id, rest] = row.split(': ');
  return [id, rest.split('; ').map((x) => { const at = x.indexOf(' '); return { id: x.slice(0, at), why: x.slice(at + 1) }; })];
}));

// Tullen (tull.js): väskorna att gömma i, och det som ligger i de tomma.
export const BAGS = [{ id: 'portfolj', name: 'portföljen' }, { id: 'ryggsack', name: 'ryggsäcken' }, { id: 'rullvaska', name: 'rullväskan' }];
export const JUNK = {
  kalsonger: 'ett par kalsonger', strumpor: 'ett par strumpor', tandborste: 'en tandborste', toapapper: 'en toalettrulle', nalle: 'en nalle',
  tvattsvamp: 'en tvättsvamp', vaskrensare: 'en vaskrensare', potatis: 'en potatis', gullok: 'en lök', gurka: 'en gurka', kaka: 'en kaka',
  hatt: 'en hög hatt', kam: 'en kam', banan: 'en halväten banan', kanga: 'en känga',
};
