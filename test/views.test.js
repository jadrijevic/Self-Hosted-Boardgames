// Sidorna: mobilen visar allt som surfplattan visar, i varje steg och för varje roll. Här för Syna, och det som gäller alla sidor.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { viewFor, tick } from '../server/room.js';
import { TASKS, taskById, units } from '../games/syna/tasks.js';
import { player, stage, admin } from '../public/syna.js';
import { setup } from './helpers.js';

// Sidornas HTML som ren text, så att testerna läser det en människa läser.
const strip = (html) => html.replace(/&shy;/g, '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
const phoneHtml = (g, who) => player(viewFor(g.room, `tok-${who}`, 'player'), g.clock.now);
const phone = (g, who) => strip(phoneHtml(g, who));
const scenHtml = (g) => stage(viewFor(g.room, null, 'stage'), g.clock.now);
const scen = (g) => strip(scenHtml(g));
const host = (g) => strip(admin(viewFor(g.room, null, 'admin'), g.clock.now, ''));
const lag = (g, id) => `Lag ${g.room.teams.find((t) => t.id === id).name}`;

// Ett nummer på bordet, fram till att auktionen är öppen.
function open(task, teams = 4, seed = 7) {
  const g = setup(teams, seed);
  g.admin({ t: 'setGame', game: 'syna' });
  g.admin({ t: 'start' });
  g.s = g.room.syna;
  g.ids = g.room.teams.map((t) => t.id);
  g.next = () => g.admin({ t: 'next' });
  g.show = (id) => { g.next(); g.s.cards[0] = id; };
  if (task) { g.show(task); g.admin({ t: 'card', id: task }); }
  return g;
}

test('mobilen visar allt som surfplattan visar i varje steg, för alla roller', () => {
  const g = open();
  const [a, b, c, d] = g.ids;
  const everyone = [a, b, c, d, 'aud'];
  const all = (what, text) => { for (const who of everyone) assert.ok(phone(g, who).includes(text), `${what}: ${who} ser inte ”${text}”: ${phone(g, who)}`); assert.ok(scen(g).includes(text), `${what}: surfplattan visar inte ”${text}”: ${scen(g)}`); };
  const clock = () => { for (const who of everyone) assert.match(phoneHtml(g, who), /data-ends=/, who); assert.match(scenHtml(g), /data-ends=/); };

  for (const text of ['Bjud på vad ni klarar', 'Höj, eller syna', 'Högsta budet ska bevisas']) all('introt', text);

  g.show('grodhopp');
  for (const id of g.s.cards) all('korten', taskById(id).name);
  const chooser = g.s.chooser;
  assert.ok(phone(g, chooser).includes('Välj nummer'));
  for (const who of everyone.filter((x) => x !== chooser)) assert.ok(phone(g, who).includes(`${lag(g, chooser)} väljer`), who);
  assert.equal(g.as(chooser, { t: 'card', id: 'grodhopp' }), null);
  all('ropet', 'Grodhopp');
  all('ropet', 'Hur många grodhopp');

  g.next();
  all('auktionen', 'Lägsta budet är 6');
  clock();
  assert.equal(g.as(a, { t: 'raise', value: 8 }), null);
  all('budet', '8');
  for (const who of [b, c, d]) assert.match(phone(g, who), /Höj 9 11 Syna! Det klarar de aldrig/, who);
  assert.ok(phone(g, a).includes('Ert bud') && !phone(g, a).includes('Syna!'), phone(g, a));
  assert.ok(!phone(g, 'aud').includes('Höj'), 'publiken bjuder inte');

  assert.equal(g.as(b, { t: 'call', value: 8 }), null);
  all('synad', 'Syna!');
  assert.ok(phone(g, a).includes('Ni ska upp på scenen'));

  g.next();
  assert.equal(g.s.step, 'vote');
  all('gissningen', units(taskById('grodhopp'), 8));
  for (const who of [c, d]) assert.match(phone(g, who), /Ja Nej Rätt svar ger en poäng/, who);
  for (const who of [a, b, 'aud']) assert.ok(phone(g, who).includes('De andra lagen svarar'), who);
  g.as(c, { t: 'believe', yes: true });
  assert.ok(!/ja|nej/i.test(scen(g).replace(/Tippa i mobilen/, '')), `vad laget tror syns inte: ${scen(g)}`);
  g.as(d, { t: 'believe', yes: false });

  assert.equal(g.s.step, 'ready');
  all('redo', '8 grodhopp på 15 sekunder');
  assert.ok(phone(g, a).includes('Kör!') && /Ni dömer\. En av er räknar högt\. Jag räknar/.test(phone(g, b)));
  g.as(a, { t: 'go' });
  for (const text of ['3', '2', '1', 'Kör!']) all('nedräkningen', text);
  g.next();
  all('på scenen', 'av 8');
  clock();
  assert.match(phone(g, b), /\+1/);
  for (const who of [a, c, d, 'aud']) assert.doesNotMatch(phone(g, who), /\+1/, who);
  for (let i = 0; i < 8; i++) assert.equal(g.as(b, { t: 'count', d: 1 }), null);

  assert.equal(g.s.step, 'verdict');
  all('domen', 'Bravo!');
  assert.ok(phone(g, a).includes('+3') && phone(g, c).includes('+1') && phone(g, c).includes('Ni trodde ja'));
  assert.ok(phone(g, d).includes(`${lag(g, a)} +3`) && phone(g, 'aud').includes(`${lag(g, a)} +3`));
  assert.ok(scen(g).includes(`${lag(g, a)} +3`));
});

test('mobilen talar aldrig om en tv eller en storbild, och varje nummer går att följa utan surfplatta', () => {
  for (const task of TASKS) {
    const g = open(task.id, 3);
    const seen = new Set();
    for (let i = 0; i < 14 && !(g.s.step === 'choose' && seen.has('verdict')); i++) {
      seen.add(g.s.step);
      for (const who of [...g.ids, 'aud']) {
        const text = phone(g, who);
        assert.doesNotMatch(text, /(?<!\p{L})tv(?!\p{L})|storbild|projektor|surfplatta/iu, `${task.id}, ${g.s.step}, ${who}`);
        // Ämnet står i frågan, eller på en egen rad för dem som ska göra det.
        if (g.s.topic && ['lot', 'auction', 'ready', 'play'].includes(g.s.step) && (!task.topicLabel || (g.s.step === 'play' && who !== g.s.bid.team))) assert.ok(text.includes(String(g.s.topic)), `${task.id}: ämnet saknas hos ${who} i steget ${g.s.step}: ${text}`);
      }
      if (task.props && g.s.step === 'ready') assert.ok(phone(g, 'aud').includes(`Hämta: ${task.props.toLowerCase()}`), task.id);
      g.next();
    }
    assert.ok(seen.has('play') && seen.has('verdict'), `${task.id}: ${[...seen]}`);
  }
});

test('slutet: alla ser vinnaren, hela ställningen och varje lags utmärkelse, utan att någon pekas ut som sämst', () => {
  const g = open();
  while (g.s.step !== 'end') { g.next(); g.clock.add(1000); }
  const texts = [scen(g), ...[...g.ids, 'aud'].map((who) => phone(g, who))];
  const first = g.s.standings.filter((r) => r.place === 1);
  for (const text of texts) {
    assert.ok(text.includes(first.length > 1 ? 'Delad seger!' : `${lag(g, first[0].team)} vinner!`), text);
    for (const r of g.s.standings) assert.ok(text.includes(String(r.score)), text);
    assert.doesNotMatch(text, /sist|sämst|förlor/i);
  }
  for (const id of g.ids) assert.ok(phone(g, id).includes(g.s.awards[id]) && scen(g).includes(g.s.awards[id]), id);
});

test('värden ser numret, budet och domen, och kan bjuda och syna åt ett lag utan mobil', () => {
  const g = open('stenansiktet', 2);
  g.admin({ t: 'kick', device: 'dev-bla' });
  g.next();
  assert.match(host(g), /Stenansiktet/);
  assert.match(host(g), /Lag Blå Bjud 10/);
  g.as('rod', { t: 'raise', value: 10 });
  assert.match(host(g), /Bud: 10 av Lag Röd/);
  assert.match(host(g), /Lag Blå Bjud 15 Syna/);
  g.admin({ t: 'call', team: 'bla', value: 10 });
  assert.match(host(g), /synad av Lag Blå/);
  while (g.s.step !== 'play') g.next();
  assert.match(host(g), /De klarade det De klarade det inte/);
  g.clock.add(10_000);
  tick(g.room, g.clock.now, g.rng);
  assert.equal(g.s.step, 'verdict');
  assert.match(host(g), /Nästa nummer/);
});

test('varje element som sidornas skript hämtar finns i sidan', () => {
  const dir = new URL('../public/', import.meta.url);
  const pages = readdirSync(dir).filter((f) => f.endsWith('.html'));
  assert.deepEqual(pages.sort(), ['admin.html', 'galleri.html', 'index.html', 'scen.html', 'start.html']);
  for (const page of pages) {
    const html = readFileSync(new URL(page, dir), 'utf8');
    const ids = [...html.matchAll(/getElementById\('([^']+)'\)/g)].map((m) => m[1]);
    assert.ok(ids.length > 0, page);
    for (const id of ids) assert.ok(html.includes(`id="${id}"`), `${page} saknar elementet ${id}`);
  }
});

test('ingen text på storbilden är mindre än 3,5 enheter, och enheten är 1 % av höjden på en bred skärm', () => {
  const css = readdirSync(new URL('../public/', import.meta.url)).filter((f) => f.endsWith('.css')).map((f) => readFileSync(new URL(`../public/${f}`, import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')).join('\n');
  // 16:10 och bredare: 1 % av höjden. På en surfplatta följer enheten bredden, så att raderna ryms.
  assert.match(css, /\.stage\{--u:min\(1vh,\.625vw\);--min:calc\(3\.5\*var\(--u\)\);/);
  const small = [];
  for (const [, selector, body] of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const size = /font-size:calc\(([\d.]+)\*var\(--u\)\)/.exec(body);
    if (size && Number(size[1]) < 3.5) small.push(selector.trim());
    assert.ok(!/font-size:[\d.]+vh/.test(body), `${selector.trim()} mäter texten i vh i stället för --u`);
  }
  // Värdens egna knappar syns bara i lobbyn.
  assert.deepEqual(small, ['.ctl']);
});
