// Mobilen i foajén: välja lag, sätta sig i laget med namn och ansikte, och rösta på nästa spel.
// Namn och foton är frivilliga. Servern minns dem till nästa gång, så då räcker ett tryck på det egna ansiktet.
import { esc, store } from './common.js';
import { affisch } from './affischer.js';
import { face, faces, inTeam, person, FIGURES } from './ansikten.js';
import { lottas } from './foaje.js';

const PENNA = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20l1.2-4.6L16 4.6a2 2 0 012.8 0l.6.6a2 2 0 010 2.8L8.6 18.8 4 20z" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round"/></svg>';
const KAMERA = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8h3.5L9 5.5h6L16.5 8H20v11H4z" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round"/><circle cx="12" cy="13" r="3.4" fill="none" stroke="currentColor" stroke-width="2.4"/></svg>';

// Det som är öppet på just den här mobilen: rutan för en ny person ('ny'), en person (id) eller lagets namn ('lag').
let open = '';
let waiting = ''; // namnet på den som just lades till, tills servern har svarat med vem det blev
let sending = false;
// Laget är valt: då frågar mobilen vem man är, utan att någon behöver leta efter det. Den som redan har sagt det slipper.
export const lagetValt = () => { open = 'valt'; };

export function valjLag(s) {
  return `<div class="mf"><h1>Vilka är ni?</h1>
    <div class="mf-lagen">${s.teams.map((t) => `<button class="big" data-k="lag:${esc(t.id)}" style="--c:${esc(t.color)}" data-do="choose" data-role="team" data-team="${esc(t.id)}">Lag ${esc(t.name)}${faces(s, t.id, { max: 7 }) || `<small>${t.devices.length ? `${t.devices.length} ${t.devices.length === 1 ? 'mobil' : 'mobiler'}` : 'En mobil räcker'}</small>`}</button>`).join('')}</div>
    <button class="mf-lank" data-do="choose" data-role="audience">Vi tittar på</button></div>`;
}

export function foajeMobil(s, now) {
  const team = s.teams.find((t) => t.id === s.me.team);
  if (waiting) { const p = inTeam(s, s.me.team).find((x) => x.name.toLowerCase() === waiting.toLowerCase()); if (p) { open = p.id; waiting = ''; } }
  if (open === 'valt' && team) open = inTeam(s, team.id).some((p) => p.mine) ? '' : 'ny';
  if (open && !['ny', 'lag', 'valt'].includes(open) && person(s, open)?.team !== s.me.team) open = '';
  return `<div class="mf" style="--c:${esc(team?.color ?? '#5F6B7A')}">
    ${team ? lagruta(s, team) : '<section class="mf-ruta"><h1>Publiken</h1><p>Ni ser allt här i mobilen, och får rösta och dela ut hjärtan.</p></section>'}
    ${rostning(s, now)}
    <button class="mf-lank" data-do="leave">Byt lag eller roll</button>
    ${open && team ? `<div class="mf-skugga" data-do="mf-stang"></div>${blad(s, team)}` : ''}</div>`;
}

function lagruta(s, team) {
  const folk = inTeam(s, team.id);
  return `<section class="mf-ruta" data-k="ruta"><h1>Lag ${esc(team.name)} <button data-do="mf-lag" aria-label="Byt lagets namn">${PENNA}</button></h1>
    <div class="mf-folk">${folk.map((p) => `<button data-k="p:${esc(p.id)}" data-do="mf-person" data-id="${esc(p.id)}">${face(p)}<span>${esc(p.name)}</span></button>`).join('')}
      <button data-k="ny" class="ny" data-do="mf-ny"><span class="ans plus">+</span><span>${folk.length ? 'Fler' : 'Vem är du?'}</span></button></div></section>`;
}

function rostning(s, now) {
  const v = s.vote;
  if (!v) return '';
  const spin = lottas(s, now);
  const won = v.result && !spin ? v.result.game : null;
  const name = (id) => esc(s.games.find((g) => g.id === id)?.name);
  const title = spin ? 'Lotten avgör …' : won ? `Vi spelar ${name(won)}!` : v.endsAt ? `Röstningen stänger om <b data-ends="${v.endsAt}">${Math.max(0, Math.ceil((v.endsAt - now) / 1000))}</b>` : 'Vad vill ni spela?';
  return `<h2 class="mf-fraga">${title}</h2>
    <div class="mf-affischer${v.result ? ' klar' : ''}">${s.games.map((g) => `<button data-k="g:${esc(g.id)}" class="${v.mine === g.id ? 'mitt' : ''}${won === g.id ? ' vann' : ''}" data-do="vote" data-game="${esc(g.id)}"${v.result ? ' disabled' : ''} aria-label="Rösta på ${esc(g.name)}">${affisch(g)}
      <span class="mf-under">${v.mine === g.id ? '<b>Er röst</b>' : `<span>${esc(g.facts?.[0] ?? '')}</span>`}<em>${(v.dots[g.id] ?? []).map((c) => `<i style="--c:${esc(c)}"></i>`).join('')}</em></span></button>`).join('')}</div>`;
}

