// Numren på auktionen i Syna. Allt går att göra i ett vanligt vardagsrum, utan förberedelser.
//
// short    det som står på kortet när laget väljer: vad man gör, med högst 26 tecken
// kind     body | voice | mind. Av de tre korten att välja på är det ett av varje.
// mode     count:  de andra räknar högt, och den som synade trycker en gång för varje
//          hold:   det gäller att hålla ut lika många sekunder som budet
//          words:  en i laget har ord i mobilen, och resten av laget gissar dem
//          memory: alla får se saker en stund, sedan ska laget minnas dem
// ask      frågan. {en}, {två} och {laget} blir "en av er" eller "lagets yngsta", {ämne} blir det lottade ämnet.
// how      en rad till om vad som gäller
// seconds  tiden i count, words och memory. I hold är tiden budet.
// bid      [lägsta bud, steg, högsta bud]
// unit     vad budet räknar, i ental och flertal
// broke    det som står på knappen för den som dömer i hold
// young    lagets yngsta kan göra det ensam. Sådana nummer är de yngstas egna.
// kids     passar när bara barn spelar, fast hela laget gör det
// topics   ett lottas per nummer
// words    orden till words: [bild, ord] eller bara ordet
// props    något som brukar finnas i huset
// sound    disco: surfplattan spelar en takt medan numret pågår

const SEK = ['sekund', 'sekunder'];
const SVAR = ['gissat ord', 'gissade ord'];

