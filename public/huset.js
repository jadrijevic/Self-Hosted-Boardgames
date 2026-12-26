// Ljud och lampor, gemensamt för alla spel: högtalaren, husets röst, rummen vars lampor följer spelet och ett prov.
import { esc } from './common.js';

export function huset(s) {
  const sp = s.speakers ?? [];
  const rum = s.rum ?? [];
  if (!sp.length && !rum.length) {
    return `<section class="card"><h2>Ljud och lampor</h2><p class="muted">Ljudet kommer från surfplattan. Högtalare och lampor visas här när Home Assistant är inställt och svarar.</p></section>`;
  }
  const valt = s.settings.hogtalare ?? '';
  const h = sp.find((x) => x.id === valt);
  const rost = s.settings.konduktor !== false;
  const ljus = s.settings.ljus === true;
  const mina = s.settings.ljusrum ?? [];
  const antal = (mina.length ? rum.filter((r) => mina.includes(r.id)).flatMap((r) => r.lights) : h?.lights ?? []).length;
  const val = (on, attrs, text) => `<button class="btn ghost${on ? ' on' : ''}" ${attrs}>${esc(text)}</button>`;
  return `<section class="card" id="huset"><h2>Ljud och lampor</h2>
    ${sp.length ? `<p class="lbl">Högtalare</p><div class="gtwo">${val(!h, 'data-do="setHogtalare" data-id=""', 'Surfplattan')}${sp.map((x) => val(valt === x.id, `data-do="setHogtalare" data-id="${esc(x.id)}"`, x.name)).join('')}</div>
    <p class="muted">${h ? 'Musiken och husets röst kommer ur högtalaren, effekterna ur surfplattan.' : 'Surfplattan låter själv. Riktig musik kräver en högtalare.'}</p>` : ''}
    ${h ? val(rost, `data-do="setKonduktor" data-on="${rost ? 0 : 1}"`, `Husets röst i högtalaren: ${rost ? 'på' : 'av'}`) : ''}
    ${rum.length ? `<p class="lbl">Lampor som följer spelet</p><div class="gtwo">${rum.map((r) => val(ljus && mina.includes(r.id), `data-do="setLjusrum" data-id="${esc(r.id)}" data-on="${mina.includes(r.id) && ljus ? 0 : 1}"`, r.name)).join('')}</div>` : ''}
    ${antal ? val(ljus, `data-do="setLjus" data-on="${ljus ? 0 : 1}"`, `Lamporna: ${ljus ? 'på' : 'av'}`) : ''}
    <p class="muted">${ljus && antal ? `${antal} ${antal === 1 ? 'lampa' : 'lampor'} dimmas, slocknar och blixtrar med spelet. Efteråt blir de som förut.` : 'Mörkt i grottan, ljust när tåget är framme. Välj rummen där ni sitter.'}</p>
    ${h || (ljus && antal) ? `<button class="btn ghost" data-do="provaHus"${s.prov ? ' disabled' : ''}>${s.prov ? 'Provar …' : 'Prova nu'}</button>` : ''}
  </section>`;
}

// Under ett spel går det att slå av lamporna, om det blir för mörkt.
export function husetISpel(s) {
  const ljus = s.settings.ljus === true;
  const finns = (s.settings.ljusrum ?? []).length || (s.speakers ?? []).find((x) => x.id === s.settings.hogtalare)?.lights?.length;
  return `<section class="card"><div class="gtwo"><button class="btn${s.paus ? '' : ' ghost'}" data-do="paus" data-on="${s.paus ? 0 : 1}">${s.paus ? 'Fortsätt spelet' : 'Pausa spelet'}</button>
    ${finns ? `<button class="btn ghost" data-do="setLjus" data-on="${ljus ? 0 : 1}">Lamporna: ${ljus ? 'på' : 'av'}</button>` : ''}</div>
    ${s.paus ? '<p class="muted">Klockan står still på alla skärmar.</p>' : ''}</section>`;
}

export function husetAction(d) {
  if (d.do === 'setHogtalare') return { t: 'setHogtalare', id: d.id ?? '' };
  if (['setKonduktor', 'setLjus', 'paus'].includes(d.do)) return { t: d.do, on: d.on === '1' };
  if (d.do === 'setLjusrum') return { t: 'setLjusrum', id: d.id ?? '', on: d.on === '1' };
  return d.do === 'provaHus' ? { t: 'provaHus' } : null;
}
