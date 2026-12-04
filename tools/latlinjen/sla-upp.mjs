// Slår upp varje låt i Låtlinjen i Music Assistant via Home Assistant och visar vilken inspelning
// som hittas, så att den går att låsa med uri i games/latlinjen/latar.js.
// Körs i containern, där HA_URL och HA_TOKEN finns:
//
//   docker exec -i -w /app boardgames node --input-type=module - < tools/latlinjen/sla-upp.mjs
//
// En rad per låt: OK (titel och artist stämmer), TVEKSAM (artisten stämmer, titeln inte helt),
// SAKNAS (ingen träff med rätt artist) eller FEL (Home Assistant svarade inte). Sist en JSON-lista
// med de uri som hittades. Inget ändras, varken i Home Assistant eller i filerna.
import path from 'node:path';

const { LATAR } = await import(path.resolve('games/latlinjen/latar.js'));
const HA = process.env.HA_URL;
const TOKEN = process.env.HA_TOKEN;
if (!HA || !TOKEN) {
  console.log('HA_URL och HA_TOKEN saknas. Kör skriptet i containern.');
  process.exit(1);
}
const call = async (pathName, body) => {
  const res = await fetch(`${HA}${pathName}`, {
    method: body ? 'POST' : 'GET',
    headers: { Authorization: `Bearer ${TOKEN}`, 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(30_000),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
};
// Music Assistants installation i Home Assistant. Kräver en token från en administratör,
// annars anges den med MA_ENTRY (id:t står i adressen till integrationen i Home Assistant).
const entry = process.env.MA_ENTRY || (await call('/api/config/config_entries/entry').catch(() => []))
  .find((e) => e.domain === 'music_assistant' && e.state === 'loaded')?.entry_id;
if (!entry) {
  console.log('Hittar inte Music Assistant i Home Assistant. Ange MA_ENTRY=<id> med -e till docker exec.');
  process.exit(1);
}
const norm = (s) => String(s ?? '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
const first = (artist) => artist.split(/ & | feat\. | ft\. /)[0];
const JUNK = /\b(live|karaoke|instrumental|cover|remix|tribute|acoustic|re-?recorded|sped up|slowed)\b/i;
const found = [];
const count = { OK: 0, TVEKSAM: 0, SAKNAS: 0, FEL: 0 };
for (const s of LATAR) {
  let tracks = [];
  try {
    // Sökningen på titel och artist i ett fält ger bäst träffar hos Spotify.
    const r = await call('/api/services/music_assistant/search?return_response', { config_entry_id: entry, name: `${s.title} ${first(s.artist)}`, media_type: ['track'], limit: 10 });
    tracks = r.service_response?.tracks ?? [];
  } catch (e) {
    count.FEL += 1;
    console.log('FEL    ', s.artist, '-', s.title, e.message);
    continue;
  }
  const want = norm(first(s.artist));
  const title = norm(s.title.replace(/\(.*?\)/g, ''));
  const byArtist = tracks.filter((t) => (t.artists ?? []).some((a) => norm(a.name).includes(want) || want.includes(norm(a.name))) && !JUNK.test(`${t.name} ${t.version ?? ''}`));
  const hit = byArtist.find((t) => norm(t.name).startsWith(title)) ?? byArtist[0];
  if (!hit) {
    count.SAKNAS += 1;
    console.log('SAKNAS ', s.year, s.artist, '-', s.title, '| bästa träffar:', tracks.slice(0, 2).map((t) => `${t.artists?.[0]?.name}: ${t.name}`).join(' / ') || 'inga');
    continue;
  }
  const kind = norm(hit.name).startsWith(title) ? 'OK' : 'TVEKSAM';
  count[kind] += 1;
  console.log(kind.padEnd(7), s.year, s.artist, '-', s.title, '=>', (hit.artists ?? []).map((a) => a.name).join(', '), ':', hit.name, hit.version ? `(${hit.version})` : '', '|', hit.album?.name ?? '', '|', hit.uri);
  found.push({ artist: s.artist, title: s.title, uri: hit.uri, kind });
}
console.log(`\n${LATAR.length} låtar: ${count.OK} OK, ${count.TVEKSAM} tveksamma, ${count.SAKNAS} saknas, ${count.FEL} fel.`);
console.log(JSON.stringify(found));
