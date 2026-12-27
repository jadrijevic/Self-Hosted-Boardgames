// Föraren för Slutstation i masstestet: hur kvällen förs framåt, hur någon krånglar och vad som alltid ska gälla.
import { GAMES } from '../../../server/games.js';
import { PLACE } from '../../../public/slutstation-platser.js';
import { PROGRAM } from '../../../games/slutstation/program.js';
import { BARNMAL } from '../../../games/slutstation/barn.js';
import { SIX_STATION } from '../../../games/slutstation/ledtradar.js';

const GAME = GAMES.slutstation;
const BAGS = ['portfolj', 'ryggsack', 'rullvaska'];
const placeName = (t) => (t.kind === 'barn' ? BARNMAL.find((x) => x.id === t.id)?.name : PLACE[t.id]?.name) ?? t.id;
const driverDev = (room) => { const p = room.people.find((x) => x.id === room.slutstation?.crew?.driver); return p?.team ? p.dev : null; };
// Biljetterna som går att stämpla just nu: de som togs efter att tåget stannade.
const fresh = (g) => (g.stop ? Object.keys(g.tickets).filter((id) => !g.tickets[id].auto && g.tickets[id].at >= g.stop.at) : []);
const waiting = (g) => Object.keys(g.tickets).filter((id) => !g.tickets[id].done);