const LJUD = [
  ['🚂', 'Tåg'], ['🚑', 'Ambulans'], ['⏰', 'Väckarklocka'], ['🐴', 'Häst'], ['🐸', 'Groda'], ['👶', 'Bebis'], ['🚁', 'Helikopter'], ['🔔', 'Kyrkklocka'], ['🍿', 'Popcorn'],
  ['🐶', 'Hund'], ['🐷', 'Gris'], ['😴', 'Någon som snarkar'], ['🏎️', 'Racerbil'], ['🚿', 'Dusch'], ['🤖', 'Robot'], ['👻', 'Spöke'], ['🐱', 'Katt'], ['🐓', 'Tupp'], ['🐑', 'Får'], ['🐄', 'Ko'],
  ['🚽', 'Toalett'], ['🚀', 'Raket'], ['🐍', 'Orm'], ['🦁', 'Lejon'], ['🐒', 'Apa'], ['🎺', 'Trumpet'], ['🥁', 'Trummor'], ['🔨', 'Hammare'], ['🏍️', 'Motorcykel'], ['⚡', 'Åska'], ['🐝', 'Bi'],
  ['🎻', 'Fiol'], ['🚒', 'Brandbil'], ['📱', 'Telefon'], ['🤧', 'Någon som nyser'], ['🦆', 'Anka'], ['🐺', 'Varg'], ['🌬️', 'Blåst'], ['🎈', 'Ballong som går sönder'], ['🥤', 'Sugrör i ett tomt glas'],
];
const CHARADER = [
  ['🎾', 'Tennis'], ['🐧', 'Pingvin'], ['⛷️', 'Åka skidor'], ['🐘', 'Elefant'], ['😴', 'Sova'], ['🎣', 'Fiska'], ['🧗', 'Klättra'], ['🥊', 'Boxas'], ['🍝', 'Äta spagetti'], ['🐊', 'Krokodil'],
  ['🏊', 'Simma'], ['🎹', 'Spela piano'], ['🐄', 'Mjölka en ko'], ['🏇', 'Rida'], ['🩰', 'Dansa balett'], ['🎢', 'Åka berg- och dalbana'], ['💄', 'Sminka sig'], ['🚿', 'Duscha'], ['🏋️', 'Lyfta skivstång'],
  ['🎸', 'Spela gitarr'], ['🚲', 'Cykla'], ['🐒', 'Apa'], ['🤖', 'Robot'], ['🦀', 'Krabba'], ['⛄', 'Bygga en snögubbe'], ['🎳', 'Bowla'], ['🐍', 'Orm'], ['👶', 'Bebis'], ['🧟', 'Zombie'], ['🏹', 'Skjuta pilbåge'],
  ['🎻', 'Spela fiol'], ['🦘', 'Känguru'], ['🍦', 'Äta glass'], ['💇', 'Klippa håret'], ['🛶', 'Paddla kanot'], ['🎂', 'Blåsa ut ljus'], ['👻', 'Spöke'], ['🏌️', 'Spela golf'], ['🐔', 'Höna'], ['🚗', 'Köra bil'],
  ['🦷', 'Borsta tänderna'], ['🤹', 'Jonglera'], ['🐕', 'Gå ut med hunden'], ['📷', 'Fotografera'], ['🧦', 'Ta på sig strumpor'],
];
const PANNAN = [
  ['🎅', 'Tomten'], ['👑', 'Kungen'], ['👮', 'Polis'], ['🦷', 'Tandläkare'], ['🚒', 'Brandbil'], ['⛄', 'Snögubbe'], ['🦒', 'Giraff'], ['🦖', 'Dinosaurie'], ['👩‍🚀', 'Astronaut'], ['🏴‍☠️', 'Pirat'], ['🧙', 'Trollkarl'],
  ['🍕', 'Pizza'], ['🐨', 'Koala'], ['🚁', 'Helikopter'], ['🎻', 'Fiol'], ['🌋', 'Vulkan'], ['🍯', 'Honung'], ['🧛', 'Vampyr'], ['🐙', 'Bläckfisk'], ['☂️', 'Paraply'], ['🕷️', 'Spindel'], ['🌈', 'Regnbåge'],
  ['🧊', 'Is'], ['🍌', 'Banan'], ['🐌', 'Snigel'], ['🎡', 'Pariserhjul'], ['🧜‍♀️', 'Sjöjungfru'], ['🦔', 'Igelkott'], ['🥕', 'Morot'], ['🏰', 'Slott'], ['💍', 'Ring'], ['🐳', 'Val'], ['🎈', 'Ballong'], ['🌵', 'Kaktus'],
  ['👓', 'Glasögon'], ['🧸', 'Nalle'], ['🥨', 'Kringla'], ['🦉', 'Uggla'], ['🍄', 'Svamp'], ['🛁', 'Badkar'], ['🎤', 'Mikrofon'], ['🐢', 'Sköldpadda'], ['🚜', 'Traktor'], ['🧀', 'Ost'], ['🪂', 'Fallskärm'], ['🏒', 'Hockeyklubba'],
];
const LATAR = [
  'Blinka lilla stjärna', 'Små grodorna', 'Idas sommarvisa', 'Du gamla, du fria', 'Ja, må den leva', 'Waterloo', 'Dancing Queen', 'Mamma Mia', 'Sommartider', 'Öppna landskap', 'Bjällerklang', 'Nu är det jul igen',
  'Vi sätter in, vi dansar', 'Här kommer Pippi Långstrump', 'Fångad av en stormvind', 'Främling', 'En kväll i juni', 'Den blomstertid nu kommer', 'Byssan lull', 'Bä, bä, vita lamm', 'Imse vimse spindel', 'Björnen sover',
  'Tre pepparkaksgubbar', 'Natten går tunga fjät', 'Nu tändas tusen juleljus', 'The Final Countdown', 'It Must Have Been Love', 'Euphoria', 'Tattoo', 'We Will Rock You', 'Baby Shark', 'Diggi-loo diggi-ley', 'Kalle Ankas sång',
  'Räven raskar över isen', 'Raska fötter springa tripp, tripp, tripp', 'Hej tomtegubbar', 'Uti vår hage', 'Stad i ljus', 'Vill ha dig', 'Ooa hela natten', 'Last Christmas', 'Thriller', 'Jingle Bells', 'Broder Jakob', 'Ekorrn satt i granen',
];
const BAKLANGES = ['katt', 'hus', 'mamma', 'korv', 'glass', 'banan', 'snor', 'fisk', 'prutt', 'bulle', 'tomte', 'kaka', 'moln', 'ost', 'pappa', 'strumpa', 'gris', 'cykel', 'stol', 'gurka', 'apa', 'buss', 'pinne', 'troll', 'lampa', 'smör', 'docka', 'sallad', 'bajs', 'soffa', 'penna', 'groda', 'spik', 'hatt'];
const KANSLOR = [['😡', 'Arg'], ['😍', 'Kär'], ['😱', 'Livrädd'], ['😴', 'Trött'], ['🤣', 'Full i skratt'], ['😭', 'Ledsen'], ['🤫', 'Hemlig'], ['😲', 'Förvånad'], ['😎', 'Skrytsam'], ['🤢', 'Äcklad'], ['😰', 'Stressad'], ['🧐', 'Misstänksam'], ['☺️', 'Blyg'], ['🤩', 'Överlycklig'], ['🥶', 'Iskall'], ['🤠', 'Tuff'], ['🤒', 'Sjuk'], ['😇', 'Oskyldig']];
const RUMPAN = [...'ABCDEFGHIJKLMNOPRSTUVXYZÅÄÖ234567890'];
// Kims lek: tolv av dem visas.
export const KIMS = [
  ['🍎', 'äpple'], ['🚲', 'cykel'], ['🔑', 'nyckel'], ['🐟', 'fisk'], ['🎩', 'hatt'], ['☂️', 'paraply'], ['🐘', 'elefant'], ['🧸', 'nalle'], ['🍌', 'banan'], ['✂️', 'sax'], ['🥕', 'morot'], ['⏰', 'klocka'],
  ['📞', 'telefon'], ['🎸', 'gitarr'], ['🐄', 'ko'], ['🚗', 'bil'], ['🌙', 'måne'], ['🍦', 'glass'], ['🥄', 'sked'], ['🐸', 'groda'], ['📚', 'böcker'], ['👑', 'krona'], ['🎈', 'ballong'], ['🧀', 'ost'],
  ['🔨', 'hammare'], ['🦋', 'fjäril'], ['🍄', 'svamp'], ['⚽', 'boll'], ['🥚', 'ägg'], ['🚀', 'raket'], ['🌵', 'kaktus'], ['🎁', 'paket'], ['🐝', 'bi'], ['🍕', 'pizza'], ['💡', 'lampa'], ['👓', 'glasögon'],
];

