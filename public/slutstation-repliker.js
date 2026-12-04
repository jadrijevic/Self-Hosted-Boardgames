// Det som sägs högt i Slutstation: av storbildens röst, eller av konduktören i husets högtalare.
// Byggs bara av det storbilden får se (spelets vy), så att inget hemligt kan sägas för tidigt.
// Används av storbilden (public/slutstation.js) och av servern (games/slutstation/game.js).

export function platsAnswerText(q) {
  if (!q?.answer) return '';
  if (q.kind === 'ar') return `Rätt svar: ${q.answer.year}.`;
  if (q.kind === 'melodi') return `Melodin var ${q.answer.title}, från ${q.answer.name}.`;
  if (q.kind === 'musik') return q.input === 'year' ? `${q.answer.title} med ${q.answer.artist} kom ${q.answer.year}.` : `${q.answer.artist} kommer från ${q.answer.name}. Låten var ${q.answer.title}.`;
  return `Här ligger ${q.answer.name}.`;
}

export function speechLine(g) {
  if (g.step === 'intro') return { key: 'intro', text: 'Slutstation. Vid varje station kommer en ledtråd. Välj resmål på mobilen och håll in spaken när ni tror att ni vet. Ju tidigare, desto fler poäng. Fel svar ger noll, aldrig minus.' };
  if (g.step === 'ride') {
    const c = g.trip.clues.at(-1);
    const first = g.station === 0 ? `Resa ${g.journey + 1}. ${g.kind === 'barn' ? 'Barnresa. Barnen svarar.' : 'Vuxenresa.'}${g.double ? ' Dubbla poäng.' : ''} ` : '';
    return { key: `${g.journey}:${g.station}`, text: `${first}För ${g.points[g.station]} poäng. ${c.text}` };
  }
  if (g.step === 'arrive') return { key: `${g.journey}:framme`, text: `Framme! Vi är i ${g.arrived.name}. Har någon här varit där?` };
  if (g.step === 'plats') return { key: `${g.journey}:plats`, text: g.q.kind === 'melodi' ? 'På plats. Lyssna på melodin. Vart kommer den ifrån?' : `På plats. ${g.q.text}` };
  if (g.step === 'platssvar') return { key: `${g.journey}:platssvar`, text: platsAnswerText(g.q) };
  if (g.step === 'hem') return { key: `hem:${g.hem.clues.length}`, text: `${g.hem.clues.length === 1 ? 'Hemresan. Utan poäng, bara för nöjes skull. ' : ''}${g.hem.clues.at(-1)}` };
  if (g.step === 'hemma') return { key: 'hemma', text: `Framme! Vi är i ${g.hemma.name}.` };
  return { key: 'slut', text: 'Slutstation. Alla av, tack för resan.' };
}
