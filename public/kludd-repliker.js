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
// andra vaktar. De övriga sköter mobilen. now: det som ska göras just när det är dags att rita, om namnet inte säger det.
// tech: så står det på skylten när teckningen hänger i galleriet.
export const BLOTS = [
  { id: 'nose', body: true, name: 'Rita med näsan', how: 'Näsan mot skärmen. Inga fingrar!', tech: 'Näsa på glas' },
  { id: 'hand', body: true, name: 'Fel hand', how: 'Rita med handen du aldrig ritar med.', tech: 'Fel hand på glas' },
  { id: 'voice', body: true, name: 'Bara prata', how: 'En tittar och berättar. En annan ritar!', now: 'Ge bort mobilen. Du berättar!', tech: 'Hörsägen på glas' },
  { id: 'blind', body: true, name: 'Blunda', how: 'Titta först. Blunda sedan och rita.', tech: 'Slutna ögon på glas' },
  { id: 'thick', name: 'Tjock pensel', how: 'Pennan är bred som en tumme.', tech: 'Tjock pensel på glas' },
  { id: 'ghost', name: 'Osynligt bläck', how: 'Strecken försvinner medan du ritar.', tech: 'Osynligt bläck på glas' },
  { id: 'mirror', name: 'Spegelvänt', how: 'Höger blir vänster och tvärtom.', tech: 'Spegelvänt finger på glas' },
  { id: 'slip', name: 'Halt papper', how: 'Papperet glider hit och dit.', tech: 'Finger på is' },
  { id: 'line', name: 'Ett enda streck', how: 'Lyfter du fingret är teckningen klar.', tech: 'Ett streck på glas' },
  { id: 'stamp', name: 'Frimärke', how: 'Allt ska få plats på ett frimärke.', tech: 'Frimärke' },
];
export const blotById = (id) => BLOTS.find((b) => b.id === id) ?? null;

// Så stör de som väntar motståndarnas tecknare, när de inte har någon mobil att smygtitta i. Uppdragen säger inget om
// teckningen eller om hur bra någon ritar, för det kan vara en sexåring.
export const TEASES = [
  { id: 'match', text: 'Kommentera ritandet som en fotbollsmatch!' },
  { id: 'oh', text: 'Säg ”oj!” varje gång handen rör sig.' },
  { id: 'suspense', text: 'Nynna spänningsmusik. Högre och högre.' },
  { id: 'nod', text: 'Nicka långsamt och säg ”jaså …”.' },
  { id: 'countdown', text: 'Räkna ner från tjugo. Börja om vid tre.' },
  { id: 'applause', text: 'Applådera. Alldeles för tidigt.' },
  { id: 'face', text: 'Härma tecknarens min, allihop.' },
  { id: 'autograph', text: 'Be tecknaren om en autograf. Nu!' },
  { id: 'museum', text: 'Ni är guider på ett museum. Visa upp tecknaren.' },
  { id: 'wave', text: 'Gör vågen. Om och om igen.' },
  { id: 'song', text: 'Sjung Blinka lilla stjärna.' },
  { id: 'snore', text: 'Somna, allihop. Snarka högt.' },
  { id: 'weather', text: 'Läs upp väderprognosen.' },
  { id: 'breakfast', text: 'Berätta vad ni åt till frukost.' },
  { id: 'animal', text: 'Låt som ett djur tills tecknaren ler.' },
];
export const TEASE = 'Ni som väntar, stör motståndarnas tecknare!';
export const teaseText = (id) => TEASES.find((x) => x.id === id)?.text ?? '';

// Skylten under en tavla: vad den föreställer, och hur den är gjord.
const titled = (text) => text.replace(/^(En|Ett) (.)/, (_, art, first) => first.toUpperCase());
export const plaque = (picture, blot, year = '') => ({ title: titled(describe({ who: picture.who, ride: picture.ride })), tech: [blotById(blot)?.tech ?? 'Finger på glas', year].filter(Boolean).join(', ') });

