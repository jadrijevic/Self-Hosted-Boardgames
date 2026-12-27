// Bilderna i Grottan, tecknade som utklippt papper i flera lager med ljuset längst in: gångarna i de fyra grottorna,
// farorna, ädelstenarna, guldstatyn och lägret. Varje teckning blir en bild med egen adress, som sparas, så att
// surfplattan inte ritar om något som redan står på skärmen.

const r1 = (n) => Math.round(n * 10) / 10;
const seeded = (seed) => { let x = seed * 7919 + 17; return () => (x = (x * 16807) % 2147483647) / 2147483647; };
const each = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join('');
const urls = new Map();
// Bildens adress. I ett test utan webbläsare räcker det att adressen finns.
function url(key, w, h, draw) {
  if (!urls.has(key)) {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w * 8}" height="${h * 8}" preserveAspectRatio="none">${draw()}</svg>`;
    urls.set(key, typeof Blob === 'undefined' || typeof URL.createObjectURL !== 'function' ? 'data:,' : URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' })));
  }
  return urls.get(key);
}

// ---------------- grottorna ----------------
// rims är lagren från längst in till närmast, frame är mörkret vid kanten och edge ljuset på varje kant.
export const PALETTE = {
  droppsten: { glow: ['#FFF3C4', '#FFC14D', '#E8702A', '#9C3428'], rims: ['#A8402C', '#7C2C36', '#4A1B3B'], frame: '#160713', edge: '#FFB25A' },
  svamp: { glow: ['#F4FFD0', '#9CF08A', '#1FA98C', '#0F5A72'], rims: ['#1C7F78', '#17506F', '#1B2E5C'], frame: '#080A20', edge: '#8CFFD0' },
  is: { glow: ['#FFFFFF', '#C4F4FF', '#5EC4F4', '#2B72C8'], rims: ['#4C9BE0', '#2F66B8', '#22408A'], frame: '#07102E', edge: '#E3FAFF' },
  drake: { glow: ['#FFF6BE', '#FFC63D', '#F2611F', '#A8141F'], rims: ['#B42A1F', '#7E1623', '#4C0F20'], frame: '#12030A', edge: '#FFD25A' },
};

// En kant runt ett hål: taggiga klippor, eller mjuka bubblor i svampgrottan.
function rim(rnd, w, h, [cx, cy, rx, ry], n, rough, soft) {
  const pts = Array.from({ length: n }, (_, i) => {
    const a = (-i / n) * Math.PI * 2;
    const k = 1 + (rnd() - 0.5) * rough;
    return [cx + rx * k * Math.cos(a), cy + ry * k * Math.sin(a)];
  });
  const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const hole = soft
    ? `M${mid(pts[n - 1], pts[0]).map(r1)}${pts.map((p, i) => `Q${p.map(r1)} ${mid(p, pts[(i + 1) % n]).map(r1)}`).join('')}Z`
    : `M${pts.map((p) => p.map(r1).join(',')).join('L')}Z`;
  return { path: `M${-w * 0.4},${-h * 0.4}H${w * 1.4}V${h * 1.4}H${-w * 0.4}Z ${hole}`, pts };
}