export default {
  // Varannan kväll har värden valt en högtalare, så att låtfrågorna och reservmelodin också prövas.
  lobby({ room, admin, chance, pick }) {
    admin({ t: 'setLage', lage: pick(['blandat', 'blandat', 'vuxen', 'barn']) });
    admin({ t: 'setResor', n: pick([2, 4, 4, 6]) });
    // En kväll av tre spelas kvällens program, med bestämda resor och skrivna ledtrådar.
    admin({ t: 'setProgram', id: chance(0.33) ? 'jul2026' : '' });
    // Ibland har värden lagt upp foton till några av resorna, ibland tagit bort ett igen.
    for (const n of [1, 2, 3, 4]) if (chance(0.4)) admin({ t: 'foto', key: `jul2026-${n}`, by: 'Astrid Andersson', licens: 'CC BY-SA 4.0' });
    if (chance(0.1)) admin({ t: 'fotoBort', key: 'jul2026-2' });
    if (!chance(0.5)) return;
    room.speakers = [{ id: 'media_player.koket', name: 'Köket', area: 'Kök', lights: [{ id: 'light.tak', color: false }, { id: 'light.ring', color: true }] }, { id: 'media_player.vardagsrum', name: 'Vardagsrummet', area: null, lights: [] }];
    admin({ t: 'setHogtalare', id: 'media_player.koket' });
    admin({ t: 'setLjus', on: chance(0.5) });
    admin({ t: 'setKonduktor', on: chance(0.8) });
  },
  play({ room, send, admin, teamDev, chance, pick, rnd }) {
    const g = room.slutstation;
    const teams = Object.keys(g.scores);
    // Oftast svarar lagets egen mobil. Ett lag utan mobil får hjälp av värden, och ibland hjälper värden ändå.
    const by = (id, msg) => { const dev = teamDev(id); return dev && chance(0.8) ? send(dev.token, msg) : admin({ ...msg, team: id }); };
    // Lokföraren trycker på plattan eller i sin egen mobil, för tidigt eller i rätt tid.
    if (chance(0.12)) {
      const token = Object.keys(room.devices).find((t) => room.devices[t].id === driverDev(room));
      return token && chance(0.6) ? send(token, { t: 'lok' }) : admin({ t: 'lok' });
    }
    if (g.step === 'ride') {
      const choosing = waiting(g);
      const open = teams.filter((id) => !g.tickets[id]);
      const holders = teams.filter((id) => g.tickets[id]?.done);
      const options = g.trip.kind === 'barn' ? g.trip.tickets : [g.trip.id, g.trip.id, 'rom', 'kiruna', 'tokyo', 'saffle', ...(g.station > 2 ? g.trip.six : [])];
      // Lag som har dragit i nödbromsen väljer, ångrar sig och trycker klart, eller låter tiden gå ut.
      if (choosing.length && chance(0.6)) {
        const id = pick(choosing);
        return by(id, g.tickets[id].id && chance(0.5) ? { t: 'done' } : { t: 'pick', id: chance(0.1) ? '' : pick(options) });
      }
      // Kontrollanterna stämplar, ändrar sig, och försöker ibland stämpla fel biljett.
      if (g.stop && chance(0.5)) return by(pick(teams), { t: 'stamp', ok: chance(0.5), ...(chance(0.7) ? { on: pick(teams) } : {}) });
      // De andra bromsar när som helst, också medan tåget står.
      if (open.length && chance(0.2)) return by(pick(open), { t: 'brake' });
      if (open.length && chance(0.3)) return by(pick(open), { t: 'hurry' });
      if (holders.length && chance(0.15)) return by(pick(holders), { t: 'brake', re: true });
      // Lagen med biljett tutar, och ibland försöker ett som inte har någon.
      if (chance(0.25)) return by(pick(holders.length && chance(0.8) ? holders : teams), { t: 'toot' });
      // Ett lag som inte har bromsat försöker svara ändå.
      if (open.length && chance(0.1)) return by(pick(open), pick([{ t: 'pick', id: pick(options) }, { t: 'done' }, { t: 'brake', re: true }]));
    }
    if (g.step === 'hide' && chance(0.8)) return by(pick(teams), { t: 'hide', bag: pick(BAGS) });
    if (g.step === 'search' && chance(0.8)) return by(pick(teams), { t: 'open', bag: pick(BAGS) });
    if (g.step === 'quiz') {
      // Ibland hörs inte låten, och värden (eller servern) byter till en melodi.
      if (g.q.kind === 'musik' && chance(0.08)) return admin({ t: 'ljud', ok: false });
      if (chance(0.75)) {
        const id = pick(teams);
        return by(id, g.answers[id] && chance(0.4) ? { t: 'done' }
          : g.q.input === 'pick' ? { t: 'answer', pick: Math.floor(rnd() * 5) } // ibland en bild som inte finns
            : g.q.input === 'number' ? { t: 'answer', n: g.q.min - 3 + Math.floor(rnd() * (g.q.max - g.q.min + 6)) } // ibland utanför gränserna
              : { t: 'answer', lat: -50 + rnd() * 120, lon: -170 + rnd() * 340 });
      }
    }
    return admin({ t: 'next' });
  },
  // Lokföraren får trycka i sin egen mobil. Det är den enda knappen på plattan som en mobil kan få.
  mayPress: (room, token, msg) => msg.t === 'lok' && room.phase === 'game' && Boolean(room.devices[token]) && room.devices[token].id === driverDev(room),
  junk: (pick) => pick([{ t: 'lok' }, { t: 'setProgram', id: 'jul2026' }, { t: 'setProgram', id: 'x' }, { t: 'pick' }, { t: 'pick', id: 'rom' }, { t: 'pick', id: '' }, { t: 'pick', id: '__proto__' }, { t: 'pick', id: 'rom', team: 'bla' },
    { t: 'brake' }, { t: 'brake', team: 'rod' }, { t: 'brake', re: true }, { t: 'brake', re: 'ja' }, { t: 'next' }, { t: 'setResor', n: 6 }, { t: 'setLage', lage: 'barn' },
    { t: 'stamp' }, { t: 'stamp', ok: true }, { t: 'stamp', ok: false, on: 'rod' }, { t: 'stamp', ok: true, on: '__proto__' }, { t: 'stamp', ok: 'ja', on: 'bla' }, { t: 'stamp', ok: false, on: 'bla', team: 'gron' }, { t: 'hurry' }, { t: 'hurry', team: 'rod' }, { t: 'toot' }, { t: 'toot', team: 'rod' },
    { t: 'hide', bag: 'ryggsack' }, { t: 'hide', bag: '__proto__' }, { t: 'hide', bag: 'portfolj', team: 'bla' }, { t: 'hide' }, { t: 'open', bag: 'rullvaska' }, { t: 'open', bag: 7 }, { t: 'open', bag: 'ryggsack', team: 'rod' },
    { t: 'answer', lat: 'x' }, { t: 'answer', n: 1.5 }, { t: 'answer', lat: 91, lon: 0 }, { t: 'answer', pick: -1 }, { t: 'done' }, { t: 'done', team: 'rod' }, { t: 'done', team: '__proto__' },
    { t: 'ljud', ok: false }, { t: 'ljud' }, { t: 'setHogtalare', id: 'media_player.koket' }, { t: 'setHogtalare', id: 'switch.lampa' }, { t: 'vote', game: 'syna' }]),
  check(room, before, views, stage, phones) {
    const out = [];
    const g = room.slutstation;
    const ids = Object.keys(g.scores);
    const st = stage.slutstation;
    const all = [{ team: null, s: st }, ...phones.map((p) => ({ team: p.dev?.role === 'team' ? p.dev.team : null, s: p.view.slutstation }))];

    // Poängen räknas en gång till här, ur biljetterna, stämplarna, väskorna och svaren. Den ändras bara vid tre steg.
    if (before) {
      const should = Object.fromEntries(ids.map((id) => [id, 0]));
      const went = `${before.step}>${g.step}`;
      if (went === 'ride>arrive') {
        const times = g.journey === g.journeys - 1 ? 2 : 1; // på den sista resan är allt värt dubbelt
        const right = (id) => before.tickets[id]?.id === g.trip.id;
        for (const [id, k] of Object.entries(before.tickets)) {
          if (right(id)) should[id] += GAME.POINTS[k.station] * times;
          else if (!k.auto && !Object.values(before.stamps).some((x) => x.on === id && !x.ok)) should[id] += 3 * times;
        }
        for (const [by, x] of Object.entries(before.stamps)) if (x.ok === right(x.on)) should[by] += (x.ok ? 1 : 3) * times;
      } else if (went === 'search>bags') {
        for (const [id, b] of Object.entries(g.bags)) should[b.opened === b.hid ? b.by : id] += 3;
      } else if (went === 'quiz>quizend') {
        const { off, won } = g.q.result;
        const best = Math.min(...Object.values(off));
        for (const id of won) should[id] += 3;
        for (const id of Object.keys(off)) if (won.includes(id) !== (g.q.input === 'pick' ? g.answers[id].pick === g.q.answer.i : off[id] === best)) out.push(`fel lag fick poängen för frågan: ${id}`);
      }
      for (const id of ids) if (g.scores[id] - before.scores[id] !== should[id]) out.push(`poängen ändrades fel vid ${went}: ${id} fick ${g.scores[id] - before.scores[id]} och skulle ha fått ${should[id]}`);
    }

    // Vad som är hemligt, på plattan och i varje mobil.
    for (const { team, s } of all) {
      // Kartan med resorna som är gjorda får visa vilka orter som helst, och bland de sex biljetterna ska resmålet finnas.
      const text = JSON.stringify({ ...s, history: null, trip: s.trip && { ...s.trip, six: null } });
      if (s.host) out.push('det värden ser syns för någon annan');
      if ((s.mine?.team ?? null) !== team) out.push(`fel lags sida visas för ${team}`);
      if (g.step === 'ride') {
        const own = team && g.tickets[team] ? new Set([g.tickets[team].id, ...Object.values(g.tickets[team].votes).map((v) => v.id)]) : new Set();
        if (g.trip.kind === 'vuxen') {
          for (const [id, k] of Object.entries(g.tickets)) if (id !== team && k.id && !own.has(k.id) && (text.includes(`"${k.id}"`) || text.includes(`"name":"${PLACE[k.id].name}"`))) out.push(`vart ${id} vill syns för ${team}`);
          if (!own.has(g.trip.id) && text.includes(`"${g.trip.id}"`)) out.push('resmålet syns före ankomsten');
        }
        if (JSON.stringify(s.stamp).includes('ok')) out.push('stämpeln syns före ankomsten');
        if (JSON.stringify(s.tickets).includes('"id"')) out.push('en biljett visar vart den gäller');
        if (team && JSON.stringify(s.mine.stamp) !== JSON.stringify(g.stamps[team] ?? null)) out.push(`fel stämpel visas för ${team}`);
        if (team && (s.mine.ticket?.id ?? null) !== (g.tickets[team]?.id ?? null)) out.push(`fel biljett visas för ${team}`);
        const six = g.trip.kind === 'vuxen' && g.station >= SIX_STATION;
        if ((s.trip.six != null) !== six || (six && (new Set(s.trip.six.map((t) => t.id)).size !== 6 || !s.trip.six.some((t) => t.id === g.trip.id)))) out.push('de sex biljetterna stämmer inte');
        if (Object.keys(s.tooted).some((id) => !g.tickets[id])) out.push('ett lag utan biljett har tutat');
        if (s.trip.clues.length !== g.station + 1 || s.trip.things.length !== g.station + 1) out.push('saker eller ledtrådar som inte har kommit syns');
        if (s.arrived) out.push('ankomsten syns under resan');
        if (g.trip.why?.some((w) => text.includes(w.text))) out.push('en förklaring syns före ankomsten');
      }
      if (['hide', 'search'].includes(g.step)) {
        if (/"(hid|opened|found|in|junk)":/.test(JSON.stringify(s.bags))) out.push('var sakerna ligger syns innan väskorna öppnas');
        if (team && s.mine.bags.hid !== g.bags[team].hid) out.push(`fel gömställe visas för ${team}`);
      }
      if (g.step === 'quiz') {
        if (s.q.answer || s.q.result) out.push('svaret på plats syns före tiden');
        if (s.q.options && JSON.stringify(s.q.options).includes('"i"')) out.push('bildfrågans rätta bild syns före tiden');
        if (Object.keys(s.answers).some((id) => id !== team)) out.push(`ett annat lags svar på plats syns för ${team}`);
        if (g.q.kind === 'musik' && text.includes(g.q.track.title)) out.push('låtens namn syns före svaret');
      }
      // Värdens foto: versionen följer stationen, och vem som tog det sägs först med den skarpa bilden.
      if (s.foto) {
        if (!g.program || !Object.hasOwn(room.foton, `${g.program}-${g.journey + 1}`)) out.push('ett foto visas som inte finns för resan');
        if (g.step === 'ride' && s.foto.n !== Math.min(g.station, 4)) out.push(`fotots version stämmer inte med stationen: ${s.foto.n} vid ${g.station + 1}`);
        if (g.step === 'ride' && (s.foto.by != null || s.foto.licens != null)) out.push('fotografens namn syns under resan');
        if (['intro', 'platform', 'end'].includes(g.step)) out.push(`ett foto visas i steget: ${g.step}`);
      }
    }
    if (phones.filter((p) => p.view.slutstation.mine?.drives).length > 1) out.push('fler än en mobil får köra tåget');

    // Nödbromsen: tåget står stilla så länge något lag väljer, och bara under resan.
    if (waiting(g).length && !g.stop) out.push('ett lag väljer fast tåget rullar');
    if (g.stop && g.step !== 'ride') out.push('tåget står stilla utanför resan');
    if (g.stop && g.endsAt !== g.stop.until) out.push('klockan går fast tåget står stilla');
    // Tutor och otåliga lag kortar en station. Bara ett stopp får göra den längre, och en paus flyttar båda klockorna lika.
    if (before?.ride && g.step === 'ride' && before.ride.key === `${g.journey}|${g.station}|${g.stopped}` && !g.stop && g.endsAt - g.since > before.ride.ms) out.push('en station blev längre utan att tåget hade stannat');
    if (g.stop?.final && ids.some((id) => !g.tickets[id])) out.push('sista chansen utan att alla lag är med');
    if (g.step === 'ride') {
      if (JSON.stringify(st.stop?.teams ?? []) !== JSON.stringify(waiting(g))) out.push('plattan visar fel lag som väljer');
      for (const [id, k] of Object.entries(g.tickets)) if (k.station > g.station) out.push(`en biljett från en station som inte har kommit: ${id}`);
      for (const [by, x] of Object.entries(g.stamps)) if (by === x.on || !g.tickets[x.on] || g.tickets[x.on].auto) out.push(`en stämpel på en biljett som inte går att stämpla: ${by} på ${x.on}`);
      const can = fresh(g);
      for (const id of ids) if (st.stamp.open.includes(id) !== (!g.stamps[id] && can.some((on) => on !== id))) out.push(`fel lag får stämpla: ${id}`);
    }
    // Ombokningen går en gång per kväll och lag.
    for (const id of ids) if (g.results.filter((r) => r.guesses[id]?.re).length + (g.step === 'ride' && g.tickets[id]?.re ? 1 : 0) > 1) out.push(`ett lag bytte biljett två gånger: ${id}`);
    // Kvällens program: resan går dit programmet säger, och på plats kommer en bild, ett tal och kartan, i den ordningen.
    if (g.program && g.trip && g.trip.id !== PROGRAM[g.program].resor[g.journey]?.id) out.push('resan går inte dit kvällens program säger');
    if (['quiz', 'quizend'].includes(g.step)) {
      if (g.q.of !== (g.program ? 3 : 1) || (g.program && g.q.kind !== ['bild', 'tal', 'karta'][g.q.n])) out.push(`fel fråga på plats: ${g.q.kind} som nummer ${g.q.n + 1} av ${g.q.of}`);
      for (const [id, a] of Object.entries(g.answers)) {
        if (g.q.input === 'pick' && !(a.pick >= 0 && a.pick < g.q.options.length)) out.push(`en bild som inte finns sparades för: ${id}`);
        if (g.q.input === 'number' && !(a.n >= g.q.min && a.n <= g.q.max)) out.push(`ett tal utanför gränserna sparades för: ${id}`);
      }
    }

    // Fotot ur Wikipedia och musiken: fotot först från sin station, och musiken bara medan låtfrågan pågår.
    if (g.step === 'ride' && g.station < GAME.PHOTO_STATION[g.trip.kind] && (st.photo || GAME.picture(room))) out.push('fotot syns före sin station');
    const want = GAME.effect(room) ?? {};
    if (want.play && (g.step !== 'quiz' || g.q.kind !== 'musik' || want.play.player !== room.settings.hogtalare)) out.push('musik spelas utanför låtfrågan');
    // Konduktören säger bara det plattan får visa: aldrig resmålet under resan, och inget medan musiken spelas.
    if (want.say && g.step === 'ride' && want.say.text.includes(placeName(g.trip))) out.push('konduktören säger resmålet under resan');
    if (want.say && g.step === 'quiz' && want.say.text.includes('Här ligger')) out.push('konduktören säger svaret på plats');
    if (want.say && g.step === 'quiz' && ['musik', 'melodi'].includes(g.q.kind)) out.push('konduktören pratar i musiken');
    if (want.lights && !room.settings.ljus) out.push('lamporna styrs fast de är avslagna');
    return out;
  },
  snap: ({ slutstation: g }) => ({
    step: g.step,
    ride: g.step === 'ride' && !g.stop ? { key: `${g.journey}|${g.station}|${g.stopped}`, ms: g.endsAt - g.since } : null,
    scores: { ...g.scores },
    tickets: Object.fromEntries(Object.entries(g.tickets).map(([id, k]) => [id, { id: k.id, station: k.station, auto: k.auto }])),
    stamps: structuredClone(g.stamps),
  }),
};
