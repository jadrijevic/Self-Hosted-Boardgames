// Föraren för Kludd i masstestet: hur kvällen förs framåt, hur någon krånglar och vad som alltid ska gälla.
import { DRAWERS, MAX_POINTS, MAX_STROKES, OPTIONS, ROUNDS, SIZE, STAMP } from '../../../games/kludd/game.js';
import { SAKER } from '../../../public/kludd-bilder.js';
import { QUIPS } from '../../../public/kludd-repliker.js';

const CLOCKED = ['card', 'blot', 'splat', 'guess', 'show', 'score'];
const last = (p) => p.drawings.filter(Boolean).at(-1);

export default {
  play(ctx) {
    const { room, send, admin, chance, pick, rnd } = ctx;
    const g = room.kludd;
    const ids = room.teams.map((t) => t.id);
    const tap = (id) => admin(chance(0.7) ? { t: 'lok', ...(id ? { id } : {}) } : id ? { t: 'drawers', value: Number(id.slice(8)) } : { t: 'next' });
    // Vilken som helst av lagets mobiler: de röstar om plumpen och har egna frågor. Ibland är det värdens.
    const act = (team, msg) => { const own = Object.entries(room.devices).filter(([, d]) => d.role === 'team' && d.team === team); return own.length && chance(0.9) ? send(pick(own)[0], msg) : admin({ ...msg, team }); };
    const points = () => Array.from({ length: 2 * (2 + Math.floor(rnd() * 40)) }, () => Math.floor(rnd() * (SIZE + 1)));
    switch (g.step) {
      case 'intro': return chance(0.4) ? tap(`drawers:${2 + Math.floor(rnd() * 3)}`) : tap('');
      case 'draw': {
        // Den som håller en bild ritar, annars tar någon nästa. Ibland är det värdens mobil.
        const busy = g.papers.filter((p) => p.state === 'draw');
        const free = g.papers.filter((p) => p.state === 'wait');
        if (busy.length && chance(0.75)) {
          const p = pick(busy);
          const token = Object.entries(room.devices).find(([, d]) => d.id === p.holder)?.[0];
          const by = (msg) => (p.holder === 'host' || !token ? admin(msg) : send(token, msg));
          const r = rnd();
          return by(r < 0.62 ? { t: 'stroke', points: points(), c: Math.floor(rnd() * 6), more: chance(0.2) } : r < 0.72 ? { t: 'undo' } : r < 0.75 ? { t: 'clear' } : { t: 'done' });
        }
        if (!free.length) return null;
        // Den som ska rita trycker på sitt ansikte, eller säger inte vem det är. Ibland är det någon i ett annat lag.
        const { team } = pick(free);
        const who = chance(0.9) ? room.people.filter((x) => x.team === team) : room.people;
        return act(team, { t: 'open', ...(who.length && chance(0.8) ? { person: pick(who).id } : {}) });
      }
      case 'blot': {
        const id = pick(ids.filter((t) => !g.blots[t].pick));
        return chance(0.85) ? act(id, { t: 'blot', id: pick(g.blots[id].offer) }) : admin({ t: 'next' });
      }
      case 'guess': {
        const p = pick(g.papers.filter(last));
        const cat = pick(Object.keys(p.picture));
        return chance(0.92) ? act(p.team, { t: 'answer', paper: p.id, cat, id: pick(p.options[cat]) }) : admin({ t: 'next' });
      }
      case 'show': return chance(0.5) ? send(pick(Object.keys(room.devices)), { t: 'heart', i: Math.floor(rnd() * 4) }) : tap('');
      default: return tap('');
    }
  },
  junk: (pick) => pick([{ t: 'open' }, { t: 'open', team: 'bla' }, { t: 'stroke', points: [1, 2, 3] }, { t: 'stroke', points: [0, 0, SIZE, SIZE], c: 99 }, { t: 'stroke', points: Array(2000).fill(5) }, { t: 'stroke', points: { length: 4 } }, { t: 'done' }, { t: 'undo' }, { t: 'clear' }, { t: 'blot', id: 'nose' }, { t: 'blot', id: '__proto__' }, { t: 'answer', paper: 'rod-0', cat: 'who', id: 'ko' }, { t: 'answer', paper: 'rod-0', cat: '__proto__', id: 'ko' }, { t: 'answer' }, { t: 'heart', i: 0 }, { t: 'heart', i: '__proto__' }, { t: 'heart', i: 99 }, { t: 'drawers', value: 4 }, { t: 'lok' }, { t: 'lok', id: 'drawers:3' }, { t: 'lok', id: '__proto__' }]),
  check(room, before, views, stage, phones) {
    const out = [];
    const g = room.kludd;
    const ids = room.teams.map((t) => t.id);
    const n = 3 + g.round;
    if (g.v !== 3) out.push('versionen saknas i läget');
    if (g.links < DRAWERS.min || g.links > DRAWERS.max || g.link >= g.links) out.push(`tecknare ${g.link + 1} av ${g.links}`);
    if (g.round >= ROUNDS) out.push(`runda ${g.round + 1}`);
    if (CLOCKED.includes(g.step) !== (g.endsAt != null)) out.push(`klockan i steget ${g.step} är ${g.endsAt}`);
    const holders = g.papers.filter((p) => ['look', 'draw'].includes(p.state)).map((p) => p.holder);
    if (new Set(holders).size !== holders.length) out.push('samma mobil håller två bilder');
    for (const p of g.papers) {
      if (g.step === 'draw' && (p.state === 'done') !== (p.ends == null)) out.push(`en bild utan klocka: ${p.id} ${p.state}`);
      if (Object.keys(p.picture).length !== n) out.push(`bilden har ${Object.keys(p.picture).length} saker i runda ${g.round + 1}`);
      for (const [c, id] of Object.entries(p.picture)) {
        if (!SAKER[c].some((x) => x.id === id)) out.push(`okänd sak: ${c} ${id}`);
        if (new Set(p.options[c]).size !== OPTIONS || !p.options[c].includes(id)) out.push(`svaren till ${c} saknar det rätta eller har dubbletter`);
      }
      for (const d of [...p.drawings, p.drawing].filter(Boolean)) {
        if (d.strokes.length > MAX_STROKES || d.strokes.reduce((k, x) => k + x.p.length / 2, 0) > MAX_POINTS) out.push(`teckningen är för stor: ${p.id}`);
        if (d.blot === 'stamp' && d.strokes.some((x) => x.p.some((v) => v < STAMP[0] || v > STAMP[1]))) out.push('någon ritade utanför frimärket');
      }
      if (p.drawings.length > g.link + 1) out.push(`${p.drawings.length} teckningar efter ${g.link + 1} tecknare`);
    }
    // Ett lag får inte samma plump två gånger.
    for (const [id, list] of Object.entries(g.given)) if (new Set(list).size !== list.length) out.push(`${id} fick samma plump igen`);

    // Poängen kommer när svaret visas och när rundans tavla hängs upp, och aldrig annars.
    if (before) {
      for (const id of ids) {
        const got = (g.scores[id] ?? 0) - (before.scores[id] ?? 0);
        if (got < 0) out.push(`poängen minskade för ${id}`);
        const can = g.step === 'score' || (g.step === 'show' && stage.kludd.show?.kind === 'answer' && stage.kludd.show.team === id);
        if (got && !can) out.push(`${id} fick ${got} poäng i steget ${g.step}`);
        if (got > n) out.push(`${id} fick ${got} poäng på en gång`);
      }
    }
    // Så länge en mobil i laget är med går varje fråga att svara på.
    if (g.step === 'guess') for (const p of g.papers.filter((x) => last(x))) {
      const here = phones.filter(({ dev }) => dev?.role === 'team' && dev.team === p.team && (!room.online || room.online.includes(dev.id)));
      const mine = here.map(({ view }) => view.kludd.papers.find((x) => x.id === p.id).asks);
      for (const c of Object.keys(p.picture)) if (mine.length && !mine.some((a) => a[c].may)) out.push(`ingen i laget får svara på ${c} för ${p.id}`);
    }
    if (g.favs.some((f) => !g.papers.find((p) => p.id === f.paper)?.drawings[f.i]?.hearts.length)) out.push('rundans tavla har inget hjärta');

    // Hemligheter: bilden, teckningarna, svaren och de andras plump.
    for (const [who, dev, v] of [['storbilden', null, stage], ...phones.map(({ dev, view }) => [dev?.role === 'team' ? dev.team : 'publiken', dev, view])]) {
      const s = v.kludd;
      const holds = g.papers.find((p) => p.holder && p.holder === dev?.id && ['look', 'draw'].includes(p.state));
      if (g.step === 'draw') {
        if (s.mine && !holds) out.push(`en bild syns i fel mobil: ${who}`);
        // Den som inte ritar smygtittar på de andra lagens teckningar. Bilden syns aldrig, och inte det egna lagets papper.
        const text = JSON.stringify({ ...s, mine: undefined, papers: s.papers.map((p) => ({ ...p, sheet: null })) });
        if (text.includes('"picture"') || text.includes('"p":[')) out.push(`en bild syns medan lagen ritar för ${who}`);
        for (const p of s.papers) if (p.sheet && (!dev?.role || holds || (dev.role === 'team' && dev.team === p.team))) out.push(`teckningen ${p.id} syns i förväg för ${who}`);
        if (s.mine?.state === 'draw' && s.mine.look) out.push('förlagan syns medan mobilen ritar');
      }
      // Varje fråga har någon som får svara på den, om laget har en mobil som är med.
      if (g.step === 'guess' && dev?.role === 'team') for (const p of s.papers) if (p.team === dev.team && Object.values(p.asks).some((a) => a.may && p.quiet)) out.push(`${who} såg bilden och får ändå svara`);
      if (g.step === 'guess') for (const p of s.papers) if (p.picture || ((p.options || p.answers) && !(dev?.role === 'team' && dev.team === p.team))) out.push(`svaret syns i förväg för ${who}`);
      if (g.step === 'blot') for (const [id, b] of Object.entries(s.blots)) if (b.offer && !(dev?.role === 'team' && dev.team === id)) out.push(`${id}s plump syns för ${who}`);
      if (g.step === 'show' && s.show.kind !== 'answer' && (s.show.answers || s.show.by)) out.push(`lagets svar syns för tidigt för ${who}`);
      if (g.step === 'show') for (const c of Object.keys(s.show.by ?? {})) if (s.show.answers[c] !== s.show.picture[c]) out.push('den som svarade fel nämns');
      if (g.step === 'show' && s.show.sheets.some((x) => !QUIPS.some((q) => q.id === x.quip && (q.blot ?? null) === x.blot))) out.push('konstkritikern har inget att säga');
    }
    if (g.step === 'end') {
      if (new Set(g.standings.map((r) => r.team)).size !== ids.length) out.push('ett lag saknas i slutställningen');
      if (g.standings.some((r, i) => i && r.score > g.standings[i - 1].score)) out.push('slutställningen är inte i ordning');
      if (ids.some((id) => !g.awards[id])) out.push('ett lag fick ingen utmärkelse');
      for (const w of g.wall) if (!w.drawings[w.best]) out.push('en tavla saknar sin teckning');
      if (room.gallery.length > 30) out.push(`${room.gallery.length} tavlor i galleriet`);
    }
    return out;
  },
  snap: ({ kludd: g }) => ({ scores: { ...g.scores } }),
};
