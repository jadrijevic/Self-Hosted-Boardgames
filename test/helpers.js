// Hjälpfunktioner som testerna delar: ett rum med mobiler och en slump som går att upprepa.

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