// Det som växer på kanterna. x, y är platsen, s storleken och up om det står på golvet.
const STONE = {
  droppsten: (rnd, x, y, s, up, c, e) => { const d = up ? -1 : 1; const l = s * (1.3 + rnd() * 1.3); const b = s * 0.42; return `<path d="M${r1(x - b)},${r1(y - d * 2)}Q${r1(x - b * 0.3)},${r1(y + d * l * 0.5)} ${r1(x)},${r1(y + d * l)}Q${r1(x + b * 0.35)},${r1(y + d * l * 0.5)} ${r1(x + b)},${r1(y - d * 2)}Z" fill="${c}" stroke="${e}" stroke-opacity=".34" stroke-width=".35"/>`; },
  is: (rnd, x, y, s, up, c, e) => {
    const d = up ? -1 : 1;
    if (!up) return STONE.droppsten(rnd, x, y, s * 0.8, false, c, e);
    return each(3, (i) => { const l = s * (1.1 + rnd() * 1.1); const b = s * 0.24; const lean = (i - 1) * s * 0.42; const X = x + (i - 1) * s * 0.4; return `<path d="M${r1(X - b)},${r1(y + 2)}L${r1(X - b + lean)},${r1(y - l * 0.8)}L${r1(X + lean)},${r1(y - l)}L${r1(X + b + lean)},${r1(y - l * 0.76)}L${r1(X + b)},${r1(y + 2)}Z" fill="#A9E6FF"/><path d="M${r1(X)},${r1(y + 2)}L${r1(X + lean)},${r1(y - l)}L${r1(X + b + lean)},${r1(y - l * 0.76)}L${r1(X + b)},${r1(y + 2)}Z" fill="#5FB4EE"/>`; });
  },
  svamp: (rnd, x, y, s, up, c, e) => {
    if (!up) return `<path d="M${r1(x)},${r1(y - 3)}q${r1(rnd() * 3 - 1.5)},${r1(s * 0.8)} ${r1(rnd() * 2 - 1)},${r1(s * (1 + rnd()))}" stroke="${c}" stroke-width=".8" fill="none"/><circle cx="${r1(x + rnd() - 0.5)}" cy="${r1(y + s * 1.3)}" r=".7" fill="#D8FF9A"/>`;
    const [cap, dot] = [['#FF6FB5', '#FFD3EA'], ['#FFB03B', '#FFF0C4'], ['#8B7BFF', '#E0DBFF'], ['#46E0D0', '#D6FFFA']][Math.floor(rnd() * 4)];
    const l = s * (0.8 + rnd() * 0.7); const b = s * 0.62; const lean = (rnd() - 0.5) * s * 0.4;
    return `<path d="M${r1(x - s * 0.13)},${r1(y + 2)}Q${r1(x - s * 0.05 + lean * 0.4)},${r1(y - l * 0.5)} ${r1(x + lean - s * 0.1)},${r1(y - l)}h${r1(s * 0.2)}Q${r1(x + s * 0.2 + lean * 0.4)},${r1(y - l * 0.5)} ${r1(x + s * 0.17)},${r1(y + 2)}Z" fill="#F4F0D8"/><path d="M${r1(x + lean - b)},${r1(y - l * 0.94)}C${r1(x + lean - b)},${r1(y - l - s * 0.86)} ${r1(x + lean + b)},${r1(y - l - s * 0.86)} ${r1(x + lean + b)},${r1(y - l * 0.94)}Q${r1(x + lean)},${r1(y - l * 0.78)} ${r1(x + lean - b)},${r1(y - l * 0.94)}Z" fill="${cap}"/><circle cx="${r1(x + lean - b * 0.4)}" cy="${r1(y - l - s * 0.22)}" r="${r1(s * 0.11)}" fill="${dot}"/><circle cx="${r1(x + lean + b * 0.14)}" cy="${r1(y - l - s * 0.4)}" r="${r1(s * 0.13)}" fill="${dot}"/><circle cx="${r1(x + lean + b * 0.56)}" cy="${r1(y - l - s * 0.12)}" r="${r1(s * 0.09)}" fill="${dot}"/>`;
  },
  drake: (rnd, x, y, s, up, c, e) => {
    if (!up) return STONE.droppsten(rnd, x, y, s, false, c, e);
    return each(9, (i) => { const px = x + (rnd() - 0.5) * s * 1.9; const py = y - (1 - Math.abs(px - x) / s) * s * 0.5 * rnd(); return `<ellipse cx="${r1(px)}" cy="${r1(py)}" rx="${r1(s * 0.19)}" ry="${r1(s * 0.11)}" fill="${i % 3 ? '#F7C331' : '#FFE68A'}" stroke="#9A5B0C" stroke-width=".3"/>`; });
  },
};

