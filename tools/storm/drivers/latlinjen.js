// Föraren för Låtlinjen i masstestet: hur kvällen förs framåt, hur någon krånglar och vad som alltid ska gälla.
import { LATAR } from '../../../games/latlinjen/latar.js';

export default {
  // Varannan kväll med högtalare. Då kan låten också tystna och visas som text mitt i.
  // Varannan kväll spelas en i taget, med stöld.
  lobby({ room, admin, chance, pick }) {
    admin({ t: 'setLage', lage: pick(['blandat', 'vuxen', 'barn']) });
    admin({ t: 'setMal', n: pick([6, 8, 10]) });
    if (chance(0.7)) admin({ t: 'setSteal', on: chance(0.5) }); // annars beror det på hur många lagen är
    admin({ t: 'setTempo', tempo: pick(['lugn', 'snabb', 'hets']) });
    // Var tredje kväll med familjens foton, några utan plats. Då spelar ingen högtalare.
    if (chance(0.33)) {
      room.fotokort = Array.from({ length: 30 }, (_, k) => ({ f: `stormfoto${k}`, y: 2016 + (k % 11), plats: k % 5 ? ['Arnö', 'Åmål', 'Rovinj', 'Säffle', 'Göteborg'][k % 5] : undefined }));
      admin({ t: 'setKort', kort: 'foton' });
    } else admin({ t: 'setKort', kort: 'latar' });
    if (!chance(0.5)) return;
    room.speakers = [{ id: 'media_player.koket', name: 'Köket', area: null, lights: [] }];
    admin({ t: 'setHogtalare', id: 'media_player.koket' });
  },
  play(ctx) {
    const { room, send, admin, teamDev, chance, pick, rnd } = ctx;
    const g = room.latlinjen;
    const tokens = Object.keys(room.devices);
    // Någon av mobilerna i laget, eller värden åt laget.
    const as = (id, m) => {
      const mine = tokens.filter((k) => room.devices[k].role === 'team' && room.devices[k].team === id);
      return mine.length && chance(0.85) ? send(pick(mine), m) : admin({ ...m, team: id });
    };
    const gap = (id) => Math.floor(rnd() * ((g.lines[id]?.length ?? 0) + 1));
    const watcher = tokens.find((k) => room.devices[k].role === 'audience');
    if (['listen', 'steal'].includes(g.step)) {
      if (chance(0.03)) return admin({ t: pick(['replay', 'skip', ...(g.step === 'steal' ? ['next'] : [])]) });
      if (g.music && chance(0.04)) return admin({ t: 'ljud', ok: false });
      if (g.steal && watcher && chance(0.08)) return send(watcher, pick([{ t: 'place', slot: gap(g.spot) }, { t: 'rush' }]));
      if (g.steal && chance(0.06)) return as(pick(Object.keys(g.picks)), { t: 'rush' }); // också laget i tur försöker
    }
    if (g.step === 'listen') {
      const open = Object.keys(g.picks).filter((id) => !g.picks[id].locked);
      const id = g.steal && chance(0.6) ? g.spot : pick(open.length ? open : Object.keys(g.picks));
      const p = g.picks[id];
      const line = g.steal ? g.spot : id;
      if (g.options.length && p.artist == null && chance(0.4)) return as(id, { t: 'artist', name: pick(g.options) });
      // Lagen som väntar gissar i smyg, och försöker ibland i otid.
      if (g.steal && id !== g.spot) return as(id, pick([{ t: 'place', slot: gap(line) }, { t: 'place', slot: gap(line) }, { t: 'lock' }, { t: 'steal', slot: 0 }, { t: 'pass' }, { t: 'buy', on: true }]));
      if (p.locking && chance(0.4)) return as(id, { t: 'hold' });
      if ((g.tokens[id] ?? 0) >= 3 && chance(0.25)) return as(id, { t: 'buy', on: chance(0.8) });
      if ((p.slot == null && !p.buy) || chance(0.3)) return as(id, { t: 'place', slot: gap(line) }); // röstar, eller ångrar sig
      return as(id, { t: 'lock' });
    }
    if (g.step === 'steal') {
      const id = pick(Object.keys(g.picks));
      if (g.options.length && g.picks[id].artist == null && chance(0.25)) return as(id, { t: 'artist', name: pick(g.options) });
      // Också laget i tur och lag som redan har valt försöker, och platser som är tagna eller inte finns.
      return as(id, pick([{ t: 'pass' }, { t: 'steal' }, { t: 'place', slot: gap(g.spot) }, { t: 'steal', slot: Math.floor(rnd() * ((g.lines[g.spot]?.length ?? 0) + 2)) }]));
    }
    // Rätt svar: laget i tur röstar. Andra lag försöker, eller hetsar. Värden väljer åt laget, eller går bara vidare.
    if (g.step === 'reveal' && g.choice === 'pick' && chance(0.85)) {
      if (chance(0.15)) return watcher && chance(0.3) ? send(watcher, { t: 'rush' }) : as(pick(Object.keys(g.picks)), { t: 'rush' });
      const dev = teamDev(chance(0.85) ? g.spot : pick(Object.keys(g.picks)));
      const m = { t: pick(['more', 'bank']) };
      return dev && chance(0.85) ? as(room.devices[dev.token].team, m) : admin(m);
    }
    if (g.step === 'reveal' && chance(0.2)) return admin({ t: pick(['lok', 'replay']) });
    if (g.step === 'reveal' && g.steal && chance(0.5)) return as(pick(Object.keys(g.picks)), { t: 'ready' }); // rätt lag och fel lag, också för tidigt
    if (g.step === 'intro' && chance(0.3)) return admin({ t: 'lok' });
    return admin({ t: 'next' });
  },
  junk: (pick) => pick([{ t: 'place', slot: 0 }, { t: 'place', slot: 99 }, { t: 'place', slot: 1.5 }, { t: 'place', slot: '1' }, { t: 'artist', name: 'ABBA' }, { t: 'artist', name: '__proto__' }, { t: 'hold' }, { t: 'rush' }, { t: 'rush', team: 'rod' }, { t: 'buy', on: true }, { t: 'buy', on: false }, { t: 'lock' }, { t: 'lock', team: '__proto__' }, { t: 'replay' }, { t: 'skip' }, { t: 'lok' }, { t: 'ljud', ok: false }, { t: 'setMal', n: 7 }, { t: 'steal', slot: 0 }, { t: 'steal', slot: 99 }, { t: 'steal', slot: '1' }, { t: 'steal', slot: 0, team: '__proto__' }, { t: 'pass' }, { t: 'pass', team: 'constructor' }, { t: 'setSteal', on: true }, { t: 'setSteal', on: 'ja' }, { t: 'setKort', kort: 'foton' }, { t: 'setKort', kort: '__proto__' }, { t: 'setTempo', tempo: 'hets' }, { t: 'setTempo', tempo: '__proto__' }]),
  check(room, before, views, stage) {
    const out = [];
    const g = room.latlinjen;
    const year = (i) => (g.cards ?? LATAR)[i].year;
    const fits = (line, slot, y) => slot != null && (slot === 0 || year(line[slot - 1]) <= y) && (slot === line.length || y <= year(line[slot]));
    if (before && before.steal !== g.steal) out.push('sättet att spela ändrades mitt i spelet');
    // Bildfrågan: fyra bilder, den rätta är med, och bara när barnen är med och musiken går att höra.
    if (g.pics && g.song != null && (g.foto || !g.music || room.settings.lage === 'vuxen' || g.options.length !== 4 || !g.options.includes(LATAR[g.song].bild))) out.push(`bildfrågan är fel: ${g.options.join(', ')}`);
    if (g.step === 'reveal') for (const [id, r] of Object.entries(g.result)) if (r.token && (!r.artist || (g.steal && !r.quiz))) out.push(`${id} fick en pollett utan att ha svarat rätt på en fråga som gav en`);
    if (g.steal && g.step !== 'intro' && g.step !== 'end') {
      const ids = room.teams.map((t) => t.id);
      if (!ids.includes(g.spot)) out.push(`laget i tur finns inte: ${g.spot}`);
      if (g.loose.some((i) => !g.lines[g.spot].includes(i))) out.push('en olåst låt ligger inte i linjen hos laget i tur');
      // Det låsta kan aldrig försvinna.
      for (const id of ids) if (before?.locked?.[id]?.some((i) => !g.lines[id].includes(i))) out.push(`${id} förlorade en låst låt`);
      // Högst en låt delas ut per låt som spelas.
      const total = Object.values(g.lines).reduce((a, l) => a + l.length, 0);
      if (before && total > before.total + 1) out.push(`fler än en låt delades ut: ${before.total} → ${total}`);
      const slots = ids.map((id) => g.picks[id]?.slot).filter(Number.isInteger);
      // Hetsen: varje lag och publiken högst en gång per tur, aldrig laget i tur självt.
      if (new Set(g.rushed).size !== g.rushed.length || g.rushed.includes(g.spot)) out.push(`hetsen är fel: ${g.rushed.join(', ')}`);
      if (g.rushes > 2) out.push(`hetsad ${g.rushes} gånger på samma låt`);
      if (g.endsAt != null && !(g.total > 0)) out.push('klockan går utan att ha en hel tid');
      // Lagets plats är den flest har röstat på, om laget inte köper låten.
      const sp = g.picks[g.spot];
      const votes = Object.entries(sp?.votes ?? {});
      const want = (id) => votes.filter(([, v]) => v.id === id).reduce((n, [dev]) => n + Math.max(1, room.people.filter((p) => p.team && p.dev === dev).length), 0);
      if (g.step === 'listen' && !sp.buy && votes.length && want(sp.slot) < Math.max(...votes.map(([, v]) => want(v.id)))) out.push('platsen är inte den som flest har röstat på');
      if (sp?.locking && sp.locked) out.push('en låst plats är på väg att låsas');
      if (g.step === 'steal' && new Set(slots).size !== slots.length) out.push('två lag ligger på samma plats');
      for (const id of ids) {
        const p = g.picks[id] ?? {};
        if (g.step === 'listen' && id !== g.spot && (p.slot != null || p.buy || p.locked)) out.push(`${id} lade fast det inte står i tur`);
        if (p.artist != null && !p.quiz && !g.pics) out.push(`${id} gissade artisten utan att få`);
      }
      if (g.step === 'listen' || g.step === 'steal') {
        for (const v of [...Object.values(views), stage]) {
          if (!g.textOnly && v.latlinjen.song) out.push('låten syns före svaret');
          if (v.latlinjen.right || v.latlinjen.secret) out.push('svaret syns före svaret');
        }
        // Det lagen som väntar gissar i smyg är deras eget: bara hur många som har gissat får synas.
        for (const [who, v] of [...Object.entries(views), ['bordet', stage]]) for (const [id, p] of Object.entries(v.latlinjen.picks)) {
          if (id !== who && id !== g.spot && (p.votes || p.names || p.wants || p.mine || p.guess != null)) out.push(`det ett lag tror i smyg syns för någon annan: ${who}`);
          if (id !== who && (p.names || p.wants || p.artist != null)) out.push(`det ett lag tror om artisten syns för någon annan: ${who}`);
        }
        if (stage.latlinjen.crowd.mine != null) out.push('en gissning i publiken syns på storbilden');
        for (const v of [...Object.values(views), stage]) if (v.latlinjen.knew) out.push('vilka som hade rätt syns före svaret');
        // Platserna ligger öppet, men artisten ett lag har valt är lagets egen.
        for (const [team, v] of Object.entries(views)) for (const [id, p] of Object.entries(v.latlinjen.picks)) if (id !== team && p.artist != null) out.push(`ett annat lags artist syns för ${team}`);
        for (const p of Object.values(stage.latlinjen.picks)) if (p.artist != null) out.push('ett lags artist syns på storbilden');
      }
      if (g.step === 'reveal') {
        const y = year(g.song);
        const line = g.lines[g.spot] ?? [];
        const sp = g.result[g.spot];
        const spotOk = sp.bought || fits(line, sp.slot, y);
        if (spotOk !== sp.right) out.push(`fel bedömning för laget i tur: plats ${sp.slot}, år ${y}`);
        const won = ids.filter((id) => g.result[id].right);
        if (won.length > 1) out.push(`fler än ett lag fick låten: ${won.join(', ')}`);
        for (const id of ids.filter((x) => x !== g.spot)) {
          const r = g.result[id];
          if (r.right !== Boolean(r.stole)) out.push(`${id} fick låten utan att sno den`);
          if (r.stole && (spotOk || !fits(line, r.slot, y))) out.push(`${id} snodde låten utan att ha rätt`);
        }
        // Hade laget i tur fel och någon lade en pollett rätt, ska låten ha gått dit.
        if (!spotOk && !won.length && ids.some((id) => id !== g.spot && g.result[id].challenged && fits(line, g.result[id].slot, y))) out.push('en rätt pollett gav ingen låt');
      }
      for (const [id, l] of Object.entries(g.lines)) {
        if (before && l.length < (before.locked[id]?.length ?? 0)) out.push(`linjen blev kortare för ${id}`);
        for (let k = 1; k < l.length; k++) if (year(l[k - 1]) > year(l[k])) out.push(`linjen står i fel ordning för ${id}`);
        if (new Set(l).size !== l.length) out.push(`samma låt två gånger i linjen för ${id}`);
      }
      for (const [id, n] of Object.entries(g.tokens)) if (!(n >= 0 && n <= 5)) out.push(`polletter utanför 0–5 för ${id}: ${n}`);
      return out;
    }
    for (const [id, line] of Object.entries(g.lines)) {
      if (before && line.length < (before.locked[id]?.length ?? 0)) out.push(`linjen blev kortare för ${id}`);
      for (let k = 1; k < line.length; k++) if (year(line[k - 1]) > year(line[k])) out.push(`linjen står i fel ordning för ${id}`);
      if (new Set(line).size !== line.length) out.push(`samma låt två gånger i linjen för ${id}`);
    }
    for (const [id, n] of Object.entries(g.tokens)) if (!(n >= 0 && n <= 5)) out.push(`polletter utanför 0–5 för ${id}: ${n}`);
    if (g.step === 'listen') {
      // Låten är hemlig medan lagen lyssnar, utom när den står som text för att den inte hörs.
      for (const v of [...Object.values(views), stage]) {
        if (!g.textOnly && v.latlinjen.song) out.push('låten syns medan lagen lyssnar');
        if (v.latlinjen.right || v.latlinjen.secret) out.push('svaret syns medan lagen lyssnar');
      }
      for (const [team, v] of Object.entries(views)) {
        for (const [id, p] of Object.entries(v.latlinjen.picks)) if (id !== team && (p.slot != null || p.artist != null)) out.push(`ett annat lags placering syns för ${team}`);
      }
    }
    if (g.step === 'reveal') {
      for (const [id, r] of Object.entries(g.result)) {
        const line = g.lines[id] ?? [];
        const y = year(g.song);
        const ok = r.bought || (r.slot != null && (r.slot === 0 || year(line[r.slot - 1]) <= y) && (r.slot === line.length || y <= year(line[r.slot])));
        if (ok !== r.right) out.push(`fel bedömning för ${id}: plats ${r.slot}, år ${y}`);
      }
    }
    return out;
  },
  snap: (room) => ({ steal: room.latlinjen.steal, locked: Object.fromEntries(Object.entries(room.latlinjen.lines).map(([id, l]) => [id, l.filter((i) => id !== room.latlinjen.spot || !room.latlinjen.loose.includes(i))])), total: Object.values(room.latlinjen.lines).reduce((a, l) => a + l.length, 0), counts: Object.fromEntries(Object.entries(room.latlinjen.lines).map(([id, l]) => [id, l.length])) }),
};
