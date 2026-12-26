// Spelens affischer: en teckning per spel i spelets egen stil, med titeln i spelets eget typsnitt. De hänger i
// foajén på surfplattan, i mobilen när det röstas och överst på värdsidan. Teckningarna görs här och blir vanliga
// bilder, så att en gammal surfplatta bara behöver rita dem en gång. Titlarna är text ovanpå (affischer.css).
import { esc } from './common.js';
import { EXAMPLE } from './kludd-exempel.js';
import { picture } from './kludd-bilder.js';

const W = 300;
const H = 400;
const each = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join('');
const r1 = (x) => Math.round(x * 10) / 10;
const at = (cx, cy, r, deg) => `${r1(cx + r * Math.cos((deg * Math.PI) / 180))},${r1(cy + r * Math.sin((deg * Math.PI) / 180))}`;
// Strålar från en punkt: n stycken, varannan målad.
const rays = (cx, cy, n, r, fill, turn = 0) => each(n, (i) => `<path d="M${cx},${cy}L${at(cx, cy, r, turn + (i * 360) / n)}L${at(cx, cy, r, turn + ((i + 0.5) * 360) / n)}Z" fill="${fill}"/>`);
const seeded = (s) => () => (s = (s * 16807) % 2147483647) / 2147483647;

// En auktion på en gammal teater: klubban faller i strålkastarljuset, och spaden med budet är uppe.
function syna() {
  const fold = (x, w, dir) => each(5, (i) => {
    const a = x + dir * i * w;
    const b = a + dir * w;
    const sway = dir * (10 - i * 2);
    return `<path d="M${a},0L${b},0C${b},150 ${r1(b + sway)},260 ${r1(b - sway * 1.4)},400L${r1(a - sway * 1.4)},400C${r1(a + sway)},260 ${a},150 ${a},0Z" fill="url(#v${i % 2})"/>`;
  });
  const paddle = (x, y, n, turn, c = '#F2C14E') => `<g transform="translate(${x} ${y}) rotate(${turn})"><rect x="-4" y="16" width="8" height="70" rx="4" fill="#5C2C12"/><circle r="25" fill="${c}" stroke="#7A4A10" stroke-width="3"/><circle r="19" fill="none" stroke="#7A4A10" stroke-width="1.5"/><text y="9" text-anchor="middle" font-family="Georgia,serif" font-size="25" font-weight="700" fill="#3A0614">${n}</text><path d="M-14,62c-4-8 4-14 10-12h10c7-1 12 5 9 13l-2,60h-24Z" fill="#12020A"/></g>`;
  return `<defs><radialGradient id="g" cx=".5" cy=".44" r=".62"><stop offset="0" stop-color="#B12F4A"/><stop offset=".5" stop-color="#5E0C20"/><stop offset="1" stop-color="#1D0309"/></radialGradient>
    <linearGradient id="k" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFF6D8" stop-opacity=".95"/><stop offset=".7" stop-color="#FFE3A0" stop-opacity=".38"/><stop offset="1" stop-color="#FFE3A0" stop-opacity=".12"/></linearGradient>
    <linearGradient id="v0"><stop offset="0" stop-color="#7E0F22"/><stop offset=".45" stop-color="#C6243F"/><stop offset="1" stop-color="#5C0817"/></linearGradient><linearGradient id="v1"><stop offset="0" stop-color="#5C0817"/><stop offset=".5" stop-color="#A81B34"/><stop offset="1" stop-color="#4A0612"/></linearGradient>
    <linearGradient id="t" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#C97B3C"/><stop offset=".5" stop-color="#8E4A1E"/><stop offset="1" stop-color="#5C2C12"/></linearGradient></defs>
    <rect width="${W}" height="${H}" fill="url(#g)"/>
    <path d="M0,300H300V400H0Z" fill="#4A2010"/>${each(9, (i) => `<path d="M${r1(150 + (i - 4) * 26)},300L${r1(150 + (i - 4) * 74)},400" stroke="#2A1008" stroke-width="2"/>`)}
    <ellipse cx="150" cy="316" rx="112" ry="20" fill="#FFE7B0" opacity=".75"/>
    <path d="M132,-10H168L262,316H38Z" fill="url(#k)"/>
    <g><ellipse cx="150" cy="318" rx="58" ry="13" fill="#2A1008"/><path d="M96,296H204V316C204,324 96,324 96,316Z" fill="url(#t)"/><ellipse cx="150" cy="296" rx="54" ry="11" fill="#D08B4C"/></g>
    <g stroke="#FFD66B" stroke-width="6" stroke-linecap="round"><path d="M72,286L46,272M66,304L36,306M228,286L254,272M234,304L264,306M88,270L72,248M212,270L228,248"/></g>
    <g transform="rotate(-24 150 240)"><rect x="142" y="84" width="17" height="142" rx="8" transform="rotate(84 150 226)" fill="url(#t)" stroke="#3A1A0C" stroke-width="2"/><g transform="translate(150 226)"><rect x="-33" y="-62" width="66" height="122" rx="10" fill="url(#t)" stroke="#3A1A0C" stroke-width="2.5"/><rect x="-37" y="-50" width="74" height="15" rx="5" fill="#F2C14E" stroke="#7A4A10" stroke-width="2"/><rect x="-37" y="33" width="74" height="15" rx="5" fill="#F2C14E" stroke="#7A4A10" stroke-width="2"/><rect x="-24" y="-56" width="9" height="110" rx="4" fill="#fff" opacity=".22"/></g></g>
    ${fold(-14, 15, 1)}${fold(314, 15, -1)}
    ${paddle(62, 330, 7, -12)}${paddle(236, 322, 12, 9)}${paddle(152, 352, 9, 2, '#FFE08A')}
    ${each(6, (i) => `<path d="M${i * 60 - 30},-4H${i * 60 + 30}C${i * 60 + 28},42 ${i * 60 - 28},42 ${i * 60 - 30},-4Z" fill="url(#v${i % 2})"/><path d="M${i * 60 - 28},14C${i * 60 - 14},42 ${i * 60 + 14},42 ${i * 60 + 28},14" fill="none" stroke="#F2C14E" stroke-width="5" stroke-dasharray="3 2.4"/>`)}`;
}

