// Foton som klarnar under resan. Värdens webbläsare gör sex versioner av varje foto och lägger upp dem
// på servern: fem för resans stationer, från färgfläckar till nästan skarp bild, och den skarpa till
// ankomsten. Servern behöver då inget program för bilder, och lämnar bara ut den version som spelet
// tillåter. Fotona till kvällens program hämtas från Wikimedia Commons och visas aldrig på värdsidan.

export const STEG = [6, 10, 18, 36, 80]; // bredd i punkter för stationernas versioner
export const SKARP = 1600; // den skarpa bildens bredd
export const FORMAT = 16 / 10;

const canvasOf = (w) => Object.assign(document.createElement('canvas'), { width: w, height: Math.max(1, Math.round(w / FORMAT)) });
const jpeg = (canvas, quality) => new Promise((resolve, reject) => {
  canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('bilden gick inte att rita'))), 'image/jpeg', quality);
});

// Halverar bilden steg för steg ner till bredden w. Ett enda stort steg tar bara med några få punkter
// ur originalet, och färgerna blir då fel.
function shrink(from, w) {
  let cur = from;
  for (;;) {
    const next = canvasOf(cur.width / 2 > w ? Math.round(cur.width / 2) : w);
    const ctx = next.getContext('2d');
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(cur, 0, 0, next.width, next.height);
    cur = next;
    if (cur.width <= w) return cur;
  }
}

// Sex versioner av ett foto som JPEG, de suddigaste först och den skarpa sist. Bilden beskärs till 16:10
// kring mitten.
export async function versions(blob, steg = STEG) {
  const bmp = await createImageBitmap(blob);
  const sw = Math.min(bmp.width, bmp.height * FORMAT);
  const sh = sw / FORMAT;
  const sharp = canvasOf(Math.min(SKARP, Math.round(sw)));
  const ctx = sharp.getContext('2d');
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(bmp, (bmp.width - sw) / 2, (bmp.height - sh) / 2, sw, sh, 0, 0, sharp.width, sharp.height);
  const out = [];
  let cur = sharp;
  for (const w of [...steg].sort((a, b) => b - a)) {
    cur = shrink(cur, w);
    out.unshift(await jpeg(cur, 0.9));
  }
  return [...out, await jpeg(sharp, 0.82)];
}

// En hämtning som ger upp efter en halv minut, så att knappen i lobbyn inte står och väntar för alltid.
const WAIT_MS = 30_000;
const get = (url) => fetch(url, AbortSignal.timeout ? { signal: AbortSignal.timeout(WAIT_MS) } : {});

// Felet i ord som går att läsa upp för den som ska rätta det.
export function why(e) {
  if (e?.name === 'TimeoutError' || e?.name === 'AbortError') return 'det tog för lång tid';
  if (e?.name === 'TypeError') return 'datorn når inte Wikimedia Commons';
  return e?.message ?? String(e);
}

// Slår upp ett foto på Wikimedia Commons: adressen till en lagom stor version, upphovsmannen och licensen.
// Commons lämnar ut bilder i fasta bredder. 1920 räcker för ett vanligt foto. Ett panorama blir då för
// lågt för att fylla 16:10, och hämtas i nästa bredd om originalet är så stort.
export async function commons(title) {
  const ask = async (width) => {
    const api = `https://commons.wikimedia.org/w/api.php?action=query&format=json&origin=*&prop=imageinfo&iiprop=url%7Csize%7Cextmetadata&iiurlwidth=${width}&titles=${encodeURIComponent(`File:${title}`)}`;
    const r = await get(api);
    if (!r.ok) throw new Error(`Commons svarade ${r.status}`);
    return Object.values((await r.json())?.query?.pages ?? {})[0]?.imageinfo?.[0];
  };
  let info = await ask(1920);
  if (!info) throw new Error('fotot finns inte på Commons');
  const low = info.thumbheight > 0 && info.thumbheight < SKARP / FORMAT;
  if (low && info.width > info.thumbwidth) info = (await ask(3840)) ?? info;
  const text = (html) => new DOMParser().parseFromString(String(html ?? ''), 'text/html').body.textContent.replace(/\s+/g, ' ').trim();
  return { url: info.thumburl ?? info.url, by: text(info.extmetadata?.Artist?.value), licens: text(info.extmetadata?.LicenseShortName?.value) };
}

// Lägger upp ett fotos versioner på servern. Den skarpa går sist, med upphovsman och licens.
export async function upload(key, blobs, { by = '', licens = '' } = {}, adminKey = '') {
  for (const [n, blob] of blobs.entries()) {
    const headers = { 'Content-Type': 'image/jpeg', 'X-Admin-Key': adminKey };
    if (n === blobs.length - 1) headers['X-Foto-Info'] = encodeURIComponent(JSON.stringify({ by: by.slice(0, 80), licens: licens.slice(0, 80) }));
    const r = await fetch(`/foto/${key}/${n}`, { method: 'POST', headers, body: blob });
    if (!r.ok) throw new Error(`servern svarade ${r.status}`);
  }
}

// Hämtar fotona till kvällens program, ett i taget. jobs kommer från servern: nyckel, fotots titel på
// Commons, och upphovsman och licens som gäller om Commons inte svarar med dem. say får en rad om läget.
export async function fetchAll(jobs, adminKey, say = () => {}) {
  let ok = 0;
  const failed = [];
  for (const [i, job] of jobs.entries()) {
    say(`Hämtar foto ${i + 1} av ${jobs.length} …`);
    try {
      const found = await commons(job.titel);
      const r = await get(found.url);
      if (!r.ok) throw new Error(`bilden svarade ${r.status}`);
      const blobs = await versions(await r.blob(), job.steg ?? STEG);
      await upload(job.key, blobs, { by: found.by || job.av || '', licens: found.licens || job.licens || '' }, adminKey);
      ok += 1;
    } catch (e) {
      failed.push(`foto ${i + 1}: ${why(e)}`);
    }
  }
  say(failed.length ? `${ok} av ${jobs.length} foton hämtade. Gick inte: ${failed.join('; ')}.` : `Alla ${jobs.length} foton är hämtade.`);
  return { ok, failed };
}
