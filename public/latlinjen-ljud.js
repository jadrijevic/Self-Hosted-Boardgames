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
  const f = 330 * 2 ** (n ? slot / n : 0.5);
  tone(f * 0.7, 0, 0.14, { type: 'triangle', gain: 0.2, attack: 0.004, hold: 0.02, to: f });
}
// Någon låser: tre tickande sekunder. Och någon som säger vänta.
export function locking() {
  if (!running()) return;
  for (let k = 0; k < 3; k++) tone(520 + k * 90, k, 0.12, { type: 'square', gain: 0.065, hold: 0.03, filter: { freq: 2600 } });
}
export function held() {
  if (!running()) return;
  tone(700, 0, 0.42, { type: 'sawtooth', gain: 0.12, hold: 0.24, to: 150, filter: { freq: 2000 } });
}
export function lock(at = 0) {
  if (!running()) return;
  clack(at);
  tone(96, at + 0.02, 0.18, { gain: 0.4, to: 52 });
  tone(290, at + 0.02, 0.14, { type: 'triangle', gain: 0.3, to: 130 }); // så att det hörs i en liten högtalare
}
// De andra får sno låten: tre pukslag. En trumma har ingen ton som krockar med låten.
export function dare(at = 0) {
  if (!running()) return;
  for (const [f, d, len] of [[250, 0, 0.2], [250, 0.2, 0.2], [180, 0.48, 0.5]]) {
    tone(f, at + d, len, { type: 'triangle', gain: 0.5, attack: 0.004, hold: len * 0.2, to: f * 0.45 });
    hiss(at + d, len * 0.7, { gain: 0.16, type: 'bandpass', freq: f * 3.4, q: 0.8, attack: 0.003 });
  }
}
// Polletten: två klara toner.
export function coin(at = 0) {
  if (!running()) return;
  tone(988, at, 0.09, { type: 'square', gain: 0.07, filter: { freq: 5200 } });
  tone(1319, at + 0.08, 0.42, { type: 'square', gain: 0.07, filter: { freq: 5200 } });
}
export function siren(at = 0) {
  if (!running()) return;
  const wail = [1, 2, 3, 4, 5, 6].map((k) => [k % 2 ? 1050 : 560, k * 0.31]);
  tone(560, at, 1.95, { type: 'sawtooth', gain: 0.11, attack: 0.04, hold: 1.66, to: wail, filter: { freq: 2400 } });
}
// Hönan: fem kluck och ett kackel som far upp.
export function hen(at = 0) {
  if (!running()) return;
  const beak = { type: 'bandpass', freq: 1350, q: 0.9 };
  for (const [d, f] of [[0, 450], [0.19, 470], [0.36, 455], [0.62, 480], [0.76, 500]]) {
    tone(f, at + d, 0.12, { type: 'sawtooth', gain: 0.17, attack: 0.006, hold: 0.04, to: [[f * 1.25, 0.03], [f * 0.75, 0.12]], filter: beak });
    hiss(at + d, 0.05, { gain: 0.07, type: 'bandpass', freq: 1700, attack: 0.004 });
  }
  tone(480, at + 0.92, 0.62, { type: 'sawtooth', gain: 0.19, attack: 0.012, hold: 0.36, to: [[990, 0.09], [880, 0.2], [1040, 0.3], [560, 0.6]], filter: beak });
  hiss(at + 0.94, 0.4, { gain: 0.06, type: 'bandpass', freq: 2200, attack: 0.02 });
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
  for (const [d, len, f, to] of [[0, 0.13, 900, 2600], [0.14, 0.12, 2400, 700], [0.29, 0.34, 1900, 240]]) {
    hiss(at + d, len, { gain: 0.32, type: 'bandpass', freq: f, q: 1.4, attack: 0.01 });
    tone(f * 0.5, at + d, len, { type: 'sawtooth', gain: 0.09, hold: len * 0.4, to: to * 0.5, filter: { freq: 2600 } });
  }
}
// Det olåsta faller: skivorna slår i golvet efter varandra.
export function crash(at = 0) {
  if (!running()) return;
  for (let k = 0; k < 5; k++) {
    const g = 1 - k * 0.14;
    hiss(at + k * 0.13, 0.17, { gain: 0.42 * g, type: 'bandpass', freq: 800 + k * 280, q: 0.8, attack: 0.003 });
    hiss(at + k * 0.13 + 0.03, 0.07, { gain: 0.12 * g, type: 'highpass', freq: 3600, attack: 0.002 });
    tone(310 - k * 22, at + k * 0.13, 0.14, { type: 'triangle', gain: 0.34 * g, attack: 0.003, to: 120 });
  }
}

