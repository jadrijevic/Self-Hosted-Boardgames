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

// ---- auktionen, scenen och publiken ----

// En klubba mot en träplatta. Ett hårdare slag har mer botten.
export function gavel(at = 0, gain = 0.6) {
  if (!running()) return;
  hiss(at, 0.05, { gain: gain * 0.7, type: 'bandpass', freq: 1800, q: 1.2, attack: 0.002 });
  tone(210, at, 0.13, { gain, to: 95, attack: 0.002 });
  tone(98, at, 0.22, { gain: gain * 0.6, to: 60, attack: 0.002 });
}

// En klocka för varje bud. Den stiger för varje bud i rad.
export function bell(at = 0, n = 0) {
  if (!running()) return;
  const f = 523 * 2 ** (Math.min(14, n) / 12);
  for (const [k, g] of [[1, 0.16], [2.01, 0.07], [3.02, 0.03]]) tone(f * k, at, 0.7 / k + 0.1, { gain: g, attack: 0.003 });
}

// Tre mörka blåsackord: någon synar.
export function dundundun(at = 0) {
  if (!running()) return;
  [[196, 0, 0.32], [185, 0.36, 0.32], [139, 0.74, 1.3]].forEach(([f, d, len]) => {
    for (const k of [1, 1.19, 1.5]) tone(f * k, at + d, len, { type: 'sawtooth', gain: 0.13, attack: 0.02, filter: { freq: 1500 } });
    tone(f / 2, at + d, len, { gain: 0.3, attack: 0.01 });
  });
}

// Publiken drar efter andan, eller suckar.
export function gasp(at = 0, down = false) {
  if (!running()) return;
  for (const [f, q, g] of [[620, 5, 0.22], [1150, 7, 0.12], [2500, 6, 0.05]]) hiss(at, down ? 1.1 : 0.7, { gain: g, type: 'bandpass', freq: down ? f * 0.8 : f, q, attack: down ? 0.18 : 0.32 });
}

// Applåder: många händer, tätast i början.
export function applause(at = 0, seconds = 2.5, gain = 0.09) {
  if (!running()) return;
  const n = Math.round(seconds * 34);
  for (let k = 0; k < n; k++) {
    const t = seconds * (k / n) ** 1.25;
    hiss(at + t + Math.random() * 0.05, 0.045, { gain: gain * (0.5 + Math.random() * 0.7) * (1 - (t / seconds) * 0.6), type: 'bandpass', freq: 900 + Math.random() * 1500, q: 1.4, attack: 0.002 });
  }
  hiss(at, seconds, { gain: 0.03, type: 'bandpass', freq: 1500, q: 0.5, attack: 0.1 });
}

// Den ledsna trombonen, för ett försök som inte räckte.
export function trombone(at = 0) {
  if (!running()) return;
  [[233, 0, 0.36], [220, 0.4, 0.36], [208, 0.8, 0.36], [196, 1.2, 1.2]].forEach(([f, d, len], i) => {
    tone(f, at + d, len, { type: 'sawtooth', gain: 0.17, attack: 0.05, to: i === 3 ? f * 0.86 : f * 0.99, filter: { freq: 900 } });
  });
}

// Nedräkningens pip. Det sista är ljusare och längre.
export function beep(at = 0, last = false) {
  if (!running()) return;
  tone(last ? 1047 : 523, at, last ? 0.6 : 0.16, { type: 'square', gain: 0.08, filter: { freq: 2600 } });
}

// Ett plupp för varje som räknas. Tonen stiger mot budet.
export function plopp(at = 0, share = 0) {
  if (!running()) return;
  tone(392 * 2 ** share, at, 0.18, { type: 'triangle', gain: 0.22, attack: 0.003, to: 392 * 2 ** share * 1.12 });
}

// Pukor och cymbal när ridån går upp.
export function curtain(at = 0) {
  if (!running()) return;
  drumroll(at, 0.8);
  tone(98, at + 0.85, 0.9, { gain: 0.5, to: 62, attack: 0.004 });
  hiss(at + 0.85, 1.6, { gain: 0.12, type: 'highpass', freq: 5000, attack: 0.004 });
}

// En enkel discotakt i 118 slag i minuten, så länge som sägs.
export function disco(at = 0, seconds = 20) {
  if (!running()) return;
  const beat = 60 / 118;
  const bass = [110, 110, 131, 98, 110, 110, 147, 131];
  for (let k = 0; k * beat < seconds; k++) {
    const t = at + k * beat;
    tone(150, t, 0.16, { gain: 0.5, to: 45, attack: 0.002 });
    hiss(t + beat / 2, 0.06, { gain: 0.09, type: 'highpass', freq: 7000 });
    if (k % 2) hiss(t, 0.14, { gain: 0.16, type: 'bandpass', freq: 1700, q: 0.8 });
    const f = bass[Math.floor(k / 2) % bass.length];
    for (const d of [0, 0.5, 0.75]) tone(f * (d ? 2 : 1), t + beat * d, beat * 0.22, { type: 'square', gain: 0.1, filter: { freq: 700 } });
    if (k % 4 === 0) for (const m of [4, 4.8, 6]) tone(f * m, t, beat * 1.6, { type: 'sawtooth', gain: 0.022, attack: 0.02, filter: { freq: 2400 } });
  }
}

// ---- serierutorna ----

