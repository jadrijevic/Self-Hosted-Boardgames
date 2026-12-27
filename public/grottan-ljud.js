// Grottans egna ljud på surfplattan: droppar med eko, repet ner, farornas läten och det som skräms. Gjorda i webbläsaren,
// utan ljudfiler, och byggda på samma ljudkälla som de andra spelen.
import { hiss, tone } from './slutstation-ljud.js';
import { gasp, gems, gold, running, stamp, thump } from './ljud.js';

export { applause, clack, coins, drumroll, fanfare, gasp, gems, gold, rumble, steps, stone, thump, tick, trombone, whoosh } from './ljud.js';

// En droppe med eko. I isgrottan klingar den, i svampgrottan bubblar det och i drakens håla andas något stort.
export function drip(cave, at = 0) {
  if (!running()) return;
  if (cave === 'drake' && Math.random() < 0.5) {
    hiss(at, 1.8, { gain: 0.1, type: 'bandpass', freq: 240, q: 0.8, attack: 0.8 });
    tone(46, at, 1.8, { type: 'sawtooth', gain: 0.08, attack: 0.7, to: 40, filter: { freq: 160 } });
    return;
  }
  const f = { droppsten: 900, svamp: 420, is: 1900, drake: 700 }[cave] * (0.8 + Math.random() * 0.5);
  for (const [d, g] of [[0, 0.09], [0.22, 0.045], [0.44, 0.02], [0.66, 0.009]]) tone(f, at + d, 0.09, { gain: g, to: f * (cave === 'svamp' ? 2.2 : 1.35), attack: 0.003 });
}

// Repet knarrar och alla firas ner. Sist hörs grottans egen ton.
export function descend(at = 0, cave = 'droppsten') {
  if (!running()) return;
  for (let k = 0; k < 9; k++) hiss(at + k * 0.24, 0.12, { gain: 0.07, type: 'bandpass', freq: 700 - k * 45, q: 6, attack: 0.03 });
  tone(330, at, 2.4, { type: 'triangle', gain: 0.1, to: 82, attack: 0.1 });
  const root = { droppsten: 98, svamp: 131, is: 165, drake: 65 }[cave];
  for (const [m, g] of [[1, 0.2], [1.5, 0.1], [cave === 'drake' ? 1.06 : 2.25, 0.07]]) tone(root * m, at + 2.2, 2.6, { type: cave === 'is' ? 'sine' : 'triangle', gain: g, attack: 0.3 });
}

// Farorna, var och en med sin röst.
const VOICE = {
  rocks(at) { // trollet vaknar: stenar mot sten och ett brummande
    for (let k = 0; k < 5; k++) hiss(at + k * 0.13, 0.16, { gain: 0.24, type: 'bandpass', freq: 260 + (k % 3) * 120, q: 1.4, attack: 0.01 });
    tone(62, at + 0.3, 1.3, { type: 'sawtooth', gain: 0.32, attack: 0.15, to: 48, filter: { freq: 300 } });
    tone(93, at + 0.35, 1.2, { type: 'square', gain: 0.09, attack: 0.15, to: 70, filter: { freq: 360 } });
  },
  snake(at) { // ormen väser och skallrar
    hiss(at, 1.3, { gain: 0.2, type: 'highpass', freq: 4200, attack: 0.25 });
    for (let k = 0; k < 22; k++) hiss(at + 0.3 + k * 0.045, 0.02, { gain: 0.12, type: 'bandpass', freq: 3000, q: 3, attack: 0.002 });
  },
  spider(at) { // många snabba ben, och en ton som kryper uppåt
    for (let k = 0; k < 26; k++) hiss(at + k * 0.05 * (1 + (k % 4) * 0.1), 0.018, { gain: 0.16, type: 'bandpass', freq: 1500 + (k % 5) * 500, q: 5, attack: 0.001 });
    tone(620, at + 0.2, 1.2, { type: 'sine', gain: 0.07, to: 930, attack: 0.3 });
    tone(655, at + 0.2, 1.2, { type: 'sine', gain: 0.06, to: 990, attack: 0.3 });
  },
  fire(at) { // elden slår upp och sprakar
    hiss(at, 1.4, { gain: 0.34, type: 'lowpass', freq: 900, attack: 0.12 });
    for (let k = 0; k < 14; k++) hiss(at + 0.2 + Math.random() * 1.2, 0.03, { gain: 0.2, type: 'highpass', freq: 2500, attack: 0.001 });
    tone(110, at, 1.1, { type: 'sawtooth', gain: 0.14, to: 190, attack: 0.2, filter: { freq: 500 } });
  },
  water(at) { // vattnet stiger och slår
    hiss(at, 1.7, { gain: 0.3, type: 'bandpass', freq: 520, q: 0.6, attack: 0.7 });
    hiss(at + 0.8, 0.9, { gain: 0.22, type: 'highpass', freq: 1800, attack: 0.05 });
    for (let k = 0; k < 7; k++) tone(300 + k * 60, at + 0.3 + k * 0.11, 0.09, { gain: 0.09, to: 620 + k * 60, attack: 0.004 });
  },
};
export function beast(at = 0, hazard = 'rocks') {
  if (!running()) return;
  thump(at, 0.5);
  VOICE[hazard]?.(at + 0.12);
}

