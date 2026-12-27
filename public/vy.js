// Delat mellan spelens vyer: lagnamn, färger och slutet, som visar vinnaren utan att peka ut någon sist.
import { esc } from './common.js';

export const team = (s, id) => s.teams.find((t) => t.id === id);
// Ingen mobil i laget svarar: ingen har satt sig där, eller så sover den eller har dött. Då hjälper värden till.
export const mute = (t) => !t?.devices.some((d) => d.online);
// Ett lagnamn får vara 14 tecken. Med två och tre lag är namnen stora, och då behöver ett långt namn egna mått.
export const longName = (s, id) => (team(s, id)?.name ?? '').length > 10;
export const anyLong = (s) => s.teams.some((t) => longName(s, t.id));
// Lagets märke där namnet inte får plats: första bokstaven, eller två när ett annat lag börjar på samma (Grön och Gul).
export function initial(s, id) {
  const first = (t, n) => [...(t?.name ?? '?').trim()].slice(0, n).join('').toLowerCase();
  const mine = team(s, id);
  const n = [1, 2].find((k) => !s.teams.some((t) => t.id !== id && first(t, k) === first(mine, k)));
  const text = n ? first(mine, n) : `${first(mine, 1)}${s.teams.findIndex((t) => t.id === id) + 1}`;
  return text.length > 1 ? `<s class="tva">${esc(text[0].toUpperCase() + text.slice(1))}</s>` : esc(text.toUpperCase());
}
export const lag = (s, id) => `Lag ${esc(team(s, id)?.name)}`;
export const col = (s, id) => esc(team(s, id)?.color ?? '#1B2430');
export const fmt = (n) => (n == null ? '–' : String(n).replace('.', ',').replace('-', '−'));
// Så bred är storbilden i enheten --u (body.stage i style.css): minst 160 liggande och omkring 91 stående.
export const wide = () => {
  if (typeof innerWidth === 'undefined') return 160;
  const [w, h] = [innerWidth, innerHeight];
  return w / (w > h ? Math.min(h / 100, w / 160) : Math.min(h * 0.0072, w * 0.011));
};
// Och så hög: minst 100 liggande och omkring 139 stående.
export const tall = () => (typeof innerWidth === 'undefined' ? 100 : (wide() * innerHeight) / innerWidth);
export const secs = (endsAt, now) => Math.max(0, Math.ceil((endsAt - now) / 1000));
// Nedräkningen står i en ruta med texten "sekunder kvar", så att den inte förväxlas med spelets egna tal.
export const clock = (endsAt, now) => `<div class="clockw"><div class="clock" data-ends="${endsAt}">${secs(endsAt, now)}</div><small>sekunder kvar</small></div>`;

// Vinnaren, eller vinnarna om de delar. Övriga lag står med sina poäng i lagens ordning, utan plats.
export function winners(s, rows) {
  const top = rows.filter((r) => r.place === 1).map((r) => `<span style="color:${col(s, r.team)}">${lag(s, r.team)}</span>`);
  return top.length === 1 ? `${top[0]} vinner` : `${top.slice(0, -1).join(', ')} och ${top.at(-1)} delar segern`;
}
export function others(s, rows, unit) {
  const rest = s.teams.filter((t) => !rows.some((r) => r.team === t.id && r.place === 1));
  if (!rest.length) return '';
  return `<div class="board">${rest.map((t) => `<div class="brow" style="--c:${esc(t.color)}">Lag ${esc(t.name)} <b>${fmt(rows.find((r) => r.team === t.id)?.score)}</b> ${esc(unit)}</div>`).join('')}</div>`;
}

// Värdens knapp för att avsluta, med två tryck.
export const endButton = (armed) => `<section class="card"><h2>Avsluta</h2>
  <button class="btn warn" data-do="endGame" data-arm="1">${armed === 'endGame' ? 'Säker? Tryck igen' : 'Avsluta spelet'}</button>
  <p class="muted">Tillbaka till lobbyn.</p></section>`;
