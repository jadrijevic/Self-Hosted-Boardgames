// Masstest för spelen utöver Syna: kvällar där allt krånglar, med kontroller efter varje meddelande.
// Varje spel har en förare nedan: hur kvällen förs framåt, hur någon krånglar, och vad som alltid ska gälla.
// Gemensamt för alla spel: spellogiken kastar aldrig, sidorna går att rita, ett lagnamn blir aldrig HTML,
// läget är detsamma efter att ha sparats och lästs, händelseloggen går att skriva och värden tar kvällen i mål.
//
//   node tools/storm/others.js [kvällar per spel] [frö]

import { pathToFileURL } from 'node:url';
import { newRoom, addDevice, apply, viewFor, normalize, tick, logEntry } from '../../server/room.js';
import { GAMES } from '../../server/games.js';
import { rng32 } from './scenarios.js';
import { PLACE } from '../../public/slutstation-platser.js';
import { LATAR } from '../../games/latlinjen/latar.js';
import { PROGRAM } from '../../games/slutstation/program.js';

const PLACE_NAME = (id) => PLACE[id]?.name ?? id;

const VIEWS = {};
for (const id of Object.keys(GAMES)) if (id !== 'syna') VIEWS[id] = await import(`../../public/${id}.js`);

// Förarna. play gör ett vettigt drag, check returnerar brott mot spelets regler.
export const DRIVERS = {
  slutstation: {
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
  },
  grottan: {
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
  },
  rummet: {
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
  },
  gubben: {
    play(ctx) {
      const { room, send, admin, teamDev, chance, rnd } = ctx;
      const g = room.gubben;
      const ids = room.teams.map((t) => t.id);
      const id = ids[Math.floor(rnd() * ids.length)];
      const dev = teamDev(id);
      const as = (m) => (dev && chance(0.85) ? send(dev.token, m) : admin({ ...m, team: id }));
      if (g.step === 'draw') {
        if (chance(0.6)) return as({ t: 'stroke', points: Array.from({ length: 2 * (2 + Math.floor(rnd() * 40)) }, (_, i) => Math.floor(rnd() * (i % 2 ? 601 : 1001))) });
        return as({ t: pick3(rnd, ['donePart', 'donePart', 'undoStroke', 'clearPart']) });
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
  },
  latlinjen: {
    // Varannan kväll med högtalare. Då kan låten också tystna och visas som text mitt i.
    // Varannan kväll spelas en i taget, med stöld.
    lobby({ room, admin, chance, pick }) {
      admin({ t: 'setLage', lage: pick(['blandat', 'vuxen', 'barn']) });
      admin({ t: 'setMal', n: pick([6, 8, 10]) });
      admin({ t: 'setSteal', on: chance(0.5) });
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
      // En i taget: laget i tur lägger, och de andra gissar artisten om de får eller försöker i otid.
      if (g.steal && g.step === 'listen') {
        if (chance(0.04)) return admin({ t: pick(['replay', 'skip']) });
        if (g.music && chance(0.05)) return admin({ t: 'ljud', ok: false });
        const id = chance(0.7) ? g.spot : pick(Object.keys(g.picks));
        const dev = teamDev(id);
        const as = (m) => (dev && chance(0.8) ? send(dev.token, m) : admin({ ...m, team: id }));
        const p = g.picks[id];
        if (g.options.length && p.artist == null && chance(0.5)) return as({ t: 'artist', name: pick(g.options) });
        if (id !== g.spot) return as(pick([{ t: 'place', slot: 0 }, { t: 'lock' }, { t: 'steal', slot: 0 }, { t: 'pass' }]));
        if ((g.tokens[id] ?? 0) >= 3 && chance(0.3)) return as({ t: 'buy', on: true });
        if (p.slot == null && !p.buy) return as({ t: 'place', slot: Math.floor(rnd() * ((g.lines[id]?.length ?? 0) + 1)) });
        if (chance(0.3)) return as({ t: 'place', slot: Math.floor(rnd() * ((g.lines[id]?.length ?? 0) + 1)) }); // ångrar sig
        return as({ t: 'lock' });
      }
      if (g.step === 'steal') {
        if (chance(0.05)) return admin({ t: pick(['replay', 'skip', 'next']) });
        if (g.music && chance(0.03)) return admin({ t: 'ljud', ok: false });
        const id = pick(Object.keys(g.picks));
        const dev = teamDev(id);
        const as = (m) => (dev && chance(0.8) ? send(dev.token, m) : admin({ ...m, team: id }));
        if (g.options.length && g.picks[id].artist == null && chance(0.3)) return as({ t: 'artist', name: pick(g.options) });
        // Också laget i tur och lag som redan har valt försöker, och platser som är tagna eller inte finns.
        return as(chance(0.3) ? { t: 'pass' } : { t: 'steal', slot: Math.floor(rnd() * ((g.lines[g.spot]?.length ?? 0) + 2)) });
      }
      if (g.step === 'listen') {
        if (chance(0.04)) return admin({ t: pick(['replay', 'skip']) });
        if (g.music && chance(0.05)) return admin({ t: 'ljud', ok: false });
        const open = Object.keys(g.picks).filter((id) => !g.picks[id].locked);
        const id = open[Math.floor(rnd() * open.length)];
        const dev = teamDev(id);
        const as = (m) => (dev && chance(0.8) ? send(dev.token, m) : admin({ ...m, team: id }));
        const p = g.picks[id];
        if (g.options.length && p.artist == null && chance(0.6)) return as({ t: 'artist', name: pick(g.options) });
        if ((g.tokens[id] ?? 0) >= 3 && chance(0.3)) return as({ t: 'buy', on: true });
        if (p.slot == null && !p.buy) return as({ t: 'place', slot: Math.floor(rnd() * ((g.lines[id]?.length ?? 0) + 1)) });
        return as({ t: 'lock' });
      }
      // Rätt svar: laget i tur väljer. Andra lag försöker, värden väljer åt laget, eller går bara vidare.
      if (g.step === 'reveal' && g.choice === 'pick' && chance(0.8)) {
        const dev = teamDev(chance(0.85) ? g.spot : pick(Object.keys(g.picks)));
        const m = { t: pick(['more', 'bank']) };
        return dev && chance(0.8) ? send(dev.token, m) : admin(m);
      }
      if (g.step === 'reveal' && chance(0.2)) return admin({ t: pick(['lok', 'replay']) });
      if (g.step === 'intro' && chance(0.3)) return admin({ t: 'lok' });
      return admin({ t: 'next' });
    },
    junk: (pick) => pick([{ t: 'place', slot: 0 }, { t: 'place', slot: 99 }, { t: 'place', slot: 1.5 }, { t: 'place', slot: '1' }, { t: 'artist', name: 'ABBA' }, { t: 'artist', name: '__proto__' }, { t: 'buy', on: true }, { t: 'buy', on: false }, { t: 'lock' }, { t: 'lock', team: '__proto__' }, { t: 'replay' }, { t: 'skip' }, { t: 'lok' }, { t: 'ljud', ok: false }, { t: 'setMal', n: 7 }, { t: 'steal', slot: 0 }, { t: 'steal', slot: 99 }, { t: 'steal', slot: '1' }, { t: 'steal', slot: 0, team: '__proto__' }, { t: 'pass' }, { t: 'pass', team: 'constructor' }, { t: 'setSteal', on: true }, { t: 'setSteal', on: 'ja' }, { t: 'setKort', kort: 'foton' }, { t: 'setKort', kort: '__proto__' }, { t: 'setTempo', tempo: 'hets' }, { t: 'setTempo', tempo: '__proto__' }]),
    check(room, before, views, stage) {
      const out = [];
      const g = room.latlinjen;
      const year = (i) => (g.cards ?? LATAR)[i].year;
      const fits = (line, slot, y) => slot != null && (slot === 0 || year(line[slot - 1]) <= y) && (slot === line.length || y <= year(line[slot]));
      if (before && before.steal !== g.steal) out.push('sättet att spela ändrades mitt i spelet');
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
        if (g.step === 'steal' && new Set(slots).size !== slots.length) out.push('två lag ligger på samma plats');
        for (const id of ids) {
          const p = g.picks[id] ?? {};
          if (g.step === 'listen' && id !== g.spot && (p.slot != null || p.buy || p.locked)) out.push(`${id} lade fast det inte står i tur`);
          if (p.artist != null && !p.quiz) out.push(`${id} gissade artisten utan att få`);
        }
        if (g.step === 'listen' || g.step === 'steal') {
          for (const v of [...Object.values(views), stage]) {
            if (!g.textOnly && v.latlinjen.song) out.push('låten syns före svaret');
            if (v.latlinjen.right || v.latlinjen.secret) out.push('svaret syns före svaret');
          }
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
  },
};
const pick3 = (rnd, list) => list[Math.floor(rnd() * list.length)];

export function runOthers(evenings = 100, seed = 1) {
  const report = { evenings: 0, sent: 0, finished: 0, rescued: 0, restarts: 0, steps: {}, violations: {} };
  for (const [id, drv] of Object.entries(DRIVERS)) {
    for (let e = 0; e < evenings; e++) evening(id, drv, seed * 1000 + e, report);
  }
  return report;
}

function evening(id, drv, seed, report) {
  const rnd = rng32(seed);
  const chance = (p) => rnd() < p;
  const pick = (list) => list[Math.floor(rnd() * list.length)];
  report.evenings += 1;
  const fail = (type, detail) => {
    const v = report.violations[`${id}: ${type}`] ??= { count: 0, examples: [] };
    v.count += 1;
    if (v.examples.length < 3) v.examples.push({ seed, detail: String(detail).slice(0, 220) });
  };
  let room = newRoom(2 + Math.floor(rnd() * 5));
  room.teams[0].name = '<b>Fet</b>'; // ska alltid visas som text
  let now = Date.UTC(2026, 11, 24, 17); // ett riktigt klockslag: en paus flyttar spelets klockor
  const devices = [];
  const join = (role, team) => {
    const token = `tok-${devices.length}-${seed}`;
    addDevice(room, token, `d${devices.length}`);
    apply(room, token, { t: 'choose', role, team });
    devices.push({ token, home: team });
  };
  for (const t of room.teams) if (chance(0.85)) join('team', t.id);
  join('audience');
  const teamDev = (team) => devices.find((d) => room.devices[d.token]?.role === 'team' && room.devices[d.token]?.team === team);
  let before = null;
  const check = () => {
    const g = room[id];
    if (room.phase !== 'game' || !g) { before = null; return; }
    report.steps[`${id}:${g.step}`] = (report.steps[`${id}:${g.step}`] ?? 0) + 1;
    try {
      const own = {};
      for (const d of devices) {
        const dev = room.devices[d.token];
        const v = viewFor(room, d.token, 'player');
        if (dev?.role === 'team' && v[id]) own[dev.team] = v;
        const html = VIEWS[id].player(v, now);
        if (html.includes('<b>Fet</b>')) fail('ett lagnamn blev HTML', 'mobilen');
      }
      const stage = viewFor(room, null, 'stage');
      const hosted = viewFor(room, null, 'admin');
      if (VIEWS[id].stage(stage, now).includes('<b>Fet</b>') || VIEWS[id].admin(hosted, now, '').includes('<b>Fet</b>')) fail('ett lagnamn blev HTML', 'storbild eller värd');
      own.__stage = stage;
      for (const v of drv.check(room, before, Object.fromEntries(Object.entries(own).filter(([k]) => k !== '__stage')), stage)) fail(v.split(':')[0], v);
      JSON.stringify(logEntry(room));
      before = drv.snap(room);
    } catch (err) {
      fail('en vy eller kontroll kastade', err.stack?.split('\n').slice(0, 2).join(' '));
    }
  };
  const send = (token, msg, isAdmin = false) => {
    report.sent += 1;
    let error;
    try {
      error = apply(room, token, msg, isAdmin, now, rnd);
    } catch (err) {
      fail('spellogiken kastade', `${JSON.stringify(msg)}: ${err.message}`);
    }
    check();
    return error;
  };
  const admin = (msg) => send(null, msg, true);
  send(null, { t: 'setGame', game: id }, true);
  drv.lobby?.({ room, admin, chance, pick });
  // Lamporna: inga, ett rum, flera eller ett som inte finns.
  room.rum = [{ id: 'kok', name: 'Kök', lights: [{ id: 'light.kok', color: true }] }, { id: 'vardagsrum', name: 'Vardagsrum', lights: [{ id: 'light.vardagsrum', color: false }] }];
  for (const rum of ['kok', 'vardagsrum', 'finns-inte']) if (chance(0.5)) admin({ t: 'setLjusrum', id: rum, on: chance(0.8) });
  if (chance(0.3)) admin({ t: 'provaHus' });
  admin({ t: 'start' });
  const ctx = { room: null, send, admin, teamDev, chance, pick, rnd, now: () => now };
  // Kvällen är slut när spelet säger det (Slutstation har hemresan efter slutställningen), annars vid end.
  const over = () => room[id] && (drv.done ? drv.done(room[id]) : room[id].step === 'end');
  for (let i = 0; i < 600 && room.phase === 'game' && !over(); i++) {
    ctx.room = room;
    const r = rnd();
    if (r < 0.62) drv.play(ctx);
    else if (r < 0.75) { now += pick([1000, 6000, 30_000, 120_000]); try { if (tick(room, now)) check(); } catch (err) { fail('klockan kastade', err.message); } }
    else if (r < 0.85) { const d = pick(devices); send(d.token, drv.junk(pick)); }
    else if (r < 0.9) { const d = pick(devices); send(d.token, pick([{ t: 'leave' }, { t: 'choose', role: 'team', team: pick(room.teams).id }, { t: 'choose', role: 'audience' }])); }
    else if (r < 0.95) {
      // Omstart: läget sparas och läses. Alla ska se samma sak efteråt.
      const views = devices.map((d) => JSON.stringify(viewFor(room, d.token, 'player')));
      room = normalize(JSON.parse(JSON.stringify(room)));
      if (devices.some((d, k) => JSON.stringify(viewFor(room, d.token, 'player')) !== views[k])) fail('läget ändras av att sparas och läsas', '');
      report.restarts += 1;
    } else if (r < 0.96) {
      // Paus: inget drag går igenom, klockan står, och läget är detsamma när spelet går vidare.
      admin({ t: 'paus', on: true });
      if (!room.paus) continue; // spelet tog slut på samma drag
      const [clock, still] = [now, JSON.stringify(room[id])];
      for (let k = 0; k < 4; k++) { drv.play(ctx); now += pick([1000, 90_000]); if (tick(room, now) && room.paus) fail('klockan gick under pausen', room[id].step); }
      if (JSON.stringify(room[id]) !== still) fail('spelet ändrades under pausen', room[id].step);
      admin({ t: 'paus', on: false });
      if (room.paus) fail('pausen gick inte att avsluta', room[id].step);
      const moved = JSON.stringify(room[id]).replace(/(?<![\d.])1[78]\d{11}/g, (n) => String(Number(n) - (now - clock)));
      if (moved !== still) fail('klockorna flyttades fel efter pausen', room[id].step);
      check();
    } else if (r < 0.975) { const d = pick(devices); send(d.token, pick([{ t: 'paus', on: true }, { t: 'provaHus' }, { t: 'setLjusrum', id: 'kok', on: true }, { t: 'next' }, { t: 'endGame' }, { t: 'start' }, { t: 'setGame', game: 'syna' }, { t: 'reset' }])); }
    else join(pick(['team', 'audience']), pick(room.teams).id);
  }
  if (room.phase === 'game' && over()) { report.finished += 1; return; }
  if (room.phase !== 'game') return;
  // Värden ensam ska kunna ta kvällen i mål.
  for (let k = 0; k < 2000 && !over(); k++) {
    ctx.room = room;
    if (k % 3 === 2) { now += 60_000; tick(room, now); check(); } else drv.play(ctx);
  }
  if (over()) report.rescued += 1;
  else fail('kvällen kom aldrig i mål', room[id].step);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const started = Date.now();
  const r = runOthers(Number(process.argv[2]) || 200, Number(process.argv[3]) || 1);
  console.log(`${r.evenings} kvällar i ${Object.keys(DRIVERS).join(', ')}, ${r.sent} meddelanden, ${((Date.now() - started) / 1000).toFixed(1)} s`);
  console.log(`i mål av sig själva: ${r.finished} · i mål med värdens hjälp: ${r.rescued} · omstarter: ${r.restarts}`);
  console.log(`steg: ${Object.entries(r.steps).map(([k, v]) => `${k} ${v}`).join(', ')}`);
  const kinds = Object.entries(r.violations);
  if (!kinds.length) console.log('Inga fel.');
  for (const [type, v] of kinds) {
    console.log(`\nFEL ${v.count} gånger: ${type}`);
    for (const e of v.examples) console.log(`    frö ${e.seed}: ${e.detail}`);
  }
  process.exit(kinds.length ? 1 : 0);
}