// Hålen för liggande och stående platta: mitten och storleken för de tre lagren och för mörkret ytterst.
const HOLES = {
  land: { w: 160, h: 100, holes: [[80, 45, 30, 21], [80, 45, 39, 29], [80, 46, 49, 37]], frame: [80, 46, 58, 47] },
  port: { w: 96, h: 139, holes: [[48, 66, 26, 21], [48, 66, 34, 29], [48, 67, 42, 38]], frame: [48, 67, 50, 52] },
};
const VARIANTS = 4; // så många olika gångar har varje grotta
// Ett lager av gången: 0 är längst in, 2 närmast och 3 mörkret vid kanten, som står still.
export function layer(cave, n, i, upright) {
  const shape = upright ? 'port' : 'land';
  const v = i === 3 ? 0 : n % VARIANTS;
  const { w, h, holes, frame } = HOLES[shape];
  return url(`${cave}:${v}:${i}:${shape}`, w, h, () => {
    const p = PALETTE[cave];
    const rnd = seeded(v * 31 + i * 7 + Object.keys(PALETTE).indexOf(cave) * 101 + (upright ? 5 : 0));
    const soft = cave === 'svamp';
    const hole = i === 3 ? frame : holes[i];
    const c = i === 3 ? p.frame : p.rims[i];
    const { path, pts } = rim(rnd, w, h, hole, (soft ? 13 : 24) + i * 2, soft ? 0.22 : [0.24, 0.2, 0.16, 0.12][i], soft);
    const [cx, cy, rx] = hole;
    const grow = i === 3 ? '' : pts.map(([x, y], k) => {
      const flat = Math.abs(x - cx) < rx * 0.86;
      if (!flat || (k % 2 && !(cave === 'svamp'))) return '';
      const s = [3.4, 5, 7][i] * (0.75 + rnd() * 0.6);
      return STONE[cave](rnd, x, y + (y < cy ? -1 : 1) * 0.8, s, y > cy, c, p.edge);
    }).join('');
    return `${grow}<path fill-rule="evenodd" fill="${c}" stroke="${p.edge}" stroke-opacity="${[0.5, 0.36, 0.26, 0.2][i]}" stroke-width=".6" d="${path}"/>`;
  });
}

