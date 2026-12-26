// Händelseloggen: en rad per steg i spelet, i filen events.jsonl bredvid det sparade läget.
// Efter en kväll eller ett provspel visar den hur lång tid varje steg tog och vad lagen budade och klarade,
// det som annars är gissningar. Raderna byggs ur storbildens vy (logEntry i room.js), så loggen innehåller
// aldrig något som inte redan har visats för alla.

import { appendFile, readFile, rename, stat } from 'node:fs/promises';
import path from 'node:path';
import { logKey, logEntry, funCount } from './room.js';
import { GAMES } from './games.js';
import { num, table } from '../games/kit.js';

// En kväll ger ungefär 60 rader på 600 tecken. Filen läggs undan vid start när den har vuxit sig stor.
const MAX_BYTES = 5_000_000;
const SHOWN = 12; // så många spel visar sammanfattningen

export function createLog(dataDir) {
  const file = path.join(dataDir, 'events.jsonl');
  let last = null;
  let pending = Promise.resolve();
  let failed = false;
  // Raderna skrivs en i taget och i ordning. Går det inte att skriva sägs det en gång, och spelet går vidare.
  const write = (line) => {
    const text = `${JSON.stringify(line)}\n`;
    pending = pending.then(() => appendFile(file, text)).then(() => { failed = false; }, (e) => {
      if (!failed) console.error('Kunde inte skriva händelseloggen:', e.message);
      failed = true;
    });
  };
  // Svaren på frågan "vill ni spela igen?" skrivs på raden efter spelet, när frågan har stängts.
  let fun = null;
  const line = (room, by, now) => {
    const asked = fun && !room.fun ? { fun } : {};
    if (asked.fun) fun = null;
    return { at: new Date(now).toISOString(), by, ...logEntry(room), ...asked };
  };
  return {
    file,
    // Vid start: en för stor fil läggs undan, och en rad säger att servern startade och i vilket läge.
    async boot(room, now = Date.now()) {
      try {
        if ((await stat(file)).size > MAX_BYTES) await rename(file, path.join(dataDir, 'events.1.jsonl'));
      } catch { /* filen finns inte än */ }
      last = logKey(room);
      write(line(room, 'serverStart', now));
    },
    // Efter varje ändring: en rad om spelet har bytt steg, uppdrag eller lag på tur. by är meddelandet som ledde dit.
    note(room, by, now = Date.now()) {
      if (room.fun) fun = { game: room.fun.game, ...funCount(room.fun) };
      const key = logKey(room);
      if (key === last) return;
      last = key;
      write(line(room, by, now));
    },
    flush: () => pending,
    async raw() {
      await pending;
      try { return await readFile(file, 'utf8'); } catch { return ''; }
    },
  };
}

// Rader som inte går att läsa hoppas över: en rad kan vara halvskriven om servern dog mitt i den.
export function parse(text) {
  const out = [];
  for (const row of text.split('\n')) {
    if (!row.trim()) continue;
    try {
      const l = JSON.parse(row);
      if (l && typeof l === 'object' && Number.isFinite(Date.parse(l.at))) out.push(l);
    } catch { /* trasig rad */ }
  }
  return out;
}

// Låtarna som Låtlinjen har spelat enligt loggen, i den ordning de spelades. Låtboken (room.heard) fylls
// härifrån första gången, så att kvällarna före den räknas med.
export function heardSongs(lines) {
  const keys = lines.filter((l) => l.game === 'latlinjen' && l.song?.artist && l.song?.title).map((l) => `${l.song.artist}|${l.song.title}`);
  return [...new Set(keys.reverse())].reverse();
}

// Delar loggen i spel: från att ett spel startar till att det avslutas. Raden som avslutar följer med, för sluttiden.
export function evenings(lines) {
  const out = [];
  let cur = null;
  for (const l of lines) {
    if (l.phase === 'game') {
      // En gång till: samma spel börjar om utan att gå via foajén. Raden avslutar det förra och börjar det nya.
      if (cur && l.by === 'again') { cur.push(l); cur = null; }
      if (!cur) { cur = []; out.push(cur); }
      cur.push(l);
    } else {
      if (cur) cur.push(l);
      cur = null;
    }
  }
  return out;
}

