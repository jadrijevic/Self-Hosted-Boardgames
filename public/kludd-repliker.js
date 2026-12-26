// Texterna i Kludd: plumparna, och det berättaren säger på storbilden, med webbläsarens röst och i husets högtalare.
// Byggs bara av det storbilden får se (spelets vy), så att inget hemligt kan sägas för tidigt.
// Används av sidorna (public/kludd.js) och av servern (games/kludd/game.js).
import { describe } from './kludd-bilder.js';

const name = (teams, id) => `lag ${teams.find((t) => t.id === id)?.name ?? ''}`.trim();
const cap = (t) => t.charAt(0).toUpperCase() + t.slice(1);
const some = (list, n) => list[Math.abs(n) % list.length];
const och = (list) => (list.length > 1 ? `${list.slice(0, -1).join(', ')} och ${list.at(-1)}` : list[0] ?? '');
const TAL = ['noll', 'en', 'två', 'tre', 'fyra', 'fem', 'sex', 'sju', 'åtta', 'nio', 'tio'];

// Plumparna: det krångel som ett lag ger ett annat inför den andra teckningen. body: laget gör det själv, och de
// andra vaktar. De övriga sköter mobilen. with: så står det på teckningen när den visas.
export const BLOTS = [
  { id: 'nose', body: true, name: 'Rita med näsan', how: 'Näsan mot skärmen. Inga fingrar!', with: 'ritad med näsan' },
  { id: 'hand', body: true, name: 'Fel hand', how: 'Rita med handen du aldrig ritar med.', with: 'ritad med fel hand' },
  { id: 'voice', body: true, name: 'Bara prata', how: 'Du som tittade får inte röra mobilen. Berätta för en annan i laget, som ritar!', with: 'ritad av den som bara fick höra' },
  { id: 'blind', body: true, name: 'Blunda', how: 'Titta på bilden. Blunda sedan och rita.', with: 'ritad med slutna ögon' },
  { id: 'thick', name: 'Tjock pensel', how: 'Pennan är bred som en tumme.', with: 'ritad med tjock pensel' },
  { id: 'ghost', name: 'Osynligt bläck', how: 'Strecken försvinner medan du ritar.', with: 'ritad med osynligt bläck' },
  { id: 'mirror', name: 'Spegelvänt', how: 'Höger blir vänster och vänster blir höger.', with: 'ritad spegelvänt' },
  { id: 'slip', name: 'Halt papper', how: 'Papperet glider hit och dit.', with: 'ritad på halt papper' },
  { id: 'line', name: 'Ett enda streck', how: 'Lyfter du fingret är teckningen klar.', with: 'ritad med ett enda streck' },
  { id: 'stamp', name: 'Frimärke', how: 'Hela bilden ska få plats på ett frimärke.', with: 'ritad på ett frimärke' },
];
export const blotById = (id) => BLOTS.find((b) => b.id === id) ?? null;

// Raden över varje bild i kedjan.
const FIRST = ['Så här började det', 'Det här var bilden', 'I början såg det ut så här'];
const THEN = ['Sedan blev det så här', 'Nästa mindes det så här', 'Och då hände något', 'Det var ungefär här det gick fel'];
const LAST = ['Och till slut blev det det här', 'Det här var vad som fanns kvar', 'Och så slutade det'];
export function caption(show) {
  const n = show.paper * 3 + show.round;
  if (show.frame === 0) return some(FIRST, n);
  if (show.kind === 'answer') return 'Och laget såg …';
  return show.frame === show.frames - 2 ? some(LAST, n) : some(THEN, n + show.frame - 1);
}

// Det laget svarade, i ord. Det laget inte svarade på är med som "något".
export const answered = (show) => describe(Object.fromEntries(show.cats.map((c) => [c, show.answers[c] ?? null])));

// { key, text }: nyckeln ändras när det finns något nytt att säga. teams behövs för lagens namn.
export function line(g, teams) {
  const lag = (id) => name(teams, id);
  const r = g.round;
  switch (g.step) {
    case 'intro': return { key: 'intro', text: 'Kludd! Det är viskleken, fast med bilder. Titta i fem sekunder, rita ur minnet och skicka vidare.' };
    case 'card': return { key: `card:${r}`, text: `Runda ${TAL[r + 1]}. ${cap(TAL[g.cats.length])} saker att minnas. Den som ritar först tar mobilen.` };
    case 'draw': return { key: `draw:${r}:${g.link}`, text: g.link === 0 ? '' : g.link === g.links - 1 ? 'Sista tecknaren! Ge mobilen till någon som inte har sett bilden.' : 'Skicka vidare! Ge mobilen till någon som inte har sett bilden.' };
    case 'blot': return { key: `blot:${r}`, text: teams.length > 2 ? 'Dags för en plump! Välj hur nästa lag ska få rita.' : 'Dags för en plump! Välj hur det andra laget ska få rita.' };
    case 'splat': return { key: `splat:${r}`, text: Object.entries(g.splat).map(([id, x]) => `${cap(lag(id))}: ${blotById(x.blot)?.name.toLowerCase()}!`).join(' ') };
    case 'guess': return { key: `guess:${r}`, text: 'Vad är det här? Säg vad ni ser, och svara i mobilen. Den som ritade först håller tyst!' };
    case 'show': {
      const x = g.show;
      const key = `show:${r}:${x.paper}:${x.frame}`;
      if (x.frame === 0) return { key, text: `${caption(x)}. ${describe(x.picture)}.` };
      if (x.kind !== 'answer') return { key, text: `${caption(x)}.` };
      const n = x.cats.length;
      const verdict = x.right === n ? 'Allt rätt!' : x.right === 0 ? 'Inget rätt. Inte en enda sak.' : `${cap(TAL[x.right])} av ${TAL[n]} rätt.`;
      return { key, text: `${cap(lag(x.team))} såg: ${answered(x).toLowerCase()}. ${verdict}` };
    }
    case 'score': return { key: `score:${r}`, text: g.favs.length ? `Rundans tavla är målad av ${och(g.favs.map((f) => lag(f.team)))}!` : 'Ingen tavla fick något hjärta den här gången.' };
    case 'end': {
      const top = (g.standings ?? []).filter((x) => x.place === 1).map((x) => lag(x.team));
      return { key: 'end', text: `${top.length > 1 ? `${cap(och(top))} delar segern!` : `${cap(top[0] ?? '')} vinner!`} Tavlorna hänger i galleriet.` };
    }
    default: return null;
  }
}
