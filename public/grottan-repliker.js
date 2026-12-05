// Det Hasse säger i Grottan, och samma sak i kort form på storbilden. Delas av servern (rösten i
// husets högtalare) och storbilden (webbläsarens röst när ingen högtalare är vald).
// Berättelsen ersätter regeltexten: varje sak förklaras första gången den händer.

export const HAZ = {
  ras: { pic: '🪨', color: '#8A6B4B', en: 'Ett ras', den: 'Raset', sen: 'Det mullrar i berget.' },
  orm: { pic: '🐍', color: '#2E8D4F', en: 'En orm', den: 'Ormen', sen: 'Ormen har vaknat.' },
  spindel: { pic: '🕷️', color: '#6B4BA8', en: 'En spindel', den: 'Spindeln', sen: 'Spindeln har sett er.' },
  eld: { pic: '🔥', color: '#C8501F', en: 'Eld', den: 'Elden', sen: 'Det luktar rök.' },
  vatten: { pic: '🌊', color: '#2563A8', en: 'Vatten', den: 'Vattnet', sen: 'Vattnet stiger.' },
};
export const haz = (id) => HAZ[id] ?? { pic: '❗', color: '#5A4636', en: 'En fara', den: 'Faran', sen: '' };

const name = (teams, id) => `Lag ${teams.find((t) => t.id === id)?.name ?? id}`;
const list = (names) => (names.length <= 1 ? names.join('') : `${names.slice(0, -1).join(', ')} och ${names.at(-1)}`);

const INTRO = 'Välkomna till grottan. Här inne finns ädelstenar. Efter varje kort väljer ni på mobilen: gå djupare, eller spring hem med det ni bär. Men akta er. Kommer samma fara två gånger tappar alla som är kvar det de bär.';

// Vad som just hände, som en mening eller två. short ger storbildens korta rad.
export function tell(g, teams, short = false) {
  const last = g.path.at(-1);
  const n = g.inside.length;
  if (g.step === 'intro') return short ? '' : INTRO;
  if (g.step === 'choose' && last) {
    if (last.kind === 'skatt') {
      const each = Math.floor(last.value / Math.max(1, n));
      if (each === 0) return `${last.value} ädelstenar. De räcker inte till alla, så de blir liggande på stigen.`;
      if (n === 1) return `${last.value} ädelstenar, alla till ${name(teams, g.inside[0])}.`;
      return `${last.value} ädelstenar. ${each} var.${last.left ? ` ${last.left} blir liggande på stigen.` : ''}`;
    }
    if (last.kind === 'staty') return 'En guldstaty! Den går bara till ett lag som går hem ensamt.';
    const h = haz(last.hazard);
    // Första faran i spelet förklaras. Sedan räcker en kort rad.
    const first = g.expedition === 0 && g.path.filter((c) => c.kind === 'fara').length === 1;
    return first && !short
      ? `${h.en}. Ingen fara än. Men kommer ${h.den.toLowerCase()} tillbaka tappar ni som är kvar allt ni bär.`
      : `${h.en}. ${h.sen}`;
  }
  if (g.step === 'turn') {
    if (!g.left.length) return 'Alla går djupare.';
    const lone = g.left.length === 1 && g.left[0].gold ? g.left[0] : null;
    if (lone) return `${name(teams, lone.team)} smet ensamt och tar guldstatyn. ${lone.got} med hem.`;
    const same = g.left.every((l) => l.got === g.left[0].got);
    const who = list(g.left.map((l) => name(teams, l.team)));
    const text = same ? `${who} går hem med ${g.left[0].got}${g.left.length > 1 ? ' var' : ''}.` : g.left.map((l) => `${name(teams, l.team)} går hem med ${l.got}.`).join(' ');
    return n ? text : `${text} Grottan är tom.`;
  }
  if (g.step === 'bust' && g.bust) {
    const lost = Object.entries(g.bust.lost).filter(([, v]) => v > 0).map(([id]) => name(teams, id));
    return `${haz(g.bust.hazard).den} igen! ${lost.length ? `${list(lost)} tappar allt de bar.` : 'Ingen bar något, så inget gick förlorat.'}`;
  }
  if (g.step === 'camp') {
    const top = Math.max(...Object.values(g.tent));
    const lead = Object.keys(g.tent).filter((id) => g.tent[id] === top);
    const who = lead.length === 1 ? `${name(teams, lead[0])} har mest hemma: ${top}.` : 'Det är jämnt i toppen.';
    return `Expedition ${g.expedition + 1} är slut. ${top > 0 ? who : 'Ingen har burit hem något än.'}`;
  }
  if (g.step === 'end' && g.standings) {
    const win = g.standings.filter((r) => r.place === 1);
    return `Grottan är tömd. ${list(win.map((r) => name(teams, r.team)))} ${win.length > 1 ? 'delar segern' : 'vinner'} med ${win[0]?.score ?? 0} ädelstenar.`;
  }
  return '';
}

// Rösten: en rad per händelse. Vid valen väntar Hasse tills trumvirveln är över.
export function speechLine(g, teams) {
  const text = tell(g, teams);
  if (!text) return null;
  return { key: `${g.expedition}:${g.step}:${g.path.length}`, text, delay: g.step === 'turn' ? 1400 : g.step === 'choose' ? 700 : 0 };
}
