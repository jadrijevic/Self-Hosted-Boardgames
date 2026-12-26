// Händelseloggen för Syna som text: hur auktionerna gick och hur lång tid varje steg tog.
// Underlaget är raderna i events.jsonl. De byggs ur storbildens vy och innehåller bara det som har visats för alla.

const STEPS = [['choose', 'val'], ['lot', 'fråga'], ['auction', 'auktion'], ['sold', 'sålt'], ['vote', 'tror'], ['ready', 'redo'], ['countdown', 'nedräkning'], ['look', 'titta'], ['play', 'på scen'], ['verdict', 'dom']];
// Ett steg som står kvar längre än så här är en paus, inte spel. Det märks ut i stället för att räknas bort.
const PAUSE_MS = 5 * 60_000;

const num = (v) => String(Math.round(v * 10) / 10).replace('.', ',');
const mmss = (ms) => `${Math.floor(Math.round(ms / 1000) / 60)}:${String(Math.round(ms / 1000) % 60).padStart(2, '0')}`;
function table(rows) {
  const width = rows[0].map((_, i) => Math.max(...rows.map((r) => String(r[i] ?? '').length)));
  return rows.map((r) => r.map((c, i) => String(c ?? '').padEnd(width[i])).join('  ').trimEnd()).join('\n');
}

// Tar raderna från en kväll, från start till att spelet avslutas. day och hm gör datum och klockslag av en tid.
export function logSummary(lines, { day, hm }) {
  const at = (l) => Date.parse(l.at);
  const played = lines.filter((l) => l.phase === 'game' && l.step);
  if (!played.length) return '';
  const names = played.at(-1).teams ?? {};
  const lag = (id) => names[id] ?? id;

  const lots = new Map();
  lines.forEach((l, i) => {
    if (l.phase !== 'game' || !l.lot || !STEPS.some(([s]) => s === l.step)) return;
    const next = lines[i + 1];
    const spent = next ? Math.max(0, at(next) - at(l)) : 0;
    const r = lots.get(l.lot) ?? { lot: l.lot, time: {}, paused: false };
    lots.set(l.lot, r);
    r.time[l.step] = (r.time[l.step] ?? 0) + spent;
    if (spent > PAUSE_MS) r.paused = true;
    if (l.task) r.task = `${l.taskName}${l.topic ? ` (${l.topic})` : ''}${l.young ? ', yngsta' : ''}`;
    if (l.bid) Object.assign(r, { bid: l.bid, bids: l.bids, caller: l.caller, unit: l.unit });
    // Den sista domen gäller: den kan ha ändrats medan den visades.
    if (l.step === 'verdict') r.verdict = l;
  });
  const all = [...lots.values()];
  const judged = all.filter((r) => r.verdict);

  const first = played[0];
  const end = played.find((l) => l.step === 'end');
  const last = end ?? lines.at(-1);
  const teams = Object.keys(names).map(lag);
  const out = [`Kvällen ${day(at(first))}, ${hm(at(first))}–${hm(at(last))}, ${num((at(last) - at(first)) / 60_000)} min. ${teams.length} lag: ${teams.join(', ')}.`];
  out.push(`${judged.length} av ${first.lots} nummer spelade. ${judged.filter((r) => r.verdict.made).length} klarade, ${judged.filter((r) => r.caller).length} synade. Omstarter av servern: ${lines.filter((l, i) => i > 0 && l.by === 'serverStart').length}.`);

  if (judged.length) {
    out.push('', 'Auktionerna', table([
      ['nr', 'nummer', 'högsta bud', 'lag', 'antal bud', 'synad av', 'klarat', 'poäng'],
      ...judged.map((r) => [r.lot, r.task, `${r.bid.value} ${r.unit}`, lag(r.bid.team), r.bids, r.caller ? lag(r.caller) : '–', r.verdict.made ? `ja${r.verdict.record ? ', rekord' : ''}` : 'nej',
        Object.entries(r.verdict.points ?? {}).map(([t, p]) => `${lag(t)} ${num(p)}`).join(', ') || '–']),
    ]));
  }
  const used = STEPS.filter(([s]) => all.some((r) => r.time[s] != null));
  const sum = (r) => used.reduce((x, [s]) => x + (r.time[s] ?? 0), 0);
  if (all.length) {
    out.push('', 'Tid per steg, minuter:sekunder', table([
      ['nr', ...used.map(([, head]) => head), 'summa'],
      ...all.map((r) => [`${r.lot}${r.paused ? '*' : ''}`, ...used.map(([s]) => (r.time[s] == null ? '–' : mmss(r.time[s]))), mmss(sum(r))]),
      ['snitt', ...used.map(([s]) => { const t = all.filter((r) => r.time[s] != null).map((r) => r.time[s]); return mmss(t.reduce((a, b) => a + b, 0) / t.length); }), mmss(all.reduce((x, r) => x + sum(r), 0) / all.length)],
    ]));
    if (all.some((r) => r.paused)) out.push('* Något steg stod kvar i över fem minuter: en paus, eller en skärm som lämnades.');
  }
  if (end?.standings) out.push('', `Slutställning: ${end.standings.map((p) => `${p.place}. ${lag(p.team)} ${num(p.score)} p`).join(', ')}.`);
  return out.join('\n');
}