// Konstkritikern säger en sak om varje teckning. Det handlar om bilden och aldrig om den som har ritat, för det kan
// vara en sexåring. Med en plump gäller plumpens egna rader.
const SAGT = [
  'Modigt.', 'Proportionerna har åkt på semester.', 'Jag känner igen känslan. Inte motivet.', 'Ett tydligt släktskap med potatisen.',
  'Man anar ett öga. Eller ett hjul.', 'Konstnären hade bråttom någonstans.', 'Jag behöver en fika innan jag kan uttala mig.', 'Någon har sett något som vi andra missade.',
  'Jag skulle hänga den. I garaget.', 'Den tittar på mig. Tror jag.', 'Linjen är säker. Riktningen är det inte.', 'Vackert, om man kisar.',
  'Fart! Rörelse! Vad är det?', 'Jag har sett sämre. I dag.', 'Ett mästerverk, för den som vet vad det är.', 'Minimalism. Eller tidsbrist.',
  'Den hör hemma på ett kylskåp. Ett stort kylskåp.', 'Min moster skulle köpa den.', 'Här har pennan fått bestämma själv.', 'Jag ser en kamel. Säg inget.',
  'Är den färdig? Då så.', 'Konst ska väcka frågor. Jag har elva.', 'Svansen är bra. Om det är en svans.', 'Jag grät. Av flera skäl.',
  'Det saknas något. Kanske allt.', 'Rembrandt hade suddat.', 'Ring museet. Ring räddningstjänsten också.', 'Det här är ingen teckning. Det är ett vittnesmål.',
  'Mycket luft i bilden. Luften är snygg.', 'Fyra fiskar av fem.', 'Någonstans i det här finns sanningen.', 'Benen är ett intressant beslut.',
  'Jag vänder på den. Nej. Samma sak.', 'Den växer. Kan någon hejda den?', 'Tack. Det räcker.', 'Den vill något. Frågan är vad.',
  'Så här ser jag ut på mitt passfoto.', 'Den här tar vi in när det regnar.', 'Jag mjauade högt.', 'Hit men inte längre, sa pennan. Och gick längre.',
];
const OM_PLUMPEN = {
  nose: ['Det luktar mästerverk.', 'Äntligen någon med näsa för konst.'],
  hand: ['Fel hand. Rätt känsla.', 'Den andra handen skäms.'],
  voice: ['Jag hörde något helt annat.', 'En bild säger mer än tusen ord. Här behövdes fler ord.'],
  blind: ['Konstnären vägrade titta. Jag förstår det.', 'Blundar man själv blir den bättre.'],
  thick: ['Subtilt är det inte.', 'Detaljerna får vi tänka oss.'],
  ghost: ['Det viktigaste syns inte. Så djupt.', 'Konstnären visste inte heller vad det blev.'],
  mirror: ['Bakvänt, men framåt.', 'Vänster var visst åt andra hållet.'],
  slip: ['Det var halka den dagen.', 'Papperet ville någon annanstans.'],
  line: ['Ett enda streck. Ett enda misstag.', 'Konstnären lyfte aldrig handen. Synd.'],
  stamp: ['Porto ingår.', 'Liten, men inte oskyldig.'],
};
export const QUIPS = [...SAGT.map((text, i) => ({ id: `s${i}`, text })), ...Object.entries(OM_PLUMPEN).flatMap(([blot, list]) => list.map((text, i) => ({ id: `${blot}${i}`, blot, text })))];
export const quip = (id) => QUIPS.find((x) => x.id === id)?.text ?? '';

// Raden över varje bild i kedjan.
const FIRST = ['Så här började det', 'Det här var bilden', 'Det skulle bli så här'];
const THEN = ['Sedan blev det så här', 'Nästa mindes det så här', 'Och då hände något', 'Nästa såg det så här'];
const LAST = ['Till slut blev det så här', 'Det här fanns kvar', 'Och så slutade det'];
export function caption(show) {
  const n = show.paper * 3 + show.round;
  if (show.frame === 0) return some(FIRST, n);
  if (show.kind === 'answer') return 'Och laget såg …';
  return show.frame === show.frames - 2 ? some(LAST, n) : some(THEN, n + show.frame - 1);
}

// Det laget svarade, i ord. Det laget inte svarade på är med som "något".
export const answered = (show) => describe(Object.fromEntries((show.cats ?? Object.keys(show.picture)).map((c) => [c, show.answers[c] ?? null])));

// { key, text }: nyckeln ändras när det finns något nytt att säga. teams behövs för lagens namn.
export function line(g, teams) {
  const lag = (id) => name(teams, id);
  const r = g.round;
  switch (g.step) {
    case 'intro': return { key: 'intro', text: 'Kludd! Det är viskleken, fast med bilder. Titta i fem sekunder, rita ur minnet och skicka vidare.' };
    case 'card': return { key: `card:${r}`, text: `Runda ${TAL[r + 1]}. ${cap(TAL[g.cats.length])} saker att minnas. ${g.each > 1 ? 'Två i varje lag ritar först, på varsin mobil.' : 'Bestäm vem som ritar först.'}` };
    case 'draw': {
      const pass = g.link === 0 ? '' : g.link === g.links - 1 ? 'Sista tecknaren! Ge mobilen till någon som inte har sett bilden.' : 'Skicka vidare! Ge mobilen till någon som inte har sett bilden.';
      return { key: `draw:${r}:${g.link}`, text: [pass, g.tease ? `${TEASE} ${teaseText(g.tease)}` : ''].filter(Boolean).join(' ') };
    }
    case 'blot': return { key: `blot:${r}`, text: teams.length > 2 ? 'Dags för en plump! Välj hur nästa lag ska få rita.' : 'Dags för en plump! Välj hur det andra laget ska få rita.' };
    case 'splat': return { key: `splat:${r}`, text: Object.entries(g.splat).map(([id, x]) => `${cap(lag(id))}: ${blotById(x.blot)?.name.toLowerCase()}!`).join(' ') };
    case 'guess': return { key: `guess:${r}`, text: 'Vad är det här? Var och en får en fråga i mobilen. Den som såg den riktiga bilden håller tyst!' };
    case 'show': {
      const x = g.show;
      const key = `show:${r}:${x.paper}:${x.frame}`;
      if (x.frame === 0) return { key, text: `${caption(x)}. ${describe(x.picture)}.` };
      if (x.kind !== 'answer') return { key, text: `${x.paper === 0 && x.frame === 1 ? 'Vår konstkritiker säger: ' : ''}${quip(x.sheets.at(-1)?.quip)}` };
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
