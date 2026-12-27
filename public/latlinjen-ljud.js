// Ljuden i Låtlinjen, gjorda i webbläsaren med Web Audio: nålen, polletten, sirenen, hönan och siffrorna som stannar.
// Medan låten spelas i högtalaren låter bara det som inte har en egen ton (se onStage i latlinjen.js). Utan musik, och
// med familjens foton, får varje årtionde också en kort egen slinga.
import { running, tone, hiss, fanfare, clack } from './slutstation-ljud.js';
import { tick } from './ljud.js';

export { fanfare, tick };

// Nålen läggs på skivan: en duns och knaster.
export function needle(at = 0) {
  if (!running()) return;
  tone(70, at, 0.12, { gain: 0.35, to: 44 });
  hiss(at + 0.05, 0.9, { gain: 0.05, type: 'highpass', freq: 3200, attack: 0.02 });
  for (let k = 0; k < 7; k++) hiss(at + 0.12 + k * 0.11 + Math.random() * 0.05, 0.02, { gain: 0.12, type: 'highpass', freq: 2400, attack: 0.002 });
}
// En röst: en mjuk plopp, högre ju senare i linjen den ligger.
export function vote(slot, n) {
  if (!running()) return;
  const f = 330 * 2 ** ((12 * (n ? slot / n : 0.5)) / 12);
  tone(f * 0.7, 0, 0.09, { type: 'sine', gain: 0.22, attack: 0.004, to: f });
}
// Någon låser: tre tickande sekunder. Och någon som säger vänta.
export function locking() {
  if (!running()) return;
  for (let k = 0; k < 3; k++) tone(520 + k * 90, k, 0.07, { type: 'square', gain: 0.06, filter: { freq: 2600 } });
}
export function held() {
  if (!running()) return;
  tone(620, 0, 0.3, { type: 'sawtooth', gain: 0.07, to: 180, filter: { freq: 1800 } });
}
export function lock(at = 0) {
  if (!running()) return;
  clack(at);
  tone(96, at + 0.02, 0.18, { gain: 0.4, to: 52 });
}
// De andra får sno låten: två låga slag och ett sus.
export function dare(at = 0) {
  if (!running()) return;
  for (const [f, d] of [[110, 0], [104, 0.26], [110, 0.52]]) tone(f, at + d, 0.22, { type: 'sawtooth', gain: 0.14, filter: { freq: 700 } });
}
// Polletten: två klara toner.
export function coin(at = 0) {
  if (!running()) return;
  tone(988, at, 0.09, { type: 'square', gain: 0.07, filter: { freq: 5200 } });
  tone(1319, at + 0.08, 0.42, { type: 'square', gain: 0.07, filter: { freq: 5200 } });
}
export function siren(at = 0) {
  if (!running()) return;
  for (let k = 0; k < 3; k++) { tone(560, at + k * 0.62, 0.31, { type: 'sawtooth', gain: 0.1, attack: 0.03, to: 1050, filter: { freq: 2400 } }); tone(1050, at + k * 0.62 + 0.31, 0.31, { type: 'sawtooth', gain: 0.1, attack: 0.01, to: 560, filter: { freq: 2400 } }); }
}
// Hönan: tre kluck och ett kackel.
export function hen(at = 0) {
  if (!running()) return;
  const cluck = (t, f, d, g = 0.16) => { tone(f, t, d, { type: 'sawtooth', gain: g, attack: 0.008, to: f * 1.35, filter: { freq: 2100 } }); hiss(t, d * 0.6, { gain: 0.05, type: 'bandpass', freq: 1500, attack: 0.005 }); };
  for (const [k, d] of [0, 0.17, 0.34, 0.6, 0.76].entries()) cluck(at + d, 420 + (k % 2) * 40, 0.07);
  cluck(at + 0.95, 520, 0.34, 0.2);
}
// En siffra stannar. Fram till dess surrar valsen, och slaget blir ljusare för varje siffra.
export function digit(at, k, spin) {
  if (!running()) return;
  const n = Math.max(0, Math.floor(spin / 0.055));
  for (let i = 0; i < n; i++) hiss(at - (i + 1) * 0.055, 0.018, { gain: 0.05 + 0.03 * (1 - i / Math.max(1, n)), type: 'bandpass', freq: 1700 + k * 350, q: 2, attack: 0.002 });
  tone(150 + k * 55, at, 0.16, { gain: 0.42, to: 80 + k * 20 });
  hiss(at, 0.05, { gain: 0.2, type: 'highpass', freq: 1800, attack: 0.002 });
}
export function right(at = 0) {
  if (!running()) return;
  for (const [k, f] of [523, 659, 784, 1047].entries()) tone(f, at + k * 0.075, 0.5, { type: 'triangle', gain: 0.13, attack: 0.006 });
  hiss(at + 0.2, 0.7, { gain: 0.03, type: 'highpass', freq: 6000, attack: 0.1 });
}
// Fel: nålen dras över skivan.
export function scratch(at = 0) {
  if (!running()) return;
  for (const [d, len, f, to] of [[0, 0.13, 900, 2600], [0.14, 0.12, 2400, 700], [0.29, 0.34, 1900, 240]]) { hiss(at + d, len, { gain: 0.26, type: 'bandpass', freq: f, q: 1.4, attack: 0.01 }); tone(f * 0.5, at + d, len, { type: 'sawtooth', gain: 0.06, to: to * 0.5, filter: { freq: 2600 } }); }
}
// Det olåsta faller: skivorna slår i golvet efter varandra.
export function crash(at = 0) {
  if (!running()) return;
  for (let k = 0; k < 5; k++) { hiss(at + k * 0.12, 0.09, { gain: 0.2 - k * 0.03, type: 'bandpass', freq: 900 + k * 260, q: 0.9, attack: 0.003 }); tone(190 - k * 14, at + k * 0.12, 0.09, { gain: 0.2, to: 90 }); }
}

