// Slutstation på skärmarna: plattan, mobilerna och värdens sida ritas ur det läge som servern ger var och en.
// Reglerna provas i slutstation.test.js, innehållet i slutstation-innehall.test.js och måtten med tools/layoutcheck.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addDevice, apply, tick } from '../server/room.js';
import { barnen, game, vuxna } from './slutstation-spel.js';
import { SIX_STATION } from '../games/slutstation/ledtradar.js';
import { RESMAL } from '../games/slutstation/resmal.js';
import * as V from '../public/slutstation.js';
import * as D from '../public/slutstation-delar.js';
import { counted } from '../public/slutstation-scen.js';
import { readable } from '../public/slutstation-mobil.js';
import { BAG, REVEAL, bagPlan, bagsEnd, gains, namedAt, revealEnd, revealOrder, threadPlan } from '../public/slutstation-tider.js';
import { GLIDE_MS, LANDS, TILE, motion, scene, sky, sunAt } from '../public/slutstation-landskap.js';
import { PLACE } from '../public/slutstation-platser.js';

const plain = (html) => html.replace(/\u00AD/g, '').replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
const stage = (g) => { const s = g.state(null); return V.stage(s, s.now); };
const phone = (g, who) => { const s = g.state(who); return V.player(s, s.now); };
const host = (g) => { const s = g.state('admin'); return V.admin(s, s.now, false); };
const folk = [['Signe', 'Viggo', 'Farmor Inger'], ['Tyra', 'Oskar'], ['Siri'], ['Tage'], ['Yasmin'], ['Astrid']];

// ---- alla steg ----

test('varje steg går att rita på plattan, i lagens och publikens mobiler och hos värden', () => {
  for (const [teams, named] of [[2, true], [3, false], [4, true], [6, true]]) {
    const g = game({ teams, seed: teams + 1, folk: named ? folk.slice(0, teams) : null });
    const seen = new Set();
    for (let i = 0; ; i++) {
      assert.ok(i < 400, 'kom aldrig fram');
      const pages = { plattan: stage(g), värden: host(g), publiken: phone(g, 'aud'), ...Object.fromEntries(g.ids.map((id) => [id, phone(g, id)])) };
      for (const [who, html] of Object.entries(pages)) {
        assert.ok(html.length > 200, `${who} i ${g.s.step}`);
        assert.doesNotMatch(html, /undefined|NaN|Infinity|\[object|null/, `${who} i ${g.s.step}`);
      }
      seen.add(g.s.step);
      if (g.s.step === 'end') break;
      // Ett lag bromsar på varje resa och ett annat stämplar. Resten går av sig självt.
      if (g.s.step === 'ride' && !g.s.stop && g.s.station === 2 && !g.s.tickets[g.ids[0]]) { g.ticket(g.ids[0], g.s.journey % 2 === 0); g.as(g.ids[1], { t: 'stamp', ok: true }); } else g.wait();
    }
    assert.deepEqual([...seen].sort(), ['arrive', 'bags', 'end', 'hide', 'intro', 'platform', 'quiz', 'quizend', 'ride', 'search']);
  }
});

test('resmålet och lagens val står inte i någon annans sida förrän tåget är framme', () => {
  for (const set of [vuxna, barnen]) {
    for (let seed = 1; seed <= 6; seed++) {
      const g = game({ seed, set });
      const [a, b] = g.ids;
      g.until((s) => s.step === 'ride');
      const goal = g.s.trip.kind === 'vuxen' ? PLACE[g.s.trip.id].name : null;
      const secret = (html) => assert.ok(!goal || !plain(html).toLowerCase().includes(goal.toLowerCase()), 'resmålet syns i förväg');
      for (const html of [stage(g), phone(g, a), phone(g, b), phone(g, 'aud'), host(g)]) secret(html);
      // Vad laget har valt ser bara laget. Plattan, det andra laget, publiken och värden ser att det har valt.
      const wrong = g.wrong();
      g.ticket(a, false);
      const chosen = g.state(a).slutstation.mine.ticket.name;
      assert.ok(plain(phone(g, a)).includes(chosen));
      for (const html of [stage(g), phone(g, b), phone(g, 'aud'), host(g)]) {
        if (g.s.trip.kind === 'vuxen') assert.ok(!plain(html).includes(chosen) && !html.includes(`"${wrong}"`));
        else assert.doesNotMatch(html, /class="[^"]*\bvald\b/, 'barnens biljetter visar inte vilken som är vald');
        secret(html);
      }
    }
  }
});

