// Spelens signaturer: två sekunder ljud som hör till affischen, när ett spel väljs i foajén.
import { tick, fanfare, gavel, pow, scribble, splat, disco, stone, growl, gems, bell } from './ljud.js';
import { whistle, chug } from './slutstation-ljud.js';

const SOUND = {
  slutstation() { whistle(); [0.7, 1, 1.25, 1.45, 1.62].forEach((t) => chug(t)); },
  syna() { gavel(); gavel(0.32); bell(0.7); },
  rummet() { pow(); pow(0.22, 0.4); },
  kludd() { scribble(); scribble(0.35, 1); splat(0.75); },
  grottan() { stone(); stone(0.35); growl(0.6); gems(1.3, 5); },
  latlinjen() { disco(0, 2.4); },
};
// Ett ljud får aldrig stoppa sidan, till exempel på en skärm som inte har släppt fram ljudet än.
const safe = (run) => { try { run?.(); } catch { /* inget ljud här */ } };
export const signature = (id) => safe(SOUND[id]);
export const klick = () => safe(() => tick());
export const vann = (at = 0) => safe(() => fanfare(at));
