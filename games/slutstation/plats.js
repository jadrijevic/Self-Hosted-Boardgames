// Frågorna på plats i Slutstation: mellan två resor pekar alla lag samtidigt på kartan, och närmast får poängen.
// Kvällens program har egna frågor: en bildfråga, ett tal och en karta. Ren logik utan nätverk.

import { draw, pick, remember, shuffle } from '../kit.js';
import { BARNMAL } from './barn.js';
import { PEKA, MELODIER, LATAR } from './platsfragor.js';
import { spot } from './ledtradar.js';
import { PLACE } from '../../public/slutstation-platser.js';
import { boxAround, project, SIZE } from '../../public/slutstation-projektion.js';
import * as R from './rakna.js';

export const QUIZ_MS = { karta: 25_000, melodi: 45_000, musik: 45_000, bild: 20_000, tal: 25_000 };

// Hela världen, från Hawaii till Japan och Australien: för barnens kartfråga och för musiken.
const WORLD = (() => {
  const [, top] = project(72, 0);
  const [, bottom] = project(-46, 0);
  return [0, top, SIZE, bottom - top];
})();

// En lottad fråga. kind är karta eller musik. Musiken är en riktig låt när värden har valt en högtalare, annars en av
// de fria melodierna som webbläsaren spelar själv. Frågorna kommer inte tillbaka förrän de andra har varit framme.
export function drawnQuestion(room, kind, rng, { noSong = false } = {}) {
  const g = room.slutstation;
  const kids = g.lage === 'barn';
  const t = g.trip;
  const one = (book, list, id) => { const [x] = draw(room, book, list, 1, rng, id); remember(room, book, id(x)); return x; };
  if (kind === 'musik' && g.speaker && !noSong) {
    const s = one('slutstation-latar', LATAR, (x) => `${x.artist}|${x.title}`);
    return {
      kind: 'musik', input: 'map', text: 'Var kommer artisten ifrån? Peka på kartan.', box: WORLD, track: { artist: s.artist, title: s.title },
      answer: { title: s.title, artist: s.artist, year: s.year, name: s.ort, lat: s.lat, lon: s.lon },
    };
  }
  if (kind === 'musik') {
    const m = one('slutstation-melodier', MELODIER, (x) => x.id);
    return { kind: 'melodi', input: 'map', text: 'Varifrån kommer melodin? Peka på kartan.', box: WORLD, notes: m.notes, tempo: m.tempo, answer: { name: m.land, title: m.title, lat: m.lat, lon: m.lon } };
  }
  // Barnen pekar ut ett av de andra barnresmålen på en karta över hela världen.
  if (kids) {
    const b = one('slutstation-peka-barn', BARNMAL.filter((x) => x.id !== t.id), (x) => x.id);
    return { kind: 'karta', input: 'map', text: `Peka ut ${b.name} på kartan.`, box: WORLD, answer: { name: b.name, lat: b.lat, lon: b.lon } };
  }
  // Annars en ort i närheten av där tåget är, på en karta där orten inte ligger i mitten.
  const here = spot(t.kind, t.id);
  const all = PEKA.map((id) => PLACE[id]).filter((p) => p.id !== t.id);
  const within = (lo, hi) => all.filter((p) => R.distanceKm(here, p) >= lo && R.distanceKm(here, p) <= hi);
  const near = within(300, 2500);
  const p = one('slutstation-peka', near.length ? near : within(0, 6000).length ? within(0, 6000) : all, (x) => x.id);
  return { kind: 'karta', input: 'map', text: `Peka ut ${p.name} på kartan.`, box: around(p, 3600, rng), answer: { name: p.name, lat: p.lat, lon: p.lon } };
}

// En ruta på kartan, så många km bred, där orten inte ligger i mitten.
function around(p, km, rng) {
  const [x, y, w, h] = boxAround(p.lat, p.lon, km);
  return [x + (rng() - 0.5) * w * 0.5, y + (rng() - 0.5) * h * 0.5, w, h];
}

// En fråga ur kvällens program. Bildfrågans fyra bilder blandas, så att den rätta inte står först.
export function writtenQuestion(spec, rng) {
  if (spec.kind === 'bild') {
    const order = shuffle(spec.val.map((_, i) => i), rng);
    const [pic, name] = spec.val[spec.ratt];
    return { kind: 'bild', input: 'pick', text: spec.text, options: order.map((i) => ({ pic: spec.val[i][0], name: spec.val[i][1] })), answer: { i: order.indexOf(spec.ratt), pic, name } };
  }
  if (spec.kind === 'tal') {
    return { kind: 'tal', input: 'number', text: spec.text, min: spec.min, max: spec.max, start: spec.start, unit: spec.enhet, answer: { n: spec.svar, text: spec.visa, say: spec.sag ?? null, fact: spec.fakta ?? null } };
  }
  const p = PLACE[spec.ort];
  return { kind: 'karta', input: 'map', text: `Peka ut ${p.name} på kartan.`, box: around(p, spec.km ?? 3600, rng), answer: { name: p.name, lat: p.lat, lon: p.lon } };
}

// Svaret som en klient skickade, kontrollerat och avrundat, eller en feltext.
export function readAnswer(q, msg) {
  if (q.input === 'pick') return Number.isInteger(msg.pick) && msg.pick >= 0 && msg.pick < q.options.length ? { pick: msg.pick } : 'ogiltigt val';
  if (q.input === 'number') return Number.isInteger(msg.n) && msg.n >= q.min && msg.n <= q.max ? { n: msg.n } : 'ogiltigt tal';
  const { lat, lon } = msg;
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) return 'ogiltig plats';
  return { lat: Math.round(lat * 1000) / 1000, lon: Math.round(lon * 1000) / 1000 };
}

// Hur långt ett tal är från svaret. Svaret kan vara ett spann (från, till): allt i spannet är rätt.
const numberOff = (n, answer) => {
  const [lo, hi] = Array.isArray(answer) ? answer : [answer, answer];
  return Math.round((n < lo ? lo - n : n > hi ? n - hi : 0) * 10) / 10;
};

// Hur långt ifrån varje lag var: i km eller i talets enhet. Närmast vinner, och lika nära vinner båda. I bildfrågan
// vinner varje lag som valde rätt bild, och ingen om ingen hade rätt.
export function judge(q, answers) {
  const off = {};
  for (const [team, a] of Object.entries(answers)) {
    off[team] = q.input === 'pick' ? (a.pick === q.answer.i ? 0 : 1) : q.input === 'number' ? numberOff(a.n, q.answer.n) : Math.round(R.distanceKm(a, q.answer));
  }
  const best = q.input === 'pick' ? 0 : Math.min(...Object.values(off));
  return { off, won: Object.keys(off).filter((id) => off[id] === best) };
}