// ---------------- farorna ----------------
// Varje fara är ett väsen med lysande ögon. Den syns som en skugga medan den sover, och ögonen tänds när den vaknar.
const glow = (id, c) => `<radialGradient id="${id}"><stop offset="0" stop-color="${c}" stop-opacity=".95"/><stop offset=".45" stop-color="${c}" stop-opacity=".4"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient>`;
const CREATURE = {
  // Ett stentroll: ett klippblock med djupt liggande ögon, käkar som en mur och mossa på huvudet.
  rocks: () => `<defs>${glow('g', '#FFA02E')}</defs>
    <path d="M22,196L12,132L30,74L62,34L104,18L150,34L178,78L190,136L176,196Z" fill="#6B5148" stroke="#FFB25A" stroke-width="3" stroke-linejoin="round"/>
    <path d="M62,34L104,18L150,34L128,60L84,58Z" fill="#9A7C69"/><path d="M30,74L62,34L84,58L64,92Z" fill="#83665A"/><path d="M150,34L178,78L140,96L128,60Z" fill="#59413B"/><path d="M12,132L30,74L64,92L52,142Z" fill="#6F5449"/><path d="M178,78L190,136L152,146L140,96Z" fill="#46312F"/><path d="M22,196L12,132L52,142L64,196Z" fill="#523B36"/><path d="M190,136L176,196L138,196L152,146Z" fill="#372527"/>
    <path d="M40,92L88,104L96,92L64,78Z" fill="#3A2826"/><path d="M160,90L112,104L104,92L138,76Z" fill="#2E1E1F"/>
    <path d="M46,38C50,18 70,10 84,18C96,4 122,4 130,18C146,14 160,26 158,40C140,34 128,40 116,34C98,42 88,34 76,40C66,34 56,36 46,38Z" fill="#5E9A3C" stroke="#A6E05A" stroke-width="2"/>
    <path d="M88,108L112,108L122,138L78,138Z" fill="#83665A"/><path d="M100,108L112,108L122,138L100,138Z" fill="#59413B"/>
    <path d="M46,150L100,144L156,150L150,186L52,186Z" fill="#1E0F12"/><path d="M54,150l5,16h13l3,-18zM80,147l2,19h16v-21zM104,145v21h15l3,-19zM128,147l2,19h13l6,-17zM60,186l3,-15h15l2,15zM86,186l2,-14h18l2,14zM114,186l2,-14h15l3,14z" fill="#E9DCC4"/>
    <g class="ogon"><circle cx="68" cy="112" r="34" fill="url(#g)"/><circle cx="134" cy="112" r="34" fill="url(#g)"/><path d="M50,104L86,111L82,125L56,124Z" fill="#FFE27A"/><path d="M150,102L114,111L118,125L144,123Z" fill="#FFE27A"/><circle cx="70" cy="115" r="5.5" fill="#5A1A06"/><circle cx="130" cy="115" r="5.5" fill="#5A1A06"/></g>`,
  // En orm rakt framifrån, med utspänd huva.
  snake: () => `<defs>${glow('g', '#FFE14D')}</defs>
    <path d="M30,190C10,176 20,152 48,156C80,160 122,160 152,156C182,152 190,178 168,190C140,200 58,200 30,190Z" fill="#17723E" stroke="#8BFF9C" stroke-width="3"/><path d="M44,172C80,180 120,180 156,172" stroke="#D9F27A" stroke-width="5" fill="none" stroke-dasharray="9 8"/>
    <path d="M100,12C62,10 26,44 26,86C26,120 62,132 74,160H126C138,132 174,120 174,86C174,44 138,10 100,12Z" fill="#1F8F4C" stroke="#8BFF9C" stroke-width="3"/>
    <path d="M100,26C74,24 44,50 44,84C44,108 72,120 82,150H118C128,120 156,108 156,84C156,50 126,24 100,26Z" fill="#126B38"/>
    <path d="M82,96C80,120 88,140 88,162H112C112,140 120,120 118,96Z" fill="#E6EE9A"/>${each(5, (i) => `<path d="M${r1(84 + i * 0.9)},${108 + i * 11}H${r1(116 - i * 0.9)}" stroke="#A7B357" stroke-width="3"/>`)}
    <path d="M100,30C74,30 62,50 64,72C66,94 82,108 100,108C118,108 134,94 136,72C138,50 126,30 100,30Z" fill="#2FB862" stroke="#8BFF9C" stroke-width="2.5"/>
    <path d="M100,34L108,46L100,58L92,46Z" fill="#F6E05A"/><path d="M52,66q8,-14 14,-18M148,66q-8,-14 -14,-18" stroke="#F6E05A" stroke-width="5" fill="none" stroke-linecap="round"/>
    <path d="M84,90Q100,104 116,90Q112,106 100,106Q88,106 84,90Z" fill="#5C0F1E"/><path d="M88,92l3,11l4,-8zM112,92l-3,11l-4,-8z" fill="#fff"/><path d="M100,100V122M100,120L92,134M100,120L108,134" stroke="#FF3B54" stroke-width="4" stroke-linecap="round" fill="none"/>
    <g class="ogon"><circle cx="81" cy="70" r="26" fill="url(#g)"/><circle cx="119" cy="70" r="26" fill="url(#g)"/><path d="M68,62Q82,58 93,74Q80,84 69,76Z" fill="#FFEB5C"/><path d="M132,62Q118,58 107,74Q120,84 131,76Z" fill="#FFEB5C"/><ellipse cx="81" cy="71" rx="2.6" ry="8.5" fill="#1A0A06"/><ellipse cx="119" cy="71" rx="2.6" ry="8.5" fill="#1A0A06"/></g>`,
  // En spindel som har sänkt sig ner i sin tråd.
  spider: () => `<defs>${glow('g', '#FF3E5E')}</defs>
    <path d="M100,0V60" stroke="#D8C8FF" stroke-width="2.5"/>
    <g fill="none" stroke-linecap="round" stroke-linejoin="round"><g stroke="#B58CFF" stroke-width="12"><path d="M70,92L34,52L14,92"/><path d="M66,108L20,92L4,140"/><path d="M68,124L28,132L18,184"/><path d="M78,138L54,160L56,196"/><path d="M130,92L166,52L186,92"/><path d="M134,108L180,92L196,140"/><path d="M132,124L172,132L182,184"/><path d="M122,138L146,160L144,196"/></g><g stroke="#3B2159" stroke-width="7.5"><path d="M70,92L34,52L14,92"/><path d="M66,108L20,92L4,140"/><path d="M68,124L28,132L18,184"/><path d="M78,138L54,160L56,196"/><path d="M130,92L166,52L186,92"/><path d="M134,108L180,92L196,140"/><path d="M132,124L172,132L182,184"/><path d="M122,138L146,160L144,196"/></g></g>
    <ellipse cx="100" cy="78" rx="46" ry="42" fill="#472A6B" stroke="#B58CFF" stroke-width="3"/><path d="M100,46L112,62L104,76L116,92H84L96,76L88,62Z" fill="#FF5E7E"/>
    <ellipse cx="100" cy="122" rx="37" ry="32" fill="#5B3A86" stroke="#B58CFF" stroke-width="3"/><path d="M70,110q8,-12 18,-14M130,110q-8,-12 -18,-14" stroke="#7F5BB0" stroke-width="4" fill="none" stroke-linecap="round"/>
    <path d="M86,140C80,152 84,166 92,170C94,160 96,152 97,142ZM114,140C120,152 116,166 108,170C106,160 104,152 103,142Z" fill="#F2E9FF" stroke="#3B2159" stroke-width="2"/>
    <g class="ogon"><circle cx="100" cy="118" r="46" fill="url(#g)"/><circle cx="86" cy="121" r="10" fill="#FF2F50"/><circle cx="114" cy="121" r="10" fill="#FF2F50"/><circle cx="83" cy="117" r="3.6" fill="#fff"/><circle cx="111" cy="117" r="3.6" fill="#fff"/><circle cx="72" cy="112" r="5" fill="#FF6B80"/><circle cx="128" cy="112" r="5" fill="#FF6B80"/><circle cx="91" cy="103" r="4.4" fill="#FF6B80"/><circle cx="109" cy="103" r="4.4" fill="#FF6B80"/></g>`,
  // Elden, med ett elakt flin.
  fire: () => `<defs>${glow('g', '#FFF3A0')}</defs>
    <path d="M100,4C112,34 150,44 158,82C166,72 168,60 164,46C190,76 196,120 180,152C166,182 134,198 100,198C66,198 34,182 20,152C6,122 12,86 34,62C32,78 36,88 46,94C44,58 84,42 100,4Z" fill="#D92B17" stroke="#FFC46B" stroke-width="3"/>
    <path d="M102,42C110,66 142,78 144,108C152,100 154,92 152,82C170,108 172,136 158,158C146,178 124,186 100,186C76,186 54,178 42,158C30,138 32,114 46,96C48,108 54,114 62,116C60,88 92,76 102,42Z" fill="#FF7A1A"/>
    <path d="M100,86C106,104 126,112 128,132C134,128 136,122 135,116C148,134 146,152 136,164C128,174 114,178 100,178C86,178 72,174 64,164C54,152 54,136 64,122C66,130 70,134 76,136C76,116 96,106 100,86Z" fill="#FFC93B"/>
    <path d="M66,150Q100,172 134,150Q128,176 100,176Q72,176 66,150Z" fill="#4A0B08"/><path d="M74,155l6,9l6,-5l7,8l7,-7l7,7l7,-8l6,5l6,-9" fill="none" stroke="#FFE9A8" stroke-width="4" stroke-linejoin="round"/>
    <g class="ogon"><circle cx="76" cy="126" r="25" fill="url(#g)"/><circle cx="124" cy="126" r="25" fill="url(#g)"/><path d="M58,114L92,128Q84,142 70,138Q60,132 58,114Z" fill="#fff"/><path d="M142,114L108,128Q116,142 130,138Q140,132 142,114Z" fill="#fff"/><circle cx="78" cy="130" r="5.5" fill="#4A0B08"/><circle cx="122" cy="130" r="5.5" fill="#4A0B08"/></g>`,
  // Vattnet: en våg som reser sig.
  water: () => `<defs>${glow('g', '#B8FBFF')}</defs>
    <path d="M6,196C2,150 16,110 40,84C28,82 20,74 20,62C34,68 48,60 56,46C70,20 98,8 128,14C164,22 182,50 176,80C172,62 158,52 142,56C160,72 170,92 176,116C182,142 190,170 194,196Z" fill="#0F5CB4" stroke="#BDF3FF" stroke-width="3"/>
    <path d="M22,196C20,156 34,122 60,96C76,80 80,60 100,46C116,36 134,38 142,56C128,54 120,64 124,78C140,96 154,126 160,196Z" fill="#2D93F0"/><path d="M52,196C52,166 60,140 80,118C94,102 102,92 108,78C122,104 134,140 136,196Z" fill="#5FC0FF" opacity=".75"/>
    <path d="M128,14C150,10 176,24 184,48C190,64 184,84 176,80C180,58 164,34 128,14Z" fill="#E9FCFF"/><circle cx="182" cy="94" r="7" fill="#E9FCFF"/><circle cx="192" cy="78" r="4.5" fill="#E9FCFF"/><circle cx="22" cy="54" r="6" fill="#E9FCFF"/><circle cx="12" cy="72" r="4" fill="#E9FCFF"/><path d="M4,196q12,-16 24,0t24,0t24,0t24,0t24,0t24,0t24,0t24,0" fill="#E9FCFF"/>
    <path d="M68,146Q100,136 132,146Q134,180 100,182Q66,180 68,146Z" fill="#06254F"/><path d="M72,147l7,12l8,-14zM92,142l8,14l8,-14zM128,147l-7,12l-8,-14z" fill="#fff"/>
    <g class="ogon"><circle cx="78" cy="118" r="26" fill="url(#g)"/><circle cx="124" cy="118" r="26" fill="url(#g)"/><path d="M60,108Q80,102 94,122Q80,134 66,126Z" fill="#fff"/><path d="M142,108Q122,102 108,122Q122,134 136,126Z" fill="#fff"/><circle cx="81" cy="119" r="6" fill="#06254F"/><circle cx="121" cy="119" r="6" fill="#06254F"/></g>`,
};
export const creature = (id) => url(`fara:${id}`, 200, 200, CREATURE[id]);
// En fara, vilken som helst: två ögon och ett tandat gap i mörkret. Den som ropar ner säger bara att det är en fara.
export const danger = () => url('fara', 200, 200, () => `<defs>${glow('g', '#FFD23E')}</defs>
    <path d="M100,8L118,34L150,18L152,50L188,56L170,86L196,112L164,122L170,158L134,152L120,190L98,164L72,190L62,154L28,160L36,124L4,110L32,86L14,54L50,50L54,18L84,34Z" fill="#D8352A" stroke="#FFB25A" stroke-width="4" stroke-linejoin="round"/>
    <path d="M100,40L112,54L136,46L138,68L162,74L150,94L166,112L144,120L144,142L118,138L102,156L82,138L58,142L56,120L36,112L52,92L40,72L64,68L66,46L90,54Z" fill="#2A0714"/>
    <path d="M58,112Q100,104 142,112Q136,146 100,146Q64,146 58,112Z" fill="#5C0714"/><path d="M62,111l9,17l9,-19zM84,108l8,18l8,-18zM102,108l8,18l8,-17zM122,109l8,18l8,-16zM76,140l8,-13l8,17zM96,145l7,-15l7,14zM114,143l6,-14l7,9z" fill="#fff"/>
    <g class="ogon"><circle cx="78" cy="84" r="30" fill="url(#g)"/><circle cx="122" cy="84" r="30" fill="url(#g)"/><path d="M58,72L94,86Q88,100 74,98Q60,92 58,72Z" fill="#FFE27A"/><path d="M142,72L106,86Q112,100 126,98Q140,92 142,72Z" fill="#FFE27A"/><circle cx="78" cy="88" r="5" fill="#2A0714"/><circle cx="122" cy="88" r="5" fill="#2A0714"/></g>`);

