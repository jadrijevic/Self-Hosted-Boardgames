// Föraren för Syna i masstestet: hur kvällen förs framåt, hur någon krånglar och vad som alltid ska gälla.
import { taskById } from '../../../games/syna/tasks.js';
import { STARS, THROWS, raises } from '../../../games/syna/game.js';

const CLOCKED = ['intro', 'choose', 'lot', 'auction', 'sold', 'vote', 'countdown', 'look', 'play', 'verdict'];
const word = (g) => { const w = g.words?.[g.w]; return Array.isArray(w) ? w[1] : w; }; // charadernas ord har en bild

export default {
  lobby({ admin, pick }) {
    admin({ t: 'setLage', lage: pick(['blandat', 'blandat', 'vuxen', 'barn']) });
  },
  play(ctx) {
    const { room, send, admin, teamDev, chance, pick, rnd } = ctx;
    const g = room.syna;
    const ids = room.teams.map((t) => t.id);
    // Laget gör det självt i sin mobil. Saknas mobilen gör värden det åt laget.
    const by = (id, msg) => { const dev = teamDev(id); return dev && chance(0.85) ? send(dev.token, msg) : admin({ ...msg, team: id }); };
    switch (g.step) {
      case 'choose': {
        const id = chance(0.05) ? 'finns-inte' : pick(g.cards);
        // Alla mobiler i laget röstar. Ibland trycker någon på surfplattan i stället, och då gäller det direkt.
        if (chance(0.2)) return admin({ t: 'lok', id });
        const phones = Object.entries(room.devices).filter(([, d]) => d.role === 'team' && d.team === g.chooser);
        return phones.length && chance(0.8) ? send(pick(phones)[0], { t: 'card', id }) : by(chance(0.9) ? g.chooser : pick(ids), { t: 'card', id });
      }
      case 'lot':
        return admin({ t: chance(0.15) ? 'redeal' : 'next' });
      case 'auction': {
        if (!g.bid && chance(0.05)) return admin({ t: 'redeal' });
        const id = pick(ids);
        // Ibland synar någon ett bud som redan har höjts, eller bjuder något som inte går.
        if (g.bid && chance(0.25)) return by(id, { t: 'call', value: chance(0.9) ? g.bid.value : g.bid.value - 1 });
        const [next, jump] = raises(g);
        return by(id, { t: 'raise', value: chance(0.1) ? pick([0, 1, next + 1, 1e9, '7']) : chance(0.3) && jump ? jump : next });
      }
      case 'vote':
        return by(pick(ids), { t: 'believe', yes: chance(0.5) });
      case 'ready':
        if (chance(0.4)) return by(chance(0.9) ? g.bid.team : pick(ids), { t: 'star', id: pick([...room.people, { id: '__proto__' }]).id });
        return chance(0.3) ? admin({ t: 'lok' }) : by(chance(0.9) ? g.bid.team : pick(ids), { t: 'go' });
      case 'play': {
        if (chance(0.03)) return admin({ t: 'verdict', made: chance(0.5) });
        const judge = g.judge && chance(0.9) ? g.judge : pick(ids);
        switch (taskById(g.task).mode) {
          case 'hold': return chance(0.2) ? by(judge, { t: 'broke' }) : admin({ t: 'next' });
          case 'count': return by(judge, chance(0.1) ? { t: 'judge' } : { t: 'count', d: chance(0.9) ? 1 : -1 });
          case 'memory': return by(judge, { t: 'check', i: Math.floor(rnd() * 13), on: chance(0.85) });
          default: return by(g.bid.team, { t: chance(0.75) ? 'correct' : 'skip', w: chance(0.9) ? g.w : g.w + 1 });
        }
      }
      case 'verdict': {
        const dev = chance(0.6) && pick(Object.entries(room.devices));
        if (dev) return send(dev[0], { t: 'throw', what: chance(0.95) ? pick(['rose', 'tomato']) : 'sten' });
        if (chance(0.15)) return admin(chance(0.5) ? { t: 'lok', id: 'flip' } : { t: 'verdict', made: chance(0.5) });
        return admin({ t: chance(0.5) ? 'lok' : 'next' });
      }
      default:
        return admin({ t: g.step === 'intro' && chance(0.5) ? 'lok' : 'next' });
    }
  },
  junk: (pick) => pick([{ t: 'throw', what: 'rose' }, { t: 'throw', what: '__proto__' }, { t: 'throw' }, { t: 'lok' }, { t: 'lok', id: 'flip' }, { t: 'lok', id: '__proto__' }, { t: 'card', id: 'kims' }, { t: 'card', id: '__proto__' }, { t: 'raise', value: 7 }, { t: 'raise', value: '7' }, { t: 'raise', value: -1 }, { t: 'raise', value: 7, team: 'rod' }, { t: 'call' }, { t: 'call', value: 7 }, { t: 'believe', yes: true }, { t: 'believe', yes: 'ja' }, { t: 'go' }, { t: 'go', team: 'bla' }, { t: 'count', d: 1 }, { t: 'count', d: 1000 }, { t: 'count', d: 1, team: '__proto__' }, { t: 'check', i: 0 }, { t: 'check', i: -1 }, { t: 'check', i: 1.5 }, { t: 'broke' }, { t: 'correct', w: 0 }, { t: 'correct', w: 'x' }, { t: 'skip', w: 0 }, { t: 'verdict', made: true }, { t: 'redeal' }, { t: 'next' }]),
  check(room, before, views, stage, phones) {
    const out = [];
    const g = room.syna;
    const ids = room.teams.map((t) => t.id);
    const x = g.lot === g.lots - 1 ? (ids.length === 2 ? 3 : 2) : 1;
    if (g.lot >= g.lots && g.step !== 'end') out.push('ett nummer för mycket');
    if (g.v !== 4) out.push('versionen saknas i läget');
    if (g.stars.length > STARS || new Set(g.stars).size !== g.stars.length) out.push(`${g.stars.length} i strålkastaren`);

    // Poängen: den som klarar det får 3, annars får den som synade 3, och rätt gissning ger 1. Sista numret ger mer.
    if (before) {
      const got = Object.fromEntries(ids.map((id) => [id, (g.scores[id] ?? 0) - (before.scores[id] ?? 0)]));
      if (Object.values(got).some((p) => p < 0)) out.push('poängen minskade');
      const closed = before.step === 'verdict' && (g.lot !== before.lot || g.step === 'end');
      for (const id of ids) if (got[id] !== (closed ? before.points[id] ?? 0 : 0)) out.push(`${id} fick ${got[id]} poäng i steget ${before.step}`);
    }
    if (g.step === 'verdict') {
      const want = {};
      if (g.made) want[g.bid.team] = 3 * x;
      else if (g.caller) want[g.caller] = 3 * x;
      for (const [id, yes] of Object.entries(g.votes)) if (yes === g.made) want[id] = (want[id] ?? 0) + x;
      if (JSON.stringify(Object.entries(want).sort()) !== JSON.stringify(Object.entries(g.points).sort())) out.push(`fel poäng i domen: ${JSON.stringify(g.points)} i stället för ${JSON.stringify(want)}`);
    }

    // Buden stiger, ligger på stegen mellan lägsta och högsta, och inget lag bjuder över sig självt.
    if (g.task) {
      const [low, step, max] = taskById(g.task).bid;
      g.bids.forEach((b, i) => {
        if (!(b.value >= low && b.value <= max) || (b.value - low) % step) out.push(`ogiltigt bud: ${b.value} i ${g.task}`);
        if (i && b.value <= g.bids[i - 1].value) out.push('ett bud som inte var högre än det förra');
        if (i && b.team === g.bids[i - 1].team) out.push('ett lag bjöd över sig självt');
      });
      if (g.bid && g.bids.at(-1)?.value !== g.bid.value) out.push('budet är inte det sista som lades');
      if (g.youngLots.includes(g.lot) && !taskById(g.task).young) out.push(`de yngsta fick ${g.task}`);
    }
    if (g.youngLots.includes(g.lots - 1)) out.push('de yngsta fick numret som ger mest');
    if (g.caller && g.caller === g.bid?.team) out.push('ett lag synade sig självt');
    if (g.judge && g.judge === g.bid?.team) out.push('laget på scenen dömer sig självt');
    if (Object.keys(g.votes ?? {}).some((id) => id === g.bid?.team || id === g.caller)) out.push('fel lag har gissat om det går vägen');
    // Lagen turas om att välja. Bara det sista numret väljer ett lag som ligger sist.
    if (g.step === 'choose') {
      const low = Math.min(...ids.map((id) => g.scores[id] ?? 0));
      const times = ids.map((id) => (g.chosen[id] ?? 0) - (id === g.chooser ? 1 : 0));
      if (g.lot === g.lots - 1) { if ((g.scores[g.chooser] ?? 0) !== low) out.push('det sista numret väljs av ett lag som inte ligger sist'); }
      else if ((g.chosen[g.chooser] ?? 0) - 1 !== Math.min(...times)) out.push(`${g.chooser} väljer fast ett annat lag står på tur: ${JSON.stringify(g.chosen)}`);
    }
    // Det som kastas efter domen: högst sex från varje mobil, och bara rosor i de yngstas nummer.
    for (const d of new Set(g.thrown?.map((t) => t.dev))) if (g.thrown.filter((t) => t.dev === d).length > THROWS) out.push('en mobil kastade för mycket');
    if (g.youngLots.includes(g.lot) && g.thrown?.some((t) => t.what !== 'rose')) out.push('någon kastade tomater i de yngstas nummer');
    if (CLOCKED.includes(g.step) !== (g.endsAt != null)) out.push(`klockan i steget ${g.step} är ${g.endsAt}`);
    for (const [key, r] of Object.entries(room.records)) if (key.startsWith('syna:') && !(r.value > 0 && r.value <= (taskById(key.split(':')[1])?.bid[2] ?? 0))) out.push(`orimligt rekord: ${key} ${r.value}`);

    // Hemligheter: ordet, vad salongen tror, och sakerna i Kims lek.
    const all = [['storbilden', null, stage], ...phones.map(({ dev, view }) => [dev?.team ?? 'publiken', dev, view])];
    for (const [who, dev, v] of all) {
      const s = v.syna;
      if (g.step === 'play' && g.words) {
        const actor = dev?.team === g.bid.team && dev.role === 'team' && (g.actor == null || dev.id === g.actor);
        if (!actor && (s.word !== undefined || JSON.stringify(s).includes(`"${word(g)}"`))) out.push(`ordet syns för ${who}`);
        if (actor && s.word?.text !== word(g) && s.word?.hint !== word(g)) out.push('ordet saknas hos den på scenen');
      }
      if (['vote', 'ready', 'countdown', 'look', 'play'].includes(g.step)) {
        for (const [id, yes] of Object.entries(s.votes ?? {})) if (typeof yes === 'boolean' && id !== dev?.team) out.push(`vad ${id} tror syns för ${who}`);
      }
      // Medan laget minns syns bara det som är avbockat, utom för laget som dömer.
      if (g.step === 'play' && g.items && !(dev?.role === 'team' && dev.team === g.judge) && s.items.some((k, i) => k && !g.found.includes(i))) out.push(`sakerna i Kims lek syns för ${who}`);
      if (['lot', 'auction', 'sold', 'vote', 'ready', 'countdown'].includes(g.step) && s.items) out.push(`sakerna i Kims lek syns för tidigt för ${who}`);
    }
    if (g.step === 'end') {
      if (g.standings.some((r, i) => i && r.score > g.standings[i - 1].score)) out.push('slutställningen är inte i ordning');
      if (ids.some((id) => !g.awards[id])) out.push('ett lag fick ingen utmärkelse');
      if (new Set(g.standings.map((r) => r.team)).size !== ids.length) out.push('ett lag saknas i slutställningen');
    }
    return out;
  },
  snap: ({ syna: g }) => ({ scores: { ...g.scores }, step: g.step, lot: g.lot, points: { ...g.points } }),
};