// Den som är hemma skräms.
export function spook(at = 0, kind = 'ghost') {
  if (!running()) return;
  if (kind === 'bats') {
    for (let k = 0; k < 24; k++) hiss(at + k * 0.055, 0.03, { gain: 0.2, type: 'bandpass', freq: 700 + (k % 3) * 200, q: 1, attack: 0.004 });
    for (let k = 0; k < 6; k++) tone(3200 + (k % 3) * 700, at + 0.1 + k * 0.2, 0.07, { type: 'square', gain: 0.05, to: 4600, attack: 0.004 });
    return;
  }
  if (kind === 'stones') {
    for (let k = 0; k < 8; k++) { const t = at + k * 0.12 + Math.random() * 0.05; hiss(t, 0.14, { gain: 0.34, type: 'bandpass', freq: 320 + (k % 4) * 140, q: 1.2, attack: 0.003 }); tone(130 - k * 6, t, 0.14, { gain: 0.26, to: 60, attack: 0.003 }); }
    return;
  }
  for (const [f, g] of [[520, 0.2], [532, 0.16], [780, 0.08]]) tone(f, at, 1.1, { type: 'sawtooth', gain: g, to: f * 0.42, attack: 0.02, filter: { freq: 1800 } });
  hiss(at, 1.0, { gain: 0.12, type: 'bandpass', freq: 900, q: 0.8, attack: 0.05 });
}

// Någon ropar uppifrån lägret: fyra stavelser, och ekot som rullar neråt. En skatt ropas glatt, en fara skarpt och statyn
// högtidligt.
const CRY = { gems: [262, 294, 330, 494], hazard: [415, 415, 415, 311], statue: [294, 370, 440, 587] };
export function call(at = 0, say = 'gems', gain = 1) {
  if (!running()) return;
  for (const [d, g, freq] of [[0, 0.62, 1300], [0.36, 0.24, 900], [0.72, 0.1, 640]]) CRY[say].forEach((f, i) => {
    const long = i === 3;
    tone(f, at + d + i * 0.14, long ? 0.52 : 0.13, { type: 'sawtooth', gain: g * gain, attack: 0.02, to: f * (!long ? 1 : say === 'hazard' ? 0.78 : 1.06), filter: { type: 'bandpass', freq, q: 0.9 } });
  });
}
// Vid tälten: det som den som ropade såg på riktigt, och så stämpeln. En lögn får en trombon, och en suck av dem som gick på den.
export function see(at, card) {
  if (card.kind === 'hazard') beast(at, card.hazard); else if (card.kind === 'statue') gold(at); else gems(at, 5);
}
export function verdict(at = 0, honest = true, fooled = 0) {
  if (!running()) return;
  stamp(at, honest);
  if (honest) return;
  for (const [f, d, len] of [[233, 0.06, 0.3], [185, 0.34, 0.75]]) tone(f, at + d, len, { type: 'sawtooth', gain: 0.22, attack: 0.04, to: f * 0.92, filter: { freq: 1100 } });
  if (fooled) gasp(at + 0.25, true);
}

// Uppe igen: elden sprakar och en liten melodi.
export function camp(at = 0) {
  if (!running()) return;
  for (let k = 0; k < 16; k++) hiss(at + Math.random() * 3, 0.03, { gain: 0.12, type: 'highpass', freq: 2600, attack: 0.001 });
  [[392, 0], [494, 0.22], [587, 0.44], [784, 0.7], [587, 1.0], [784, 1.25]].forEach(([f, d]) => tone(f, at + d, 0.6, { type: 'triangle', gain: 0.12, attack: 0.01 }));
}