// En smäll, när en stjärna med text slår upp: trumma, cymbal och en kort blåsstöt.
export function pow(at = 0, gain = 0.5) {
  if (!running()) return;
  tone(165, at, 0.3, { gain, to: 46, attack: 0.002 });
  hiss(at, 0.55, { gain: gain * 0.3, type: 'highpass', freq: 3200, attack: 0.002 });
  for (const f of [233, 294, 349, 466]) tone(f, at + 0.01, 0.34, { type: 'sawtooth', gain: gain * 0.15, attack: 0.008, filter: { freq: 2300 } });
}

// En fjäder som svänger ut.
export function boing(at = 0) {
  if (!running()) return;
  tone(130, at, 0.12, { type: 'triangle', gain: 0.24, attack: 0.004, to: 420 });
  for (let k = 0; k < 8; k++) tone(k % 2 ? 250 : 420, at + 0.12 + k * 0.065, 0.075, { type: 'triangle', gain: 0.2 * (1 - k / 9), attack: 0.008, to: k % 2 ? 420 : 250 });
}

// Ett pop för varje person som räcker upp handen. Tonen går uppåt i en glad skala.
const HAPPY = [0, 2, 4, 7, 9];
export function pop(at = 0, n = 1) {
  if (!running()) return;
  const k = Math.max(0, n - 1);
  const f = 330 * 2 ** ((HAPPY[k % 5] + 12 * Math.min(2, Math.floor(k / 5))) / 12);
  tone(f * 0.6, at, 0.05, { gain: 0.3, attack: 0.002, to: f });
  tone(f, at + 0.035, 0.22, { type: 'triangle', gain: 0.24, attack: 0.003 });
}

// En gonggong: det blir mörkt.
export function gong(at = 0) {
  if (!running()) return;
  for (const [f, g, d] of [[92, 0.34, 3.2], [138, 0.2, 2.6], [197, 0.13, 2.1], [276, 0.08, 1.6], [391, 0.04, 1.1]]) tone(f, at, d, { gain: g, attack: 0.02, to: f * 0.985 });
  hiss(at, 0.9, { gain: 0.05, type: 'bandpass', freq: 900, q: 0.8, attack: 0.01 });
}

// Det ljusnar igen: en harpa uppåt.
export function wake(at = 0) {
  if (!running()) return;
  [392, 494, 587, 784, 988, 1175, 1568].forEach((f, k) => tone(f, at + k * 0.075, 0.7, { type: 'triangle', gain: 0.1, attack: 0.004 }));
}

// ---- ritblocket ----

// En penna mot papper: några snabba streck fram och tillbaka. n varierar tonen, så att inget streck låter lika.
export function scribble(at = 0, n = 0) {
  if (!running()) return;
  for (let k = 0; k < 4; k++) hiss(at + k * 0.07, 0.065, { gain: 0.07 + (k % 2) * 0.03, type: 'bandpass', freq: 2300 + ((n * 7 + k * 5) % 6) * 320, q: 2.4, attack: 0.012 });
}

// Ett blad som vänds.
export function flip(at = 0) {
  if (!running()) return;
  hiss(at, 0.16, { gain: 0.12, type: 'bandpass', freq: 2100, q: 0.7, attack: 0.09 });
  hiss(at + 0.14, 0.12, { gain: 0.16, type: 'bandpass', freq: 900, q: 0.8, attack: 0.004 });
}

// En plump eller en tomat som landar: blött och tungt, med stänk efteråt.
export function splat(at = 0, gain = 1) {
  if (!running()) return;
  tone(240, at, 0.2, { gain: 0.5 * gain, to: 48, attack: 0.002 });
  hiss(at, 0.26, { gain: 0.34 * gain, freq: 900, attack: 0.003 });
  hiss(at + 0.03, 0.18, { gain: 0.14 * gain, type: 'bandpass', freq: 1700, q: 2.5, attack: 0.01 });
  [[620, 0.2], [820, 0.29], [540, 0.4]].forEach(([f, d]) => tone(f, at + d, 0.06, { gain: 0.12 * gain, attack: 0.002, to: f * 1.7 }));
}

// Publiken klappar i takt när den har väntat länge: många händer, ett slag.
export function clap(at = 0, gain = 0.42) {
  if (!running()) return;
  for (let k = 0; k < 11; k++) hiss(at + Math.random() * 0.045, 0.09, { gain: gain * (0.5 + Math.random() * 0.6), type: 'bandpass', freq: 850 + Math.random() * 1500, q: 1.3, attack: 0.002 });
}

// En stämpel i bordet. ok ger en ljus klang efter slaget.
export function stamp(at = 0, ok = false) {
  if (!running()) return;
  tone(150, at, 0.11, { gain: 0.5, to: 70, attack: 0.002 });
  hiss(at, 0.05, { gain: 0.22, type: 'bandpass', freq: 1300, q: 1, attack: 0.002 });
  if (ok) { tone(880, at + 0.05, 0.3, { type: 'triangle', gain: 0.16, attack: 0.004 }); tone(1319, at + 0.12, 0.4, { type: 'triangle', gain: 0.13, attack: 0.004 }); }
}

// Ett hjärta: två ljusa plingar, högre ju fler hjärtan.
export function heart(at = 0, n = 1) {
  if (!running()) return;
  const f = 784 * 2 ** (Math.min(8, n) / 12);
  tone(f, at, 0.16, { type: 'triangle', gain: 0.16, attack: 0.004 });
  tone(f * 1.5, at + 0.09, 0.3, { type: 'triangle', gain: 0.14, attack: 0.004 });
}
