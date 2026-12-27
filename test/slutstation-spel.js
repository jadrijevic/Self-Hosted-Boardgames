// En kväll med Slutstation som reglernas och skärmarnas tester delar.

import assert from 'node:assert/strict';
import { setup } from './helpers.js';
import { tick, viewFor } from '../server/room.js';
import { sixAt } from '../games/slutstation/ledtradar.js';

// Ett spel som har börjat. set är inställningarna i lobbyn, och folk är namnen i varje lag.
export function game({ teams = 2, seed = 2, set = [], folk = null } = {}) {
  const g = setup(teams, seed);
  g.admin({ t: 'setGame', game: 'slutstation' });
  for (const msg of set) assert.equal(g.admin(msg), null);
  const ids = g.room.teams.map((t) => t.id);
  if (folk) ids.forEach((id, i) => folk[i].forEach((name) => assert.equal(g.as(id, { t: 'person', name }), null)));
  assert.equal(g.admin({ t: 'start' }), null);
  const out = { ...g, ids, get s() { return g.room.slutstation; } };
  // Klockan går till nästa gång något händer av sig självt.
  out.wait = () => { g.clock.add(Math.max(0, out.s.endsAt - g.clock.now)); tick(g.room, g.clock.now, g.rng); };
  // Värden trycker tills villkoret är uppfyllt.
  out.until = (ok) => { for (let i = 0; !ok(out.s); i++) { assert.ok(i < 300, 'kom aldrig dit'); g.admin({ t: 'next' }); } };
  // Hela läget som en sida får det: plattan (null), en mobil eller värden. Alla mobiler är anslutna om inget annat är sagt.
  const on = () => new Set(Object.entries(g.room.devices).filter(([, d]) => !g.room.online || g.room.online.includes(d.id)).map(([token]) => token));
  out.state = (who) => ({ ...viewFor(g.room, who == null || who === 'admin' ? null : `tok-${who}`, who == null ? 'stage' : who === 'admin' ? 'admin' : 'player', on()), now: g.clock.now });
  out.see = (who) => out.state(who).slutstation;
  out.right = () => out.s.trip.id;
  out.wrong = () => {
    const { trip, station } = out.s;
    if (trip.kind === 'barn') return trip.tickets.find((id) => id !== trip.id && !trip.clues.slice(0, station).some((c) => c.rules.includes(id)));
    return (sixAt(trip, station) ?? ['rom', 'oslo']).find((id) => id !== trip.id); // från den tredje stationen går det bara att välja bland sex
  };
  // Laget bromsar, väljer och trycker klart.
  out.ticket = (team, ok = true) => {
    assert.equal(g.as(team, { t: 'brake' }), null);
    assert.equal(g.as(team, { t: 'pick', id: ok ? out.right() : out.wrong() }), null);
    assert.equal(g.as(team, { t: 'done' }), null);
  };
  return out;
}
export const vuxna = [{ t: 'setLage', lage: 'vuxen' }];
export const barnen = [{ t: 'setLage', lage: 'barn' }];