// En serietidning: hela rummet räcker upp handen, och någon ångrar sig.
function rummet() {
  const skin = ['#F6C9A0', '#8D5A3B', '#FFE0C2', '#C98B5E', '#F6C9A0', '#FFE0C2', '#8D5A3B'];
  const sleeve = ['#E4572E', '#2D7DD2', '#3FA773', '#7A5BD1', '#D14E9C', '#1FA6A0', '#E4572E'];
  const former = '<rect x="-20" y="-6" width="41" height="66" rx="15"/><rect x="-20" y="-40" width="11" height="60" rx="5.5"/><rect x="-9" y="-50" width="11" height="70" rx="5.5"/><rect x="2" y="-46" width="11" height="66" rx="5.5"/><rect x="12" y="-32" width="10" height="54" rx="5"/><rect x="-31" y="-14" width="11" height="42" rx="5.5" transform="rotate(-32 -26 26)"/>';
  const hand = (x, y, i, turn, s = 1) => `<g transform="translate(${x} ${y}) rotate(${turn}) scale(${s})"><path d="M-21,52H22L28,240H-27Z" fill="${sleeve[i % 7]}" stroke="#141019" stroke-width="5" stroke-linejoin="round"/><g fill="${skin[i % 7]}" stroke="#141019" stroke-width="9">${former}</g><g fill="${skin[i % 7]}">${former}</g><path d="M-9,-6V14M2,-8V14M12,-4V14" stroke="#141019" stroke-width="2.6" stroke-linecap="round" opacity=".75"/></g>`;
  return `<defs><pattern id="p" width="12" height="12" patternUnits="userSpaceOnUse"><circle cx="3" cy="3" r="2.6" fill="#F5A300"/><circle cx="9" cy="9" r="2.6" fill="#F5A300"/></pattern><linearGradient id="f" x1="0" y1="0" x2="0" y2="1"><stop offset=".2" stop-color="#fff" stop-opacity="0"/><stop offset=".9" stop-color="#fff"/></linearGradient><mask id="m"><rect width="${W}" height="${H}" fill="url(#f)"/></mask></defs>
    <rect width="${W}" height="${H}" fill="#FFD91A"/>${rays(150, 250, 16, 420, '#FFEE8C', 6)}
    <rect width="${W}" height="${H}" fill="url(#p)" mask="url(#m)"/>
    <path d="${each(22, (i) => `${i ? 'L' : 'M'}${at(150, 250, i % 2 ? 96 : 134, i * (360 / 22))}`)}Z" fill="#E8242B" stroke="#141019" stroke-width="5" stroke-linejoin="round"/>
    ${hand(30, 306, 3, -13, 0.86)}${hand(272, 300, 4, 12, 0.86)}${hand(92, 268, 1, -6)}${hand(214, 262, 5, 7)}${hand(152, 236, 0, 1, 1.12)}${hand(62, 356, 6, -10, 0.92)}${hand(122, 344, 2, -2, 0.96)}${hand(246, 352, 0, 9, 0.92)}
    <g transform="translate(186 372) rotate(5)"><path d="M-22,36V6C-22,-16 24,-16 24,6V36Z" fill="${skin[4]}" stroke="#141019" stroke-width="5" stroke-linejoin="round"/><path d="M-24,4C-26,-26 30,-28 27,4C14,-8 -8,-8 -24,4Z" fill="#6B3A1E" stroke="#141019" stroke-width="5" stroke-linejoin="round"/><circle cx="-7" cy="12" r="3.4" fill="#141019"/><circle cx="11" cy="12" r="3.4" fill="#141019"/><path d="M-5,24q7,-6 14,0" fill="none" stroke="#141019" stroke-width="4" stroke-linecap="round"/></g>
    <path d="M206,140C172,138 170,186 200,190L190,212L220,192C284,196 294,142 250,138Z" fill="#fff" stroke="#141019" stroke-width="5" stroke-linejoin="round" transform="translate(6 92)"/><text x="238" y="267" text-anchor="middle" font-family="Impact,Arial Black,sans-serif" font-size="28" fill="#141019" transform="rotate(-4 238 260)">JAG?!</text>`;
}

