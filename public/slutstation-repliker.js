// Det som sägs högt i Slutstation: av storbildens röst, eller av konduktören i husets högtalare.
// Byggs bara av det storbilden får se (spelets vy), så att inget hemligt kan sägas för tidigt.
// Används av storbilden (public/slutstation.js) och av servern (games/slutstation/game.js).

import { revealEnd, whyPlan } from './slutstation-tider.js';

// Svaret på frågan på plats, som text. spoken: som rösten läser det (minus 52,6 grader i stället för −52,6 °C).
export function platsAnswerText(q, spoken = false) {
  if (!q?.answer) return '';
  if (q.kind === 'ar') return `Rätt svar: ${q.answer.year}.`;
  if (q.kind === 'bild') return `Rätt svar: ${q.answer.name.toLowerCase()}.`;
  if (q.kind === 'tal') return `Rätt svar: ${spoken ? q.answer.say ?? q.answer.text : q.answer.text}.${q.answer.fact ? ` ${q.answer.fact}` : ''}`;
  if (q.kind === 'melodi') return `Melodin var ${q.answer.title}, från ${q.answer.name}.`;
  if (q.kind === 'musik') return q.input === 'year' ? `${q.answer.title} med ${q.answer.artist} kom ${q.answer.year}.` : `${q.answer.artist} kommer från ${q.answer.name}. Låten var ${q.answer.title}.`;
  return `Här ligger ${q.answer.name}.`;
}

// Så lång tid tar en replik att läsa upp, ungefär. Används för att veta om ledtråden hann läsas före en nödbroms.
export const readMs = (text) => 1500 + String(text).trim().split(/\s+/).length * 420;

const names = (teams, ids) => {
  const list = ids.map((id) => `Lag ${teams.find((t) => t.id === id)?.name ?? id}`);
  return list.length > 1 ? `${list.slice(0, -1).join(', ')} och ${list.at(-1)}` : list[0] ?? '';
};

export function speechLine(g, teams = []) {
  if (g.step === 'intro') return { key: 'intro', text: 'Slutstation. Vid varje station kommer en ledtråd. Håll in nödbromsen på mobilen när ni tror att ni vet. Då stannar tåget och ni får svara. Ju tidigare, desto fler poäng. Fel svar ger noll, aldrig minus.' };
  if (g.step === 'ride') {
    const c = g.trip.clues.at(-1);
    const first = g.station === 0 ? `Resa ${g.journey + 1}. ${g.kind === 'barn' ? 'Barnresa. Barnen svarar.' : 'Vuxenresa.'}${g.double ? ' Dubbla poäng.' : ''} ` : '';
    const clue = `${first}För ${g.points[g.station]} poäng. ${c.text}`;
    // Tåget står stilla. Repliken sägs en gång per stopp, också när fler lag bromsar under tiden.
    if (g.stop) {
      const who = names(teams, g.stop.teams);
      if (g.stop.final) return { key: `${g.journey}:sista`, text: `Sista chansen. ${who ? `${who} svarar` : 'Svara nu'} för ${g.points[g.station]} poäng.` };
      return { key: `${g.journey}:${g.station}:stopp:${g.stop.at}`, text: `Nödbroms!${who ? ` ${who} svarar.` : ''}` };
    }
    // Tåget rullar igen. Hann ledtråden inte läsas klart före bromsen läses den om.
    if (g.resumed) {
      const cut = g.resumed.early < readMs(clue);
      return { key: `${g.journey}:${g.station}:vidare:${g.resumed.n}`, text: g.rush ? 'Alla har svarat. Nu kör vi in.' : cut ? `Tåget rullar vidare. ${clue}` : 'Tåget rullar vidare.' };
    }
    return { key: `${g.journey}:${g.station}`, text: clue };
  }
  if (g.step === 'arrive') {
    // Först var vi är. När alla lags svar har visats, ett i taget, säger rösten vilka som hade rätt.
    const a = g.arrived;
    const right = teams.map((t) => t.id).filter((id) => a.guesses[id]?.right);
    const first = right.find((id) => a.guesses[id].first);
    const verdict = !right.length ? 'Ingen hade rätt den här gången.'
      : right.length === 1 ? `${names(teams, right)} hade rätt, vid ${g.points[a.guesses[right[0]].station]} poäng.`
        : right.length === teams.length ? 'Alla hade rätt!' : `Rätt svar hade ${names(teams, right)}.`;
    const bonus = first && right.length > 1 ? ` ${names(teams, [first])} drog i nödbromsen först och får en poäng extra.` : '';
    // I kvällens program förklarar rösten ledtrådarna däremellan, en i taget, i takt med storbilden.
    const whys = whyPlan(a.why).map((w) => ({ text: w.text, delay: w.at }));
    const then = [...whys, ...(teams.length ? [{ text: `${verdict}${bonus}`, delay: revealEnd(a.guesses, teams, a.why) }] : [])];
    return { key: `${g.journey}:framme`, text: `Framme! Vi är i ${a.name}.${whys.length ? '' : ' Har någon här varit där?'}`, then: then.length ? then : null };
  }
  // Resans första fråga börjar med att vi är på plats. I kvällens program följer två frågor till.
  const n = g.q?.n ?? 0;
  const lead = n === 0 ? 'På plats.' : n + 1 >= (g.q?.of ?? 1) ? 'Sista frågan.' : 'Nästa fråga.';
  if (g.step === 'plats') return { key: `${g.journey}:plats:${n}`, text: g.q.kind === 'melodi' ? `${lead} Lyssna på melodin. Vart kommer den ifrån?` : `${lead} ${g.q.text}` };
  if (g.step === 'platssvar') return { key: `${g.journey}:platssvar:${n}`, text: platsAnswerText(g.q, true) };
  if (g.step === 'hem') return { key: `hem:${g.hem.clues.length}`, text: `${g.hem.clues.length === 1 ? 'Hemresan. Utan poäng, bara för nöjes skull. ' : ''}${g.hem.clues.at(-1)}` };
  if (g.step === 'hemma') return { key: 'hemma', text: `Framme! Vi är i ${g.hemma.name}.` };
  return { key: 'slut', text: 'Slutstation. Alla av, tack för resan.' };
}
