// Föraren för Slutstation i masstestet: hur kvällen förs framåt, hur någon krånglar och vad som alltid ska gälla.
import { GAMES } from '../../../server/games.js';
import { PLACE } from '../../../public/slutstation-platser.js';
import { PROGRAM } from '../../../games/slutstation/program.js';

const PLACE_NAME = (id) => PLACE[id]?.name ?? id;

export default {
  // Varannan kväll har värden valt en högtalare, så att låtfrågorna och reservmelodin också prövas.
  lobby({ room, admin, chance, pick }) {
    admin({ t: 'setLage', lage: pick(['blandat', 'blandat', 'vuxen', 'barn']) });
    // En kväll av tre spelas kvällens program, med bestämda resor och skrivna ledtrådar.
    admin({ t: 'setProgram', id: chance(0.33) ? 'jul2026' : '' });
    // Ibland har värden lagt upp foton till några av resorna, ibland tagit bort ett igen.
    for (const n of [1, 2, 3, 4]) if (chance(0.4)) admin({ t: 'foto', key: `jul2026-${n}`, by: 'Anna Andersson', licens: 'CC BY-SA 4.0' });
    if (chance(0.1)) admin({ t: 'fotoBort', key: 'jul2026-2' });
    // Två kvällar av tre har egna resmål till hemresan.
    if (chance(0.67)) admin({ t: 'hemresaAdd', name: pick(['Mormors stuga', '<b>Fet</b>', 'Lissabon 2023']), lat: 40 + chance(0.5) * 20, lon: pick([-9, 13, 150]), clues: ['Här fyllde mormor 70.', pick(['', 'Hit åker vi och plockar svamp.'])] });
    if (!chance(0.5)) return;
    room.speakers = [{ id: 'media_player.koket', name: 'Köket', area: 'Kök', lights: [{ id: 'light.tak', color: false }, { id: 'light.ring', color: true }] }, { id: 'media_player.vardagsrum', name: 'Vardagsrummet', area: null, lights: [] }];
    admin({ t: 'setHogtalare', id: 'media_player.koket' });
    admin({ t: 'setLjus', on: chance(0.5) });
    admin({ t: 'setKonduktor', on: chance(0.8) });
  },
  play(ctx) {
    const { room, send, admin, teamDev, chance, pick } = ctx;
    const g = room.slutstation;
    if (g.step === 'ride') {
      // Lag som har dragit i nödbromsen väljer, ångrar sig och trycker klart, eller låter tiden gå ut.
      // De andra bromsar när som helst, också medan tåget står. Ibland svarar värden åt ett lag.
      const answering = Object.keys(g.locked).filter((id) => g.locked[id].done === false);
      const open = Object.keys(g.scores).filter((id) => !g.locked[id]);
      const options = g.trip.kind === 'barn' ? g.trip.tickets : [g.trip.id, 'rom', 'kiruna', 'tokyo', 'saffle'];
      const by = (id, msg) => { const dev = teamDev(id); return dev && chance(0.8) ? send(dev.token, msg) : admin({ ...msg, team: id }); };
      if (answering.length && chance(0.6)) {
        const id = pick(answering);
        return by(id, g.locked[id].id && chance(0.5) ? { t: 'klar' } : { t: 'pick', id: chance(0.1) ? '' : pick(options) });
      }
      if (open.length && chance(0.25)) return by(pick(open), { t: 'brake' });
      // Ett lag som inte har bromsat försöker svara ändå.
      if (open.length && chance(0.1)) return by(pick(open), pick([{ t: 'pick', id: pick(options) }, { t: 'klar' }]));
      if (chance(0.05)) return admin({ t: 'pause' });
    }
    // Ibland hörs inte låten, och värden (eller servern) byter till en melodi.
    if (g.step === 'plats' && g.q.kind === 'musik' && chance(0.08)) return admin({ t: 'ljud', ok: false });
    if (g.step === 'plats' && chance(0.75)) {
      const id = pick(Object.keys(g.scores));
      const msg = g.answers[id] && chance(0.4) ? { t: 'klar' }
        : g.q.input === 'year' ? { t: 'svar', year: 1900 + Math.floor(ctx.rnd() * 126) }
          : g.q.input === 'pick' ? { t: 'svar', pick: Math.floor(ctx.rnd() * 5) } // ibland en bild som inte finns
            : g.q.input === 'number' ? { t: 'svar', n: g.q.min - 3 + Math.floor(ctx.rnd() * (g.q.max - g.q.min + 6)) } // ibland utanför gränserna
              : { t: 'svar', lat: -50 + ctx.rnd() * 120, lon: -170 + ctx.rnd() * 340 };
      const dev = teamDev(id);
      return dev && chance(0.8) ? send(dev.token, msg) : admin({ ...msg, team: id });
    }
    // Lokföraren trycker ibland på storbilden, för tidigt eller i rätt tid.
    if (['intro', 'arrive', 'platssvar'].includes(g.step) && chance(0.15)) return admin({ t: 'lok' });
    // Hemresan: lagen sätter nålar, ibland flera gånger.
    if (g.step === 'hem' && chance(0.7)) {
      const id = pick(Object.keys(g.scores));
      const msg = { t: 'hemsvar', lat: -60 + ctx.rnd() * 140, lon: -170 + ctx.rnd() * 340 };
      const dev = teamDev(id);
      return dev && chance(0.8) ? send(dev.token, msg) : admin({ ...msg, team: id });
    }
    return admin({ t: 'next' });
  },
  done: (g) => g.step === 'hemma' || (g.step === 'end' && !(g.hem && !g.hemDone)),
  junk: (pick) => pick([{ t: 'lok' }, { t: 'setProgram', id: 'jul2026' }, { t: 'setProgram', id: 'x' }, { t: 'hemsvar', lat: 1, lon: 1 }, { t: 'hemsvar', lat: 'x' }, { t: 'hemresaAdd', name: 'x', lat: 1, lon: 1, clues: ['a'] }, { t: 'pick' }, { t: 'pick', id: 'rom' }, { t: 'pick', id: '' }, { t: 'pick', id: '__proto__' }, { t: 'brake' }, { t: 'brake', team: 'rod' }, { t: 'pause' }, { t: 'next' }, { t: 'setResor', n: 4 }, { t: 'svar', lat: 'x' }, { t: 'svar', year: 1.5 }, { t: 'svar', lat: 91, lon: 0 }, { t: 'klar' }, { t: 'klar', team: 'rod' }, { t: 'klar', team: '__proto__' }, { t: 'pick', id: 'rom', team: 'bla' }, { t: 'ljud', ok: false }, { t: 'ljud' }, { t: 'setHogtalare', id: 'media_player.koket' }, { t: 'setHogtalare', id: 'switch.lampa' }, { t: 'setLage', lage: 'barn' }, { t: 'vote', game: 'syna' }]),
  check(room, before, views, stage) {
    const out = [];
    const g = room.slutstation;
    if (before) for (const [id, v] of Object.entries(before.scores)) if (g.scores[id] < v) out.push(`poängen minskade för ${id}: ${v} → ${g.scores[id]}`);
    // Extrapoängen till första rätta: högst ett lag per resa, och bara ett som drog rätt i spaken.
    for (const r of g.results) {
      const firsts = Object.values(r.guesses).filter((x) => x?.first);
      if (firsts.length > 1) out.push('flera lag fick extrapoängen');
      if (firsts.some((x) => !x.right || x.auto)) out.push('extrapoängen gick till ett lag som inte drog rätt');
    }
    for (const [team, v] of Object.entries(views)) {
      const s = v.slutstation;
      if (s.answers) out.push(`värdens svarslista syns för ${team}`);
      if (s.mine && s.mine.locked && g.locked[team] && s.mine.locked.id !== g.locked[team].id) out.push(`fel svar visas för ${team}`);
    }
    const st = stage.slutstation;
    if (st.answers || st.mine) out.push('lagens val syns på storbilden');
    // Nödbromsen: tåget står stilla så länge något lag svarar, och bara under resan.
    const answering = Object.keys(g.locked).filter((id) => g.locked[id].done === false);
    if (answering.length && !g.stop) out.push('ett lag svarar fast tåget rullar');
    if (g.stop && g.step !== 'ride') out.push('tåget står stilla utanför resan');
    if (g.stop && g.paused == null && g.endsAt !== g.stop.until) out.push('klockan går fast tåget står stilla');
    if (g.stop?.final && Object.keys(g.scores).some((id) => !g.locked[id])) out.push('sista chansen utan att alla lag är med');
    // Kvällens program: resan går dit programmet säger, och förklaringarna syns först när tåget är framme.
    if (g.program && g.trip && g.trip.id !== PROGRAM[g.program].resor[g.journey]?.id) out.push('resan går inte dit kvällens program säger');
    if (g.step === 'ride' && g.trip.why) {
      for (const v of [st, ...Object.values(views).map((x) => x.slutstation)]) if (g.trip.why.some((w) => JSON.stringify(v).includes(w.text))) out.push('en förklaring syns före ankomsten');
    }
    if (g.step === 'ride') {
      if (JSON.stringify(st.stop?.teams ?? []) !== JSON.stringify(answering)) out.push('storbilden visar fel lag som svarar');
      for (const [team, l] of Object.entries(g.locked)) {
        if (l.station > g.station) out.push(`${team} bromsade vid en station som inte har kommit`);
        // Ett lags svar får inte synas för något annat lag eller på storbilden. I barnresan är svaret
        // en av biljetterna som alla ser, så där går det inte att leta efter det i texten.
        if (!l.id || g.trip.kind !== 'vuxen') continue;
        if (JSON.stringify(st).includes(`"${l.id}"`)) out.push(`svaret från ${team} syns på storbilden`);
        for (const [other, v] of Object.entries(views)) if (other !== team && g.locked[other]?.id !== l.id && JSON.stringify(v.slutstation).includes(`"${l.id}"`)) out.push(`svaret från ${team} syns för ${other}`);
      }
      if (st.trip.clues.length !== g.station + 1) out.push('ledtrådar som inte har kommit syns');
      // Resmålet får inte synas före ankomsten (i barnresan finns det bland biljetterna, som det ska).
      if (g.trip.kind === 'vuxen' && JSON.stringify(st).includes(`"${g.trip.id}"`)) out.push('resmålet syns före ankomsten');
      if (st.arrived) out.push('ankomsten syns under resan');
    }
    // Fotot och musiken: fotot först från sin station, och musiken bara medan låtfrågan pågår.
    const game = GAMES.slutstation;
    if (g.step === 'ride' && g.station < game.PHOTO_STATION[g.trip.kind] && (st.photo || game.picture(room))) out.push('fotot syns före sin station');
    const want = game.effect(room) ?? {};
    const play = want.play;
    if (play && (g.step !== 'plats' || g.q.kind !== 'musik' || play.player !== room.settings.hogtalare)) out.push('musik spelas utanför låtfrågan');
    // Konduktören säger bara det storbilden får visa: aldrig resmålet under resan, aldrig svaret på plats i förväg.
    if (want.say && g.step === 'ride' && g.trip.kind === 'vuxen' && want.say.text.includes(PLACE_NAME(g.trip.id))) out.push('konduktören säger resmålet under resan');
    if (want.say && g.step === 'plats' && g.q.answer?.name && g.q.input === 'map' && want.say.text.includes(`Här ligger ${g.q.answer.name}`)) out.push('konduktören säger svaret på plats');
    if (want.say && g.step === 'plats' && ['musik', 'melodi'].includes(g.q.kind)) out.push('konduktören pratar i musiken');
    if (want.lights && !room.settings.ljus) out.push('lamporna styrs fast de är avslagna');
    if (g.step === 'plats' && g.q.kind === 'musik' && JSON.stringify(st).includes(g.q.track.title)) out.push('låtens namn syns före svaret');
    if (g.step === 'hem') {
      const seen = JSON.stringify(stage.slutstation);
      if (seen.includes(`"${g.hem.name}"`) || seen.includes(`"lat":${g.hem.lat},"lon":${g.hem.lon}`)) out.push('hemresans resmål syns före ankomsten');
      for (const [team, v] of Object.entries(views)) if (v.slutstation.hem.mine && JSON.stringify(v.slutstation.hem.mine) !== JSON.stringify(g.hemPins[team] ?? null)) out.push(`fel nål visas för ${team}`);
    }
    if (before && JSON.stringify(before.scores) !== JSON.stringify(g.scores) && ['hem', 'hemma'].includes(g.step)) out.push('hemresan ändrade poängen');
    // Frågorna på plats: i kvällens program tre per resa, i ordning, annars en. Poängen för en fråga
    // är en per rätt bild, och två till den eller dem som är närmast.
    if ((g.step === 'plats' || g.step === 'platssvar') && g.program) {
      const want = ['bild', 'tal', 'karta'];
      if (g.qTotal !== 3 || g.q.kind !== want[g.qn]) out.push(`fel fråga på plats i programmet: ${g.q.kind} som nummer ${g.qn + 1} av ${g.qTotal}`);
    }
    if (g.step === 'platssvar' && before && before.step === 'plats') {
      const r = g.q.result;
      for (const id of Object.keys(g.scores)) {
        const got = g.scores[id] - before.scores[id];
        const should = r.won.includes(id) ? (g.q.input === 'pick' ? 1 : 2) : 0;
        if (got !== should) out.push(`${id} fick ${got} poäng på plats men skulle ha fått ${should}`);
      }
      if (g.q.input === 'pick' && r.won.some((id) => g.answers[id]?.pick !== g.q.answer.i)) out.push('fel bild gav poäng');
      for (const [id, a] of Object.entries(g.answers)) {
        if (g.q.input === 'pick' && !(a.pick >= 0 && a.pick < g.q.options.length)) out.push(`en bild som inte finns sparades för ${id}`);
        if (g.q.input === 'number' && !(a.n >= g.q.min && a.n <= g.q.max)) out.push(`ett tal utanför gränserna sparades för ${id}`);
      }
    }
    // Värdens foto: versionen följer stationen, och vem som tog det sägs först med den skarpa bilden.
    for (const v of [st, ...Object.values(views).map((x) => x.slutstation)]) {
      if (!v.foto) continue;
      if (!g.program || !Object.hasOwn(room.foton, `${g.program}-${g.journey + 1}`)) out.push('ett foto visas som inte finns för resan');
      if (g.step === 'ride' && v.foto.n !== Math.min(g.station, 4)) out.push(`fotots version ${v.foto.n} visas vid station ${g.station + 1}`);
      if (g.step === 'ride' && (v.foto.by != null || v.foto.licens != null)) out.push('fotografens namn syns under resan');
      if (['intro', 'end', 'hem', 'hemma'].includes(g.step)) out.push(`ett foto visas i steget ${g.step}`);
    }
    if (g.step === 'plats') {
      if (st.q.answer) out.push('svaret på plats syns före tiden');
      if (st.q.options && JSON.stringify(st.q.options).includes('"i"')) out.push('bildfrågans rätta bild syns före tiden');
      if (Object.keys(st.svar).length) out.push('lagens svar på plats syns på storbilden');
      for (const [team, v] of Object.entries(views)) if (Object.keys(v.slutstation.svar).some((id) => id !== team)) out.push(`ett annat lags svar på plats syns för ${team}`);
    }
    return out;
  },
  snap: (room) => ({ scores: { ...room.slutstation.scores }, step: room.slutstation.step }),
};
