// Ljud som alla spel delar på storbilden, gjorda i webbläsaren med Web Audio. Inga ljudfiler.
// Bygger på samma ljudkälla som Slutstation, så att ett tryck på sidan släpper fram allt ljud.
import { audio, running, tone, hiss, drumroll, fanfare, clack, chime } from './slutstation-ljud.js';

export { audio, running, drumroll, fanfare, clack, chime };

// Klockan de sista sekunderna. Sista slaget är ljusare.
export function tick(at = 0, last = false) {
  if (!running()) return;
  tone(last ? 1320 : 880, at, 0.09, { type: 'square', gain: 0.07, filter: { freq: 3000 } });
}

// Ett hjärtslag: två dova dunsar.
export function thump(at = 0, gain = 0.5) {
  if (!running()) return;
  tone(58, at, 0.16, { gain, to: 38 });
  tone(52, at + 0.19, 0.2, { gain: gain * 0.7, to: 34 });
}

// Ett kort som vänds: sten som skrapar mot sten.
export function stone(at = 0) {
  if (!running()) return;
  hiss(at, 0.28, { gain: 0.16, type: 'bandpass', freq: 520, q: 1.2, attack: 0.04 });
  tone(90, at + 0.24, 0.12, { gain: 0.25, to: 60 });
}

// Ädelstenar: en klingande trappa, längre ju större fyndet är.
export function gems(at = 0, value = 5) {
  if (!running()) return;
  const n = Math.max(3, Math.min(9, Math.round(value / 2) + 2));
  const scale = [1047, 1319, 1568, 2093, 2637, 3136, 4186, 5274, 6272];
  for (let k = 0; k < n; k++) tone(scale[k], at + k * 0.07, 0.5, { gain: 0.07, attack: 0.005 });
}

// Guldstatyn: ett skimrande ackord.
export function gold(at = 0) {
  if (!running()) return;
  for (const [f, d] of [[523, 0], [659, 0.08], [784, 0.16], [1047, 0.24], [1568, 0.34]]) tone(f, at + d, 1.4, { type: 'triangle', gain: 0.09, attack: 0.02 });
  hiss(at + 0.2, 1.2, { gain: 0.03, type: 'highpass', freq: 6000, attack: 0.3 });
}

// En fara vaknar: ett dovt morrande som stiger.
export function growl(at = 0) {
  if (!running()) return;
  tone(70, at, 1.1, { type: 'sawtooth', gain: 0.2, attack: 0.25, to: 110, filter: { freq: 380 } });
  tone(74, at, 1.1, { type: 'sawtooth', gain: 0.14, attack: 0.25, to: 104, filter: { freq: 320 } });
  hiss(at, 1.0, { gain: 0.06, type: 'bandpass', freq: 2600, q: 3, attack: 0.3 });
}

// Faran kommer igen: berget rasar.
export function rumble(at = 0) {
  if (!running()) return;
  hiss(at, 2.4, { gain: 0.5, freq: 140, attack: 0.05 });
  hiss(at + 0.1, 1.6, { gain: 0.3, freq: 600, attack: 0.02 });
  tone(55, at, 2.0, { type: 'sawtooth', gain: 0.4, to: 28, filter: { freq: 200 } });
  for (let k = 0; k < 6; k++) tone(120 - k * 12, at + 0.25 + k * 0.22, 0.2, { gain: 0.3, to: 50 });
  tone(600, at + 0.05, 0.9, { type: 'triangle', gain: 0.12, to: 140 });
}

// Någon springer hem: snabba steg som tonar bort.
export function steps(at = 0, n = 6) {
  if (!running()) return;
  for (let k = 0; k < n; k++) hiss(at + k * 0.11, 0.05, { gain: 0.16 * (1 - k / (n + 2)), freq: 900 - k * 60 });
}

// Ett val som vänds, och en säck som töms i kistan.
export function whoosh(at = 0) {
  if (!running()) return;
  hiss(at, 0.3, { gain: 0.1, type: 'bandpass', freq: 1400, q: 0.6, attack: 0.12 });
}
export function coins(at = 0, n = 5) {
  if (!running()) return;
  for (let k = 0; k < Math.min(8, n); k++) tone(2200 + (k % 3) * 400, at + k * 0.06, 0.12, { type: 'triangle', gain: 0.06, attack: 0.003 });
}
