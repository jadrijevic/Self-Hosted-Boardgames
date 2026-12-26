// Föraren för Grottan i masstestet: hur kvällen förs framåt, hur någon krånglar och vad som alltid ska gälla.
export default {
  play(ctx) {
    const { room, send, admin, teamDev, chance } = ctx;
    const g = room.grottan;
    if (g.step === 'choose') {
      const id = g.inside[Math.floor(ctx.rnd() * g.inside.length)];
      const t = chance(0.3) ? 'home' : 'stay';
      return chance(0.8) && teamDev(id) ? send(teamDev(id).token, { t }) : admin({ t, team: id });
    }
    // Storbildens knapp gör samma sak som värdens vid ingången och i lägret.
    if ((g.step === 'intro' || g.step === 'camp') && chance(0.5)) return admin({ t: 'lok' });
    return admin({ t: 'next' });
  },
  junk: (pick) => pick([{ t: 'stay' }, { t: 'home' }, { t: 'home', team: 'rod' }, { t: 'next' }, { t: 'stay', team: '__proto__' }, { t: 'lok' }, { t: 'lok', team: 'rod' }]),
  check(room, before, views, own) {
    const out = [];
    const g = room.grottan;
    if (before) for (const [id, v] of Object.entries(before.tent)) if (g.tent[id] < v) out.push(`det burna hem minskade för ${id}: ${v} → ${g.tent[id]}`);
    for (const [id, v] of Object.entries(g.pack)) if (!(v >= 0)) out.push(`ryggsäcken är ${v} för ${id}`);
    if (g.step === 'choose' && !g.inside.length) out.push('ingen är kvar men lagen väljer');
    // Guldstatyn går bara till ett lag som går hem ensamt, och finns inte i första expeditionen.
    if (g.left.some((l) => l.gold) && g.left.length !== 1) out.push('guldstatyn gick till ett lag som inte gick hem ensamt');
    if (g.expedition === 0 && [...g.path, ...g.deck].some((c) => c.kind === 'staty')) out.push('en guldstaty i första expeditionen');
    if ([...g.path, ...g.deck].filter((c) => c.kind === 'staty').length > 1) out.push('fler än en guldstaty i leken');
    const risk = views[Object.keys(views)[0]]?.grottan.risk;
    if (risk !== undefined && !(risk >= 0 && risk <= 1)) out.push(`risken är ${risk}`);
    // Ett lags val syns bara för laget självt och värden tills alla har valt.
    for (const [team, v] of Object.entries(views)) {
      for (const [id, c] of Object.entries(v.grottan.choices)) if (c && c !== 'valt' && id !== team) out.push(`ett annat lags val syns för ${team}`);
    }
    return out;
  },
  snap: (room) => ({ tent: { ...room.grottan.tent } }),
};
