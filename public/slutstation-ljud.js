// Storbildens ljud i Slutstation, gjorda i webbläsaren med Web Audio. Inga ljudfiler.
// Webbläsaren släpper fram ljud först efter ett tryck på sidan. Vilket tryck som helst räcker.

let ctx = null;
let out = null;
let noiseBuf = null;
let muted = false;

// Finns det flera surfplattor låter en i taget. De andra är tysta (se platta.js).
export function mute(on) {
  muted = on;
  if (out) out.gain.value = on ? 0 : 0.55;
}

export function audio() {
  if (typeof window === 'undefined') return null;
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    out = ctx.createGain();
    out.gain.value = muted ? 0 : 0.55;
    out.connect(ctx.destination);
  }
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  return ctx;
}
// Ett tryck eller en tangent släpper fram ljudet. Det som bara visas medan ljudet är av tas då bort.
function unlock() {
  audio();
  for (const el of document.querySelectorAll('[data-ljud-av]')) el.remove();
}
if (typeof document !== 'undefined') {
  document.addEventListener('pointerdown', unlock, { capture: true });
  document.addEventListener('keydown', unlock, { capture: true });
}

export const running = () => !muted && audio()?.state === 'running';

function noise(c) {
  if (!noiseBuf) {
    noiseBuf = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  return noiseBuf;
}

// En ton med en enkel kurva: snabb början och en avklingning. at är sekunder från nu.
export function tone(freq, at, dur, { type = 'sine', gain = 0.3, attack = 0.01, to = null, filter = null } = {}) {
  const c = audio();
  if (!c) return;
  const t = c.currentTime + at;
  const o = c.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  let node = o;
  if (filter) {
    const f = c.createBiquadFilter();
    f.type = filter.type ?? 'lowpass';
    f.frequency.value = filter.freq;
    f.Q.value = filter.q ?? 0.7;
    o.connect(f);
    node = f;
  }
  node.connect(g).connect(out);
  o.start(t);
  o.stop(t + dur + 0.05);
}

// Brus genom ett filter: rälsdunk, virvel, gnissel.
export function hiss(at, dur, { gain = 0.2, type = 'lowpass', freq = 400, q = 0.7, attack = 0.005 } = {}) {
  const c = audio();
  if (!c) return;
  const t = c.currentTime + at;
  const src = c.createBufferSource();
  src.buffer = noise(c);
  const f = c.createBiquadFilter();
  f.type = type;
  f.frequency.value = freq;
  f.Q.value = q;
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(f).connect(g).connect(out);
  src.start(t, Math.random());
  src.stop(t + dur + 0.05);
}

// Ångvisslan när tåget går.
export function whistle(at = 0) {
  if (!running()) return;
  for (const f of [523, 659, 784]) tone(f, at, 1.5, { type: 'sawtooth', gain: 0.06, attack: 0.12, to: f * 1.02, filter: { freq: 2200 } });
  hiss(at, 1.4, { gain: 0.05, type: 'bandpass', freq: 2500, q: 1.5, attack: 0.1 });
}

// Ett "da-dumm" från rälsskarvarna.
export function chug(at = 0) {
  if (!running()) return;
  hiss(at, 0.12, { gain: 0.12, freq: 380 });
  hiss(at + 0.17, 0.14, { gain: 0.15, freq: 320 });
}

// Ding-dong, som i högtalarna på en station.
export function dingdong(at = 0) {
  if (!running()) return;
  tone(659.25, at, 1.1, { gain: 0.22 });
  tone(1318.5, at, 0.5, { gain: 0.04 });
  tone(523.25, at + 0.55, 1.4, { gain: 0.22 });
  tone(1046.5, at + 0.55, 0.6, { gain: 0.04 });
}

// Nödbromsen: gnissel och en duns.
export function screech(at = 0) {
  if (!running()) return;
  tone(2900, at, 1.2, { type: 'triangle', gain: 0.07, to: 2100 });
  tone(3400, at + 0.05, 1.0, { type: 'sine', gain: 0.04, to: 2600 });
  hiss(at, 1.1, { gain: 0.09, type: 'bandpass', freq: 3200, q: 4 });
  tone(70, at + 0.9, 0.35, { gain: 0.35, to: 45 });
}

// Trumvirvel som blir tätare, och en fanfar när den är slut.
export function drumroll(at = 0, dur = 1.5) {
  if (!running()) return;
  let t = 0;
  let step = 0.09;
  while (t < dur) {
    hiss(at + t, 0.06, { gain: 0.09 + (t / dur) * 0.1, type: 'bandpass', freq: 1700, q: 0.8 });
    t += step;
    step = Math.max(0.035, step * 0.93);
  }
}
export function fanfare(at = 0) {
  if (!running()) return;
  const notes = [[523.25, 0, 0.16], [659.25, 0.15, 0.16], [783.99, 0.3, 0.16], [1046.5, 0.45, 0.9]];
  for (const [f, d, len] of notes) {
    tone(f, at + d, len + 0.2, { type: 'sawtooth', gain: 0.08, attack: 0.02, filter: { freq: 2400 } });
    tone(f / 2, at + d, len + 0.2, { type: 'square', gain: 0.03, attack: 0.02, filter: { freq: 1200 } });
  }
  hiss(at + 0.45, 1.2, { gain: 0.05, type: 'highpass', freq: 5000 });
}

// En bokstav på flipptavlan.
export function clack(at = 0) {
  if (!running()) return;
  hiss(at, 0.035, { gain: 0.12, type: 'highpass', freq: 1800 });
}

// En klocka för ett lag som hade rätt.
export function chime(at = 0) {
  if (!running()) return;
  tone(1318.5, at, 0.9, { gain: 0.12 });
  tone(1975.5, at, 0.7, { gain: 0.06 });
  tone(2637, at + 0.02, 0.4, { gain: 0.03 });
}

// Tågens tut i ställningen.
export function toot(at = 0) {
  if (!running()) return;
  for (const f of [440, 554]) tone(f, at, 0.45, { type: 'square', gain: 0.04, attack: 0.03, filter: { freq: 1400 } });
}