export const TASKS = [
  // ---- kropp ----
  {
    id: 'stenansiktet', icon: '😐', name: 'Stenansiktet', short: 'Håll dig för skratt', kind: 'body', mode: 'hold', young: true,
    ask: 'Hur många sekunder kan {en} hålla sig för skratt?', how: 'De andra försöker få hen att skratta. Ingen rör någon.', broke: 'Skrattade!',
    bid: [10, 5, 60], unit: SEK, topicLabel: 'De andra får bara',
    topics: ['låta som djur', 'göra miner', 'dansa', 'viska', 'prata som robotar', 'sjunga opera', 'låtsas nysa', 'berätta vad de åt till frukost', 'låtsas vara hönor', 'säga ordet korv'],
  },
  {
    id: 'flamingon', icon: '🦵', name: 'Flamingon', short: 'Blunda på ett ben', kind: 'body', mode: 'hold', young: true,
    ask: 'Hur många sekunder kan {två} stå på ett ben och blunda?', how: 'Nuddar en fot golvet är det slut.', broke: 'Nuddade golvet!', bid: [5, 5, 60], unit: SEK,
  },
  {
    id: 'grodhopp', icon: '🐸', name: 'Grodhopp', short: 'Hoppa som en groda', kind: 'body', mode: 'count', young: true, seconds: 15,
    ask: 'Hur många grodhopp gör {en} på 15 sekunder?', how: 'Båda händerna i golvet varje gång.', bid: [6, 1, 40], unit: ['grodhopp', 'grodhopp'],
  },
  {
    id: 'stirra', icon: '👀', name: 'Stirra', short: 'Titta utan att blinka', kind: 'body', mode: 'hold', young: true,
    ask: 'Hur många sekunder klarar sig {en} utan att blinka?', how: 'De andra tittar på nära håll. Ingen blåser.', broke: 'Blinkade!', bid: [10, 5, 90], unit: SEK,
  },
  {
    id: 'skattjakten', icon: '🏃', name: 'Skattjakten', short: 'Spring och hämta saker', kind: 'body', mode: 'count', young: true, seconds: 40,
    ask: 'Hur många {ämne} hinner {laget} hämta på 40 sekunder?', how: 'Lägg dem i en hög på golvet.', bid: [5, 1, 40], unit: ['sak', 'saker'],
    topics: ['röda saker', 'blå saker', 'mjuka saker', 'runda saker', 'gröna saker', 'saker av trä', 'saker som låter', 'saker som luktar gott', 'vita saker', 'saker med text på'],
  },
  {
    id: 'dansgolvet', icon: '💃', name: 'Dansgolvet', short: 'Visa olika danssteg', kind: 'body', mode: 'count', young: true, seconds: 20, sound: 'disco',
    ask: 'Hur många olika danssteg visar {en} på 20 sekunder?', how: 'Ett nytt steg varje gång.', bid: [4, 1, 25], unit: ['danssteg', 'danssteg'],
  },
  {
    id: 'bokstaverna', icon: '🤸', name: 'Levande bokstäver', short: 'Bokstäver av kroppar', kind: 'body', mode: 'count', kids: true, seconds: 40,
    ask: 'Hur många bokstäver formar två av er med kropparna på 40 sekunder?', how: 'Ropa bokstaven när den är klar.', bid: [3, 1, 20], unit: ['bokstav', 'bokstäver'],
  },
  {
    id: 'rumpan', icon: '🍑', name: 'Rumpskrivaren', short: 'Skriv med rumpan', kind: 'body', mode: 'words', young: true, seconds: 45, words: RUMPAN,
    ask: '{En} skriver tecken i luften med rumpan. Hur många gissar laget på 45 sekunder?', how: 'Tecknen står i mobilen. Inga ord, inga händer.', bid: [3, 1, 20], unit: ['tecken', 'tecken'],
  },
  {
    id: 'strumpan', icon: '🧦', name: 'Strumpkastet', short: 'Kasta och fånga', kind: 'body', mode: 'count', young: true, seconds: 20, props: 'En hoprullad strumpa',
    ask: 'Hur många gånger fångar {två} en hoprullad strumpa på 20 sekunder?', how: 'Två stora steg isär. Tappar ni räknar ni vidare.', bid: [6, 1, 40], unit: ['fångst', 'fångster'],
  },
  {
    id: 'kudden', icon: '👑', name: 'Kronan', short: 'Dansa med kudde på huvudet', kind: 'body', mode: 'hold', young: true, props: 'En kudde',
    ask: 'Hur många sekunder kan {en} dansa med en kudde på huvudet?', how: 'Utan händer. Faller den är det slut.', broke: 'Föll!', bid: [10, 5, 60], unit: SEK, sound: 'disco',
  },
  {
    id: 'servetten', icon: '💨', name: 'Blåset', short: 'Blås så pappret flyger', kind: 'body', mode: 'hold', young: true, props: 'En pappersnäsduk eller lite hushållspapper',
    ask: 'Hur många sekunder kan {laget} hålla en pappersnäsduk i luften genom att blåsa?', how: 'Kasta upp den och blås. Landar den är det slut.', broke: 'Landade!', bid: [5, 5, 60], unit: SEK,
  },
  // ---- röst ----
  {
    id: 'bondgarden', icon: '🐮', name: 'Bondgården', short: 'Låt som olika djur', kind: 'voice', mode: 'count', young: true, seconds: 20,
    ask: 'Hur många olika djurläten gör {en} på 20 sekunder?', how: 'Ett nytt djur varje gång.', bid: [5, 1, 30], unit: ['läte', 'läten'],
  },
  {
    id: 'ljudapan', icon: '🔊', name: 'Ljudapan', short: 'Laget gissar ditt ljud', kind: 'voice', mode: 'words', young: true, seconds: 40, words: LJUD,
    ask: '{En} låter som det som står i mobilen. Hur mycket gissar laget på 40 sekunder?', how: 'Bara ljud. Inga ord och inga gester.', bid: [3, 1, 20], unit: SVAR,
  },
  {
    id: 'nynna', icon: '🎵', name: 'Nynna', short: 'Laget gissar låten', kind: 'voice', mode: 'words', seconds: 45, words: LATAR,
    ask: 'En av er nynnar låtar. Hur många gissar laget på 45 sekunder?', how: 'Låtarna står i mobilen. Inga ord.', bid: [3, 1, 15], unit: ['låt', 'låtar'],
  },
  {
    id: 'operan', icon: '🎤', name: 'Operasångaren', short: 'Håll en ton i ett andetag', kind: 'voice', mode: 'hold', young: true,
    ask: 'Hur många sekunder håller {en} en ton i ett enda andetag?', how: 'Tystnar tonen är det slut.', broke: 'Tystnade!', bid: [6, 2, 50], unit: SEK,
  },
  {
    id: 'skrattet', icon: '😂', name: 'Skrattmaskinen', short: 'Skratta utan uppehåll', kind: 'voice', mode: 'hold', kids: true,
    ask: 'Hur många sekunder kan hela laget skratta utan uppehåll?', how: 'Alla skrattar högt. Tystnar någon är det slut.', broke: 'Tystnade!', bid: [10, 5, 60], unit: SEK,
  },
  {
    id: 'tungan', icon: '👅', name: 'Tungvrickaren', short: 'Säg en svår ramsa fort', kind: 'voice', mode: 'count', seconds: 15,
    ask: 'Hur många gånger säger en av er ”{ämne}” rätt på 15 sekunder?', how: 'Varje gång det blir fel räknas inte.', bid: [3, 1, 20], unit: ['gång', 'gånger'],
    topics: ['sex laxar i en laxask', 'packa pappas kappsäck', 'sju sjösjuka sjömän', 'flyg, fula fluga, flyg', 'kvistfritt kvastskaft', 'typiskt västkustskt', 'Barbros bror badade bara i Barsebäck'],
  },
  {
    id: 'smicker', icon: '💐', name: 'Smickraren', short: 'Beröm ett annat lag', kind: 'voice', mode: 'count', kids: true, seconds: 20,
    ask: 'Hur många komplimanger ger ni ett annat lag på 20 sekunder?', how: 'Titta dem i ögonen. Ingen komplimang två gånger.', bid: [4, 1, 25], unit: ['komplimang', 'komplimanger'],
  },
  {
    id: 'sangordet', icon: '🎶', name: 'Sångordet', short: 'Sånger med ett visst ord', kind: 'voice', mode: 'count', seconds: 40,
    ask: 'Hur många sånger med ordet ”{ämne}” sjunger ni en bit ur på 40 sekunder?', how: 'Ordet ska vara med i biten ni sjunger.', bid: [2, 1, 12], unit: ['sång', 'sånger'],
    topics: ['sol', 'natt', 'hjärta', 'jul', 'dansa', 'regn', 'sommar', 'du', 'kärlek', 'hem'],
  },
  {
    id: 'pratkvarnen', icon: '💬', name: 'Pratkvarnen', short: 'Prata utan paus', kind: 'voice', mode: 'hold', young: true,
    ask: 'Hur många sekunder pratar {en} om {ämne} utan att komma av sig?', how: 'En lång tystnad är slutet. ”Öh” också.', broke: 'Kom av sig!', bid: [10, 5, 60], unit: SEK,
    topics: ['potatis', 'strumpor', 'moln', 'ostmackor', 'toalettpapper', 'grannens bil', 'dammråttor', 'knappar', 'tandkräm', 'grus', 'kuddar', 'pannkakor'],
  },
  {
    id: 'skadespelaren', icon: '🎭', name: 'Skådespelaren', short: 'Laget gissar din känsla', kind: 'voice', mode: 'words', young: true, seconds: 40, words: KANSLOR,
    ask: '{En} säger ”{ämne}” med känslan i mobilen. Hur många gissar laget på 40 sekunder?', how: 'Inga andra ord.', bid: [3, 1, 14], unit: ['känsla', 'känslor'],
    topics: ['Var är smöret?', 'Det är fisk i dag', 'Mamma ringde', 'Bussen har gått', 'Jag har köpt en gräsklippare', 'Nu är det min tur'],
  },
  // ---- huvud ----
  {
    id: 'listan', icon: '📝', name: 'Listan', short: 'Räkna upp så många ni kan', kind: 'mind', mode: 'count', seconds: 20,
    ask: 'Nämn {ämne}. Hur många hinner ni på 20 sekunder?', how: 'Inget två gånger.', bid: [5, 1, 30], unit: ['svar', 'svar'],
    topics: [
      'saker som luktar illa', 'ursäkter för att komma för sent', 'saker man inte säger till sin svärmor', 'saker i en mormors handväska', 'skäl att gå hem från en fest', 'saker man hittar under soffan',
      'saker som pappor säger', 'saker som mammor säger', 'saker man tappar bort', 'saker som gör ont att trampa på', 'sätt att väcka någon', 'saker man bara gör när man är ensam', 'saker i ett badrumsskåp',
      'huvudstäder', 'saker man köper på en bensinmack', 'saker som blir bättre med ost', 'yrken med uniform', 'saker man ångrar', 'saker på ett julbord', 'saker som är svåra att slå in',
    ],
  },
  {
    id: 'snabbordet', icon: '🍭', name: 'Snabbordet', short: 'Räkna upp snabbt', kind: 'mind', mode: 'count', young: true, seconds: 20,
    ask: 'Nämn {ämne}. Hur många hinner {laget} på 20 sekunder?', how: 'Inget två gånger.', bid: [4, 1, 25], unit: ['svar', 'svar'],
    topics: ['djur med fyra ben', 'gula saker', 'saker som kan flyga', 'glassmaker', 'saker i en lekpark', 'kläder', 'leksaker', 'frukter och grönsaker', 'saker i ett kök', 'saker som är kalla', 'saker som är större än en bil', 'djur som bor i vatten'],
  },
  {
    id: 'rimmet', icon: '🎩', name: 'Rimsmeden', short: 'Kom på ord som rimmar', kind: 'mind', mode: 'count', kids: true, seconds: 20,
    ask: 'Hur många ord som rimmar på ”{ämne}” säger ni på 20 sekunder?', how: 'De andra avgör om det rimmar.', bid: [4, 1, 20], unit: ['rim', 'rim'],
    topics: ['hus', 'sko', 'katt', 'sol', 'tår', 'bil', 'gran', 'mat', 'säng', 'hand', 'kaka', 'nej'],
  },
  {
    id: 'kims', icon: '🧠', name: 'Kims lek', short: 'Minns tolv saker', kind: 'mind', mode: 'memory', young: true, seconds: 30,
    ask: 'Alla får se tolv saker i åtta sekunder. Hur många minns {laget}?', how: 'Säg dem högt. De andra bockar av.', bid: [5, 1, 12], unit: ['sak', 'saker'],
  },
  {
    id: 'baklanges', icon: '🔁', name: 'Baklänges', short: 'Säg ord bakvänt', kind: 'mind', mode: 'words', seconds: 45, words: BAKLANGES,
    ask: 'En av er säger ord baklänges. Hur många gissar laget på 45 sekunder?', how: 'Orden står i mobilen, redan bakvända.', bid: [3, 1, 15], unit: SVAR,
  },
  {
    id: 'pannan', icon: '🤳', name: 'Pannlappen', short: 'Gissa ordet på din panna', kind: 'mind', mode: 'words', young: true, seconds: 45, words: PANNAN,
    ask: '{En} håller mobilen mot pannan. Hur många ord får laget hen att gissa på 45 sekunder?', how: 'Laget förklarar, men får inte säga ordet. Den som gissar får inte titta.', bid: [4, 1, 20], unit: SVAR,
  },
  {
    id: 'charader', icon: '🙊', name: 'Charader', short: 'Visa tyst, laget gissar', kind: 'body', mode: 'words', young: true, seconds: 45, words: CHARADER,
    ask: '{En} visar det som står i mobilen, helt tyst. Hur många gissar laget på 45 sekunder?', how: 'Inga ljud. Inga läppar.', bid: [3, 1, 15], unit: SVAR,
  },
  {
    id: 'janej', icon: '🙅', name: 'Ja och nej', short: 'Säg aldrig ja eller nej', kind: 'mind', mode: 'hold', young: true,
    ask: 'Hur många sekunder svarar {en} på frågor utan att säga ja eller nej?', how: 'De andra frågar i ett kör. Tystnad är också slut.', broke: 'Sa ja eller nej!', bid: [10, 5, 60], unit: SEK,
  },
  {
    id: 'namnen', icon: '📛', name: 'Namnsdagen', short: 'Namn på en viss bokstav', kind: 'mind', mode: 'count', kids: true, seconds: 15,
    ask: 'Hur många förnamn på {ämne} säger ni på 15 sekunder?', how: 'Inget två gånger.', bid: [4, 1, 20], unit: ['namn', 'namn'],
    topics: ['A', 'E', 'M', 'S', 'L', 'K', 'J', 'H', 'B', 'T'],
  },
  {
    id: 'alfabetet', icon: '🔤', name: 'Alfabetet', short: 'Något på varje bokstav', kind: 'mind', mode: 'count', seconds: 40,
    ask: 'Säg {ämne} på A, B, C och så vidare. Hur många bokstäver hinner ni på 40 sekunder?', how: 'Kör ni fast får ni hoppa, men då räknas inte den.', bid: [5, 1, 28], unit: ['bokstav', 'bokstäver'],
    topics: ['djur', 'mat', 'saker i ett hus', 'förnamn'],
  },
];

export const taskById = (id) => TASKS.find((t) => t.id === id);

// Frågan som den läses: vem det gäller och det lottade ämnet insatt.
export function phrase(text, { young = false, topic = '' } = {}) {
  const who = young ? { en: 'lagets yngsta', två: 'lagets yngsta och en till', laget: 'lagets yngsta' } : { en: 'en av er', två: 'två av er', laget: 'laget' };
  return text.replace(/\{(En|en|två|laget|ämne)\}/g, (_, k) => {
    if (k === 'ämne') return topic;
    const v = who[k.toLowerCase()];
    return k === 'En' ? v[0].toUpperCase() + v.slice(1) : v;
  });
}
export const units = (task, n) => `${n} ${task.unit[n === 1 ? 0 : 1]}`;