// Viskleken med bilder: samma bild i fyra led, och för varje led blir det mindre kvar av den.
function kludd() {
  const ink = (sheet, color = '#221E2B') => sheet.strokes.map(({ p }) => `<path d="M${each(p.length / 2, (i) => `${i ? 'L' : ''}${p[i * 2]} ${p[i * 2 + 1]}`)}" fill="none" stroke="${color}" stroke-width="22" stroke-linecap="round" stroke-linejoin="round"/>`).join('');
  const paper = (x, y, s, turn, inner, tape = '#FF4F8B') => `<g transform="translate(${x} ${y}) rotate(${turn}) scale(${s / 1000})"><rect x="26" y="34" width="1000" height="1000" fill="#221E2B" opacity=".22"/><rect width="1000" height="1000" fill="#fff" stroke="#221E2B" stroke-width="16"/>${inner}<rect x="360" y="-70" width="290" height="110" fill="${tape}" opacity=".85" transform="rotate(-4 500 0)"/></g>`;
  const start = picture(EXAMPLE.picture).replace(/<svg[^>]*viewBox="([^"]+)"[^>]*>/, '<svg x="40" y="40" width="920" height="920" viewBox="$1">');
  const [a, b, c] = EXAMPLE.sheets;
  return `<rect width="${W}" height="${H}" fill="#FFFDF6"/>
    ${each(19, (i) => `<path d="M0,${i * 22 + 6}H300" stroke="#2F86D6" stroke-opacity=".28"/>`)}${each(14, (i) => `<path d="M${i * 22 + 6},0V400" stroke="#2F86D6" stroke-opacity=".28"/>`)}<path d="M28,0V400" stroke="#FF4F8B" stroke-opacity=".6" stroke-width="2"/>
    <path d="M214,96C232,70 262,84 280,72C306,58 322,96 300,112C322,128 296,152 276,140C262,162 236,150 232,134C208,140 198,114 214,96Z" fill="#2F86D6"/><circle cx="196" cy="86" r="6" fill="#2F86D6"/><circle cx="246" cy="164" r="8" fill="#2F86D6"/><circle cx="184" cy="106" r="3.4" fill="#2F86D6"/>
    <path d="M-8,330C10,308 34,316 46,332C70,330 76,356 58,366C64,388 34,398 22,384C-2,398 -26,350 -8,330Z" fill="#FFD83D"/><circle cx="82" cy="346" r="6" fill="#FFD83D"/>
    ${paper(22, 98, 128, -7, start, '#FFD83D')}
    ${paper(158, 168, 112, 6, ink(a))}
    ${paper(48, 246, 104, -5, ink(b), '#3FA55B')}
    ${paper(178, 292, 92, 9, ink(c), '#2F86D6')}
    <g fill="none" stroke="#221E2B" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"><path d="M160,128C182,122 200,136 206,154M196,148L207,156L213,143"/><path d="M160,262C150,280 158,262 150,280M160,268L149,282L142,270" /><path d="M152,350C160,362 164,362 172,356M162,352L174,355L168,366"/></g>
    <g transform="translate(262 236) rotate(24)"><path d="M-10,60L0,86L10,60V-40H-10Z" fill="#FF4F8B" stroke="#221E2B" stroke-width="4" stroke-linejoin="round"/><path d="M-10,60L0,86L10,60Z" fill="#FFE9C9" stroke="#221E2B" stroke-width="4" stroke-linejoin="round"/><path d="M-3.4,77L0,86L3.4,77Z" fill="#221E2B"/><rect x="-10" y="-54" width="20" height="14" rx="4" fill="#FFD83D" stroke="#221E2B" stroke-width="4"/></g>`;
}

