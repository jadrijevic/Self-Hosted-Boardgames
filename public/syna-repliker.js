// Det klubban säger i Syna: på storbilden som text, med webbläsarens röst, och i husets högtalare.
// Byggs bara av det storbilden får se (spelets vy), så att inget hemligt kan sägas för tidigt.
// Används av storbilden (public/syna.js) och av servern (games/syna/game.js).

const name = (teams, id) => `lag ${teams.find((t) => t.id === id)?.name ?? ''}`.trim();
const cap = (t) => t.charAt(0).toUpperCase() + t.slice(1);
const some = (list, n) => list[n % list.length];
export const units = (task, n) => `${n} ${task.unit[n === 1 ? 0 : 1]}`;

// { key, text, bubble }: nyckeln ändras när det finns något nytt att säga. bubble är det som står i pratbubblan
// när resten av storbilden redan visar det som sägs. teams behövs för lagens namn.
export function line(g, teams) {
  const n = g.lot + g.bids?.length;
  const lag = (id) => name(teams, id);
  switch (g.step) {
    case 'intro': return { key: 'intro', text: 'Välkomna till auktionen! Bjud på vad ni klarar. Tror ni inte på de andra? Syna dem!', bubble: 'Välkomna till auktionen!' };
    case 'choose': {
      // Det sista numret väljer laget som ligger under. Ligger flera lika sägs inget om det.
      const under = g.last && Object.values(g.scores).filter((x) => x <= g.scores[g.chooser]).length === 1;
      const picks = `${cap(lag(g.chooser))} ${under ? 'ligger under och får välja' : 'väljer'}.`;
      return {
        key: `choose:${g.lot}`,
        text: `${g.last ? `Kvällens sista nummer. Nu gäller det ${g.stake} poäng!` : g.young ? 'Nu är det de yngstas tur.' : `Nummer ${g.lot + 1}.`} ${picks}`,
        bubble: under ? picks : g.last ? `Nu gäller det ${g.stake} poäng!` : g.young ? 'Nu är det de yngstas tur!' : some(['Vad vågar ni er på?', 'Välj något ni är bra på!', 'Kropp, röst eller huvud?', 'Vad är de andra dåliga på?'], g.lot + g.cards[0].id.length),
      };
    }
    case 'lot': return { key: `lot:${g.lot}`, text: `${g.task.name}! ${g.task.ask}`, bubble: some(['Mina damer och herrar!', 'Håll i er nu!', 'Ett sällsynt föremål!', 'Den här är inte för blyga!', 'Det här har ni väntat på!', 'Ett praktexemplar!', 'Nu blir det åka av!'], g.lot + g.task.name.length) };
    case 'auction': {
      if (!g.bid) return { key: `auction:${g.lot}`, text: 'Vem vågar börja?' };
      const v = g.bid.value;
      const next = g.next?.[0];
      const who = lag(g.bid.team);
      if (g.bid.forced) return { key: `bid:${g.lot}:${v}`, text: `Ingen? Då säger vi ${v} på ${who}!` };
      const text = !next ? `${v}! Högre går det inte.` : some([
        `${v}! Hör jag ${next}?`, `${v} av ${who}!`, `${v}! Är ni säkra?`, `${v}! Någon som säger ${next}?`, `${cap(who)} säger ${v}!`, `${v}! Vem synar?`,
      ], n);
      return { key: `bid:${g.lot}:${v}`, text };
    }
    case 'sold': return { key: `sold:${g.lot}`, text: g.caller ? `${cap(lag(g.caller))} synar! Bevisa det, ${lag(g.bid.team)}!` : `Såld till ${lag(g.bid.team)} för ${units(g.task, g.bid.value)}!` };
    case 'vote': return { key: `vote:${g.lot}`, text: `Klarar de ${units(g.task, g.bid.value)}? Svara i mobilen.` };
    case 'ready': return { key: `ready:${g.lot}`, text: `Upp på scenen, ${lag(g.bid.team)}! ${g.task.how}`, bubble: some(['Scenen är er!', 'Mobilerna upp och filma!', 'Tyst i salongen!', 'Inga nerver nu!', 'Alla blickar hit!'], n) };
    case 'look': return { key: `look:${g.lot}`, text: 'Titta noga!' };
    case 'countdown': case 'play': return { key: `${g.step}:${g.lot}`, text: '' };
    case 'verdict': {
      const got = Object.entries(g.points ?? {}).filter(([, p]) => p >= 2).map(([id, p]) => `${p} poäng till ${lag(id)}.`).join(' ');
      const said = g.made
        ? some(['Vilken föreställning!', 'De gjorde det!', 'Sålt med hedern i behåll!', 'Publiken jublar!'], n)
        : some(['Aj då. Det räckte inte.', 'Så nära!', 'Modigt försök!', 'Det blev en applåd ändå!'], n);
      const hits = (what) => (g.thrown ?? []).filter(([w]) => w === what).length;
      const [roses, tomatoes] = [hits('rose'), hits('tomato')];
      const rain = Math.max(roses, tomatoes) < 6 ? null : tomatoes > roses ? some(['Akta hatten!', 'Vem ska städa det här?', 'Inte på ridån!'], n) : some(['Så vackert, jag gråter!', 'Publiken älskar er!', 'Blommor till alla!'], n);
      return { key: `verdict:${g.lot}:${g.made}`, text: `${said} ${g.record ? 'Och nytt rekord! ' : ''}${got || 'Inga poäng den här gången.'}`, bubble: rain ?? said };
    }
    case 'end': {
      const top = (g.standings ?? []).filter((r) => r.place === 1).map((r) => lag(r.team));
      return { key: 'end', text: top.length > 1 ? `Ridån går ner. ${cap(top.slice(0, -1).join(', '))} och ${top.at(-1)} delar segern!` : `Ridån går ner. Kvällens segrare är ${top[0]}!` };
    }
    default: return null;
  }
}
