// Slutstation: ingången till spelets sidor. Plattan ligger i slutstation-scen.js, mobilen i slutstation-mobil.js,
// värden i slutstation-vard.js och det de delar i slutstation-delar.js. Här finns rösten och ljuden.
import { onceAt } from './kit.js';
import { speechLine } from './slutstation-repliker.js';
import { BAG, CLUE_AT, REVEAL, THING_AT, bagPlan, revealEnd, revealOrder } from './slutstation-tider.js';
import * as L from './slutstation-ljud.js';

export const css = true; // stilmallen ligger i slutstation.css
export { stage } from './slutstation-scen.js';
export { action, after, locked, player } from './slutstation-mobil.js';
export { admin, adminAfter, lobby } from './slutstation-vard.js';

// Lokföraren trycker på plattans knapp, eller på mellanslag. Servern avgör om tåget får gå.
export function stageKey(key, s) {
  const g = s.slutstation;
  if (![' ', 'Enter', 'lok'].includes(key) || g?.lokAt == null) return null;
  L.whistle();
  return { t: 'lok' };
}

// Läser husets högtalare upp tiger plattan.
export const speech = (g, s) => (!g || g.konduktor ? null : speechLine(g, s.teams, s.people ?? []));

// ---- ljuden ----
// En gång per händelse, i takt med det som syns.
const once = onceAt();
let rail = null; // rälsen dunkar medan tåget rullar
let hurry = null; // klockan de sista fem sekunderna när någon väljer
export function onStage(s, now = Date.now()) {
  const g = s.slutstation;
  if (!g || typeof window === 'undefined') return;
  const rolling = g.step === 'ride' && !g.stop && !s.paus;
  if (rolling && !rail) { L.chug(); rail = setInterval(L.chug, 900); }
  if (!rolling && rail) { clearInterval(rail); rail = null; }
  clearTimeout(hurry);
  if (g.endsAt && !s.paus && (g.step === 'quiz' || g.step === 'hide' || g.step === 'search' || g.stop?.teams.length)) {
    hurry = setTimeout(() => { for (let i = 0; i < 5; i++) L.tick(i); }, Math.max(0, g.endsAt - now - 5000));
  }
  (SOUNDS[g.step] ?? (() => {}))(s, g, now, `${g.journey}:${g.since}`);
}

const SOUNDS = {
  ride(s, g, now, key) {
    once(`station:${key}`, g.since, now, (t) => {
      if (g.station) L.tunnel(t()); else L.whistle(t());
      L.pop(t(THING_AT));
      L.morse(t(CLUE_AT[g.station ? 1 : 0]));
    });
    for (const [team, k] of Object.entries(g.tickets)) {
      if (k?.at) once(`broms:${team}:${k.at}`, k.at, now, (t) => L.screech(t()));
      if (k?.done && !k.auto) once(`klar:${team}:${k.at}`, null, now, () => L.clack());
    }
    for (const by of Object.keys(g.stamp.done)) once(`stampel:${g.departed}:${by}:${g.stop?.at}`, null, now, () => { if (g.stop) L.thud(); });
    s.teams.forEach((t, i) => { const at = g.tooted?.[t.id]; if (at) once(`tut:${t.id}:${at}`, at, now, (k) => L.horn(k(), i)); });
    if (g.stop?.final) once(`sista:${key}`, g.stop.at, now, (t) => L.dingdong(t()));
    if (g.resumed) once(`vidare:${g.resumed.at}`, g.resumed.at, now, (t) => L.whistle(t()));
  },
  arrive(s, g, now, key) {
    const a = g.arrived;
    once(`framme:${key}`, g.since, now, (t) => {
      L.drumroll(t(), 1.5);
      L.fanfare(t(1500));
      [...a.name].forEach((ch, i) => { if (ch !== ' ') L.clack(t(1900 + i * 70)); });
      for (const { team, at, fast } of revealOrder(a.guesses, s.teams, a.stamps)) {
        const x = a.guesses[team];
        if (!x || x.empty) continue;
        L.clack(t(at));
        const dom = t(at + REVEAL.verdict * fast);
        L.thud(dom);
        if (x.right) L.chime(dom + 0.1); else if (x.dodged) L.sneak(dom + 0.25); else L.wrong(dom + 0.1);
        if (Object.values(a.stamps).some((k) => k.on === team && k.right)) L.chime(t(at + REVEAL.control * fast));
      }
      a.things.forEach((x, i) => L.clack(t(revealEnd(a.guesses, s.teams, a.stamps) + 300 + i * 350)));
    }, 5000);
  },
  hide(s, g, now, key) { once(`tull:${key}`, g.since, now, (t) => { L.woof(t(200)); L.woof(t(1100)); }); },
  search(s, g, now, key) { once(`forhor:${key}`, g.since, now, (t) => { L.dingdong(t()); L.woof(t(1500)); }); },
  bags(s, g, now, key) {
    once(`vaskor:${key}`, g.since, now, (t) => {
      for (const { team, at, fast } of bagPlan(Object.keys(g.bags))) {
        const b = g.bags[team];
        L.rattle(t(at));
        L.pop(t(at + BAG.open * fast));
        if (!b.found) L.pop(t(at + BAG.truth * fast));
        const dom = t(at + (b.found ? BAG.open + 500 : BAG.truth + 300) * fast);
        L.thud(dom);
        if (b.found) L.woof(dom + 0.2); else L.sneak(dom + 0.2);
      }
    });
  },
  // Melodin spelas en gång, när frågan har hunnit läsas.
  quiz(s, g, now, key) {
    if (g.q.kind === 'melodi') once(`melodi:${key}`, g.since, now, (t) => L.playMelody(g.q.notes, g.q.tempo, t(4000)));
    else once(`fraga:${key}`, g.since, now, (t) => L.dingdong(t()));
  },
  quizend(s, g, now, key) { once(`svar:${key}`, g.since, now, (t) => { if (g.q.result.won.length) L.chime(t(300)); else L.wrong(t(300)); }); },
  platform(s, g, now, key) { once(`perrong:${key}`, g.since, now, (t) => { L.dingdong(t()); L.toot(t(1500)); }); },
  end(s, g, now, key) { once(`slut:${key}`, g.since, now, (t) => { L.fanfare(t(200)); L.toot(t(1800)); }); },
};