// Bladet som kommer upp underifrån: lagets namn, en ny person, eller en som redan sitter i laget.
function blad(s, team) {
  if (open === 'lag') return `<form class="mf-blad" data-k="lag" data-form="lag"><h2>Vad heter ert lag?</h2><div class="mf-falt"><input name="namn" id="mf-namn" value="${esc(team.name)}" maxlength="14" autocomplete="off" enterkeyhint="done"><button class="mf-knapp">Spara</button></div></form>`;
  if (open === 'ny') {
    const away = (s.people ?? []).filter((p) => !p.team);
    const alone = !inTeam(s, team.id).some((p) => p.mine);
    return `<form class="mf-blad" data-k="ny" data-form="ny"><h2>${alone ? 'Vem är du?' : 'Är ni fler om mobilen?'}</h2>
      ${alone ? '<p>Då ser alla vem som gör vad i spelen. Är ni flera om mobilen lägger ni till en i taget.</p>' : ''}
      ${away.length ? `<div class="mf-folk">${away.map((p) => `<button type="button" data-k="v:${esc(p.id)}" data-do="mf-satt" data-id="${esc(p.id)}">${face(p)}<span>${esc(p.name)}</span></button>`).join('')}</div>` : ''}
      <div class="mf-falt"><input name="namn" id="mf-namn" placeholder="${away.length ? 'Någon ny' : 'Namn'}" maxlength="12" autocomplete="off" autocapitalize="words" enterkeyhint="done"><button class="mf-knapp">Lägg till</button></div>
      <button type="button" class="mf-lank" data-do="mf-stang">${alone ? 'Hoppa över' : 'Klart'}</button></form>`;
  }
  const p = person(s, open);
  if (!p) return '';
  return `<form class="mf-blad person" data-k="person:${esc(p.id)}" data-form="person" data-id="${esc(p.id)}">${face(p, 'stor')}
    <div class="mf-falt"><input name="namn" id="mf-namn" value="${esc(p.name)}" maxlength="12" autocomplete="off" autocapitalize="words" enterkeyhint="done" aria-label="Namn"><button class="mf-knapp">Klart</button></div>
    <div class="mf-val"><label class="mf-knapp ljus">${KAMERA}${sending ? 'Skickar …' : 'Ta en bild'}<input type="file" accept="image/*" capture="user" data-foto="${esc(p.id)}"></label>
      <label class="mf-knapp ljus">Välj foto<input type="file" accept="image/*" data-foto="${esc(p.id)}"></label>
      <button type="button" class="mf-knapp ljus" data-do="mf-figur" data-id="${esc(p.id)}" data-fig="${(p.fig + 1) % FIGURES}">${p.pic ? 'Figur i stället' : 'Byt figur'}</button>
      <button type="button" class="mf-knapp ljus" data-do="mf-gar" data-id="${esc(p.id)}">Inte med</button></div></form>`;
}

// Ett tryck i foajén. Returnerar true om det hörde hit, och redraw ritar om sidan.
export function tryck(d, s, link, redraw) {
  switch (d.do) {
    case 'mf-ny': open = 'ny'; break;
    case 'mf-lag': open = 'lag'; break;
    case 'mf-person': open = d.id; break;
    case 'mf-stang': open = ''; break;
    // Den som är ensam om mobilen är klar med ett tryck. Är de fler står rutan kvar från och med den andra.
    case 'mf-satt': if (!s.people.some((p) => p.mine)) open = ''; link.send({ t: 'seat', id: d.id, on: true }); break;
    case 'mf-gar': link.send({ t: 'seat', id: d.id, on: false }); open = ''; break;
    case 'mf-figur': { const p = person(s, d.id); if (p) link.send({ t: 'person', id: p.id, name: p.name, fig: Number(d.fig) }); break; }
    default: return false;
  }
  redraw();
  if (d.do === 'mf-lag') document.getElementById('mf-namn')?.select();
  return true;
}
export function skicka(form, s, link, redraw) {
  const name = form.elements.namn.value.trim();
  document.activeElement?.blur();
  if (form.dataset.form === 'lag') { link.send({ t: 'renameTeam', team: s.me.team, name }); open = ''; }
  if (form.dataset.form === 'person') { const p = person(s, form.dataset.id); if (p && name && name !== p.name) link.send({ t: 'person', id: p.id, name }); open = ''; }
  if (form.dataset.form === 'ny' && name) { link.send({ t: 'person', name }); waiting = name; form.reset(); }
  redraw();
}

// Fotot beskärs till en fyrkant och krymps i mobilen innan det skickas. Då följer inte heller platsen med,
// som en mobil annars skriver in i sina foton.
export async function foto(input, redraw, onError) {
  const file = input.files?.[0];
  if (!file) return;
  sending = true;
  redraw();
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = url; });
    const side = Math.min(img.naturalWidth, img.naturalHeight);
    const c = Object.assign(document.createElement('canvas'), { width: 256, height: 256 });
    c.getContext('2d').drawImage(img, (img.naturalWidth - side) / 2, (img.naturalHeight - side) / 2.6, side, side, 0, 0, 256, 256);
    const blob = await new Promise((ok) => { c.toBlob(ok, 'image/jpeg', 0.84); });
    const res = await fetch(`/ansikte/${input.dataset.foto}`, { method: 'POST', headers: { 'x-token': store.get('token') ?? '' }, body: blob });
    if (!res.ok) onError(await res.text());
  } catch {
    onError('Bilden gick inte att läsa');
  }
  URL.revokeObjectURL(url);
  input.value = '';
  sending = false;
  redraw();
}