// Datum och klockslag i en tidszon. En tidszon som inte finns ger svensk tid, och i sista hand UTC.
function clock(zone) {
  for (const timeZone of [zone, 'Europe/Stockholm', 'UTC']) {
    try {
      const date = new Intl.DateTimeFormat('sv-SE', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' });
      const time = new Intl.DateTimeFormat('sv-SE', { timeZone, hour: '2-digit', minute: '2-digit', hour12: false });
      return { day: (ms) => date.format(ms), hm: (ms) => time.format(ms) };
    } catch { /* okänd tidszon: prova nästa */ }
  }
  return { day: (ms) => new Date(ms).toISOString().slice(0, 10), hm: (ms) => new Date(ms).toISOString().slice(11, 16) };
}

// Ett spel i korthet: när det började, hur länge det höll på, om det spelades till slut och hur många mobiler som
// ville spela det igen. Raden efter "en gång till" hör till båda spelen, och svaren på den gäller det förra.
function played(lines) {
  const at = (l) => Date.parse(l.at);
  const [first] = lines;
  const end = lines.find((l, i) => l.phase === 'game' && l.step === 'end' && (i === 0 || l.by !== 'again'));
  const fun = lines.slice(1).map((l) => l.fun).find((f) => f?.game === first.game) ?? null;
  const last = end ?? lines.at(-1);
  return { game: first.game, first, end, last, from: at(first), to: at(last), min: (at(last) - at(first)) / 60_000, fun };
}
const gameName = (id) => GAMES[id]?.meta.name ?? `${String(id).slice(0, 1).toUpperCase()}${String(id).slice(1)}`; // spel som har tagits bort finns kvar i loggen
const answers = (f) => (f && f.yes + f.maybe + f.no ? `Vill spela igen: ${f.yes} ja, ${f.maybe} kanske, ${f.no} nej.` : '');

// Hur spelen har gått hem. Ett spel som startas ofta, spelas till slut och får många ja är roligt.
export function liked(lines) {
  const games = new Map();
  for (const p of evenings(lines).map(played)) {
    const r = games.get(p.game) ?? { game: p.game, starts: 0, ends: 0, minutes: [], yes: 0, maybe: 0, no: 0 };
    games.set(p.game, r);
    r.starts += 1;
    if (p.end) { r.ends += 1; r.minutes.push(p.min); }
    for (const k of ['yes', 'maybe', 'no']) r[k] += p.fun?.[k] ?? 0;
  }
  return [...games.values()].sort((a, b) => b.starts - a.starts || b.yes - a.yes);
}
const middle = (list) => { const s = [...list].sort((a, b) => a - b); return s.length ? (s[(s.length - 1) >> 1] + s[s.length >> 1]) / 2 : null; };

function brief(lines, { day, hm }) {
  const p = played(lines);
  const names = p.last.teams ?? p.first.teams ?? {};
  const teams = Object.values(names);
  const scores = Array.isArray(p.end?.standings) ? p.end.standings.filter((r) => r?.team && Number.isFinite(r.score)) : [];
  return [
    `${gameName(p.game)} ${day(p.from)}, ${hm(p.from)}–${hm(p.to)}, ${num(p.min)} min. ${teams.length} lag: ${teams.join(', ')}. ${p.end ? 'Spelat till slut.' : 'Avslutat i förtid.'}`,
    scores.length ? `Slutställning: ${scores.map((r) => `${r.place}. ${names[r.team] ?? r.team} ${num(r.score)}`).join(', ')}.` : '',
    answers(p.fun),
  ].filter(Boolean).join('\n');
}

// Sammanfattningen som text, det senaste spelet först. Klockslag visas i husets tidszon.
export function summary(text, now = Date.now(), zone = process.env.TZ || 'Europe/Stockholm') {
  const fmt = clock(zone);
  const lines = parse(text);
  // Ett spel med egen sammanfattning skriver den, och svaren på frågan läggs till efteråt.
  const own = (l) => { const t = GAMES[l[0].game]?.logSummary?.(l, fmt); return t ? [t, answers(played(l).fun)].filter(Boolean).join('\n') : ''; };
  const blocks = evenings(lines).map((l) => own(l) || brief(l, fmt)).reverse();
  const head = ['Händelselogg', `Hämtad ${fmt.day(now)} ${fmt.hm(now)}.`];
  if (!blocks.length) return [...head, 'Inget spel är loggat än.', ''].join('\n');
  head.push(`${blocks.length} spel i loggen${blocks.length > 1 ? ', det senaste först' : ''}${blocks.length > SHOWN ? `. Här visas de ${SHOWN} senaste` : ''}.`);
  head.push('Bara det som har visats på storbilden står här. Rådata: /logg.jsonl');
  const total = ['Så har spelen gått hem', table([
    ['spel', 'startat', 'till slut', 'minuter', 'igen: ja', 'kanske', 'nej', 'andel ja'],
    ...liked(lines).map((r) => { const n = r.yes + r.maybe + r.no; return [gameName(r.game), r.starts, r.ends, r.minutes.length ? num(middle(r.minutes)) : '–', r.yes, r.maybe, r.no, n ? `${Math.round((100 * r.yes) / n)} %` : '–']; }),
  ]), 'Minuter är mitten av de spel som spelades till slut. Mobilerna får frågan om att spela igen när ett spel är slut.'].join('\n');
  return `${[head.join('\n'), total, ...blocks.slice(0, SHOWN)].join(`\n\n${'-'.repeat(72)}\n\n`)}\n`;
}
