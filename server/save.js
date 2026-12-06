// Skriver filer så att en läsare alltid får en hel fil: antingen den gamla eller den nya.
import { open, rename, rm } from 'node:fs/promises';

let serial = 0;

// Skriver hela innehållet till en egen temporär fil bredvid målet, ser till att det ligger på disken
// och byter sedan namn på den. Två skrivningar till samma mål delar aldrig temporär fil.
export async function writeWhole(file, body) {
  const tmp = `${file}.${process.pid}-${(serial += 1)}.tmp`;
  try {
    const fh = await open(tmp, 'w');
    try {
      await fh.writeFile(body);
      await fh.sync();
    } finally {
      await fh.close();
    }
    await rename(tmp, file);
  } catch (e) {
    await rm(tmp, { force: true }).catch(() => {});
    throw e;
  }
}

// Sparar ett läge till en fil, en sparning i taget och i den ordning de begärdes. text() läses när
// sparningen börjar skriva, så att den som står på tur sparar det senaste läget.
//
// Två sparningar som skriver samtidigt kan annars lämna en trasig fil efter sig: den senare börjar om
// från filens början medan den förra byter namn på filen, och är det nya läget kortare ligger slutet
// av det gamla kvar. Det hände när servern stängdes medan en sparning pågick.
export function saver(file, write = writeWhole) {
  let last = Promise.resolve();
  return function save(text) {
    const mine = last.then(() => write(file, text()));
    last = mine.catch(() => {}); // ett fel stoppar inte nästa sparning
    return mine;
  };
}