// En kort slinga i varje årtiondes klang. Spelas bara när ingen låt hörs i högtalaren.
const ERA = {
  50: (t) => { for (const [k, f] of [262, 330, 392, 440, 466, 440, 392, 330].entries()) { tone(f / 2, t + k * 0.13, 0.14, { type: 'triangle', gain: 0.24, hold: 0.04 }); tone(f, t + k * 0.13, 0.12, { type: 'triangle', gain: 0.12, hold: 0.03 }); if (k % 2) hiss(t + k * 0.13, 0.05, { gain: 0.09, type: 'highpass', freq: 4200, attack: 0.002 }); } },
  60: (t) => { for (const [d, c] of [[0, [294, 370, 440]], [0.36, [294, 370, 440]], [0.54, [330, 415, 494]], [0.9, [294, 370, 440]]]) for (const f of c) tone(f, t + d, 0.2, { type: 'square', gain: 0.055, hold: 0.06, filter: { freq: 1700 } }); },
  70: (t) => { for (let k = 0; k < 8; k++) { tone(k % 2 ? 220 : 110, t + k * 0.125, 0.12, { type: 'sawtooth', gain: 0.17, hold: 0.05, filter: { freq: 1500 } }); if (k % 2) hiss(t + k * 0.125, 0.05, { gain: 0.09, type: 'highpass', freq: 7000, attack: 0.002 }); } },
  80: (t) => { for (const [k, f] of [220, 262, 330, 440, 523, 440, 330, 262].entries()) tone(f, t + k * 0.12, 0.2, { type: 'sawtooth', gain: 0.08, hold: 0.06, filter: { freq: 2600 } }); hiss(t + 0.48, 0.22, { gain: 0.2, type: 'bandpass', freq: 1200, q: 0.7, attack: 0.002 }); },
  90: (t) => { for (const [d, c] of [[0, [349, 440, 523]], [0.19, [349, 440, 523]], [0.5, [392, 494, 587]], [0.75, [349, 440, 523]]]) { for (const f of c) tone(f, t + d, 0.16, { type: 'triangle', gain: 0.11, hold: 0.04 }); tone(58, t + d, 0.12, { gain: 0.35, to: 40 }); } },
  '00': (t) => { for (const [k, f] of [659, 784, 880, 784, 659, 784, 988, 880].entries()) tone(f, t + k * 0.11, 0.1, { type: 'square', gain: 0.06, hold: 0.04, filter: { freq: 4200 } }); },
  10: (t) => { for (const [k, f] of [440, 554, 659, 554, 740, 659].entries()) { tone(f, t + k * 0.16, 0.24, { type: 'triangle', gain: 0.13, attack: 0.004, hold: 0.03 }); if (k % 2) hiss(t + k * 0.16, 0.06, { gain: 0.12, type: 'bandpass', freq: 1800, attack: 0.002 }); } },
  20: (t) => { tone(55, t, 0.8, { gain: 0.42, hold: 0.2, to: 41 }); tone(165, t, 0.6, { type: 'triangle', gain: 0.16, hold: 0.15, to: 123 }); for (let k = 0; k < 9; k++) hiss(t + k * 0.1, 0.025, { gain: 0.1, type: 'highpass', freq: 8000, attack: 0.001 }); tone(622, t + 0.4, 0.45, { type: 'sine', gain: 0.14, hold: 0.12, to: 466 }); },
};
export function era(dec, at = 0) {
  if (running()) ERA[dec]?.(at);
}
