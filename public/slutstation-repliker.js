// Konduktören i Slutstation: allt som sägs högt och står på högtalarskylten. Torr, artig och alltid lite sen.
// Byggs bara av det plattan får se (spelets vy), så att inget hemligt kan sägas för tidigt.
// Används av plattan (public/slutstation.js) och av servern (games/slutstation/game.js), som lottar numret på repliken.

import { revealOrder, revealEnd, whyPlan, bagPlan } from './slutstation-tider.js';

// Utropen på perrongen. Högst 90 tecken, så att de ryms på skylten och hinner sägas.
export const CALLS = [
  'Nästa tåg går från spår två. Nej, spår fyra. Ni hinner om ni springer.',
  'Tåget är i tid. Vi ber om ursäkt för att det kom oväntat.',
  'Bistron har öppet. Allt är slut utom senapen.',
  'Vagn tre saknas. Ni som har plats i vagn tre får stå.',
  'Vi har bytt lokförare. Den förra ville hem.',
  'Toaletten i vagn två är trasig. Toaletten i vagn ett saknar dörr.',
  'Den som har tappat en gaffel kan hämta den hos konduktören.',
  'Tysta avdelningen är tyvärr full av folk som pratar.',
  'Det finns första klass på det här tåget. Det här är inte den.',
  'Förseningen beror på ett löv. Vi letar efter det.',
  'Er anslutning gick för tre minuter sedan. Den såg glad ut.',
  'Allt bagage ska ha en ägare. Alla ägare ska ha ett bagage.',
  'Det finns varmt kaffe i ena änden av tåget. Vi säger inte vilken.',
  'Ersättningsbussen är här. Den har också gått sönder.',
  'Vi rullar baklänges en stund. Det ska vara så.',
  'Dörrarna stängs. Dörrarna öppnas. Dörrarna stängs. Förlåt.',
  'Signalen är trasig, så vi vinkar till varandra i stället.',
  'Den här resan är klimatsmart. Värmen är avstängd.',
  'Någon har ätit upp konduktörens smörgås. Vi vet vem.',
  'Det är tillåtet att sova. Det är inte tillåtet att snarka på spår fyra.',
];

// Vid nödbromsen. {who} är laget som drog.
export const BRAKES = [
  '{who} säger att de vet.',
  'Vi står stilla på grund av {who}.',
  '{who} vill av redan.',
  'Kaffevagnen välte. Tacka {who}.',
  '{who} har fått en idé. Vi får se.',
  '{who} hade visst bråttom.',
  '{who} låter väldigt säkra.',
  'Alla håller i sig. Det var {who}.',
];
// Vid den första saken, när laget åkte fel eller åkte gratis förra gången, och när det byter biljett.
const EARLY = ['{who} har sett en enda sak och vet redan allt.', '{who} chansar, eller så är de genier.'];
const LOST = '{who} igen. Förra gången hamnade de {mil} fel.';
const DODGED = '{who} igen. Förra gången åkte de på falsk biljett.';
const CHANGE = '{who} vill byta biljett. Konduktören suckar.';
const QUEUE = '{who} också! Nu blir det kö till luckan.';

const milText = (km) => {
  const m = km / 10;
  const r = m < 10 ? Math.max(1, Math.round(m)) : m < 100 ? Math.round(m) : Math.round(m / 10) * 10;
  return `${String(r).replace(/\B(?=(\d{3})+(?!\d))/g, ' ')} mil`;
};
export { milText };

const teamName = (teams, id) => `Lag ${teams.find((t) => t.id === id)?.name ?? id}`;
export const names = (teams, ids) => {
  const list = ids.map((id) => teamName(teams, id));
  return list.length > 1 ? `${list.slice(0, -1).join(', ')} och ${list.at(-1)}` : list[0] ?? '';
};

