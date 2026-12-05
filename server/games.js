// Spelen som servern kan köra. Varje spel exporterar meta, start, apply, view och tick,
// och har en vy för sidorna i public/<id>.js. Värden väljer spel i lobbyn.
import * as syna from '../games/syna/game.js';
import * as grottan from '../games/grottan/game.js';
import * as rummet from '../games/rummet/game.js';
import * as gubben from '../games/gubben/game.js';
import * as slutstation from '../games/slutstation/game.js';
import * as latlinjen from '../games/latlinjen/game.js';

export const GAMES = { syna, grottan, rummet, gubben, slutstation, latlinjen };

// Det sidorna behöver för att visa valet: namn, en rad om spelet och hur många lag det tar.
export const GAME_LIST = Object.entries(GAMES).map(([id, g]) => ({ id, ...g.meta }));
export const DEFAULT_GAME = 'syna';
