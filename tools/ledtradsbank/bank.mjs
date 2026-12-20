// Ledtrådsbanken för Slutstation: den lokala modellen (Gemma via llama-proxy) skriver utkast till fakta
// ur resmålets artikel i svenska Wikipedia (Kiwix), och koden sållar dem. Granskningen mot källan
// (Haiku) och läsningen görs utanför skriptet. Se README.md bredvid.
//
// Skriptet är en enda fil utan beroenden, så att det kan köras i containern boardgames, som når
// Kiwix och llama-proxy:
//   docker exec -i -e LLM_KEY="$(cat <nyckelfil>)" -e BANK_IN="$(cat resmal.json)" boardgames \
//     node --input-type=module - --kor utkast - 2 < bank.mjs > utkast.jsonl
// Funktionerna exporteras för testerna i test/ledtradsbank.test.js. Utan --kor görs ingenting.

export const KIWIX = process.env.KIWIX ?? 'http://kiwix:8080';
export const BOOK = process.env.KIWIX_BOOK ?? 'wikipedia_sv_all_maxi_2026-07';
export const LLM = process.env.LLM ?? 'http://192.168.50.102:8091/v1/chat/completions';
export const MODEL = process.env.LLM_MODEL ?? 'gemma4-12b';

const ent = (s) => s.replace(/&nbsp;|&#160;/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
  .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n))).replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCharCode(parseInt(n, 16)));
export const strip = (h) => ent(h.replace(/<(script|style)[\s\S]*?<\/\1>/gi, '').replace(/<sup[\s\S]*?<\/sup>/gi, '').replace(/<[^>]+>/g, ''))
  .replace(/\[\d+\]/g, '').replace(/\s+/g, ' ').trim();
export const norm = (s) => String(s ?? '').toLowerCase().replace(/[\u00a0\s]+/g, ' ').replace(/[”“"«»]/g, '"').trim();
export const words = (s) => String(s).trim().split(/\s+/).filter(Boolean).length;
export const numbers = (s) => (String(s).match(/\d[\d\s.,]*\d|\d/g) ?? []).map((n) => n.replace(/[\s.,]/g, ''));

// Styckena i en artikel, utan navigeringsrutor och korta rader.
export function paragraphs(html) {
  const body = html.replace(/<table[^>]*class="[^"]*(navbox|metadata|ambox)[\s\S]*?<\/table>/gi, '');
  return [...body.matchAll(/<p[^>]*>([\s\S]*?)<\/p>/gi)].map((m) => strip(m[1])).filter((t) => t.length > 60);
}

// Faktarutans rader om folkmängd, så att resmålets folkmängd kan kontrolleras mot artikeln.
export function population(html) {
  const info = (html.match(/<table[^>]*class="[^"]*infobox[\s\S]*?<\/table>/i) ?? [])[0] ?? '';
  const out = {};
  for (const m of info.matchAll(/<tr[^>]*>\s*<th[^>]*>([\s\S]*?)<\/th>\s*<td[^>]*>([\s\S]*?)<\/td>/gi)) {
    const k = strip(m[1]), v = strip(m[2]);
    if (/folkmängd|invånare|befolkning/i.test(k) && v.length < 120) out[k] = v;
  }
  return out;
}

// Artikeltexten i delar om högst max tecken, utan att dela ett stycke. Varje del blir ett eget utkast,
// så att omgångarna bygger på olika text och inte skriver samma sak.
export function chunks(paras, max = 9000) {
  const out = [];
  let cur = '';
  for (const p of paras) {
    if (cur && cur.length + p.length > max) { out.push(cur); cur = ''; }
    cur += `${p}\n`;
  }
  if (cur) out.push(cur);
  return out;
}

// Står meningen som utkastet bygger på i artikeln? ordagrant, nära (70 % av fyraordsföljderna) eller saknas.
export function support(stod, source) {
  const a = norm(stod);
  if (a.length < 15) return 'saknas';
  if (source.includes(a)) return 'ordagrant';
  const w = a.split(' ');
  if (w.length < 5) return 'saknas';
  let hit = 0, all = 0;
  for (let i = 0; i + 4 <= w.length; i++) { all += 1; if (source.includes(w.slice(i, i + 4).join(' '))) hit += 1; }
  return hit / all >= 0.7 ? 'nära' : 'saknas';
}

