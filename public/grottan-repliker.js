// Allt som sägs i Grottan: namnen på grottorna och farorna, och det berättaren säger. Används av surfplattan, mobilen
// och servern (husets röst), så att alla säger samma sak.

// Grottorna i den ordning de kommer. rule är det nya, och det sägs när man klättrar ner.
export const CAVE_LIST = [
  { id: 'droppsten', name: 'Droppstensgrottan', rule: 'Håll i repet, nu går vi ner.' },
  { id: 'svamp', name: 'Svampgrottan', rule: 'Här finns en guldstaty. Bara den som går hem ensam får den.' },
  { id: 'is', name: 'Isgrottan', rule: 'Här är det kallt. Ni får kortare tid på er.' },
  { id: 'drake', name: 'Drakens håla', rule: 'Den sista grottan. Här är allt värt dubbelt.' },
];

// Farorna: hur de heter, vad som sägs när de vaknar och när de kommer igen.
export const HAZ = {
  rocks: { name: 'Troll', first: 'Ett stentroll!', woke: 'Nu är det vaket.', again: 'Trollet igen!', next: 'ett troll till' },
  snake: { name: 'Orm', first: 'En orm!', woke: 'Nu är den vaken.', again: 'Ormen igen!', next: 'en orm till' },
  spider: { name: 'Spindel', first: 'En jättespindel!', woke: 'Nu är den vaken.', again: 'Spindeln igen!', next: 'en spindel till' },
  fire: { name: 'Eld', first: 'Eld i grottan!', woke: 'Nu är den vaken.', again: 'Elden igen!', next: 'eld en gång till' },
  water: { name: 'Vatten', first: 'Vattnet stiger!', woke: 'Nu är det vaket.', again: 'Vattnet igen!', next: 'vatten en gång till' },
};
export const SCARE = { ghost: { name: 'Spöke', shout: 'Bu!' }, bats: { name: 'Fladdermus', shout: 'Fladdermöss!' }, stones: { name: 'Stenar', shout: 'Akta huvudet!' } };

export const HOW = [
  ['down', 'Skatten delas av dem som är kvar.'],
  ['choice', 'Djupare, eller hem med det du har?'],
  ['twice', 'Samma fara två gånger: allt rasar!'],
  ['lie', 'Hemma får du skrämmas. Och ljuga!'],
];
const INTRO = 'Välkomna till grottan. Alla kryper ner tillsammans, och skatterna delas mellan er som är kvar. Efter varje fynd väljer du: djupare, eller hem med det du bär. Samma fara två gånger, och då rasar allt.';

// Hundarna som följer med när ett lag är för få.
export const DOGS = ['Karo', 'Rufus', 'Ludde', 'Tassen', 'Sixten', 'Molly', 'Bamse', 'Fido', 'Sickan', 'Rocky', 'Zorro', 'Smulan', 'Pricken', 'Plutten', 'Knyttet', 'Taxen', 'Buster', 'Lufsen'];

// Vad den heter som ingen har sagt namnet på: figuren som den har, i samma ordning som i kludd-bilder.js.
export const FIGURE = ['Kon', 'Grisen', 'Katten', 'Kaninen', 'Elefanten', 'Giraffen', 'Lejonet', 'Pingvinen', 'Ugglan', 'Grodan', 'Älgen', 'Fåret', 'Bläckfisken', 'Snögubben', 'Roboten', 'Spöket'];

const plural = (n, one, many) => (n === 1 ? one : many);
export const stones = (n) => `${n} ${plural(n, 'ädelsten', 'ädelstenar')}`;
const teamName = (s, id) => `Lag ${s.teams.find((t) => t.id === id)?.name ?? ''}`;

// Vad en grottkrypare heter: hundens namn, namnet i sällskapet, mobilens namn eller figuren.
export const nameOf = (s, e) => e.dog || (e.who && s.people?.find((p) => p.id === e.who)?.name) || e.name || FIGURE[e.fig] || teamName(s, e.team);
// Namnen på rad. Är de många står de första, och hur många till de är.
export function list(s, g, ids, max = 3) {
  const all = [...new Set(ids.map((id) => g.crew.find((e) => e.id === id)).filter(Boolean).map((e) => nameOf(s, e)))];
  const rest = all.length > max ? all.length - max + 1 : 0;
  const shown = rest ? [...all.slice(0, max - 1), `${rest} till`] : all;
  return shown.length > 1 ? `${shown.slice(0, -1).join(', ')} och ${shown.at(-1)}` : shown[0] ?? '';
}
export const sum = (o) => Object.values(o).reduce((a, b) => a + b, 0);
// Risken i ord: 1 på 4.
export const odds = (risk) => (risk > 0 ? `1 på ${Math.max(1, Math.round(1 / risk))}` : '');

