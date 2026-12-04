// Omröstningen i lobbyn, som storbilden och mobilerna ritar den. Servern räknar rösterna
// och lottar vid lika (server/room.js); här ritas bara det den har bestämt.
import { esc } from './common.js';

const dots = (list) => list.map((c) => `<i style="--c:${esc(c)}"></i>`).join('');

// Lyckohjulet snurrar fem varv och stannar med det lottade spelet under pilen. Fördröjningen räknas
// från när servern lottade, så att hjulet står på rätt ställe även om sidan ritas om mitt i snurret.
function wheel(s, now) {
  const r = s.vote.result;
  const list = r.tied.map((id) => s.games.find((g) => g.id === id)).filter(Boolean);
  const n = list.length;
  const step = 360 / n;
  const won = r.tied.indexOf(r.game);
  const to = 5 * 360 - (won + 0.5) * step;
  const slices = list.map((g, i) => {
    const a0 = ((i * step - 90) * Math.PI) / 180;
    const a1 = (((i + 1) * step - 90) * Math.PI) / 180;
    const mid = (((i + 0.5) * step - 90) * Math.PI) / 180;
    const large = step > 180 ? 1 : 0;
    const path = `M50 50 L${50 + 48 * Math.cos(a0)} ${50 + 48 * Math.sin(a0)} A48 48 0 ${large} 1 ${50 + 48 * Math.cos(a1)} ${50 + 48 * Math.sin(a1)}Z`;
    return `<path d="${path}" class="vw${i % 4}"/><text x="${50 + 30 * Math.cos(mid)}" y="${50 + 30 * Math.sin(mid)}">${g.icon}</text>`;
  }).join('');
  const delay = -Math.min(s.vote.wheelMs, Math.max(0, now - r.at));
  return `<div class="vwheel" style="--to:${to}deg;--ms:${s.vote.wheelMs}ms;--delay:${delay}ms">
    <svg viewBox="0 0 100 100" aria-hidden="true"><g class="vspin">${slices}</g><circle cx="50" cy="50" r="7" class="vhub"/></svg><div class="vpointer"></div></div>`;
}

// Hela tavlan: rubrik, nedräkning eller resultat, och en rad per spel.
// phone: mobilens variant, där raderna är knappar att rösta med.
export function voteBoard(s, now, phone = false) {
  const v = s.vote;
  const r = v.result;
  const winner = r ? s.games.find((g) => g.id === r.game) : null;
  const spinning = r && r.tied.length > 1;
  let head;
  if (r) head = `<div class="vwin${spinning ? ' late' : ''}" style="--delay:${spinning ? -Math.max(0, now - r.at) : 0}ms;--ms:${v.wheelMs}ms">Vi spelar ${esc(winner?.name)}!</div>`;
  else if (v.endsAt) head = `<div class="vhead">Röstningen stänger om <b data-ends="${v.endsAt}">${Math.max(0, Math.ceil((v.endsAt - now) / 1000))}</b> s</div>`;
  else head = `<div class="vhead">${phone ? 'Vad vill ni spela? Tryck för att rösta.' : 'Rösta på mobilen: vad ska vi spela?'}</div>`;
  const rows = s.games.map((g) => {
    const n = v.counts[g.id] ?? 0;
    const cls = `vrow${v.mine === g.id ? ' mine' : ''}${r?.game === g.id ? ' win' : r ? ' out' : ''}`;
    const inner = `<span class="vi">${g.icon}</span><span class="vn">${esc(g.name)}${phone ? `<small>${esc(g.tagline)}</small>` : ''}</span><span class="vd">${dots(v.dots[g.id] ?? [])}</span><b class="vc">${n}</b>`;
    return phone && !r ? `<button class="${cls}" data-do="vote" data-game="${esc(g.id)}">${inner}</button>` : `<div class="${cls}">${inner}</div>`;
  });
  // Medan hjulet snurrar visas bara spelen som fick lika, så att allt ryms.
  const shown = spinning ? rows.filter((_, i) => r.tied.includes(s.games[i].id)) : rows;
  return `<div class="vote${phone ? ' phone' : ''}">${head}${spinning ? wheel(s, now) : ''}<div class="vrows">${shown.join('')}</div></div>`;
}

// Om omröstningen ska synas: någon har röstat, eller den är avgjord.
export const voting = (s) => Boolean(s.vote && (s.vote.result || Object.values(s.vote.counts).some(Boolean)));