const keyWords = (s) => new Set(norm(s).replace(/[^a-zåäöéüæøß0-9 ]/g, '').split(' ').filter((w) => w.length >= 4));
// Hur lika två meningar är: andel gemensamma ord om minst fyra bokstäver, räknat på den kortare.
export function alike(a, b) {
  const A = keyWords(a), B = keyWords(b);
  const both = [...A].filter((w) => B.has(w)).length;
  return both / Math.max(1, Math.min(A.size, B.size));
}

// Förbjudna ord för ett resmål: namnet, artikelns namn, böjningar och namnets delar om minst fyra bokstäver.
export function banned(d) {
  return [d.namn, d.wiki, ...(d.former ?? []), ...String(d.namn).split(/[\s,()-]+/)]
    .filter(Boolean).map((w) => w.toLowerCase()).filter((w) => w.length >= 4);
}

// Kodens kontroller av ett utkast. Tom lista betyder att utkastet går vidare till granskningen.
export function flags(c, d, source, earlier = [], have = []) {
  const out = [];
  const t = norm(c.text);
  const s = support(c.stod, source);
  if (s !== 'ordagrant') out.push(`stöd ${s}`);
  if (banned(d).some((w) => t.includes(w))) out.push('namnet');
  const land = norm(d.land ?? '').split(/[\s(]/)[0];
  if (land.length >= 3 && c.niva !== '4' && t.includes(land)) out.push('landet');
  if (words(c.text) > 14) out.push(`${words(c.text)} ord`);
  const stray = numbers(c.text).filter((n) => n.length >= 2 && !numbers(c.stod ?? '').includes(n));
  if (stray.length) out.push(`tal ${stray.join(' ')}`);
  if (have.some((h) => alike(h, c.text) >= 0.5)) out.push('lik befintlig');
  if (earlier.some((e) => alike(e.text, c.text) >= 0.6)) out.push('upprepning');
  return out;
}

export function prompt(d, text, have) {
  return `RESMÅL: ${d.namn}\n\nTEXT:\n${text}\n
${have.length ? `LEDTRÅDAR SOM REDAN FINNS (skriv inte om samma sak):\n${have.map((t) => `- ${t}`).join('\n')}\n\n` : ''}Skriv ledtrådar på fyra nivåer. Varje ledtråd är en enda mening på 5 till 12 ord.
- nivå "1" (10 poäng): sex ledtrådar. Detaljer som få känner till. Inga världsberömda sevärdheter.
- nivå "2" (8 poäng): sex ledtrådar. Historia, näringar, byggnader eller personer. Svårt men möjligt.
- nivå "3" (6 poäng): fyra ledtrådar. Sådant en allmänbildad vuxen kan ha hört.
- nivå "4" (4 poäng): sex ledtrådar. Det de flesta känner till om resmålet.
Regler:
- Nämn aldrig resmålets namn eller ord som innehåller namnet. Skriv "staden", "här" eller "platsen".
- Nämn inte landet och inte landets huvudstad på nivå 1, 2 och 3.
- Varje ledtråd ska handla om en egen sak. Upprepa inte en uppgift på flera nivåer.
- Använd bara uppgifter som står i TEXT. Ändra inte årtal, tal, tempus eller vem som gjorde vad.
- Behåll förbehåll som "anses", "enligt sägnen", "troligen", "omkring" och "delvis".
- Skriv inte "störst", "äldst" eller "först" om inte TEXT säger det, och behåll då jämförelsen ("i Europa", "till ytan").
- Ledtråden ska gälla själva resmålet, inte en ort intill eller hela landet.
- Inget om klimat eller folkmängd. Sådant passar på för många platser.
- "stod" är den mening ur TEXT som ledtråden bygger på, kopierad ordagrant.
Svara bara med JSON i den här formen: {"1":[{"text":"","stod":""}],"2":[{"text":"","stod":""}],"3":[{"text":"","stod":""}],"4":[{"text":"","stod":""}]}`;
}

export const SYSTEM = 'Du skriver ledtrådar på svenska till ett sällskapsspel där lag gissar ett hemligt resmål. Du får en text ur Wikipedia om resmålet och använder bara uppgifter som står där.';

// Modellens svar som JSON, även om det kommer inslaget i ```json.
export function parse(text) {
  try { return JSON.parse(String(text).replace(/^\s*```(json)?/i, '').replace(/```\s*$/, '')); } catch { return null; }
}

// Utkasten ur ett svar, med kodens flaggor.
export function candidates(data, d, source, have = [], earlier = []) {
  const out = [];
  for (const niva of ['1', '2', '3', '4']) {
    for (const t of Array.isArray(data?.[niva]) ? data[niva] : []) {
      if (!t || typeof t.text !== 'string' || !t.text.trim()) continue;
      const c = { niva, text: t.text.trim(), stod: String(t.stod ?? '').trim() };
      c.flags = flags(c, d, source, [...earlier, ...out], have);
      out.push(c);
    }
  }
  return out;
}

async function page(title) {
  const r = await fetch(`${KIWIX}/content/${BOOK}/${encodeURIComponent(title.replace(/ /g, '_'))}`, { redirect: 'follow', signal: AbortSignal.timeout(20000) });
  if (!r.ok) throw new Error(`Kiwix svarade ${r.status} för ${title}`);
  return r.text();
}

async function chat(key, messages, { max_tokens = 3000, temperature = 0.4, json = false } = {}) {
  const body = { model: MODEL, messages, temperature, max_tokens, ...(json ? { response_format: { type: 'json_object' } } : {}) };
  const r = await fetch(LLM, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` }, body: JSON.stringify(body), signal: AbortSignal.timeout(300000) });
  if (!r.ok) throw new Error(`modellen svarade ${r.status}`);
  return (await r.json()).choices?.[0]?.message?.content ?? '';
}

// utkast: en rad JSON per resmål och textdel, med alla utkast och deras flaggor.
async function draftAll(key, list, parts) {
  for (const d of list) {
    let html;
    try { html = await page(d.wiki); } catch (e) { console.log(JSON.stringify({ id: d.id, fel: e.message })); continue; }
    const all = chunks(paragraphs(html));
    const source = norm(all.join('\n'));
    console.log(JSON.stringify({ id: d.id, folkmangd: population(html), delar: all.length }));
    const earlier = [];
    for (const [i, text] of all.slice(0, parts).entries()) {
      const started = Date.now();
      const data = parse(await chat(key, [{ role: 'system', content: SYSTEM }, { role: 'user', content: prompt(d, text, d.have ?? []) }], { json: true }));
      if (!data) { console.log(JSON.stringify({ id: d.id, del: i, fel: 'svaret gick inte att läsa som JSON' })); continue; }
      const cands = candidates(data, d, source, d.have ?? [], earlier);
      earlier.push(...cands);
      console.log(JSON.stringify({ id: d.id, del: i, s: Math.round((Date.now() - started) / 1000), tecken: source.length, cands }));
    }
  }
}

// gissa: modellen får ett faktum i taget och gissar platsen. Rätt gissning på nivå 1 betyder för lätt.
async function guessAll(key, rows) {
  for (const x of rows) {
    const a = (await chat(key, [{ role: 'user', content: `Ledtråd om en plats: ${x.text}\nVilken plats är det? Svara med bara platsens namn.` }], { max_tokens: 20, temperature: 0 })).trim().split('\n')[0];
    const ratt = banned(x).some((w) => norm(a).includes(w));
    console.log(JSON.stringify({ ...x, gissning: a, ratt }));
  }
}

const argv = process.argv.slice(1);
if (argv.includes('--kor')) {
  const [mode, file, parts] = argv.slice(argv.indexOf('--kor') + 1);
  const key = (process.env.LLM_KEY ?? '').trim();
  if (!key) throw new Error('LLM_KEY saknas');
  // Indata ur en fil, eller ur miljövariabeln BANK_IN när filen anges som "-" (skriptet kommer då på stdin).
  const { readFileSync } = await import('node:fs');
  const input = file === '-' ? (process.env.BANK_IN ?? '') : readFileSync(file, 'utf8');
  if (mode === 'utkast') await draftAll(key, JSON.parse(input), Number(parts ?? 2));
  else if (mode === 'gissa') await guessAll(key, input.trim().split('\n').map((l) => JSON.parse(l)));
  else throw new Error(`okänt läge: ${mode}`);
}
