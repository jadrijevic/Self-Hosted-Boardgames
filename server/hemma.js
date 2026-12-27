// Kontakten med husets tjänster: Home Assistant spelar musiken (via Music Assistant) och Kiwix lämnar
// bilder ur Wikipedia. Spellogiken pratar aldrig med nätet; den säger vad som ska hända (spelets
// effect) och servern gör det härifrån. Allt här får misslyckas utan att spelet stannar.
//
// haUrl och haToken: Home Assistants adress och en långlivad token (bara i .env på servern).
// kiwixUrl: kiwix-serve, till exempel http://kiwix:8080 på samma Docker-nät.
import { TEAM_PRESETS } from './room.js';
import { DIGITS, VERDICT_MS } from '../public/latlinjen-tider.js';

const TIMEOUT_MS = 5000;
// Music Assistant söker upp låten hos Spotify innan Home Assistant svarar, så det får ta längre tid.
const PLAY_TIMEOUT_MS = 15000;
const IMAGE_CACHE = 80;
// Bilder som inte är foton: flaggor, kartor, vapen, logotyper och liknande.
const NOT_PHOTO = /flag|flagga|karta|_map|map_|locator|location|vapen|coat_of|logo|signatur|signature|emblem|wappen|blank|icon|ikon|diagram|svg/i;

// Den första bilden i artikelns HTML som ser ut som ett foto: jpg eller webp, inte för liten,
// och inte en flagga, karta, vapensköld eller logotyp. Bilder utan angiven bredd räknas som stora nog.
export function firstPhoto(html) {
  for (const m of html.matchAll(/<img\b[^>]*>/g)) {
    const tag = m[0];
    const src = /\bsrc="([^"]+)"/.exec(tag)?.[1]?.replace(/&amp;/g, '&');
    const width = Number(/\bwidth="(\d+)"/.exec(tag)?.[1] ?? 999);
    if (!src || width < 180 || NOT_PHOTO.test(src) || !/\.(jpe?g|webp)(\?|$)/i.test(src)) continue;
    return src;
  }
  return null;
}

// Lamporna i ett rum (område i Home Assistant): de som går att dimma, och om de kan byta färg.
// Med är inte lampor som bara kan slås av och på eller inte svarar, och inte grupper, för lamporna i dem räknas redan.
// Skärmen på en surfplatta, ljusringen på en röstassistent och strålkastaren på en kamera är också "light" i
// Home Assistant. De får aldrig dimmas av ett spel.
const LAMPS = (area) => `{% set l = namespace(v=[]) %}{% for e in area_entities(${area}) if e.startswith('light.') and states(e) not in ['unavailable','unknown'] and not state_attr(e, 'entity_id') and not e is search('_(screen|display|backlight|led_ring|status_led|dnd|indicator)$') %}{% set m = state_attr(e, 'supported_color_modes') or [] %}{% set d = device_entities(device_id(e)) if device_id(e) else [] %}{% if m | reject('eq', 'onoff') | list | count > 0 and d | select('search', '^(camera|assist_satellite)[.]') | list | count == 0 %}{% set l.v = l.v + [{'id': e, 'color': m | select('in', ['hs','xy','rgb','rgbw','rgbww']) | list | count > 0}] %}{% endif %}{% endfor %}`;

// Lamporna i varje högtalares rum.
export const LIGHTS_TEMPLATE = (ids) => `{% set ns = namespace(out={}) %}{% for p in ${JSON.stringify(ids)} %}{% set a = area_id(p) or '' %}${LAMPS('a')}{% set ns.out = dict(ns.out, **{p: {'area': area_name(p), 'lights': l.v}}) %}{% endfor %}{{ ns.out | tojson }}`;

// Rummen som har lampor att styra, för värdens val i lobbyn.
export const ROOMS_TEMPLATE = `{% set ns = namespace(out=[]) %}{% for a in areas() %}${LAMPS('a')}{% if l.v %}{% set ns.out = ns.out + [{'id': a, 'name': area_name(a), 'lights': l.v}] %}{% endif %}{% endfor %}{{ ns.out | tojson }}`;

// Grottorna i Grottan har var sin färg. Djup 1 är vid ingången och djup 5 längst ner, där det är nästan svart.
const CAVES = { droppsten: [255, 150, 60], svamp: [90, 255, 140], is: [90, 170, 255], drake: [255, 50, 20] };
const DEPTHS = [42, 28, 17, 9, 4];