// En reseaffisch från 30-talet: nattåget rusar rakt mot den som tittar.
function slutstation() {
  const vx = 150;
  const vy = 214;
  const cloud = (x, y, s, c) => `<g fill="${c}" transform="translate(${x} ${y}) scale(${s})"><circle r="26"/><circle cx="30" cy="-12" r="32"/><circle cx="66" cy="-2" r="26"/><circle cx="94" cy="10" r="18"/><rect x="-24" y="4" width="134" height="24" rx="12"/></g>`;
  return `<defs><linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0A1730"/><stop offset=".42" stop-color="#1B3E6F"/><stop offset=".58" stop-color="#E9743A"/><stop offset=".64" stop-color="#FFC46B"/></linearGradient>
    <linearGradient id="b" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#FF9A4D"/><stop offset=".16" stop-color="#29415F"/><stop offset=".6" stop-color="#101C30"/><stop offset="1" stop-color="#5E8FC0"/></linearGradient>
    <radialGradient id="l"><stop offset="0" stop-color="#FFFBE6"/><stop offset=".25" stop-color="#FFE9A6" stop-opacity=".95"/><stop offset="1" stop-color="#FFD36B" stop-opacity="0"/></radialGradient></defs>
    <rect width="${W}" height="${H}" fill="url(#s)"/>
    <g opacity=".16">${rays(vx, vy, 22, 420, '#FFE9A6', 4)}</g>
    ${[[34, 104, 1.6], [70, 138, 1.1], [262, 112, 1.6], [226, 146, 1.1], [22, 158, 1.2], [282, 164, 1.2], [112, 112, 1.1], [198, 104, 1.3]].map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#FFF6D8"/>`).join('')}
    <path d="M0,258H300V400H0Z" fill="#0C1526"/><path d="M0,258C40,244 70,250 104,246L196,246C232,250 262,242 300,258V270H0Z" fill="#13233C"/>
    ${each(7, (i) => `<path d="M${r1(150 - (22 + i * i * 4.6))},${r1(262 + i * i * 3.7)}H${r1(150 + (22 + i * i * 4.6))}V${r1(265 + i * i * 4.2)}H${r1(150 - (22 + i * i * 4.6))}Z" fill="#3B2A22"/>`)}
    <path d="M138,256L30,400H52L146,256ZM162,256L270,400H248L154,256Z" fill="#C8D3DF"/><path d="M138,256L30,400H36L141,256ZM162,256L270,400H264L159,256Z" fill="#fff"/>
    ${cloud(-6, 154, 0.86, '#F7E6CC')}${cloud(214, 146, 0.92, '#F7E6CC')}${cloud(8, 172, 0.72, '#EBCFA8')}${cloud(226, 170, 0.74, '#EBCFA8')}
    <g><path d="M128,120H172L166,152H134Z" fill="url(#b)"/><rect x="122" y="112" width="56" height="12" rx="4" fill="#E9743A"/><path d="M84,232C84,170 112,146 150,146C188,146 216,170 216,232V292H84Z" fill="url(#b)"/>
      <circle cx="150" cy="222" r="62" fill="#0B1424" stroke="#E9743A" stroke-width="6"/><circle cx="150" cy="222" r="49" fill="none" stroke="#5E8FC0" stroke-width="2"/>${each(12, (i) => `<circle cx="${at(150, 222, 55.5, i * 30).replace(',', '" cy="')}" r="2.3" fill="#C8D3DF"/>`)}
      <path d="M118,222H182M150,190V254" stroke="#29415F" stroke-width="8"/><circle cx="150" cy="222" r="13" fill="#F5C342" stroke="#7A4A10" stroke-width="3"/><text x="150" y="228" text-anchor="middle" font-family="Arial Black,Arial,sans-serif" font-size="15" font-weight="900" fill="#101C30">S</text>
      <rect x="70" y="284" width="160" height="28" rx="5" fill="#C22F26"/><rect x="70" y="284" width="160" height="6" rx="3" fill="#FF7A5C"/>${[96, 204].map((x) => `<circle cx="${x}" cy="298" r="16" fill="#0B1424" stroke="#C8D3DF" stroke-width="4"/><circle cx="${x - 4}" cy="294" r="4.5" fill="#5E8FC0"/>`).join('')}
      <path d="M92,312H208L228,348H72Z" fill="#101C30"/>${each(9, (i) => `<path d="M${r1(98 + i * 13)},312L${r1(80 + i * 17.5)},348" stroke="#C8D3DF" stroke-width="2.4"/>`)}</g>
    <circle cx="150" cy="164" r="66" fill="url(#l)"/><circle cx="150" cy="164" r="15" fill="#FFFDF2" stroke="#F5C342" stroke-width="5"/>
    ${[[104, 262], [196, 262]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="24" fill="url(#l)" opacity=".8"/><circle cx="${x}" cy="${y}" r="6.5" fill="#FFFDF2"/>`).join('')}`;
}

// Ner i mörkret: lyktan når bara en bit, stenarna glimmar längst ner och något tittar tillbaka.
function grottan() {
  const rnd = seeded(11);
  // Klippkanter runt ett hål, en för varje djup.
  const rim = (cx, cy, rx, ry, n, rough) => `M-4,-4H304V404H-4Z M${each(n, (i) => {
    const k = 1 + (rnd() - 0.5) * rough;
    const a = (-i / n) * Math.PI * 2;
    return `${i ? 'L' : ''}${r1(cx + rx * k * Math.cos(a))},${r1(cy + ry * k * Math.sin(a))}`;
  })}Z`;
  const wall = (c, d) => `<path fill-rule="evenodd" fill="${c}" stroke="#FFB25A" stroke-opacity=".22" stroke-width="2.5" d="${d}"/>`;
  const gem = (x, y, s, a, b, c, turn = 0) => `<g transform="translate(${x} ${y}) rotate(${turn}) scale(${s})"><path d="M-16,-22H16L26,-6L0,28L-26,-6Z" fill="${a}"/><path d="M-16,-22H16L8,-6H-8Z" fill="${b}"/><path d="M-8,-6H8L0,28Z" fill="${c}"/><path d="M-26,-6H-8L0,28Z" fill="${a}" opacity=".7"/></g>`;
  const star = ([x, y, s]) => `<path d="M${x},${y - 9 * s}L${x + 2.4 * s},${y - 2.4 * s}L${x + 9 * s},${y}L${x + 2.4 * s},${y + 2.4 * s}L${x},${y + 9 * s}L${x - 2.4 * s},${y + 2.4 * s}L${x - 9 * s},${y}L${x - 2.4 * s},${y - 2.4 * s}Z" fill="#FFFBE0"/>`;
  return `<defs><radialGradient id="d" cx=".58" cy=".78" r=".46"><stop offset="0" stop-color="#FFF0A8"/><stop offset=".25" stop-color="#FFB03B"/><stop offset=".62" stop-color="#D65A22"/><stop offset="1" stop-color="#8A2D2A"/></radialGradient><linearGradient id="o" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FFF9D8"/><stop offset=".5" stop-color="#FFE28A" stop-opacity=".5"/><stop offset="1" stop-color="#FFE28A" stop-opacity="0"/></linearGradient></defs>
    <rect width="${W}" height="${H}" fill="url(#d)"/>
    ${gem(146, 326, 0.9, '#19B8A6', '#9BFFF0', '#0E8C80', -8)}${gem(192, 316, 1.2, '#E0457B', '#FFB3CE', '#A82558', 10)}${gem(168, 350, 1, '#F7C948', '#FFF6CE', '#C08A12', 4)}${gem(218, 346, 0.85, '#7A5BD1', '#CBB8FF', '#4F359C', 18)}${gem(128, 352, 0.72, '#F7C948', '#FFF6CE', '#C08A12', -14)}
    ${[[146, 288, 1.1], [212, 276, 1.3], [238, 314, 0.9], [116, 322, 0.9]].map(star).join('')}
    ${wall('#A33A2A', rim(172, 312, 96, 72, 26, 0.22))}${wall('#7A2A34', rim(166, 288, 116, 104, 28, 0.18))}${wall('#561F3C', rim(160, 262, 128, 136, 26, 0.15))}${wall('#3A173A', rim(154, 238, 138, 166, 24, 0.12))}
    <path d="M100,166L108,158L276,292L196,372Z" fill="url(#o)" opacity=".72"/>
    <path d="M-4,214C22,208 40,218 70,214C96,212 122,218 130,230C112,244 78,238 52,250C30,256 12,250 -4,262Z" fill="#12060F" stroke="#FFB25A" stroke-opacity=".5" stroke-width="2.5"/>
    <g fill="#12060F" stroke="#FFB25A" stroke-opacity=".55" stroke-width="1.6"><path d="M72,214L76,174C77,160 98,159 101,172L104,190L123,200L119,208L97,200L99,216L103,234H92L87,220L80,234H69Z"/><circle cx="90" cy="151" r="13"/><path d="M68,176C57,178 55,202 63,208L76,208V174Z" fill="#7A2E1C"/></g><path d="M75,149C73,129 107,128 107,147L114,151H72Z" fill="#F29C38"/><circle cx="106" cy="144" r="6" fill="#FFFDEB"/>
    <path d="M123,204C140,212 126,268 144,292" fill="none" stroke="#E8CFA0" stroke-width="3"/>
    <g transform="translate(244 178)"><ellipse rx="27" ry="15" fill="#12060F"/><ellipse cx="-11" rx="8.5" ry="9.5" fill="#FFE28A"/><ellipse cx="12" rx="8.5" ry="9.5" fill="#FFE28A"/><rect x="-13" y="-7" width="4" height="14" rx="2" fill="#12060F"/><rect x="10" y="-7" width="4" height="14" rx="2" fill="#12060F"/></g>
    <path d="M-4,-4H304V22L290,64L274,20L258,42L240,16L222,30L204,12L180,24L160,10L138,26L118,12L98,30L80,14L60,48L44,18L26,74L10,24L-4,52Z" fill="#12060F"/>`;
}

// Neon: skivan går ner som en sol bakom tidslinjen.
function latlinjen() {
  const signs = [[44, '1968', '#FFD166'], [112, '1984', '#4DE8FF'], [188, '1999', '#FF5FA8'], [256, '2015', '#9BFF8A']];
  return `<defs><linearGradient id="n" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#12062B"/><stop offset=".6" stop-color="#3C0F66"/><stop offset=".74" stop-color="#8C1C7A"/></linearGradient><linearGradient id="r" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFD166"/><stop offset=".55" stop-color="#FF5FA8"/><stop offset="1" stop-color="#9B2BFF"/></linearGradient><clipPath id="c"><rect width="${W}" height="292"/></clipPath></defs>
    <rect width="${W}" height="${H}" fill="url(#n)"/>
    <g opacity=".13">${rays(150, 230, 14, 420, '#4DE8FF', 3)}</g>
    <g clip-path="url(#c)"><circle cx="150" cy="226" r="112" fill="#FF5FA8" opacity=".2"/><circle cx="150" cy="226" r="100" fill="#0B0418" stroke="url(#r)" stroke-width="7"/>${[90, 82, 74, 66, 58, 50].map((r) => `<circle cx="150" cy="226" r="${r}" fill="none" stroke="#5B3A8C" stroke-width="1.6"/>`).join('')}<path d="M150,226L${at(150, 226, 96, -72)}A96,96 0 0,1 ${at(150, 226, 96, -46)}Z" fill="#fff" opacity=".16"/><path d="M150,226L${at(150, 226, 96, 108)}A96,96 0 0,1 ${at(150, 226, 96, 134)}Z" fill="#fff" opacity=".1"/><circle cx="150" cy="226" r="36" fill="url(#r)"/><circle cx="150" cy="226" r="6" fill="#12062B"/></g>
    <path d="M0,292H300V400H0Z" fill="#12062B"/>
    <g stroke="#FF5FA8" stroke-opacity=".6" stroke-width="1.6">${each(13, (i) => `<path d="M${r1(150 + (i - 6) * 27)},292L${r1(150 + (i - 6) * 72)},400"/>`)}${[300, 311, 326, 346, 372].map((y) => `<path d="M0,${y}H300"/>`).join('')}</g>
    <path d="M-4,292H304" stroke="#4DE8FF" stroke-width="12" stroke-opacity=".28"/><path d="M-4,292H304" stroke="#C9F9FF" stroke-width="4"/>
    ${signs.map(([x, y, c], i) => `<g><path d="M${x},292V${270 - (i % 2) * 14}" stroke="${c}" stroke-width="3.4"/><circle cx="${x}" cy="292" r="6.5" fill="#fff" stroke="${c}" stroke-width="3.4"/><g transform="translate(${x} ${254 - (i % 2) * 14})"><rect x="-29" y="-17" width="58" height="33" rx="9" fill="#12062B" stroke="${c}" stroke-width="3.4"/><text y="7" text-anchor="middle" font-family="Arial Black,Arial,sans-serif" font-weight="900" font-size="18" fill="${c}">${y}</text></g></g>`).join('')}
    <g fill="#FFD166"><path d="M30,140V104L58,96V130A9,7 0 1,1 52,124V108L36,113V138A9,7 0 1,1 30,132Z"/></g><g fill="#4DE8FF"><path d="M252,124V92A4,4 0 0,1 258,92C262,104 276,104 272,120C270,112 262,110 258,110V126A9,7 0 1,1 252,120Z"/></g>`;
}

const ART = { syna, rummet, kludd, slutstation, grottan, latlinjen };
const urls = {};
// Teckningen som bild. Adressen är densamma hela tiden, så att bilden inte hämtas om när sidan ritas.
function art(id) {
  if (!ART[id]) return '';
  return (urls[id] ??= URL.createObjectURL(new Blob([`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}">${ART[id]()}</svg>`], { type: 'image/svg+xml' })));
}

// En affisch för ett spel ur listan (s.games). inner är det som ska ligga ovanpå, till exempel röster.
export function affisch(g, { cls = '', inner = '' } = {}) {
  return `<span class="aff aff-${esc(g.id)} ${cls}" data-clip><img src="${art(g.id)}" alt="" draggable="false"><b class="aff-t" data-bild>${esc(TITEL[g.id] ?? g.name)}</b>${inner}</span>`;
}
const TITEL = { syna: 'Syna!' };