// ---------------- skatterna ----------------
const GEM = [['#E0457B', '#FFB3CE', '#A82558'], ['#19B8A6', '#A5FFF2', '#0E8C80'], ['#F7C948', '#FFF6CE', '#C08A12'], ['#7A5BD1', '#D3C4FF', '#4F359C'], ['#2D93F0', '#BFE6FF', '#1660B4'], ['#F2622E', '#FFC9A8', '#A8380F']];
const gem = (x, y, s, [a, b, c], turn) => `<g transform="translate(${r1(x)} ${r1(y)}) rotate(${r1(turn)}) scale(${r1(s * 10) / 10})"><path d="M-16,-20H16L26,-5L0,28L-26,-5Z" fill="${a}" stroke="#1A0713" stroke-opacity=".35" stroke-width="1.4"/><path d="M-16,-20H16L8,-5H-8Z" fill="${b}"/><path d="M-8,-5H8L0,28Z" fill="${c}"/><path d="M-26,-5H-8L0,28Z" fill="${b}" opacity=".35"/><path d="M-14,-17H-4L-9,-8Z" fill="#fff" opacity=".8"/></g>`;
const star = (x, y, s) => `<path d="M${x},${y - 9 * s}L${x + 2.2 * s},${y - 2.2 * s}L${x + 9 * s},${y}L${x + 2.2 * s},${y + 2.2 * s}L${x},${y + 9 * s}L${x - 2.2 * s},${y + 2.2 * s}L${x - 9 * s},${y}L${x - 2.2 * s},${y - 2.2 * s}Z" fill="#FFFDEB"/>`;
// En hög med ädelstenar: fler och större ju mer skatten är värd. size är 0 till 4.
const PILES = [[3], [4, 2], [5, 3, 1], [6, 5, 3, 1], [7, 6, 4, 3, 1]];
export const gems = (size) => url(`hog:${size}`, 240, 170, () => {
  const rnd = seeded(size + 3);
  const rows = PILES[size];
  const s = [1.5, 1.3, 1.2, 1.05, 0.95][size];
  const pieces = rows.flatMap((n, row) => Array.from({ length: n }, (_, i) => gem(120 + (i - (n - 1) / 2) * 33 * s + (rnd() - 0.5) * 8, 146 - row * 25 * s + (rnd() - 0.5) * 6, s * (0.82 + rnd() * 0.3), GEM[Math.floor(rnd() * GEM.length)], (rnd() - 0.5) * 44)));
  return `<ellipse cx="120" cy="156" rx="${60 + size * 13}" ry="11" fill="#12060F" opacity=".35"/>${pieces.join('')}${star(120 - 44 - size * 6, 96 - size * 12, 1.5)}${star(120 + 50 + size * 7, 80 - size * 6, 1.1)}${star(128, 60 - size * 9, 1)}`;
});

