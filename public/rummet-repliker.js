// Det berättaren säger i Rummet svarar: på storbilden, med webbläsarens röst och i husets högtalare.
// Byggs bara av det storbilden får se (spelets vy), så att inget hemligt kan sägas för tidigt.
// Används av storbilden (public/rummet.js) och av servern (games/rummet/game.js).

const name = (teams, id) => `lag ${teams.find((t) => t.id === id)?.name ?? ''}`.trim();
const cap = (t) => t.charAt(0).toUpperCase() + t.slice(1);
const some = (list, n) => list[Math.abs(n) % list.length];
const och = (list) => (list.length > 1 ? `${list.slice(0, -1).join(', ')} och ${list.at(-1)}` : list[0] ?? '');

export const KINDS = {
  hands: { icon: '🙋', name: 'Händer upp!', how: 'Gissa hur många. Sedan räcker alla upp handen på samma gång.', shout: 'Upp!' },
  try: { icon: '🤹', name: 'Alla provar!', how: 'Gissa hur många som klarar det. Sedan provar hela rummet.', shout: 'Upp!' },
  point: { icon: '👉', name: 'Peka!', how: 'Gissa vilket lag som får flest fingrar. Sedan pekar alla på samma gång.', shout: 'Peka!' },
  secret: { icon: '🙈', name: 'Blunda!', how: 'Gissa hur många. Sedan blundar alla, och bara räknaren ser händerna.', shout: 'Blunda!' },
};

// Rutan uppe i hörnet, som i en serietidning. Den är bara till för stämningen och läses inte upp.
const CAPTIONS = {
  intro: ['Någonstans, i ett vardagsrum …'],
  card: ['Då hördes en röst:', 'Ingen anade vad som väntade …', 'Men lugnet varade inte länge.', 'Och så kom den. Frågan.', 'Plötsligt tystnade alla.', 'Det var nu det började likna något.', 'Alla såg på varandra.'],
  guess: ['Under tiden, i soffan …', 'Någon såg redan skyldig ut.', 'Lagen viskade.', 'En kaka föll i golvet.', 'Alla låtsades vara oskyldiga.', 'Tankarna arbetade för fullt.', 'Någon harklade sig.'],
  try: ['Det var då rummet förlorade all värdighet …'],
  count: ['En efter en …', 'Händerna reste sig.', 'Ingen kom undan.'],
  dark: ['Mörkret sänkte sig …'],
  who: ['Alla fingrar i luften.'],
  result: ['Därmed var det avslöjat!', 'Sedan blev det liv i rummet.', 'Ingen gick hem som samma människa.', 'Nu visste alla.', 'Det gick inte att ta tillbaka.', 'Rummet drog efter andan.', 'Katten hade vetat det hela tiden.'],
  end: ['Och så levde de lyckliga. Till nästa gång.'],
};
// Kvällen börjar på olika ställen i listorna (tale) och går sedan framåt, så att ingen ruta kommer två gånger på en kväll.
export function caption(g) {
  const key = g.step === 'count' && g.kind === 'secret' ? 'dark' : g.step;
  return some(CAPTIONS[key] ?? [''], g.round + (g.tale ?? 0));
}

// { key, text }: nyckeln ändras när det finns något nytt att säga. teams behövs för lagens namn.
export function line(g, teams) {
  const lag = (id) => name(teams, id);
  switch (g.step) {
    case 'intro': return { key: 'intro', text: 'Hej, alla i rummet! Nu ska vi ta reda på vilka ni är. Hur många är ni?' };
    case 'card': return { key: `card:${g.round}`, text: `${g.last ? 'Sista frågan, och den ger dubbelt. ' : ''}${KINDS[g.kind].name} ${KINDS[g.kind].how}` };
    case 'guess': return { key: `guess:${g.round}:${g.question.id}`, text: g.question.text };
    case 'try': return { key: `try:${g.round}`, text: 'Alla provar. Nu!' };
    case 'countdown': return { key: `countdown:${g.round}`, text: '' };
    // Den som blundar kan inte läsa. Därför säger rösten vad som ska göras.
    case 'count': return { key: `count:${g.round}`, text: g.kind === 'secret' ? `Blunda. ${g.question.text} Räck upp handen om det stämmer på dig, och håll den där.` : 'Håll upp handen tills du är räknad.' };
    case 'who': return { key: `who:${g.round}`, text: 'Håll kvar fingret. Vem fick flest?' };
    case 'result': {
      const won = Object.entries(g.points).map(([id, p]) => `${p} poäng till ${lag(id)}.`).join(' ');
      if (g.kind === 'point') {
        const who = !g.who ? 'Ingen blev utpekad.' : g.who === 'lika' ? 'Lika många fingrar åt flera håll!' : g.who === 'utan' ? 'Någon som inte är med i något lag!' : `Någon i ${lag(g.who)}!`;
        return { key: `result:${g.round}`, text: `${who} ${won}${g.who && g.who !== 'lika' ? ` ${g.tell}` : ''}` };
      }
      const n = g.count === 0 ? 'Ingen!' : g.count === g.people ? `Alla ${g.count}!` : `${g.count} av ${g.people}!`;
      return { key: `result:${g.round}`, text: `${g.kind === 'secret' ? 'Öppna ögonen! Och svaret är … ' : ''}${n} ${won} ${g.tell}`.replace(/ +/g, ' ') };
    }
    case 'end': {
      const top = (g.standings ?? []).filter((r) => r.place === 1).map((r) => lag(r.team));
      return { key: 'end', text: top.length > 1 ? `${cap(och(top))} delar segern!` : `${cap(top[0] ?? '')} känner rummet bäst!` };
    }
    default: return null;
  }
}