// ---- mobilen under resan ----

test('mobilen visar det laget kan göra nu: bromsen, listan, stämplarna och biljetten', () => {
  const g = game({ set: vuxna, folk: folk.slice(0, 2) });
  const [a, b] = g.ids;
  g.until((s) => s.step === 'ride');
  assert.match(phone(g, a), /data-hold="brake"/);
  // Spaken går att dra i hos alla i laget, och där står vem som har uppdraget den här resan.
  const mine = g.room.people.find((p) => p.id === g.s.crew.brake[a]).name;
  assert.match(plain(phone(g, a)), new RegExp(`Nödbroms ${mine} bromsar håll in, 10 poäng`));
  assert.match(phone(g, a), /data-do="hurry"/);
  assert.doesNotMatch(phone(g, 'aud'), /data-hold|data-do="(hurry|pick|stamp)"/, 'publiken har inget att trycka på');
  g.as(a, { t: 'brake' });
  // Laget som bromsade väljer ort ur listan, och kan inte bli klart förrän någon har valt.
  assert.match(plain(phone(g, a)), /Vart ska väskan\? Er biljett, 10 poäng/);
  assert.match(phone(g, a), /data-ui="letter"/);
  assert.match(phone(g, a), /data-do="done"[^>]* disabled>Välj en ort</);
  assert.doesNotMatch(phone(g, a), /data-hold="brake"/);
  // De andra får frågan om laget är säkert, och kan dra i bromsen de också medan tåget står.
  assert.match(plain(phone(g, b)), new RegExp(`Är ${g.room.teams[0].name} säkra\\? De drog vid 10 poäng`));
  assert.match(plain(phone(g, b)), /Vi också! \S+ bromsar håll in, 10 poäng/);
  assert.doesNotMatch(phone(g, b), /data-do="hurry"/, 'tåget står, så ingen nästa sak');
  g.as(a, { t: 'pick', id: 'paris' });
  assert.match(phone(g, a), /data-do="done"[^>]*>Klara! Paris</);
  g.as(a, { t: 'done' });
  assert.match(plain(phone(g, a)), /Er biljett Paris Visa ingen, och se säkra ut\. 10 poäng/);
  g.as(b, { t: 'stamp', on: a, ok: false });
  assert.match(plain(phone(g, b)), /Ni kan ändra er tills tåget går/);
  while (g.s.stop) g.admin({ t: 'next' });
  assert.match(plain(phone(g, b)), new RegExp(`Ni stämplade ${g.room.teams[0].name} ?: tjuvåkare\\.`));
  assert.doesNotMatch(phone(g, a), /data-hold="re"/, 'samma station: inget att vinna på att byta');
  g.admin({ t: 'next' });
  assert.match(plain(phone(g, a)), /Håll in för att byta biljett Går en gång i kväll\. Den nya ger 8 poäng/);
});