// En enda stor ädelsten: skatten på knappen och i ropet.
export const jewel = () => url('sten', 120, 120, () => `${gem(60, 60, 2, GEM[1], -8)}${star(96, 24, 1.8)}${star(22, 92, 1.2)}`);

// Guldstatyn: en rund liten gudom med rubinögon.
export const idol = () => url('staty', 160, 220, () => `<defs><linearGradient id="a" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#FFF0A0"/><stop offset=".45" stop-color="#FFC52E"/><stop offset="1" stop-color="#B86A0A"/></linearGradient><linearGradient id="b" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#FFD95E"/><stop offset="1" stop-color="#8F4C06"/></linearGradient></defs>
  <path d="M34,214H126L118,188H42Z" fill="url(#b)" stroke="#5E2F04" stroke-width="3" stroke-linejoin="round"/><path d="M44,200H116" stroke="#FFE88A" stroke-width="3"/>
  <path d="M80,112C46,112 34,140 38,168C40,184 54,192 80,192C106,192 120,184 122,168C126,140 114,112 80,112Z" fill="url(#a)" stroke="#5E2F04" stroke-width="3"/>
  <path d="M40,138C22,146 24,172 50,170C60,168 66,162 70,156M120,138C138,146 136,172 110,170C100,168 94,162 90,156" fill="none" stroke="#5E2F04" stroke-width="13" stroke-linecap="round"/><path d="M40,138C22,146 24,172 50,170C60,168 66,162 70,156M120,138C138,146 136,172 110,170C100,168 94,162 90,156" fill="none" stroke="url(#a)" stroke-width="8" stroke-linecap="round"/>
  <circle cx="80" cy="160" r="9" fill="#19B8A6" stroke="#5E2F04" stroke-width="2.5"/><circle cx="77" cy="157" r="3" fill="#fff" opacity=".8"/>
  <path d="M34,20L46,44L60,10L74,40L80,2L86,40L100,10L114,44L126,20L122,60H38Z" fill="url(#b)" stroke="#5E2F04" stroke-width="3" stroke-linejoin="round"/>
  <path d="M28,58H132C140,84 128,118 80,118C32,118 20,84 28,58Z" fill="url(#a)" stroke="#5E2F04" stroke-width="3"/><path d="M30,62H130" stroke="#FFF6C4" stroke-width="4"/>
  <circle cx="20" cy="82" r="11" fill="url(#b)" stroke="#5E2F04" stroke-width="2.5"/><circle cx="140" cy="82" r="11" fill="url(#b)" stroke="#5E2F04" stroke-width="2.5"/>
  <path d="M44,72Q58,64 70,76Q58,88 46,82ZM116,72Q102,64 90,76Q102,88 114,82Z" fill="#7A0B22" stroke="#5E2F04" stroke-width="2.5"/><circle cx="58" cy="77" r="5" fill="#FF3B5C"/><circle cx="102" cy="77" r="5" fill="#FF3B5C"/><circle cx="56.500" cy="75" r="1.800" fill="#fff"/><circle cx="100.500" cy="75" r="1.800" fill="#fff"/>
  <path d="M74,84L80,78L86,84L83,92H77Z" fill="#B86A0A"/><path d="M58,98H102L98,108H62Z" fill="#7A3E05"/><path d="M66,98v9M74,98v10M82,98v10M90,98v10" stroke="#FFE88A" stroke-width="2.500"/>${star(134, 34, 1.4)}${star(18, 124, 1)}`);

