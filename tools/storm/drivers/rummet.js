// Föraren för Rummet svarar i masstestet: hur kvällen förs framåt, hur någon krånglar och vad som alltid ska gälla.
import { LAST, questionById } from '../../../games/rummet/questions.js';
import { PEOPLE, PROGRAM } from '../../../games/rummet/game.js';

const CLOCKED = ['card', 'guess', 'try', 'countdown'];
const kindOf = (g) => questionById(g.questions[g.round]).kind;

export default {
  lobby({ admin, pick }) {
    admin({ t: 'setLage', lage: pick(['blandat', 'blandat', 'vuxen', 'barn']) });
  },
  play(ctx) {
    const { room, send, admin, teamDev, chance, pick, rnd } = ctx;
    const g = room.rummet;
    const ids = room.teams.map((t) => t.id);
    // Det mesta sker med ett tryck på surfplattan, annars på värdens sida.
    const tap = (id, msg) => admin(chance(0.7) ? { t: 'lok', ...(id ? { id } : {}) } : msg);
    switch (g.step) {
      case 'intro':
        return chance(0.4) ? tap(pick(['more', 'less']), { t: 'people', value: 2 + Math.floor(rnd() * 39) }) : tap('', { t: 'next' });
      case 'guess': {
        if (chance(0.08)) return tap('swap', { t: 'swap' });
        const open = ids.filter((id) => !g.guesses[id]?.locked);
        const id = pick(open);
        const value = kindOf(g) === 'point' ? pick(ids) : Math.floor(rnd() * (g.people + 1));
        const dev = teamDev(id);
        // Alla låser inte. Klockan tar då det tal som står i mobilen.
        const act = (msg) => (dev && chance(0.85) ? send(dev.token, msg) : admin({ ...msg, team: id }));
        act({ t: 'guess', value });
        return chance(0.8) ? act({ t: 'lock' }) : null;
      }
      case 'count':
        if (chance(0.12)) return tap('unhand', { t: 'count', d: -1 });
        return chance(0.75) ? tap('hand', { t: 'count', d: 1 }) : tap('', { t: 'next' });
      case 'who': {
        const id = pick([...ids, 'lika']);
        return chance(0.9) ? tap(`who:${id}`, { t: 'who', id }) : admin({ t: 'next' });
      }
      case 'result':
        return chance(0.12) ? tap('redo', { t: 'redo' }) : tap('', { t: 'next' });
      default:
        return admin({ t: 'next' });
    }
  },
  junk: (pick) => pick([{ t: 'lok' }, { t: 'lok', id: 'hand' }, { t: 'lok', id: 'who:__proto__' }, { t: 'lok', id: 'who:' }, { t: 'lok', id: '__proto__' }, { t: 'lok', id: 7 }, { t: 'guess', value: 3 }, { t: 'guess', value: 99 }, { t: 'guess', value: -1 }, { t: 'guess', value: 1.5 }, { t: 'guess', value: 'rod' }, { t: 'guess', value: '__proto__' }, { t: 'guess', value: 2, team: '__proto__' }, { t: 'lock' }, { t: 'lock', team: 'bla' }, { t: 'count', d: 1 }, { t: 'count', d: 1000 }, { t: 'who', id: 'rod' }, { t: 'who', id: 'constructor' }, { t: 'swap' }, { t: 'redo' }, { t: 'people', value: 1 }, { t: 'people', value: 1e9 }, { t: 'next' }]),
  check(room, before, views, stage, phones) {
    const out = [];
    const g = room.rummet;
    const ids = room.teams.map((t) => t.id);
    const kind = kindOf(g);
    if (g.v !== 2) out.push('versionen saknas i läget');
    if (g.questions.length !== PROGRAM.length || new Set(g.questions).size !== PROGRAM.length) out.push('en fråga saknas eller kommer två gånger');
    if (g.questions.at(-1) !== LAST.id) out.push('sista frågan är inte den om att spela igen');
    if (g.questions.some((id, i) => questionById(id)?.kind !== PROGRAM[i])) out.push('en fråga är av fel sort');
    if (!(g.people >= PEOPLE.min && g.people <= PEOPLE.max)) out.push(`orimligt antal i rummet: ${g.people}`);
    if (!(g.count >= 0 && g.count <= g.people)) out.push(`${g.count} händer av ${g.people}`);
    if (CLOCKED.includes(g.step) !== (g.endsAt != null)) out.push(`klockan i steget ${g.step} är ${g.endsAt}`);
    if (g.step === 'who' && kind !== 'point') out.push('Peka utan fråga om vem');
    if (['count', 'try'].includes(g.step) && kind === 'point') out.push('händer räknas i Peka');
    for (const [id, x] of Object.entries(g.guesses)) {
      if (!ids.includes(id)) out.push(`okänt lag har gissat: ${id}`);
      if (kind === 'point' ? !ids.includes(x.value) : !(Number.isInteger(x.value) && x.value >= 0 && x.value <= g.people)) out.push(`ogiltig gissning: ${x.value}`);
    }

    // Poängen: närmast 2, prick 3, rätt lag i Peka 2, och dubbelt i sista frågan. De läggs till när frågan lämnas.
    if (before) {
      const closed = before.step === 'result' && (g.round !== before.round || g.step === 'end');
      for (const id of ids) {
        const got = (g.scores[id] ?? 0) - (before.scores[id] ?? 0);
        if (got !== (closed ? before.points[id] ?? 0 : 0)) out.push(`${id} fick ${got} poäng i steget ${before.step}`);
      }
    }
    if (g.step === 'result') {
      const x = g.round === g.questions.length - 1 ? 2 : 1;
      const all = Object.entries(g.guesses);
      const best = Math.min(...all.map(([, v]) => Math.abs(v.value - g.count)));
      const want = all.filter(([, v]) => (kind === 'point' ? v.value === g.who : Math.abs(v.value - g.count) === best)).map(([id]) => [id, (kind === 'point' || best ? 2 : 3) * x]);
      if (JSON.stringify(want.sort()) !== JSON.stringify(Object.entries(g.points).sort())) out.push(`fel poäng: ${JSON.stringify(g.points)} i stället för ${JSON.stringify(want)}`);
    }

    // Hemligheter: de andras gissningar tills svaret börjar synas, och händerna medan alla blundar.
    const hidden = g.step !== 'result' && g.step !== 'end' && !(g.step === 'count' && kind !== 'secret');
    for (const [who, dev, v] of [['storbilden', null, stage], ...phones.map(({ dev, view }) => [dev?.team ?? 'publiken', dev, view])]) {
      const s = v.rummet;
      if (hidden) for (const [id, x] of Object.entries(s.guesses ?? {})) if (x.value !== null && !(dev?.role === 'team' && dev.team === id)) out.push(`${id}s gissning syns för ${who}`);
      if (g.step === 'count' && kind === 'secret' && (dev ? s.count !== null : s.count !== g.count)) out.push(`antalet händer är ${s.count} för ${who} medan alla blundar`);
      if (g.step === 'card' && s.question) out.push(`frågan syns för tidigt för ${who}`);
    }
    if (g.step === 'end') {
      if (new Set(g.standings.map((r) => r.team)).size !== ids.length) out.push('ett lag saknas i slutställningen');
      if (g.standings.some((r, i) => i && r.score > g.standings[i - 1].score)) out.push('slutställningen är inte i ordning');
      if (ids.some((id) => !g.awards[id])) out.push('ett lag fick ingen utmärkelse');
      if (stage.rummet.facts.length !== PROGRAM.length - 1 || stage.rummet.again == null) out.push('det kvällen visade om rummet saknas');
    }
    return out;
  },
  snap: ({ rummet: g }) => ({ scores: { ...g.scores }, step: g.step, round: g.round, points: { ...g.points } }),
};
