// Längst ner i mobilen under ett spel: länken för att byta lag eller roll, och rutan som frågar innan
// mobilen lämnar sitt lag. Ett barn som trycker på allt ska inte hamna i det andra laget av misstag.
import { esc } from './common.js';
import { longName } from './vy.js';

let asking = false;
export const askLeave = (on) => { asking = on; };

export function lamna(s, open = asking) {
  const team = s.teams.find((t) => t.id === s.me?.team);
  const sheet = open && team ? `<div class="lamna-skugga" data-k="lamna-skugga" data-do="stay"></div>
    <section class="lamna" data-k="lamna" role="dialog" aria-label="Lämna laget?" data-over><h2>Lämna ${longName(s, team.id) ? '' : 'Lag '}${esc(team.name)}?</h2>
      <div><button class="nej" data-do="stay">Nej, stanna</button><button data-do="leaveYes">Ja, byt</button></div></section>` : '';
  return `<button class="link" data-do="leave">Byt lag eller roll</button>${sheet}`;
}
