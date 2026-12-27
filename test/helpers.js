// Hjälpfunktioner som testerna delar: ett rum med mobiler och en slump som går att upprepa.

import WebSocket from 'ws';
import { newRoom, addDevice, apply } from '../server/room.js';

// Slump som går att upprepa, så att testerna ger samma kväll varje gång.
export function seeded(seed = 1) {
  let x = seed;
  return () => {
    x = (x * 1664525 + 1013904223) % 4294967296;
    return x / 4294967296;
  };
}

// Ett rum med en mobil per lag och en i publiken.
export function setup(teamCount = 4, seed = 1) {
  const room = newRoom(teamCount);
  const rng = seeded(seed);
  for (const t of room.teams) {
    addDevice(room, `tok-${t.id}`, `dev-${t.id}`);
    apply(room, `tok-${t.id}`, { t: 'choose', role: 'team', team: t.id });
  }
  addDevice(room, 'tok-aud', 'dev-aud');
  apply(room, 'tok-aud', { t: 'choose', role: 'audience' });
  let now = 1_000_000;
  const admin = (msg) => apply(room, null, msg, true, now, rng);
  const as = (who, msg) => apply(room, `tok-${who}`, msg, false, now, rng);
  const clock = { get now() { return now; }, add(ms) { now += ms; } };
  return { room, rng, admin, as, clock };
}

// En skärm eller mobil mot en riktig server. next väntar på nästa meddelande som uppfyller villkoret.
export function client(port, hello) {
  const ws = new WebSocket(`ws://127.0.0.1:${port}/ws`);
  const seen = [];
  const waiting = [];
  ws.on('message', (raw) => {
    const m = JSON.parse(raw.toString());
    seen.push(m);
    for (const w of [...waiting]) if (w.test(m)) { waiting.splice(waiting.indexOf(w), 1); w.resolve(m); }
  });
  const next = (pred) => new Promise((resolve, reject) => {
    const w = { test: pred, resolve };
    waiting.push(w);
    setTimeout(() => reject(new Error('fick inget svar i tid')), 2000);
  });
  const ready = new Promise((resolve) => ws.on('open', () => { ws.send(JSON.stringify({ t: 'hello', ...hello })); resolve(); }));
  return { ws, seen, next, ready, send: (m) => ws.send(JSON.stringify(m)) };
}