// Vad konduktören säger när ett lag har dragit i nödbromsen. line är det servern lottade: { team, kind, i, km }.
export function brakeText(line, teams) {
  const who = teamName(teams, line.team);
  const text = { change: CHANGE, queue: QUEUE, lost: LOST, dodged: DODGED }[line.kind] ?? (line.kind === 'early' ? EARLY : BRAKES)[line.i] ?? BRAKES[0];
  return text.replace('{who}', who).replace('{mil}', milText(line.km ?? 0));
}
export const EARLY_COUNT = EARLY.length;

// Vid en falsk biljett: hur långt bort laget hamnade.
export function wrongText(km) {
  if (km == null) return 'Ingen biljett alls.';
  if (km < 100) return 'Så nära att det går att gå.';
  if (km < 400) return 'Ta bussen sista biten.';
  if (km < 1500) return 'Det går en buss på tisdag.';
  if (km < 5000) return 'Packa om väskan.';
  if (km < 10_000) return 'Ring hem när ni är framme.';
  return 'Andra sidan jorden. Modigt.';
}

// Domen över en biljett. Den som åkte på falsk biljett utan att någon sa till får höra det.
export const verdictText = (x) => (x.right ? 'Giltig biljett!' : x.auto ? 'Fel.' : x.dodged ? 'Falsk biljett, och ingen märkte det!' : 'Tjuvåkare!');

// Svaret på frågan på plats, som text. spoken: som rösten läser det (minus 52,6 grader i stället för −52,6 °C).
export function answerText(q, spoken = false) {
  if (!q?.answer) return '';
  if (q.kind === 'bild') return `Rätt svar: ${q.answer.name.toLowerCase()}.`;
  if (q.kind === 'tal') return `Rätt svar: ${spoken ? q.answer.say ?? q.answer.text : q.answer.text}.${q.answer.fact ? ` ${q.answer.fact}` : ''}`;
  if (q.kind === 'melodi') return `Melodin var ${q.answer.title}, från ${q.answer.name}.`;
  if (q.kind === 'musik') return `${q.answer.artist} kommer från ${q.answer.name}. Låten var ${q.answer.title}, från ${q.answer.year}.`;
  return `Här ligger ${q.answer.name}.`;
}

const cap = (t) => t.slice(0, 1).toUpperCase() + t.slice(1);

// Vad som hände med ett lags smuggling, när väskorna har öppnats.
export function bagText(b, teams, team) {
  if (b.found) return `Beslag! ${cap(b.thing.name)} låg i ${b.bag}.`;
  if (b.junk) return `${cap(b.junk)}! ${teamName(teams, team)} kom undan med ${b.thing.name}.`;
  return `Ingen öppnade. ${teamName(teams, team)} kom undan med ${b.thing.name}.`;
}

// Så lång tid tar en replik att läsa upp, ungefär. Används för att veta om ledtråden hann läsas före en nödbroms.
export const readMs = (text) => 1500 + String(text).trim().split(/\s+/).length * 420;

// Resans namn. Bara när resorna är av två sorter säger namnet något: annars räcker numret.
export const kindName = (k) => (k === 'barn' ? 'Barnens resa' : 'Allas resa');
// Vem som gör vad i resan, när både barn och vuxna är med.
export const kindRule = (k) => (k === 'barn' ? 'Barnen bestämmer, de vuxna stämplar.' : 'Alla bestämmer, barnen stämplar.');

