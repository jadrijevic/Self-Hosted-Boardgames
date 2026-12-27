// Föraren för Grottan i masstestet: hur kvällen förs framåt, hur någon krånglar och vad som alltid ska gälla.
import { CAVES, COPIES, HAZARDS, SCARES } from '../../../games/grottan/game.js';

const CLOCKED = ['enter', 'walk', 'choose', 'turn', 'bust', 'camp'];
const add = (o) => Object.values(o).reduce((a, b) => a + b, 0);

export default {
  play(ctx) {
    const { room, send, admin, chance, pick } = ctx;
    const g = room.grottan;
    const tokens = Object.keys(room.devices);
    if (g.step === 'choose' && g.inside.length) {
      // Den som är hemma, eller någon i publiken, skräms. Ibland någon som inte får.
      if (chance(0.12)) return send(pick(tokens), { t: 'scare', kind: pick(SCARES), ...(chance(0.3) ? { who: pick(g.crew).id } : {}) });
      if (chance(0.08)) return admin({ t: 'next' }); // värden tröttnar på att vänta
      const id = pick(g.inside);
      const e = g.crew.find((x) => x.id === id);
      const t = chance(0.3) ? 'home' : 'deep';
      const dev = e.who ? room.people.find((p) => p.id === e.who)?.dev : e.dev;
      const token = tokens.find((k) => room.devices[k].id === dev);
      return token && chance(0.85) ? send(token, { t, who: e.id }) : admin({ t, who: e.id });
    }
    // Surfplattans knapp gör samma sak som värdens vid ingången och uppe vid tälten.
    if (['intro', 'camp'].includes(g.step) && chance(0.6)) return admin({ t: 'lok' });
    return admin({ t: 'next' });
  },
  junk: (pick) => pick([{ t: 'deep' }, { t: 'home' }, { t: 'home', who: 'lag:rod' }, { t: 'deep', who: '__proto__' }, { t: 'home', who: { $: 1 } }, { t: 'home', who: 'hund:Karo' }, { t: 'scare' }, { t: 'scare', kind: 'ghost' }, { t: 'scare', kind: '__proto__' }, { t: 'scare', kind: 'bats', who: 'hund:Karo' }, { t: 'next' }, { t: 'lok' }, { t: 'lok', id: 'x' }]),
  check(room, before, views, stage, phones) {
    const out = [];
    const g = room.grottan;
    const ids = room.teams.map((t) => t.id);
    const team = Object.fromEntries(g.crew.map((e) => [e.id, e.team]));
    if (g.v !== 2) out.push('versionen saknas i läget');
    if (CLOCKED.includes(g.step) !== (g.endsAt != null)) out.push(`klockan i steget ${g.step} är ${g.endsAt}`);
    // Det som är hemma är säkert, och allt som ligger i tälten har någon burit dit.
    if (before) for (const [id, v] of Object.entries(before.tent)) if (g.tent[id] < v) out.push(`det burna hem minskade för ${id}: ${v} → ${g.tent[id]}`);
    for (const id of ids) for (const [what, v] of [['tältet', g.tent[id]], ['ryggsäcken', g.pack[id]]]) if (!Number.isInteger(v) || v < 0) out.push(`${what} är ${v} för ${id}`);
    if (add(g.tent) !== Object.values(g.stats).reduce((a, x) => a + x.home, 0)) out.push('det som ligger i tälten är inte det som bars hem');
    for (const id of ids) if (g.pack[id] && !g.inside.some((x) => team[x] === id)) out.push(`ingen är kvar men ryggsäcken har ${g.pack[id]}: ${id}`);
    // Vilka som är där nere.
    if (new Set(g.crew.map((e) => e.id)).size !== g.crew.length) out.push('två grottkrypare är samma');
    if (g.inside.some((id) => !team[id]) || new Set(g.inside).size !== g.inside.length) out.push('någon okänd är nere i grottan');
    for (const id of ids) if (!g.crew.some((e) => e.team === id)) out.push(`ingen från laget kryper ner: ${id}`);
    if (['walk', 'choose'].includes(g.step) && !g.inside.length) out.push('ingen är kvar men spelet väntar på val');
    if (['bust', 'camp', 'end'].includes(g.step) && g.inside.length) out.push(`någon är kvar i steget ${g.step}`);
    // Leken.
    const cards = [...g.path, ...g.deck];
    if (cards.filter((c) => c.kind === 'statue').length !== (g.cave && cards.length ? 1 : 0)) out.push(`${cards.filter((c) => c.kind === 'statue').length} guldstatyer i grotta ${g.cave + 1}`);
    for (const h of HAZARDS) if ((g.removed[h] ?? 0) > COPIES) out.push(`faran har tagits bort för många gånger: ${h}`);
    if (g.cave >= CAVES) out.push(`grotta ${g.cave + 1}`);
    if (g.left?.gold && g.left.ids.length !== 1) out.push('guldstatyn gick till någon som inte gick hem ensam');
    if (g.scare && team[g.scare.by] && g.inside.includes(g.scare.by)) out.push('någon som är kvar där nere skräms');
    if (new Set(g.scared).size !== g.scared.length) out.push('någon har skrämts två gånger i samma grotta');
    // Det hemliga: vad någon annan har valt, och vad den som gick hem såg.
    const peek = (who, v, own, dev) => {
      if (!(v.risk >= 0 && v.risk <= 1)) out.push(`risken är ${v.risk}`);
      for (const e of v.crew) {
        if (e.choice && e.team !== own) out.push(`ett annat lags val syns för ${who}`);
        if (e.saw && g.step !== 'camp' && !(own && e.mine)) out.push(`det någon annan såg syns för ${who}`);
        if (e.mine && dev && g.crew.some((x) => x.id === e.id && x.who && room.people.find((p) => p.id === x.who)?.dev !== dev)) out.push('någon styr en annans grottkrypare');
      }
      if ('deck' in v || 'saw' in v || 'choices' in v) out.push(`leken syns för ${who}`);
    };
    for (const [id, v] of Object.entries(views)) peek('ett lag', v.grottan, id);
    peek('surfplattan', stage.grottan, null);
    for (const p of phones ?? []) peek('en mobil', p.view.grottan, p.view.me?.role === 'team' ? p.view.me.team : null, p.view.me?.id);
    if (g.step === 'end') {
      if (stage.grottan.awards.length !== g.crew.length) out.push('alla fick inte en utmärkelse');
      if (stage.grottan.standings.length !== ids.length) out.push('ett lag saknas i slutet');
    }
    return out;
  },
  snap: (room) => ({ tent: { ...room.grottan.tent } }),
};
