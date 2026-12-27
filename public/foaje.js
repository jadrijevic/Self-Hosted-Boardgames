// Foajén: det surfplattan visar mellan spelen. Det valda spelet hänger stort på väggen med lampor runt, de andra på rad
// under. Ett tryck på en affisch väljer spelet, och ett tryck på biljetten startar det. Mobilerna kan rösta i stället.
import { esc } from './common.js';
import { affisch } from './affischer.js';
import { faces, inTeam } from './ansikten.js';
import { longName } from './vy.js';

// Medan servern lottar mellan spel som fick lika många röster byter den stora affischen motiv, snabbt först och
// sedan långsammare, och stannar på det lottade spelet.
export const lottas = (s, now) => Boolean(s.vote?.result?.tied.length > 1 && now - s.vote.result.at < s.vote.wheelMs);
function lottad(s, now) {
  const { tied, game, at } = s.vote.result;
  const total = Math.ceil(20 / tied.length) * tied.length + tied.indexOf(game);
  const t = Math.min(1, Math.max(0, (now - at) / (s.vote.wheelMs - 600)));
  return tied[Math.round((1 - (1 - t) ** 2.6) * total) % tied.length];
}
export const framme = (s, now) => (lottas(s, now) ? lottad(s, now) : s.game);
export const voting = (s) => Boolean(s.vote && (s.vote.result || Object.values(s.vote.counts).some(Boolean)));

// Glödlamporna runt affischen, i två grupper som blinkar om varandra.
const LAMPOR = (() => {
  const nx = 9;
  const ny = 12;
  const pts = [...Array.from({ length: nx }, (_, i) => [i / (nx - 1), 0]), ...Array.from({ length: ny - 1 }, (_, i) => [1, (i + 1) / (ny - 1)]), ...Array.from({ length: nx - 1 }, (_, i) => [1 - (i + 1) / (nx - 1), 1]), ...Array.from({ length: ny - 2 }, (_, i) => [0, 1 - (i + 1) / (ny - 1)])];
  const group = (odd) => `<g class="l${odd}">${pts.filter((_, i) => i % 2 === odd).map(([x, y]) => `<circle cx="${(4 + x * 92).toFixed(1)}" cy="${(4 + y * 122.7).toFixed(1)}" r="2.6"/><circle class="k" cx="${(4 + x * 92).toFixed(1)}" cy="${(4 + y * 122.7).toFixed(1)}" r="1.3"/>`).join('')}</g>`;
  return `<svg class="fo-lampor" viewBox="0 0 100 130.7" aria-hidden="true">${group(0)}${group(1)}</svg>`;
})();

const online = (t) => t.devices.some((d) => d.online);
const dots = (list = []) => list.map((c) => `<i style="--c:${esc(c)}"></i>`).join('');

function lagkort(s, t) {
  const folk = inTeam(s, t.id);
  const status = online(t) ? (folk.length ? folk.map((p) => esc(p.name)).join(', ') : 'Med!') : t.devices.length ? 'Tappat kontakten' : 'Ledigt';
  // Ett långt namn får stå utan ordet lag framför.
  return `<section class="fo-lagkort${online(t) ? ' med' : ''}" data-k="lag:${esc(t.id)}" style="--c:${esc(t.color)}" data-solo><b${longName(s, t.id) ? ' class="lang"' : ''}>${s.teams.length > 2 || longName(s, t.id) ? '' : 'Lag '}${esc(t.name)}</b><small data-clip>${status}</small>${faces(s, t.id, { max: s.teams.length > 4 ? 4 : 9 })}</section>`;
}