// Årtiondena i Låtlinjen, 50-tal till 20-tal: ljuset i rummet när låtens år har visat sig.
const DECADES = { 50: [60, 235, 200], 60: [255, 60, 140], 70: [255, 125, 20], 80: [215, 30, 255], 90: [150, 255, 40], '00': [70, 150, 255], 10: [255, 190, 90], 20: [150, 110, 255] };
const hexRgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

// Hur lamporna lyser: ljusstyrka för alla, och färg för de som kan byta färg. transition är övergången i sekunder.
// Lampor med färg lyser aldrig svagare än 40 %, så att färgen syns, utom där det ska vara mörkt (mork).
export const MOODS = {
  paus: { brightness_pct: 80, rgb_color: [255, 214, 170], transition: 1 },
  intro: { brightness_pct: 70, rgb_color: [255, 190, 120] },
  // Slutstation: ljuset utanför tåget
  dag: { brightness_pct: 60, rgb_color: [255, 236, 200] },
  skymning: { brightness_pct: 32, rgb_color: [255, 130, 80] },
  natt: { brightness_pct: 14, rgb_color: [70, 90, 210], mork: true },
  arrive: { brightness_pct: 100, rgb_color: [255, 205, 60] },
  plats: { brightness_pct: 70, rgb_color: [90, 140, 255] },
  perrong: { brightness_pct: 45, rgb_color: [255, 176, 84], transition: 2 }, // gaslyktor
  smuggla: { brightness_pct: 8, rgb_color: [60, 80, 200], mork: true, transition: 1 }, // mörkt medan sakerna göms
  forhor: { brightness_pct: 100, rgb_color: [215, 235, 255], transition: 0 }, // och skarpt ljus när tullen frågar
  end: { brightness_pct: 100, rgb_color: [255, 205, 60] },
  // Syna: salongen, mörkare för varje bud, och scenen
  salong: { brightness_pct: 45, rgb_color: [255, 150, 70] },
  bud0: { brightness_pct: 40, rgb_color: [255, 140, 60], transition: 1 },
  bud1: { brightness_pct: 32, rgb_color: [255, 130, 55], mork: true, transition: 1 },
  bud2: { brightness_pct: 24, rgb_color: [255, 115, 50], mork: true, transition: 1 },
  bud3: { brightness_pct: 17, rgb_color: [255, 95, 45], mork: true, transition: 1 },
  bud4: { brightness_pct: 11, rgb_color: [255, 75, 40], mork: true, transition: 1 },
  bud5: { brightness_pct: 7, rgb_color: [255, 55, 35], mork: true, transition: 1 },
  mork: { brightness_pct: 6, rgb_color: [255, 60, 40], mork: true, transition: 1 },
  scen: { brightness_pct: 90, rgb_color: [255, 225, 180], transition: 1 },
  // Låtlinjen: dansgolvet när alla lyssnar samtidigt, annars färgen hos laget i tur (tur-rod, tur-bla och så vidare),
  // mörkare när ett annat lag kan sno låten, och årtiondets färg när svaret har kommit (ar50 till ar20)
  dansgolv: { brightness_pct: 30, rgb_color: [170, 70, 255], transition: 1 },
  ...Object.fromEntries(TEAM_PRESETS.map((t) => [`tur-${t.id}`, { brightness_pct: 34, rgb_color: hexRgb(t.color), transition: 1 }])),
  stold: { brightness_pct: 14, rgb_color: [255, 60, 40], mork: true, transition: 1 },
  ...Object.fromEntries(Object.entries(DECADES).map(([d, rgb_color]) => [`ar${d}`, { brightness_pct: 62, rgb_color, transition: 1 }])),
  // Grottan: elden vid tälten, grottornas färger (droppsten1 till drake5) och mörkret efter raset
  grotta: { brightness_pct: 40, rgb_color: [255, 140, 60], mork: true },
  ...Object.fromEntries(Object.entries(CAVES).flatMap(([id, rgb_color]) => DEPTHS.map((brightness_pct, i) => [`${id}${i + 1}`, { brightness_pct, rgb_color, mork: true, transition: 1 }]))),
  ras: { brightness_pct: 1, rgb_color: [120, 20, 10], mork: true, transition: 0 },
  // Rummet svarar: en färg för varje sätt att svara, och nästan släckt när alla blundar
  rumgul: { brightness_pct: 85, rgb_color: [255, 205, 40], transition: 1 },
  rumbla: { brightness_pct: 80, rgb_color: [40, 170, 255], transition: 1 },
  rumrosa: { brightness_pct: 80, rgb_color: [255, 70, 160], transition: 1 },
  rumlila: { brightness_pct: 45, rgb_color: [130, 60, 255], transition: 1 },
  blunda: { brightness_pct: 3, rgb_color: [70, 30, 160], mork: true, transition: 2 },
  // Kludd: arbetsljus i ateljén, bläckblått när plumparna väljs, och visningen med ljus på tavlorna
  atelje: { brightness_pct: 100, rgb_color: [255, 246, 232], transition: 1 },
  plump: { brightness_pct: 40, rgb_color: [70, 80, 255], transition: 1 },
  visning: { brightness_pct: 55, rgb_color: [255, 200, 130], transition: 2 },
  tavla: { brightness_pct: 90, rgb_color: [255, 205, 80], transition: 1 },
};