// people är sällskapet, för namnet på den som kör tåget.
export function speechLine(g, teams = [], people = []) {
  const who = (id) => people.find((p) => p.id === id)?.name ?? null;
  const driver = who(g.crew?.driver);
  const key = (k) => `${g.journey}:${k}`;
  switch (g.step) {
    case 'intro':
      return { key: 'intro', text: `Välkomna ombord. Någon har glömt sin resväska på tåget. Packa upp den, sak för sak, och lista ut vart den ska. Dra i nödbromsen när ni tror att ni vet.${driver ? ` ${driver} kör tåget.` : ''}` };
    case 'ride': {
      const p = g.points[g.station];
      const first = g.station === 0 ? `${g.lage === 'blandat' ? `${kindName(g.kind)}. ${kindRule(g.kind)} ` : ''}${g.double ? 'Dubbla poäng. ' : ''}` : '';
      const clue = `${first}För ${p} poäng. ${cap(g.trip.things.at(-1).name)}. ${g.trip.clues.at(-1).text}`;
      // Tåget står stilla. Repliken sägs en gång per broms.
      if (g.stop) {
        if (g.stop.final) return { key: key('sista'), text: `Slutstation. ${names(teams, g.stop.teams) || 'Ni som är kvar'} gissar nu, för ${p} poäng.` };
        const line = g.stop.line;
        const rest = teams.map((t) => t.id).filter((id) => id !== line?.team && g.stamp?.open?.includes(id));
        return { key: key(`${g.station}:stopp:${line?.n ?? g.stop.at}`), text: `Nödbroms! ${line ? brakeText(line, teams) : ''}${rest.length ? ` ${names(teams, rest)}, är biljetten giltig?` : ''}` };
      }
      // Tåget rullar igen. Hann ledtråden inte läsas klart före bromsen läses den om.
      if (g.resumed) {
        const cut = g.resumed.early < readMs(clue);
        return { key: key(`${g.station}:vidare:${g.resumed.n}`), text: g.rush ? 'Alla har biljett. Nu kör vi in.' : cut ? `Tåget rullar vidare. ${g.trip.clues.at(-1).text}` : 'Tåget rullar vidare.' };
      }
      return { key: key(g.station), text: clue };
    }
    case 'arrive': {
      // Först var vi är. Sedan biljetterna en i taget, i takt med plattan, och sist den som ska be om ursäkt.
      const a = g.arrived;
      const end = revealEnd(a.guesses, teams, a.stamps);
      const then = revealOrder(a.guesses, teams, a.stamps).filter(({ team }) => a.guesses[team]?.name)
        .map(({ team, at }) => ({ text: `${teamName(teams, team)} sa ${a.guesses[team].name}. ${verdictText(a.guesses[team])}`, delay: at }));
      const sorry = Object.entries(a.stamps).filter(([, s]) => !s.ok && !s.right);
      if (sorry.length) then.push({ text: `${names(teams, sorry.map(([by]) => by))} ber om ursäkt.`, delay: end });
      // I kvällens program förklaras ledtrådarna efteråt, en i taget.
      then.push(...whyPlan(a.why, end).map((w) => ({ text: w.text, delay: w.at + (sorry.length ? 1500 : 0) })));
      return { key: key('framme'), text: `Framme! Vi är i ${a.name}.`, then: then.length ? then : null };
    }
    case 'hide':
      return { key: key('gomma'), text: 'Tullen kommer! Göm er sak i en av väskorna. Visa ingen.' };
    case 'search':
      return { key: key('fraga'), text: 'Tullkontroll. Titta dem i ögonen och fråga: Har ni något att förtulla?' };
    case 'bags': {
      const plan = bagPlan(Object.keys(g.bags));
      const row = ({ team, at }) => ({ text: bagText(g.bags[team], teams, team), delay: at + 900 });
      return { key: key('vaskor'), text: 'Då öppnar vi.', then: plan.map(row) };
    }
    case 'quiz': {
      const n = g.q.n ?? 0;
      const lead = g.q.of < 2 ? '' : n === 0 ? 'På plats. ' : n + 1 >= g.q.of ? 'Sista frågan. ' : 'Nästa fråga. ';
      return { key: key(`fraga:${n}`), text: `${lead}${g.q.text}` };
    }
    case 'quizend':
      return { key: key(`svar:${g.q.n ?? 0}`), text: answerText(g.q, true) };
    case 'platform':
      return { key: key('perrong'), text: `${CALLS[g.call] ?? CALLS[0]} ${driver ? `${driver} kör nästa tåg.` : 'Lokföraren till sitt tåg.'}` };
    case 'end': {
      const top = (g.standings ?? []).filter((r) => r.place === 1).map((r) => r.team);
      return { key: 'slut', text: `Slutstation. ${top.length ? `${names(teams, top)} vann.` : ''} Alla av, och glöm inte era väskor.` };
    }
    default:
      return null;
  }
}