// En kort slinga i varje årtiondes klang. Spelas bara när ingen låt hörs i högtalaren.
const ERA = {
  50: (t) => { for (const [k, f] of [262, 330, 392, 440, 466, 440, 392, 330].entries()) tone(f / 2, t + k * 0.13, 0.12, { type: 'triangle', gain: 0.2 }); },
  60: (t) => { for (const [d, c] of [[0, [294, 370, 440]], [0.36, [294, 370, 440]], [0.54, [330, 415, 494]], [0.9, [294, 370, 440]]]) for (const f of c) tone(f, t + d, 0.16, { type: 'square', gain: 0.045, filter: { freq: 1700 } }); },
  70: (t) => { for (let k = 0; k < 8; k++) { tone(k % 2 ? 220 : 110, t + k * 0.125, 0.11, { type: 'sawtooth', gain: 0.12, filter: { freq: 900 } }); if (k % 2) hiss(t + k * 0.125, 0.05, { gain: 0.07, type: 'highpass', freq: 7000, attack: 0.002 }); } },
  80: (t) => { for (const [k, f] of [220, 262, 330, 440, 523, 440, 330, 262].entries()) tone(f, t + k * 0.12, 0.2, { type: 'sawtooth', gain: 0.07, filter: { freq: 2600 } }); hiss(t + 0.48, 0.22, { gain: 0.16, type: 'bandpass', freq: 1200, q: 0.7, attack: 0.002 }); },
  90: (t) => { for (const [d, c] of [[0, [349, 440, 523]], [0.19, [349, 440, 523]], [0.5, [392, 494, 587]], [0.75, [349, 440, 523]]]) { for (const f of c) tone(f, t + d, 0.15, { type: 'triangle', gain: 0.1 }); tone(58, t + d, 0.12, { gain: 0.35, to: 40 }); } },
  '00': (t) => { for (const [k, f] of [659, 784, 880, 784, 659, 784, 988, 880].entries()) tone(f, t + k * 0.11, 0.09, { type: 'square', gain: 0.05, filter: { freq: 4200 } }); },
  10: (t) => { for (const [k, f] of [440, 554, 659, 554, 740, 659].entries()) { tone(f, t + k * 0.16, 0.22, { type: 'triangle', gain: 0.12, attack: 0.004 }); if (k % 2) hiss(t + k * 0.16, 0.06, { gain: 0.12, type: 'bandpass', freq: 1800, attack: 0.002 }); } },
  20: (t) => { tone(55, t, 0.8, { gain: 0.42, to: 41 }); for (let k = 0; k < 9; k++) hiss(t + k * 0.1, 0.025, { gain: 0.08, type: 'highpass', freq: 8000, attack: 0.001 }); tone(622, t + 0.4, 0.4, { type: 'sine', gain: 0.1, to: 466 }); },
};
export function era(dec, at = 0) {
  if (running()) ERA[dec]?.(at);
}