// ---------------- lägret ----------------
// Natten utanför: stjärnor, berget med grottans gap i eldsken, och marken där tälten står.
export const outside = (upright) => url(`natt:${upright}`, upright ? 96 : 160, upright ? 139 : 100, () => {
  const [w, h] = upright ? [96, 139] : [160, 100];
  const rnd = seeded(upright ? 9 : 4);
  const ridge = (y, amp, n, c, edge) => `<path d="M-4,${h + 4}V${r1(y)}${Array.from({ length: n + 1 }, (_, i) => `L${r1((i / n) * (w + 8) - 4)},${r1(y - Math.sin((i / n) * Math.PI) * amp * (0.75 + rnd() * 0.5) + (i % 2 ? 0 : amp * 0.22))}`).join('')}V${h + 4}Z" fill="${c}" stroke="${edge}" stroke-opacity=".3" stroke-width=".5"/>`;
  const gx = w / 2; const gy = h * (upright ? 0.5 : 0.52);
  const mx = w - 7.5; const my = 7; // månen i hörnet, där ingen rubrik når
  return `<defs><linearGradient id="h" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0B0B2A"/><stop offset=".55" stop-color="#2A1650"/><stop offset="1" stop-color="#7A2C55"/></linearGradient><radialGradient id="g"><stop offset="0" stop-color="#FFF0A8"/><stop offset=".3" stop-color="#FFB03B"/><stop offset=".7" stop-color="#D65A22"/><stop offset="1" stop-color="#7A2A34"/></radialGradient><radialGradient id="s"><stop offset="0" stop-color="#FFB03B" stop-opacity=".55"/><stop offset="1" stop-color="#FFB03B" stop-opacity="0"/></radialGradient></defs>
    <rect width="${w}" height="${h}" fill="url(#h)"/>${each(70, () => `<circle cx="${r1(rnd() * w)}" cy="${r1(rnd() * h * 0.5)}" r="${r1(0.15 + rnd() * 0.4)}" fill="#fff" opacity="${r1(0.35 + rnd() * 0.6)}"/>`)}
    <circle cx="${mx}" cy="${my}" r="4.8" fill="#FFF3D0"/><circle cx="${mx - 2}" cy="${my - 1.2}" r="4.3" fill="#110D30"/>
    ${ridge(h * 0.62, h * 0.4, 13, '#3A1D55', '#C79BFF')}${ridge(h * 0.7, h * 0.36, 11, '#2A123F', '#FFB25A')}
    <circle cx="${gx}" cy="${gy}" r="${upright ? 34 : 36}" fill="url(#s)"/>
    <path d="M${gx - 15},${gy + 15}L${gx - 17},${gy + 2}L${gx - 11},${gy - 9}L${gx - 3},${gy - 14}L${gx + 7},${gy - 12}L${gx + 14},${gy - 4}L${gx + 17},${gy + 7}L${gx + 15},${gy + 15}Z" fill="#12060F" stroke="#FFB25A" stroke-width=".8"/>
    <path d="M${gx - 11},${gy + 15}L${gx - 12},${gy + 4}L${gx - 7},${gy - 5}L${gx - 1},${gy - 9}L${gx + 6},${gy - 7}L${gx + 10},${gy}L${gx + 12},${gy + 8}L${gx + 11},${gy + 15}Z" fill="url(#g)"/>
    <path d="M${gx - 6},${gy - 7}l1.600,6 1.400,-7zM${gx + 3},${gy - 8}l1.200,7 1.800,-6z" fill="#12060F"/>
    <path d="M-4,${h * 0.7}Q${w * 0.25},${h * 0.63} ${w * 0.5},${h * 0.67}T${w + 4},${h * 0.68}V${h + 4}H-4Z" fill="#1B0C2A" stroke="#FFB25A" stroke-opacity=".35" stroke-width=".6"/>
    <path d="M-4,${h * 0.82}Q${w * 0.3},${h * 0.77} ${w * 0.6},${h * 0.81}T${w + 4},${h * 0.79}V${h + 4}H-4Z" fill="#12060F"/>`;
});