// Ljus som händer i ett ögonblick: steg av [ljusstyrka, övergång i sekunder, väntan i millisekunder, färg].
// Efteråt går lamporna till stämningen som gäller.
const RED = [255, 30, 15];
const GOLD = [255, 200, 60];
const VIOLET = [190, 90, 255];
export const CUES = {
  prov: [[100, 0, 900, GOLD], [5, 1, 1500], [100, 0, 800, GOLD]], // lobbyn: prova lamporna
  syna: [[100, 0, 350, RED], [5, 0, 300], [100, 0, 350, RED], [6, 0.5, 1200, RED]], // Syna: någon synar
  klubba: [[100, 0, 400, GOLD], [6, 1, 1000]], // Syna: klubban faller
  tunnel: [[3, 0.3, 1000]], // Slutstation: tunneln före varje station
  framme: [[4, 0.5, 1700], [100, 0, 2500, GOLD]], // Slutstation: mörkt medan skylten slår om, sedan ljust
  beslag: [[8, 0.3, 1900], [100, 0, 350, RED], [20, 0, 250], [100, 0, 700, RED]], // Slutstation: tullen hittade något
  undan: [[8, 0.3, 1900], [100, 0.2, 1200, GOLD]], // och när ingen gjorde det
  miss: [[4, 1.4, 1600], [70, 0, 300, RED], [6, 1, 2200, RED]], // Syna: laget klarade inte budet
  // Låtlinjen: släckt medan siffrorna snurrar, årtiondets färg när den tredje siffran stannar, och sedan rätt eller fel.
  ...Object.fromEntries(Object.entries(DECADES).flatMap(([d, rgb]) => [
    [`ar${d}`, [[3, 0.4, DIGITS[2]], [70, 0.2, VERDICT_MS - DIGITS[2], rgb], [100, 0, 1200, rgb]]],
    [`fel${d}`, [[3, 0.4, DIGITS[2]], [70, 0.2, VERDICT_MS - DIGITS[2], rgb], [80, 0, 250, RED], [6, 0.8, 900, RED]]],
  ])),
  vinst: [[100, 0, 500, GOLD], [15, 0, 400], [100, 0, 500, GOLD], [15, 0, 400], [100, 0, 1500, GOLD]],
  ras: [[100, 0, 250, RED], [1, 0, 2800, RED]], // Grottan: en blixt och sedan svart
  skatt: [[70, 0.3, 700, GOLD]], // Grottan: ädelstenar som glimmar
  staty: [[3, 1.2, 1500], [100, 0.2, 2200, GOLD]], // och någon smiter hem ensam med guldstatyn
  skram: [[1, 0, 200], [70, 0, 150, VIOLET], [1, 0, 250], [90, 0, 200, VIOLET], [1, 0, 500]], // och de där hemma skräms
  upp: [[100, 0, 500, [255, 255, 255]]], // Rummet svarar: händerna åker upp
  peka: [[100, 0, 250, [255, 60, 150]], [40, 0, 200], [100, 0, 400, [255, 60, 150]]], // och alla pekar
  oppna: [[100, 0.4, 1200, [255, 235, 200]]], // och ögonen öppnas
  plask: [[100, 0, 350, [255, 60, 130]], [30, 0, 150], [100, 0, 350, [255, 215, 40]], [30, 0, 150], [100, 0, 500, [50, 130, 255]]], // Kludd: plumparna landar
};
const SCENE = 'boardgames_fore'; // ögonblicksbilden av lamporna före spelet

