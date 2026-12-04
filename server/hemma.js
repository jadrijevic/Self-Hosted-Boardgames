// Kontakten med husets tjänster: Home Assistant spelar musiken (via Music Assistant) och Kiwix lämnar
// bilder ur Wikipedia. Spellogiken pratar aldrig med nätet; den säger vad som ska hända (spelets
// effect) och servern gör det härifrån. Allt här får misslyckas utan att spelet stannar.
//
// haUrl och haToken: Home Assistants adress och en långlivad token (bara i .env på servern).
// kiwixUrl: kiwix-serve, till exempel http://kiwix:8080 på samma Docker-nät.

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

export function createHemma({ haUrl = '', haToken = '', kiwixUrl = '', fetchImpl = globalThis.fetch } = {}) {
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
    return all
      .filter((s) => s.entity_id.startsWith('media_player.') && s.attributes?.app_id === 'music_assistant' && s.state !== 'unavailable')
      .map((s) => ({ id: s.entity_id, name: String(s.attributes.friendly_name ?? s.entity_id).slice(0, 40) }))
      .sort((a, b) => a.name.localeCompare(b.name, 'sv'));
  }

  // Spelar en låt från början på högtalaren. Music Assistant söker själv upp den hos Spotify.
  // Ett fel betyder att låten inte spelas. Tar svaret för lång tid vet vi inte, och då kastas ett fel med namnet TimeoutError.
  async function play(player, { artist, title }) {
    if (!ha) throw new Error('Home Assistant är inte inställt');
    await haPost('music_assistant/play_media', { entity_id: player, media_id: title, artist, media_type: 'track', enqueue: 'replace' }, PLAY_TIMEOUT_MS);
  }
  async function stop(player) {
    if (!ha) return;
    await haPost('media_player/media_pause', { entity_id: player });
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

  return { music: Boolean(ha), pictures: Boolean(kiwix), speakers, play, stop, photo };
}