// Det som står på skärmarna i varje steg: big är rubriken och small raden under.
export function tell(g, s) {
  const card = g.path.at(-1);
  const alone = g.inside.length === 1 ? list(s, g, g.inside) : '';
  switch (g.step) {
    case 'enter': return { big: CAVE_LIST[g.cave].name, small: CAVE_LIST[g.cave].rule };
    case 'walk': case 'choose': {
      if (card.kind === 'gems') return { big: `${card.value}`, small: alone ? `ädelstenar, och ${alone} är ensam om dem` : 'ädelstenar att dela på' };
      if (card.kind === 'statue') return { big: 'Guldstatyn!', small: 'Den som går hem ensam får den.' };
      const first = g.path.filter((c) => c.kind === 'hazard').length === 1;
      return { big: HAZ[card.hazard].first, small: first && g.cave === 0 ? `${HAZ[card.hazard].woke} Kommer ${HAZ[card.hazard].next} rasar allt.` : HAZ[card.hazard].woke };
    }
    case 'turn': {
      const { ids, gold, crowd, teams } = g.left;
      const stay = g.inside.length;
      const rest = !stay ? 'Grottan är tom.' : alone ? `${alone} är ensam kvar!` : '';
      if (gold) return { big: `${list(s, g, ids)} tar guldstatyn!`, small: rest };
      if (!ids.length) return alone ? { big: `${alone} går djupare`, small: 'Alldeles ensam.' } : { big: 'Alla går djupare', small: '' };
      const got = Object.values(teams).reduce((a, t) => a + t.got, 0);
      return { big: `${list(s, g, ids)} springer hem`, small: crowd ? `Trängsel i tunneln! Statyn ligger kvar. ${rest}`.trim() : `${stones(got)} är i säkerhet. ${rest}`.trim() };
    }
    case 'bust': {
      const lost = sum(g.bust.lost);
      return { big: HAZ[g.bust.hazard].again, small: lost ? `${list(s, g, g.bust.ids)} tappar ${stones(lost)}.` : `${list(s, g, g.bust.ids)} springer för livet.` };
    }
    default: return { big: '', small: '' };
  }
}

export function winners(g, s) {
  const top = g.standings.filter((r) => r.place === 1);
  const names = top.map((r) => teamName(s, r.team));
  return { names, score: top[0]?.score ?? 0, text: names.length > 1 ? `${names.slice(0, -1).join(', ')} och ${names.at(-1)} delar segern` : `${names[0]} vinner` };
}

// Det husets röst säger, en gång per händelse. delay är hur länge den väntar, så att den inte säger det före bilden.
export function speechLine(g, s) {
  const key = `${g.cave}:${g.step}:${g.path.length}`;
  const card = g.path.at(-1);
  const t = tell(g, s);
  switch (g.step) {
    case 'intro': return { key: 'intro', text: INTRO };
    case 'enter': return { key, text: `${t.big}. ${t.small}`, delay: 600 };
    case 'walk': case 'choose': return { key, delay: 900, text: card.kind === 'gems' ? `${t.big} ${t.small}.` : `${t.big} ${t.small}` };
    case 'turn': return { key, delay: 1500, text: `${t.big}. ${t.small}`.replace('!.', '!').trim() };
    case 'bust': return { key, delay: 300, text: `${t.big} ${t.small}` };
    case 'camp': return { key, delay: 500, text: `${s.teams.map((x) => `Lag ${x.name} har ${g.tent[x.id]}`).join('. ')}.${g.crew.some((e) => e.saw) ? ' Och nu får vi se vem som ljög.' : ''}` };
    case 'end': { const w = winners(g, s); return { key: 'end', delay: 800, text: `Grottan är tömd. ${w.text} med ${stones(w.score)}.` }; }
    default: return null;
  }
}