export function createHemma({ haUrl = '', haToken = '', kiwixUrl = '', tts = 'tts.piper', releaseMs = 1000, fetchImpl = globalThis.fetch } = {}) {
  const ha = haUrl && haToken ? { url: haUrl.replace(/\/+$/, ''), token: haToken } : null;
  const kiwix = kiwixUrl ? kiwixUrl.replace(/\/+$/, '') : '';

  async function call(url, init = {}, ms = TIMEOUT_MS) {
    const res = await fetchImpl(url, { ...init, signal: AbortSignal.timeout(ms) });
    if (!res.ok) throw new Error(`${res.status} från ${new URL(url).pathname}`);
    return res;
  }
  const haPost = (service, body, ms) => call(`${ha.url}/api/services/${service}`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${ha.token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  }, ms);

  // Högtalarna som Music Assistant styr och som går att nå just nu.
  async function speakers() {
    if (!ha) return [];
    const res = await call(`${ha.url}/api/states`, { headers: { Authorization: `Bearer ${ha.token}` } });
    const all = await res.json();
    const list = all
      .filter((s) => s.entity_id.startsWith('media_player.') && s.attributes?.app_id === 'music_assistant' && s.state !== 'unavailable')
      .map((s) => ({ id: s.entity_id, name: String(s.attributes.friendly_name ?? s.entity_id).slice(0, 40) }))
      .sort((a, b) => a.name.localeCompare(b.name, 'sv'));
    // Rummet och lamporna till varje högtalare. Går det inte blir det inga lampor, men högtalarna finns kvar.
    let rooms = {};
    try {
      const reply = await call(`${ha.url}/api/template`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${ha.token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ template: LIGHTS_TEMPLATE(list.map((s) => s.id)) }),
      });
      rooms = JSON.parse(await reply.text());
    } catch (e) {
      console.error('Kunde inte hämta lamporna från Home Assistant:', e.message);
    }
    return list.map((s) => ({ ...s, area: rooms[s.id]?.area ?? null, lights: (rooms[s.id]?.lights ?? []).map((l) => ({ id: String(l.id), color: Boolean(l.color) })) }));
  }

  // Rummen som har lampor, i bokstavsordning. Går det inte blir listan tom, och då gäller högtalarens rum.
  async function rooms() {
    if (!ha) return [];
    const res = await call(`${ha.url}/api/template`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${ha.token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ template: ROOMS_TEMPLATE }),
    });
    const list = JSON.parse(await res.text());
    return (Array.isArray(list) ? list : [])
      .map((r) => ({ id: String(r.id), name: String(r.name ?? r.id).slice(0, 40), lights: (r.lights ?? []).map((l) => ({ id: String(l.id), color: Boolean(l.color) })) }))
      .sort((a, b) => a.name.localeCompare(b.name, 'sv'));
  }

  // Annan musik ur Spotify som Music Assistant spelar just nu. En grupp räknas en gång, som gruppen och
  // inte som varje högtalare i den. Radio, ljudböcker och annat som inte tar Spotify i anspråk är inte med.
  async function busy(player) {
    const res = await call(`${ha.url}/api/states`, { headers: { Authorization: `Bearer ${ha.token}` } });
    const queues = new Map();
    for (const s of await res.json()) {
      const a = s.attributes ?? {};
      if (!s.entity_id.startsWith('media_player.') || a.app_id !== 'music_assistant' || s.state !== 'playing') continue;
      if (!String(a.media_content_id ?? '').startsWith('spotify')) continue;
      const key = a.active_queue ?? s.entity_id;
      if (!queues.has(key) || a.mass_player_type === 'group') queues.set(key, s.entity_id);
    }
    return [...queues.values()].filter((id) => id !== player);
  }

  // Spelar en låt från början på högtalaren. Med uri spelas exakt den inspelningen, annars söker
  // Music Assistant själv upp låten hos Spotify på titel och artist.
  // Spotify spelar bara på ett ställe i taget. Nekas låten medan huset spelar egen musik därifrån stoppas
  // den musiken, och låten spelas: högtalaren som värden har valt går före. still säger om låten fortfarande
  // behövs, så att inget stoppas eller börjar spela när frågan redan är över.
  // Ett fel betyder att låten inte spelas. Tar svaret för lång tid vet vi inte, och då kastas ett fel med namnet TimeoutError.
  async function play(player, { artist, title, uri }, still = () => true) {
    if (!ha) throw new Error('Home Assistant är inte inställt');
    const send = (what) => haPost('music_assistant/play_media', { entity_id: player, ...what, media_type: 'track', enqueue: 'replace' }, PLAY_TIMEOUT_MS);
    // Den uppslagna inspelningen först. Går den inte att spela (tjänsten är omlagd eller låten borttagen)
    // söker Music Assistant på titel och artist i stället, så att låten ändå hörs.
    const attempt = async () => {
      if (uri) {
        try { return await send({ media_id: uri }); } catch { /* sök i stället */ }
      }
      return send({ media_id: title, artist });
    };
    try {
      await attempt();
    } catch (e) {
      if (e.name === 'TimeoutError') throw e;
      const others = await busy(player).catch(() => []);
      if (!others.length || !still()) throw e;
      console.error(`Spotify var upptaget. Stoppar musiken i ${others.join(', ')} för spelets låt.`);
      await haPost('media_player/media_stop', { entity_id: others });
      await new Promise((resolve) => setTimeout(resolve, releaseMs)); // Spotify släpper inte alltid genast
      if (still()) await attempt();
    }
  }
  async function stop(player) {
    if (!ha) return;
    await haPost('media_player/media_pause', { entity_id: player });
  }

  // Konduktören: Piper läser upp texten i högtalaren. Music Assistant spelar den som ett utrop,
  // med sin ding-dong före och den musik som spelades efteråt.
  async function say(player, text) {
    if (!ha) return;
    await haPost('tts/speak', { entity_id: tts, media_player_entity_id: player, message: text, language: 'sv_SE', cache: true }, PLAY_TIMEOUT_MS);
  }

  // Lamporna: en ögonblicksbild före spelet, stämningar under resan, lagets färg vid nödbromsen, och tillbaka.
  async function snapshot(ids) {
    if (!ha) return;
    await haPost('scene/create', { scene_id: SCENE, snapshot_entities: ids });
  }
  async function restore() {
    if (!ha) return;
    await haPost('scene/turn_on', { entity_id: `scene.${SCENE}`, transition: 2 });
  }
  // Alla lampor på en gång: de som bara går att dimma för sig, och de som kan byta färg för sig.
  async function shine(lights, pct, rgb, dimSec, colorSec, floor = 1) {
    const dim = lights.filter((l) => !l.color).map((l) => l.id);
    const color = lights.filter((l) => l.color).map((l) => l.id);
    if (dim.length) await haPost('light/turn_on', { entity_id: dim, brightness_pct: pct, transition: dimSec });
    if (color.length) await haPost('light/turn_on', { entity_id: color, brightness_pct: Math.max(floor, pct), rgb_color: rgb, transition: colorSec });
  }
  async function mood(lights, mode) {
    if (!ha || !lights.length) return;
    const m = MOODS[mode] ?? MOODS.intro;
    await shine(lights, m.brightness_pct, m.rgb_color, m.transition ?? 3, m.transition ?? 1, m.mork ? 1 : 40);
  }
  async function cue(lights, name) {
    if (!ha || !lights.length) return;
    for (const [pct, seconds, hold, rgb = [255, 170, 90]] of CUES[name] ?? []) {
      await shine(lights, pct, rgb, seconds, seconds);
      await new Promise((resolve) => setTimeout(resolve, hold));
    }
  }
  async function flash(lights, hex) {
    if (!ha || !lights.length) return;
    const rgb = [1, 3, 5].map((i) => parseInt(String(hex).slice(i, i + 2), 16) || 0);
    await shine(lights, 100, rgb, 0, 0);
  }

  // Kiwix: vilket arkiv som är svenska Wikipedia letas upp en gång.
  let book = null;
  async function findBook() {
    if (book) return book;
    const res = await call(`${kiwix}/catalog/v2/entries?count=500`);
    const feed = await res.text();
    const hit = /href="\/content\/(wikipedia_sv_all[^"/]*)"/.exec(feed);
    if (!hit) throw new Error('svenska Wikipedia finns inte i Kiwix');
    book = hit[1];
    return book;
  }

  // Det första fotot i en artikel. Sökvägen tas ur artikelns HTML och läses relativt sidans adress,
  // precis som en webbläsare gör, så att det fungerar oavsett hur arkivet lägger sina bilder.
  // Hämtningen sparas, så att alla mobiler som frågar samtidigt får samma bild ur ett enda anrop.
  async function fetchPhoto(article) {
    const b = await findBook();
    const page = `${kiwix}/content/${b}/${encodeURIComponent(article.replace(/ /g, '_'))}`;
    const res = await call(page);
    const img = firstPhoto(await res.text());
    if (!img) return null;
    const pic = await call(new URL(img, res.url || page).href);
    return { type: pic.headers.get('content-type') ?? 'image/jpeg', body: Buffer.from(await pic.arrayBuffer()) };
  }
  const cache = new Map();
  function photo(article) {
    if (!kiwix) return Promise.resolve(null);
    if (!cache.has(article)) {
      if (cache.size >= IMAGE_CACHE) cache.delete(cache.keys().next().value);
      const job = fetchPhoto(article);
      job.catch(() => cache.delete(article)); // ett misslyckat försök görs om nästa gång
      cache.set(article, job);
    }
    return cache.get(article);
  }

  return { music: Boolean(ha), pictures: Boolean(kiwix), speakers, rooms, play, stop, say, snapshot, restore, mood, cue, flash, photo };
}
