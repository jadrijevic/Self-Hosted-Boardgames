// Skärmen som visar spelet, oftast en surfplatta på ett ställ: starttrycket, menyn i överkanten, värdpanelen,
// pausen och vilken platta som låter. Allt går att nå med fingret, utan tangentbord.
import { store } from './common.js';
import { keepAwake } from './vaken.js';
import { mute } from './slutstation-ljud.js';

const knapp = (id, icon, text, extra = '') => `<button class="ctl mknapp${extra}" data-meny="${id}"><i aria-hidden="true">${icon}</i><span>${text}</span></button>`;

export function platta(link, { onSound = () => {} } = {}) {
  const touch = matchMedia('(pointer:coarse)').matches; // en pekskärm: då behövs ett tryck för ljud och tänd skärm
  let s = null;
  let open = false;
  let sure = false; // Byt spel kräver två tryck
  let started = !touch;

  const root = document.createElement('div');
  root.id = 'platta';
  root.innerHTML = `
    <button class="ctl" id="handtag" data-meny="oppna" aria-label="Meny"></button>
    <div id="meny" hidden></div>
    <aside id="vardpanel" hidden><button class="ctl" data-meny="vard" aria-label="Stäng värdpanelen">Stäng</button><iframe title="Värd"></iframe></aside>
    <div id="pausad" hidden><b>Paus</b><button data-meny="paus">Fortsätt spelet</button></div>
    <div id="borja"${started ? ' hidden' : ''}><i aria-hidden="true">👆</i><b>Tryck på skärmen</b><span></span></div>`;
  document.body.append(root);
  const el = (id) => root.querySelector(`#${id}`);
  const frame = el('vardpanel').querySelector('iframe');

  const full = () => document.fullscreenElement ?? document.webkitFullscreenElement;
  const canFull = document.documentElement.requestFullscreen ?? document.documentElement.webkitRequestFullscreen;
  const goFull = () => { try { Promise.resolve(canFull?.call(document.documentElement)).catch(() => {}); } catch { /* går inte här */ } };
  const leaveFull = () => { try { Promise.resolve((document.exitFullscreen ?? document.webkitExitFullscreen)?.call(document)).catch(() => {}); } catch { /* samma */ } };

  // Ljudet: en platta i taget. Den som har fått ljudet minns det, så att en omladdning inte gör den tyst.
  const sound = (on) => {
    store.set('ljud', on ? '1' : '0');
    link.send({ t: 'ljudskarm', on });
  };

  function draw() {
    const game = s?.phase === 'game';
    const paus = Boolean(s?.paus);
    document.body.classList.toggle('paus', paus);
    el('pausad').hidden = !paus;
    el('borja').hidden = started;
    el('borja').querySelector('span').textContent = s?.ljud?.finns ? 'Då hålls den tänd. Ljudet kommer från en annan platta.' : 'Då hålls den tänd och ljudet kommer igång.';
    el('meny').hidden = !open;
    if (!open) return;
    el('meny').innerHTML = `${game ? knapp('paus', paus ? '▶' : '⏸', paus ? 'Fortsätt' : 'Pausa') : ''}
      ${knapp('ljud', s?.ljud?.jag ? '🔊' : '🔇', s?.ljud?.jag ? 'Ljudet är på' : s?.ljud?.finns ? 'Flytta ljudet hit' : 'Slå på ljudet', s?.ljud?.jag ? ' on' : '')}
      ${canFull ? knapp('hel', '⛶', full() ? 'Lämna helskärm' : 'Helskärm') : ''}
      ${knapp('vard', '🎛️', 'Värd')}
      ${game && !s?.fun ? knapp('byt', '🏠', sure ? 'Säker? Tryck igen' : 'Avsluta spelet', sure ? ' on' : '') : ''}
      ${knapp('stang', '✕', 'Stäng')}`;
  }

  root.addEventListener('click', (e) => {
    const what = e.target.closest('[data-meny]')?.dataset.meny;
    if (!what) return;
    if (what === 'oppna') open = !open;
    else open = what === 'byt' && !sure;
    if (what === 'byt' && sure) link.send({ t: 'endGame' });
    sure = what === 'byt' && open;
    if (what === 'paus') link.send({ t: 'paus', on: !s?.paus });
    if (what === 'ljud') sound(!s?.ljud?.jag);
    if (what === 'hel') (full() ? leaveFull : goFull)();
    if (what === 'vard') {
      const panel = el('vardpanel');
      panel.hidden = !panel.hidden;
      if (!panel.hidden && !frame.src) frame.src = '/admin';
    }
    draw();
  });

  // Första trycket, var som helst: skärmen hålls tänd, ljudet släpps fram och en pekskärm fyller hela bilden.
  document.addEventListener('pointerdown', () => {
    keepAwake();
    if (!s?.ljud?.finns && store.get('ljud') !== '0') sound(true);
  }, { capture: true });
  document.addEventListener('click', (e) => {
    if (started) {
      if (open && !e.target.closest('#platta')) { open = false; sure = false; draw(); }
      return;
    }
    started = true;
    e.stopPropagation();
    e.preventDefault();
    if (!full()) goFull();
    draw();
  }, { capture: true });
  document.addEventListener('keydown', (e) => {
    if (e.target.closest?.('input, textarea')) return;
    if (e.key.toLowerCase() === 'p' && s?.phase === 'game') link.send({ t: 'paus', on: !s.paus });
    if (e.key === 'Escape' && open) { open = false; draw(); }
  });

  return {
    state(next) {
      s = next;
      const mine = Boolean(s.ljud?.jag);
      mute(!mine);
      document.body.classList.toggle('tyst', !mine);
      onSound(mine);
      draw();
    },
    sound,
  };
}
