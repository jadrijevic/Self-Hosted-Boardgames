// Föraren för Rummet svarar i masstestet: hur kvällen förs framåt, hur någon krånglar och vad som alltid ska gälla.
export default {
  play(ctx) {
    const { room, send, admin, teamDev, chance, rnd } = ctx;
    const g = room.rummet;
    if (g.step === 'guess') {
      const open = Object.keys(g.guesses).filter((id) => !g.guesses[id].locked);
      const id = open[Math.floor(rnd() * open.length)];
      const value = Math.floor(rnd() * (g.people + 1));
      const dev = teamDev(id);
      if (dev && chance(0.8)) { send(dev.token, { t: 'guess', value }); return send(dev.token, { t: 'lockGuess' }); }
      admin({ t: 'guess', team: id, value });
      return admin({ t: 'lockGuess', team: id });
    }
    if (g.step === 'hands' && chance(0.5)) return admin({ t: 'count', value: Math.floor(rnd() * (g.people + 1)) });
    if (g.step === 'score' && chance(0.1)) return admin({ t: 'recount' });
    if (g.step === 'intro' && chance(0.3)) return admin({ t: 'setPeople', value: 2 + Math.floor(rnd() * 39) });
    return admin({ t: 'next' });
  },
  junk: (pick) => pick([{ t: 'guess', value: 3 }, { t: 'guess', value: 99 }, { t: 'lockGuess' }, { t: 'count', value: 2 }, { t: 'swap' }, { t: 'recount' }, { t: 'setPeople', value: 1 }, { t: 'lockGuess', team: '__proto__' }]),
  check(room, before, views) {
    const out = [];
    const g = room.rummet;
    if (before) for (const [id, v] of Object.entries(before.scores)) if (g.scores[id] < v) out.push(`poängen minskade för ${id}`);
    for (const x of Object.values(g.guesses)) if (!(x.value >= 0 && x.value <= g.people)) out.push(`gissning utanför 0–${g.people}: ${x.value}`);
    if (g.step === 'guess') {
      for (const [team, v] of Object.entries(views)) {
        for (const [id, x] of Object.entries(v.rummet.guesses)) if (id !== team && x.value !== null) out.push(`ett annat lags gissning syns för ${team}`);
      }
    }
    return out;
  },
  snap: (room) => ({ scores: { ...room.rummet.scores } }),
};