test('rösterna i laget: ansikten och namn vid förslagen, i orterna och på barnens biljetter', () => {
  const g = game({ set: vuxna });
  const [a] = g.ids;
  addDevice(g.room, 'tok-a2', 'dev-a2');
  apply(g.room, 'tok-a2', { t: 'choose', role: 'team', team: a });
  g.until((s) => s.step === 'ride');
  g.as(a, { t: 'brake' });
  g.as(a, { t: 'pick', id: 'paris' });
  // Ingen har sagt vem den är: en ensam röst behöver ingen text, och är de fler står det hur många.
  assert.deepEqual(D.votesOn(g.state(a), g.see(a).mine.ticket.votes), { paris: { faces: '', names: '', count: 0 } });
  g.as('a2', { t: 'pick', id: 'rom' });
  assert.match(plain(phone(g, a)), /Paris En röst/);
  assert.match(plain(phone(g, a)), /Rom En röst/);
  g.as('a2', { t: 'pick', id: 'paris' });
  assert.match(plain(phone(g, a)), /Paris 2 röster/);
  // Med namn står det vem som tror vad. Två kan dela på en mobil.
  for (const name of ['Signe', 'Tyra']) assert.equal(g.as(a, { t: 'person', name }), null);
  assert.equal(g.as('a2', { t: 'person', name: 'Farmor Inger' }), null);
  g.as('a2', { t: 'pick', id: 'rom' });
  const votes = D.votesOn(g.state(a), g.see(a).mine.ticket.votes);
  assert.equal(votes.paris.names, 'Signe och Tyra');
  assert.equal(votes.rom.names, 'Farmor Inger');
  assert.equal(votes.paris.faces.match(/class="ans /g).length, 2);
  for (const who of [a, 'a2']) {
    assert.match(plain(phone(g, who)), /Paris Signe och Tyra/);
    assert.match(plain(phone(g, who)), /Rom Farmor Inger/);
  }
  assert.doesNotMatch(plain(phone(g, g.ids[1])), /Paris/, 'det andra laget ser inte förslagen');
});

test('rösterna på barnens biljetter: ansiktena på biljetten, och under dem vem som säger vad', () => {
  const g = game({ set: barnen, folk: [['Signe', 'Tyra'], ['Oskar']] });
  const [a] = g.ids;
  addDevice(g.room, 'tok-a2', 'dev-a2');
  apply(g.room, 'tok-a2', { t: 'choose', role: 'team', team: a });
  g.until((s) => s.step === 'ride');
  g.as(a, { t: 'brake' });
  const [x, y] = g.see(null).trip.tickets;
  g.as(a, { t: 'pick', id: x.id });
  g.as('a2', { t: 'pick', id: y.id });
  // Den ena mobilen har namn, den andra inte: där står antalet på biljetten.
  const html = phone(g, 'a2');
  assert.match(plain(html), new RegExp(`Signe och Tyra säger ${x.name}\\.`));
  assert.equal(html.match(/class="tm-rost"/g).length, 2);
  assert.match(html, /class="tm-rost"[^>]*><i>1<\/i>/);
  assert.equal(g.as('a2', { t: 'person', name: 'Farmor Inger' }), null);
  assert.match(plain(phone(g, 'a2')), new RegExp(`Farmor Inger säger ${y.name}\\.`));
  g.as('a2', { t: 'pick', id: x.id });
  assert.match(plain(phone(g, a)), new RegExp(`Signe, Tyra och Farmor Inger säger ${x.name}\\.`));
});

test('den som byter biljett måste välja en ny ort: den gamla går inte att bli klar med av misstag', () => {
  const g = game({ set: vuxna });
  const [a] = g.ids;
  g.until((s) => s.step === 'ride');
  const klar = () => phone(g, a).match(/<button class="tm-klar"[^>]*>[^<]*/)[0];
  g.as(a, { t: 'brake' });
  assert.match(klar(), / disabled>Välj en ort$/);
  g.as(a, { t: 'pick', id: 'paris' });
  assert.match(klar(), /[^d]>Klara! Paris$/);
  g.as(a, { t: 'done' });
  g.until((s) => s.station === 1);
  assert.equal(g.as(a, { t: 'brake', re: true }), null);
  assert.match(klar(), / disabled>Välj en ny ort$/);
  g.as(a, { t: 'pick', id: 'rom' });
  assert.match(klar(), /[^d]>Klara! Rom$/);
});

test('ångvisslan: knappen finns hos laget med biljett medan tåget rullar, och ångan med lagets namn syns för alla', () => {
  const g = game({ teams: 3, folk: folk.slice(0, 3), set: vuxna });
  const [a, b, c] = g.ids;
  g.until((s) => s.step === 'ride');
  g.clock.add(2000);
  assert.doesNotMatch(phone(g, a), /data-do="toot"/, 'ingen biljett än');
  g.ticket(a);
  assert.doesNotMatch(phone(g, a), /data-do="toot"/, 'tåget står stilla');
  g.until((s) => !s.stop);
  assert.match(phone(g, a), /data-do="toot"/);
  assert.match(plain(phone(g, a)), /Tuta! De andra får mindre tid/);
  for (const who of [b, c, 'aud']) assert.doesNotMatch(phone(g, who), /data-do="toot"/, who);
  assert.equal(g.as(a, { t: 'toot' }), null);
  const name = g.room.teams[0].name;
  for (const html of [stage(g), phone(g, a), phone(g, b), phone(g, 'aud')]) assert.match(plain(html), new RegExp(`Tuuut! .*${name}.* Tåget gasar!`));
  assert.match(phone(g, a), /class="tm-tuta vald"[^>]* disabled/);
  assert.match(plain(phone(g, a)), /Tuta igen vid nästa station/);
  // Ångan skingras, och den syns inte över ett stopp.
  g.clock.add(1000);
  g.ticket(b);
  assert.doesNotMatch(stage(g), /tg-tut/);
  g.until((s) => !s.stop);
  assert.match(plain(phone(g, b)), /Tåget gasar redan\. Tuta ändå!/);
  g.clock.add(500);
  g.as(b, { t: 'toot' });
  assert.match(plain(stage(g)), /tutar också!/);
  g.clock.add(3000);
  assert.doesNotMatch(stage(g), /tg-tut/);
});

test('de sex biljetterna i allas resa: på plattan och i mobilen, med flagga, ort och röster', () => {
  const g = game({ folk: [folk[0], folk[1]], set: vuxna });
  const [a, b] = g.ids;
  g.until((s) => s.step === 'ride' && s.station === SIX_STATION - 1);
  for (const html of [stage(g), phone(g, a)]) assert.doesNotMatch(html, /tg-sex /);
  g.ticket(b, false);
  g.until((s) => !s.stop && s.station === SIX_STATION);
  const { six } = g.see(null).trip;
  for (const html of [stage(g), phone(g, a), phone(g, b), phone(g, 'aud')]) {
    assert.match(html, /class="tg-sex flaggor"/);
    for (const t of six) assert.ok(plain(html).includes(t.name) && html.includes(`/saker/${t.flag}.webp`), t.name);
  }
  // Laget som redan har en biljett ser om den är kvar bland de sex. Det är det enda laget som får veta det.
  const lost = !six.some((t) => t.id === g.s.tickets[b].id);
  assert.equal(plain(phone(g, b)).includes('Den finns inte bland de sex'), lost);
  assert.ok(![stage(g), phone(g, a), host(g)].some((html) => plain(html).includes('bland de sex')));
  // Laget som bromsar trycker på en biljett i stället för att stava.
  g.as(a, { t: 'brake' });
  const html = phone(g, a);
  assert.equal([...html.matchAll(/data-do="pick" data-id="([^"]+)"/g)].length, 6);
  assert.doesNotMatch(html, /tm-bokstaver/);
  g.as(a, { t: 'pick', id: six[2].id });
  assert.match(plain(phone(g, a)), new RegExp(`Klara! ${six[2].name}`));
});

test('perrongen säger hur många resor som är kvar, och att den sista ger dubbelt', () => {
  const g = game({ set: [...vuxna, { t: 'setResor', n: 4 }] });
  const [a] = g.ids;
  for (const left of [3, 2]) {
    g.until((s) => s.step === 'platform' && s.journeys - s.journey === left);
    for (const html of [stage(g), phone(g, a)]) assert.match(plain(html), new RegExp(`${left} resor kvar\\. Den sista ger dubbelt\\.`));
  }
  g.until((s) => s.step === 'platform' && s.journey === 3);
  for (const html of [stage(g), phone(g, a)]) assert.match(plain(html), /Sista resan: dubbla poäng!/);
  assert.match(plain(phone(g, a)), /Bromsar ni vid 10 poäng får ni 20\./);
});

test('mobilen läser bara upp de meningar som har visats', () => {
  const g = game({ set: vuxna });
  g.until((s) => s.step === 'ride');
  g.s.trip.clues[0].text = 'Första meningen är här. Andra meningen kommer sedan. Tredje meningen är sist.';
  const plan = threadPlan(g.s.trip.clues[0].text, 0);
  assert.equal(plan.length, 3);
  const at = (ms) => { const s = g.state(g.ids[0]); return readable(s.slutstation, s.slutstation.since + ms); };
  assert.equal(at(0), 'Första meningen är här.');
  assert.equal(at(plan[1].at + 50), 'Första meningen är här. Andra meningen kommer sedan.');
  assert.equal(at(plan[2].at + 50), g.s.trip.clues[0].text);
});

test('ett lag vars mobiler har tappat kontakten: plattan säger det, så att ingen väntar i onödan', () => {
  const g = game();
  const [a] = g.ids;
  g.room.online = [g.room.devices[`tok-${a}`].id];
  const said = () => (plain(stage(g)).match(/ingen mobil|📵/g) ?? []).length;
  g.until((s) => s.step === 'ride');
  assert.equal(said(), 1);
  g.until((s) => s.step === 'hide');
  assert.equal(said(), 1);
  g.until((s) => s.step === 'search');
  assert.equal(said(), 1);
  g.until((s) => s.step === 'quiz');
  assert.equal(said(), 1);
  g.room.online = undefined;
  assert.equal(said(), 0);
});

test('vem som kör tåget: knappen finns hos lokföraren när den gäller, och de andra ser vem de väntar på', () => {
  const g = game({ folk: folk.slice(0, 2) });
  const p = g.room.people.find((x) => x.id === g.see(null).crew.driver);
  const other = g.ids.find((id) => id !== p.team);
  assert.match(phone(g, p.team), /data-do="lok"[^>]*>Avgång!</);
  assert.match(plain(phone(g, p.team)), new RegExp(`${p.name}, du kör tåget`));
  assert.doesNotMatch(phone(g, other), /data-do="lok"/);
  assert.match(plain(phone(g, other)), new RegExp(`${p.name} kör tåget`));
  assert.match(stage(g), /data-stage="lok"[^>]*>Avgång!</, 'plattans knapp gäller alla');
  g.until((s) => s.step === 'ride');
  assert.doesNotMatch(stage(g) + phone(g, p.team), /data-(stage|do)="lok"/, 'under resan finns inget att trycka på');
});

// ---- framme ----

test('framme: biljetterna vänds i samma ordning på alla skärmar, och det djärvaste sist', () => {
  const g = game({ teams: 4, set: vuxna });
  const [a, b, c, d] = g.ids;
  g.until((s) => s.step === 'ride');
  g.ticket(b, false);
  while (g.s.stop) g.admin({ t: 'next' });
  g.until((s) => s.station === 2);
  g.ticket(a);
  while (g.s.stop) g.admin({ t: 'next' });
  g.until((s) => s.stop?.final);
  g.as(d, { t: 'pick', id: g.right() });
  g.as(d, { t: 'done' });
  g.until((s) => s.step === 'arrive');
  const { arrived } = g.see(null);
  const order = revealOrder(arrived.guesses, g.room.teams, arrived.stamps);
  assert.deepEqual(order.map((o) => o.team), [c, d, a, b], 'utan biljett först, sedan den som bromsade senast, och sist den som bromsade först');
  // Mobilen ställer biljetterna i den ordning de vänds. På plattan ligger de kvar i lagens ordning.
  const keys = (html) => [...html.matchAll(/data-k="v:([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(keys(phone(g, a)), [c, d, a, b]);
  assert.deepEqual(keys(stage(g)), [a, b, c, d]);
  // Fördröjningarna följer ordningen, lika på båda.
  const delay = (html, id) => Number(html.match(new RegExp(`data-k="v:${id}"[^>]*--d:(-?\\d+)ms`))[1]);
  for (const html of [stage(g), phone(g, a)]) for (let i = 1; i < order.length; i++) assert.ok(delay(html, order[i].team) > delay(html, order[i - 1].team));
  assert.match(plain(phone(g, a)), /Ingen biljett/);
});

test('poängen räknas upp när de visas, inte när servern har räknat ut dem', () => {
  // Rätt biljett, avslöjad falsk biljett, falsk biljett som ingen såg och rätt stämpel, med två till sex lag.
  for (const teams of [2, 3, 6]) {
    for (let seed = 1; seed <= 5; seed++) {
      const g = game({ teams, seed, set: vuxna });
      const [a, b] = g.ids;
      while (g.s.step !== 'end') {
        g.until((s) => s.step === 'ride' || s.step === 'end');
        if (g.s.step === 'end') break;
        g.until((s) => s.station === g.s.journey % 3);
        const before = { ...g.s.scores };
        g.ticket(a, seed % 2 === 0);
        g.as(b, { t: 'stamp', on: a, ok: g.s.journey % 2 === 0 });
        g.until((s) => s.step === 'arrive');
        check(g, before, revealEnd(g.see(null).arrived.guesses, g.room.teams, g.see(null).arrived.stamps));
        const bags = { ...g.s.scores };
        g.admin({ t: 'next' });
        if (g.s.step === 'hide') { g.until((s) => s.step === 'bags'); check(g, bags, bagsEnd(g.ids)); }
      }
    }
  }
  function check(g, before, end) {
    const from = g.clock.now;
    for (const id of g.ids) {
      const s = g.state(id);
      const list = gains(s.slutstation, s.teams, id);
      assert.equal(list.reduce((n, x) => n + x.points, 0), g.s.scores[id] - before[id], 'summan är det laget fick');
      for (const x of list) assert.ok(x.at > REVEAL.verdict && x.at < end, 'allt har visats när lokföraren får köra vidare');
      // Mobilens rubrik visar först det gamla, och har alla steg med sin tid. När allt har visats står bara summan.
      const now = plain(phone(g, id).match(/<header class="tm-topp"[\s\S]*?<\/header>/)[0]);
      assert.ok(now.includes(` ${before[id]} p`), `${now} ska börja med ${before[id]} p`);
      if (list.length) assert.match(phone(g, id), /class="tg-byts"/);
      assert.equal(counted({ ...s }, { ...s.slutstation, now: from + end + 10 }, id), String(g.s.scores[id]));
    }
  }
});

test('tullen: poängen syns när väskan har öppnats, för den som hittade eller den som kom undan', () => {
  const g = game({ teams: 2 });
  const [a, b] = g.ids;
  g.until((s) => s.step === 'hide');
  g.as(a, { t: 'hide', bag: 'ryggsack' });
  g.as(b, { t: 'hide', bag: 'portfolj' });
  g.until((s) => s.step === 'search');
  g.as(a, { t: 'open', bag: 'portfolj' });
  g.as(b, { t: 'open', bag: 'rullvaska' });
  g.until((s) => s.step === 'bags');
  const s = g.state(a);
  const plan = bagPlan(Object.keys(s.slutstation.bags));
  const own = plan.find((p) => p.team === a);
  const theirs = plan.find((p) => p.team === b);
  assert.deepEqual(gains(s.slutstation, s.teams, a).map((x) => x.at).sort((x, y) => x - y), [own.at + BAG.truth + 300, theirs.at + BAG.open + 500].sort((x, y) => x - y));
  assert.deepEqual(gains(s.slutstation, s.teams, b), []);
});

test('en förklaring som annars tar tre rader får mindre text', () => {
  assert.equal(D.rows('Kringlorna', 11), 1);
  assert.equal(D.rows('Den blåsiga staden', 11), 2);
  assert.equal(D.rows('Ordet robot är tjeckiskt', 11), 3);
  assert.equal(D.rows('Regnskogsäventyren', 11), 2, 'ett ord som är längre än raden delas');
  const g = game({ set: vuxna });
  g.until((s) => s.step === 'ride' && s.station === 4);
  ['Kringlorna', 'Ordet robot är tjeckiskt', 'Nederländernas flagga'].forEach((why, i) => { g.s.trip.things[i].why = why; });
  g.until((s) => s.step === 'arrive');
  for (const html of [stage(g), phone(g, g.ids[0])]) {
    assert.match(html, /<span>Kringlorna</);
    assert.match(html, /<span class="lang">Ordet robot är tjeckiskt</);
    assert.match(html, /<span class="lang">Nederländernas flagga</);
  }
});

// ---- kartorna ----

test('kartan vid ankomsten: resmålet, namnet och lagens nålar ligger innanför ramen', () => {
  for (const { id } of RESMAL) {
    const p = PLACE[id];
    const pins = ['rom', 'sankt-petersburg'].filter((x) => x !== id).map((x) => ({ lat: PLACE[x].lat, lon: PLACE[x].lon, color: 'red' }));
    const html = D.map({ points: [p, D.HOME, ...pins], pins: [{ ...p, target: true }, ...pins], labels: [{ ...p, text: p.name, big: true }], lines: [{ from: D.HOME, to: p }], aspect: 1.38, minKm: 1200, thick: 1.4 });
    const [x0, y0, w, h] = html.match(/class="tg-over"[^>]*viewBox="([^"]+)"/)[1].split(' ').map(Number);
    const inside = (x, y, room = 0) => x - room >= x0 && x + room <= x0 + w && y - room >= y0 && y + room <= y0 + h;
    for (const [, x, y] of html.matchAll(/<circle cx="([-\d.]+)" cy="([-\d.]+)"/g)) assert.ok(inside(Number(x), Number(y), w * 0.01), `${id}: en ring ligger utanför`);
    for (const [, x, y] of html.matchAll(/class="tg-nal" d="M([-\d.]+) ([-\d.]+)/g)) assert.ok(inside(Number(x), Number(y)), `${id}: en nål ligger utanför`);
    const [, tx, ty, anchor, size] = html.match(/<text x="([-\d.]+)" y="([-\d.]+)" text-anchor="(\w+)" style="font-size:([\d.]+)px/);
    const len = p.name.length * size * 0.5;
    const from = Number(tx) - { start: 0, middle: len / 2, end: len }[anchor];
    assert.ok(from >= x0 && from + len <= x0 + w && ty - size * 0.7 >= y0 && ty <= y0 + h, `${id}: namnet ligger utanför`);
  }
});

test('vykortet på kartan ligger i ett hörn där det varken täcker hemmet eller den röda ringen', () => {
  const used = new Set();
  for (const { id } of RESMAL) {
    const { lat, lon } = PLACE[id];
    const view = { points: [D.HOME], circle: { lat, lon, km: 700 }, aspect: 1.62, minKm: 900 };
    const at = D.corner(view);
    used.add(at);
    assert.ok(['nv', 'sv', 'no', 'so'].includes(at));
    // Kartan med vykortet lägger ingen text under det.
    const html = D.map({ ...view, labels: [{ ...D.HOME, text: 'Säffle' }], thick: 1.4, text: 8, cover: at });
    assert.match(html, />Säffle<\/text>/);
  }
  assert.ok(used.size > 1, 'hörnet beror på resan');
});

// ---- slutet ----

test('slutet: vinnaren, passen och kvällens djärvaste biljett med de poäng den gav', () => {
  const g = game({ set: [...vuxna, { t: 'setResor', n: 2 }] });
  const [a] = g.ids;
  g.until((s) => s.step === 'ride' && s.journey === 1);
  g.ticket(a);
  g.until((s) => s.step === 'end');
  const name = g.room.teams[0].name;
  assert.match(plain(stage(g)), new RegExp(`${name} vinner! Kvällens djärvaste biljett: .+ för 20 poäng, ${name}`));
  for (const html of [stage(g), phone(g, a), phone(g, 'aud')]) {
    assert.match(plain(html), /Rätt redan vid 20 poäng/);
    assert.equal(html.match(/data-k="pass:/g).length, 2);
    assert.doesNotMatch(plain(html), /sämst|förlor|sist /i);
  }
});

// ---- landskapet ----

test('landskapet: varje landskap går att rita i varje läge av himlen, och ser likadant ut varje gång', () => {
  assert.deepEqual([...LANDS].sort(), ['berg', 'hav', 'oken', 'savann', 'skog', 'sno', 'stad']);
  for (const land of LANDS) {
    for (const progress of [0, 1.5, 3, 5]) {
      const html = scene({ land, progress, rolled: 123_456 });
      assert.equal(html.match(/class="tg-lay"/g).length, 5, `${land}: fem lager`);
      assert.match(html, /^<div class="tg-scene moving" data-clip aria-hidden="true">/);
      assert.doesNotMatch(html, /NaN|undefined|Infinity/, `${land} vid ${progress}`);
      assert.equal(html, scene({ land, progress, rolled: 123_456 }), 'samma bild varje gång');
    }
  }
  // Ett landskap som inte finns blir skog.
  assert.equal(scene({ land: 'finns-inte', rolled: 5 }), scene({ land: 'skog', rolled: 5 }));
  assert.equal(scene({ land: '__proto__', rolled: 5 }), scene({ land: 'skog', rolled: 5 }));
  // Utan klocka går himlen hela dygnet runt: gryning först, ljust mitt på resan, skymning med stjärnor och tända fönster sist.
  assert.deepEqual([sky(0).dark > 0, sky(2).dark, sky(5).dark > sky(0).dark], [true, 0, true]);
  assert.ok(scene({ land: 'stad', progress: 5 }).includes('tg-stars') && !scene({ land: 'stad', progress: 2 }).includes('tg-stars'));
  // Solen går upp i öster, står högst mitt på resan och går ner i väster.
  const [[x0, y0], [x1, y1], [x2, y2]] = [sunAt(0), sunAt(2.5), sunAt(5)];
  assert.ok(x0 < x1 && x1 < x2 && y1 < y0 && y1 < y2 && y0 === y2);
});

test('himlen utanför fönstret är den på resmålet just nu, och tavlan säger samma sak', () => {
  for (const progress of [0, 2, 4.9]) {
    assert.equal(sky(progress, 'dag').dark, 0, 'ljust hela dagen');
    assert.ok(sky(progress, 'skymning').dark >= 0.1 && sky(progress, 'natt').dark >= 0.5);
    const night = scene({ land: 'sno', progress, clock: 'natt' });
    assert.match(night, /class="tg-scene moving natt"/);
    assert.match(night, /tg-stars/);
    assert.doesNotMatch(night, /NaN|undefined/);
  }
  const g = game({ set: vuxna });
  g.admin({ t: 'next' });
  for (const [clock, text] of [['dag', 'Där är det dag'], ['skymning', 'Där skymmer det'], ['natt', 'Där är det natt']]) {
    g.s.trip.sky = clock;
    g.s.departedAt += 1; // en ny bild av landskapet
    const html = stage(g);
    assert.ok(html.includes(text), text);
    assert.equal(/tg-scene[^"]* natt"/.test(html), clock === 'natt', clock);
  }
});

test('när laget har valt säger skylten åt de andra att fråga, och åt laget att hålla masken', () => {
  const g = game({ set: vuxna });
  const [a, b] = g.ids;
  g.admin({ t: 'next' });
  g.as(a, { t: 'brake' });
  assert.doesNotMatch(stage(g), /har valt\. Fråga dem!/);
  g.as(a, { t: 'pick', id: g.right() });
  g.as(a, { t: 'done' });
  assert.match(stage(g), /Lag Röd har valt\. Fråga dem!/);
  assert.match(phone(g, b), /Lag Röd har valt\. Fråga dem!/);
  assert.match(phone(g, a), /Ni har valt\. Håll masken!/);
  // Flera lag vid samma stopp: då räcker det med hur många de är, och de kan fråga varandra när alla sitter på en biljett.
  g.ticket(b);
  assert.match(stage(g), /Alla har valt\. Fråga varandra!/);
  const h = game({ teams: 4, set: vuxna });
  h.admin({ t: 'next' });
  for (const id of h.ids.slice(0, 3)) h.as(id, { t: 'brake' });
  for (const id of h.ids.slice(0, 3)) { h.as(id, { t: 'pick', id: 'rom' }); h.as(id, { t: 'done' }); }
  assert.match(stage(h), /Tre lag har valt\. Fråga dem!/);
});

test('kartan, avståndet och sakerna som inte kom fram väntar tills namnet står på flipptavlan', () => {
  const g = game({ set: vuxna });
  g.admin({ t: 'next' });
  for (const id of g.ids) g.ticket(id);
  while (g.s.step === 'ride') g.wait();
  assert.equal(g.s.step, 'arrive');
  assert.equal(g.s.station, 0, 'alla bromsade vid den första saken');
  const name = g.see(null).arrived.name;
  for (const html of [stage(g), phone(g, g.ids[0])]) {
    const waits = [...html.matchAll(/class="(?:tg-framkarta|tm-karta) efter" style="--d:(\d+)ms"/g)].map((m) => Number(m[1]));
    assert.deepEqual(waits, [namedAt(name)]);
    assert.ok(waits[0] >= 1500 + 420 + 70 * (name.replace(/ /g, '').length - 1), 'sista bokstaven har stannat');
    assert.ok(waits[0] < REVEAL.first, 'och det är före den första biljetten');
    assert.match(html, /<p class="efter"[^>]*>[^<]*från Säffle/);
    assert.equal(html.match(/<li data-k="i:\d" class="sen"/g).length, 4, 'fyra av fem saker hade inte kommit fram');
  }
});

test('landskapet står stilla där tåget står: inbromsning, stopp och start hänger ihop utan hopp', () => {
  const T = 10_000;
  const tile = 100 / 3;
  const near = (a, b) => Math.abs(a - b) < 1e-6 || Math.abs(Math.abs(a - b) - tile) < 1e-6; // samma läge, eller en hel bildbredd ifrån
  const half = (tile * GLIDE_MS) / 2 / T;
  // Rullar: läget följer tiden tåget har rullat, och går runt efter en bildbredd.
  assert.equal(motion(T, 2500, true, null).x, -tile / 4);
  assert.equal(motion(T, 12_500, true, null).style, '--t:10000ms;--p:-2500ms');
  assert.equal(motion(T, 2500, false, null).cls, ' still');
  // Inbromsningen börjar där lagret var och hinner halva sträckan det annars hade gått.
  const from = 2500;
  assert.ok(near(motion(T, from, false, { kind: 'brake', from, tau: 0 }).x, motion(T, from, true, null).x));
  const stoppedAt = motion(T, from, false, { kind: 'brake', from, tau: GLIDE_MS }).x;
  assert.ok(near(stoppedAt, -tile / 4 - half));
  assert.equal(motion(T, from, false, { kind: 'brake', from, tau: 60_000 }).x, stoppedAt, 'och står sedan stilla hur länge stoppet än varar');
  // Starten börjar där lagret stod, och efteråt ligger lagret där det hade legat om tåget aldrig stått.
  assert.ok(near(motion(T, from, true, { kind: 'start', from, tau: 0 }).x, stoppedAt));
  const after = motion(T, from + GLIDE_MS, true, { kind: 'start', from, tau: GLIDE_MS });
  assert.equal(after.cls, '');
  assert.ok(near(after.x, stoppedAt - half));
  assert.ok(near(after.x, motion(T, from + GLIDE_MS, true, null).x));
  // Lagren är tre bildbredder långa, så inbromsningen ryms också när lagret nästan har gått runt.
  assert.ok(motion(3200, 3199, false, { kind: 'brake', from: 3199, tau: GLIDE_MS }).x > -2 * tile);
  assert.equal(TILE, 1600);
});
