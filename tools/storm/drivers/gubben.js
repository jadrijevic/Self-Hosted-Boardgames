// Föraren för Gubben i masstestet: hur kvällen förs framåt, hur någon krånglar och vad som alltid ska gälla.
export default {
  play(ctx) {
    const { room, send, admin, teamDev, chance, pick, rnd } = ctx;
    const g = room.gubben;
    const ids = room.teams.map((t) => t.id);
    const id = ids[Math.floor(rnd() * ids.length)];
    const dev = teamDev(id);
    const as = (m) => (dev && chance(0.85) ? send(dev.token, m) : admin({ ...m, team: id }));
    if (g.step === 'draw') {
      if (chance(0.6)) return as({ t: 'stroke', points: Array.from({ length: 2 * (2 + Math.floor(rnd() * 40)) }, (_, i) => Math.floor(rnd() * (i % 2 ? 601 : 1001))) });
      return as({ t: pick(['donePart', 'donePart', 'undoStroke', 'clearPart']) });
    }
    if (g.step === 'guess' && chance(0.85)) {
      const shown = ids[g.showing];
      const k = Math.floor(rnd() * 3);
      return as({ t: 'answer', part: k, word: g.options[shown][k][Math.floor(rnd() * 4)] });
    }
    return admin({ t: 'next' });
  },
  junk: (pick) => pick([{ t: 'stroke', points: [1, 2, 3] }, { t: 'stroke', points: [0, 0, 1000, 600] }, { t: 'donePart' }, { t: 'answer', part: 0, word: 'katt' }, { t: 'answer', part: '__proto__' }, { t: 'undoStroke' }, { t: 'clearPart' }]),
  check(room, before, views, stage) {
    const out = [];
    const g = room.gubben;
    if (before) for (const [id, v] of Object.entries(before.scores)) if (g.scores[id] < v) out.push(`poängen minskade för ${id}`);
    for (const [id, parts] of Object.entries(g.drawings)) for (const p of parts) if (p.reduce((n, x) => n + x.length / 2, 0) > 2500) out.push(`delen är för stor för ${id}`);
    // Ett lags ord syns inte för andra lag medan det ritas, och inte för någon före avslöjandet.
    if (['draw', 'guess'].includes(g.step)) {
      for (const [team, v] of Object.entries(views)) {
        for (const other of Object.keys(g.words)) {
          if (other === team && g.step === 'draw') continue;
          const word = g.words[other][g.part];
          if (g.step === 'draw' && v.gubben.word === word) out.push(`ett annat lags ord syns för ${team}`);
        }
        if (g.step === 'guess' && v.gubben.words) out.push(`orden syns före avslöjandet för ${team}`);
      }
      if (stage.gubben.words || stage.gubben.word) out.push('orden syns på storbilden för tidigt');
    }
    return out;
  },
  snap: (room) => ({ scores: { ...room.gubben.scores } }),
};