// ask är laget som någon har tryckt bort fast det sitter folk i det: då frågar plattan först.
export function foaje(s, now, { url = '', ssid = null, ask = '' } = {}) {
  const v = s.vote;
  const spin = lottas(s, now);
  const id = framme(s, now);
  const g = s.games.find((x) => x.id === id) ?? s.games[0];
  const n = s.teams.length;
  const ready = s.teams.filter(online).length;
  const votes = v ? Object.values(v.counts).reduce((a, b) => a + b, 0) : 0;
  const [min, max] = g.teams;
  const fits = n >= min && n <= max;
  const less = s.fewer; // laget som försvinner om det blir ett färre
  const asked = Boolean(less && ask === less.id);
  const count = Boolean(v?.first && !v.endsAt); // rösterna pekar på ett annat spel, så de räknas innan det går att starta
  const row = asked ? `Ta bort lag ${esc(s.teams.find((t) => t.id === less.id)?.name)}?<i> Det sitter folk där.</i>` : spin ? 'Lika många röster. Lotten avgör …'
    : v?.result ? 'Ni har valt<i>. Starta när alla är med</i>'
      : v?.endsAt ? `Rösta! Stänger om <b data-ends="${v.endsAt}">${Math.max(0, Math.ceil((v.endsAt - now) / 1000))}</b>`
        : votes ? 'Rösta i mobilen<i>, eller tryck på en affisch</i>' : 'Tryck på en affisch<i>, eller rösta i mobilen</i>';
  const audience = s.audience.some((d) => d.online);
  const antal = asked ? `<div class="fo-antal fraga"><button data-rum="setTeamCount" data-n="${n - 1}" data-sure="1">Ta bort</button><button data-ask="">Behåll</button></div>`
    : `<div class="fo-antal"><button ${less?.used ? `data-ask="${esc(less.id)}"` : `data-rum="setTeamCount" data-n="${n - 1}" data-snabb`}${n <= 2 ? ' disabled' : ''} aria-label="Färre lag">−</button><span>${n} lag${audience ? ' + publik' : ''}</span><button data-rum="setTeamCount" data-n="${n + 1}" data-snabb${n >= 6 ? ' disabled' : ''} aria-label="Fler lag">+</button></div>`;
  return `<div class="fo lag${n}${ssid ? ' wifi' : ''}${spin ? ' lottas' : ''}">
    <div class="fo-vagg" aria-hidden="true"></div>
    <section class="fo-stor" data-solo><div class="fo-ram">${LAMPOR}<div class="fo-nu" data-k="nu:${esc(g.id)}">${affisch(g)}</div></div></section>
    <section class="fo-text" data-solo><h1${g.tagline.length > 20 ? ' class="lang"' : ''}>${esc(g.tagline)}</h1><p>${(g.facts ?? []).map((f) => `<span>${esc(f)}</span>`).join('')}</p></section>
    <section class="fo-in">
      <div class="fo-koder" data-solo>
        ${ssid ? '<div class="fo-kod" data-k="wifi"><img src="/wifi.svg" alt="QR-kod till wifi"><b>1. Wifi</b></div>' : ''}
        <div class="fo-kod" data-k="spel"><img src="/qr.svg" alt="QR-kod till spelet"><b>${ssid ? '2. Spelet' : 'Skanna koden'}</b></div>
        <small>${ssid ? `${esc(ssid)}, sedan ` : ''}<span>${esc(url)}</span></small>
      </div>
      <div class="fo-lag">${s.teams.map((t) => lagkort(s, t)).join('')}</div>
    </section>
    <section class="fo-rad">
      <div class="fo-rubrik"><p>${row}</p>${antal}</div>
      <div class="fo-tummar">${s.games.map((x) => `<button class="fo-tumme${x.id === g.id ? ' vald' : ''}" data-k="t:${esc(x.id)}" data-rum="setGame" data-game="${esc(x.id)}" aria-label="${esc(x.name)}">${affisch(x, { inner: v?.counts[x.id] ? `<span class="fo-roster"><em>${dots(v.dots[x.id])}</em><b>${v.counts[x.id]}</b></span>` : '' })}</button>`).join('')}</div>
      <div class="fo-disk">${count ? '<button class="fo-biljett rakna" data-k="rakna" data-rum="voteClose"><small>Ni har röstat</small><b>Räkna rösterna</b></button>'
        : `${votes && !v.endsAt && !v.result ? '<button class="fo-biljett rosta" data-k="rosta" data-rum="voteClose"><b>Räkna röster</b></button>' : ''}
        <button class="fo-biljett" data-k="starta" data-rum="start"${spin || !ready || !fits || v?.endsAt ? ' disabled' : ''}><small>${!ready ? 'Väntar på mobil' : !fits ? `För ${min}–${max} lag` : v?.endsAt ? 'Ni röstar' : 'Alla med?'}</small><b>Starta</b></button>`}</div>
    </section></div>`;
}
