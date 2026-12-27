// Spellägen ur Grottan att prova layouten med: varje steg i de fyra grottorna med två lag, de trängsta stegen med tre
// och sex lag, sex personer med namnen under ansiktena, och två lag som har en mobil var och hundar med sig.
import { addDevice, apply } from '../../server/room.js';

const gems = (value) => ({ kind: 'gems', value });
const hazard = (id) => ({ kind: 'hazard', hazard: id });

// Var och en har sin mobil, utom i det första laget där tre delar på en, och den sista i det andra laget som ingen har.
function phones(room) {
  const first = room.teams[0].id;
  room.people.forEach((p, i) => {
    if (p.team === first && Number(p.id[2]) < 3) { p.dev = `dev-${first}`; return; }
    if (p.team === room.teams[1].id && i === room.people.filter((x) => x.team !== room.teams[2]?.id).length - 1) return;
    addDevice(room, `tok-${p.id}`, `dev-${p.id}`);
    apply(room, `tok-${p.id}`, { t: 'choose', role: 'team', team: p.team });
    p.dev = `dev-${p.id}`;
  });
  // Lagens egna mobiler finns kvar bara hos dem som inte har sagt vilka de är.
  for (const t of room.teams.slice(1)) if (room.people.some((p) => p.team === t.id)) delete room.devices[`tok-${t.id}`];
}

// Stegen som provas när lagen är fler än två. Resten ser ut som med två lag.
const TIGHT = {
  3: ['fara', 'hem', 'hemma', 'ropat', 'uppe', 'svamp-staty-kvar', 'svamp-guld', 'svamp-ras', 'svamp-uppe', 'drake-skatt', 'drake-uppe', 'slut'],
  6: ['intro', 'ner', 'fara', 'valt', 'hem', 'hemma', 'ropat', 'skrams-bats', 'manga-hem', 'sista', 'uppe', 'svamp-staty', 'svamp-staty-kvar', 'svamp-guld', 'svamp-ras', 'svamp-uppe', 'drake-skatt', 'drake-uppe', 'slut'],
};
const SIX = ['Farmor Inger', 'Kusin Viggo', 'Alexander', 'Mormor Elsa', 'Yasmin', 'Karl-Johan'];

export function grottan({ setup, snap, longNames }) {
  for (const n of [2, 3, 6]) {
    const g = setup(n, 2);
    if (n !== 3) longNames(g);
    phones(g.room);
    const name = `${n}lag`;
    g.admin({ t: 'setGame', game: 'grottan' });
    g.admin({ t: 'start' });
    const s = g.room.grottan;
    const team = g.room.teams.map((t) => t.id);
    const of = (id) => s.inside.filter((x) => s.crew.find((e) => e.id === x).team === id);
    const one = g.room.people.find((p) => p.team === team[1]).id; // en ensam grottkrypare på sin egen mobil
    const look = (what, ms = 0) => { g.clock.add(ms); if (n === 2 || TIGHT[n].includes(what)) snap(g, `${name}-${what}`, { ensam: one }); };
    const go = (ids, what) => { for (const id of ids) g.admin({ t: what, who: id }); };
    const next = () => g.admin({ t: 'next' });
    const walk = () => { do { g.clock.add(2500); next(); } while (s.step === 'walk'); }; // fram till det första valet
    // Alla som är hemma och har något att berätta ropar. Den första ljuger, sedan varannan.
    const shout = () => s.crew.filter((e) => s.saw[e.id]?.n >= s.path.length && !s.calls[e.id]).forEach((e, i) => { const truth = s.saw[e.id].card.kind; g.admin({ t: 'call', who: e.id, say: i % 2 ? truth : truth === 'gems' ? 'hazard' : 'gems' }); g.clock.add(400); });
    look('intro', 2000);
    next(); look('ner', 2000);

    // Droppstensgrottan: den första faran har den längsta texten. Sedan går några hem, och de skräms.
    s.deck = [gems(24), hazard('rocks'), gems(41), hazard('spider'), gems(48), gems(62), hazard('fire'), hazard('rocks'), gems(33)];
    next(); look('fynd', 2500);
    next(); look('fara', 2500);
    go(of(team[0]).slice(0, 2), 'deep'); go(of(team[0]).slice(2, 3), 'home'); go(of(team[1]).slice(0, 1), 'home');
    look('valt', 1000);
    go(of(team[0]).slice(1, 2), 'home');
    next(); look('hem', 3000);
    next(); look('hemma', 3000);
    s.saw[one].card = hazard('spider'); g.admin({ t: 'call', who: one, say: 'gems' }); look('rop', 1500);
    shout(); look('ropat', 3500); // tre har ropat, och det senaste står i ord på mobilerna
    go(s.inside.filter((id) => !of(team[1]).includes(id)), 'deep'); // alla i de andra lagen går på lögnen
    for (const [k, kind] of ['ghost', 'bats', 'stones'].entries()) { g.as(k ? 'aud' : one, { t: 'scare', kind }); if (k < 2) look(`skrams-${kind}`, 400); g.clock.add(3000); s.scared = s.scared.filter((x) => !x.startsWith('publik')); }
    next(); look('ingen-hem', 3000);
    next(); look('mot-slutet', 2500);
    go(s.inside.slice(1), 'home'); go(s.inside.slice(0, 1), 'deep');
    next(); look('manga-hem', 3000);
    next(); shout(); look('sista', 3500);
    next(); next(); g.clock.add(2500); next(); next();
    while (s.step !== 'bust') next();
    look('ras-ensam', 3000);
    next(); look('uppe', 6000);

    // Svampgrottan: statyn, en som smiter med den, och en trängsel.
    next(); look('svamp-ner', 2000);
    s.deck = [gems(30), hazard('snake'), { kind: 'statue', value: 35 }, gems(52), hazard('water'), hazard('fire'), hazard('snake'), gems(20)];
    walk(); look('svamp-staty', 2500);
    go(s.inside.slice(0, 2), 'home'); next(); look('svamp-trangsel', 3000);
    next(); look('svamp-staty-kvar', 2500);
    shout();
    go(s.inside.slice(0, 1), 'home'); next(); look('svamp-guld', 3500);
    next(); next(); next(); look('svamp-faror', 2500);
    next(); next(); look('svamp-ras', 3000);
    next(); look('svamp-uppe', 6000);

    // Isgrottan: alla går hem direkt, så ingen har något att berätta.
    next(); look('is-ner', 2000);
    s.deck = [gems(27), hazard('water'), hazard('fire'), gems(66)];
    next(); look('is-fynd', 2500); walk(); g.clock.add(2500);
    look('is-val', 100);
    go(s.inside, 'home'); next(); look('is-tom', 3000);
    next(); look('is-uppe', 6000);

    // Drakens håla: dubbelt så mycket, och sedan slutet.
    next(); look('drake-ner', 2000);
    s.deck = [gems(50), hazard('fire'), { kind: 'statue', value: 120 }, gems(196), gems(316), hazard('spider'), hazard('rocks'), hazard('snake'), hazard('water'), hazard('fire')];
    walk(); next(); g.clock.add(2500); next(); next(); g.clock.add(2500); next();
    look('drake-skatt', 2500);
    // Alla utom en har valt: då står det på surfplattan vem det väntas på, och på den mobilen att alla väntar.
    go(s.inside.filter((id) => id !== one), 'deep'); look('drake-sist', 1000);
    go(s.inside.slice(1, 4), 'home'); // de här håller tyst om vad de såg
    while (s.step !== 'bust') next();
    look('drake-ras', 3000);
    next(); look('drake-uppe', 6000);
    s.tent = Object.fromEntries(team.map((id, i) => [id, [412, 398, 287, 145, 63, 0][i]]));
    next(); look('slut', 9000);
  }

  // Sex personer med långa namn: då står namnen under ansiktena. I slutet är utmärkelserna så långa de kan bli.
  {
    const g = setup(2, 7);
    const ids = g.room.teams.map((t) => t.id);
    g.room.people = SIX.map((name, i) => ({ id: `n${i}`, name, fig: i * 2, pic: i === 1 ? 1 : 0, team: ids[i % 2], dev: `dev-${ids[i % 2]}`, seen: 0 }));
    g.admin({ t: 'setGame', game: 'grottan' });
    g.admin({ t: 'start' });
    const s = g.room.grottan;
    const next = () => g.admin({ t: 'next' });
    const look = (what, ms = 0) => { g.clock.add(ms); snap(g, `sex-${what}`); };
    const go = (list, what) => { for (const i of list) g.admin({ t: what, who: `n${i}` }); };
    next(); look('ner', 2000);
    s.deck = [gems(24), hazard('spider'), gems(47), hazard('fire'), gems(82), hazard('spider')];
    next(); next(); look('fara', 2500);
    go([0, 2, 4], 'deep'); go([1], 'home'); look('valt', 500);
    next(); look('hem', 3000); next(); look('hemma', 2500);
    g.as('bla', { t: 'scare', kind: 'stones' }); look('skrams', 400); g.clock.add(3000);
    go([2, 3, 4, 5], 'home'); next(); g.clock.add(3000); next(); look('ensam', 2500);
    next(); next(); g.clock.add(2500); next(); look('ensam-hem-eller-inte', 3000); next(); look('ras', 3000); next(); look('uppe', 6000);
    next(); s.deck = [gems(30), hazard('fire'), { kind: 'statue', value: 35 }, gems(41), hazard('water'), gems(52), gems(60)];
    look('svamp-ner', 2000); next(); next(); g.clock.add(2500); next(); look('staty', 2500); next(); next(); look('staty-kvar', 2500);
    go([0], 'home'); next(); look('guld', 3500); next();
    // Farmor Inger ropar från tältet, och de tre i det andra laget går på det.
    s.saw.n0.card = hazard('fire'); g.admin({ t: 'call', who: 'n0', say: 'gems' }); look('rop', 1500);
    go([1, 3, 5], 'deep'); next(); look('svamp-forbi', 2500);
    while (s.step !== 'camp') { g.clock.add(2500); if (s.step === 'choose') go([1, 2, 3, 4, 5], 'home'); next(); }
    look('svamp-uppe', 6000);
    s.cave = 3; s.step = 'camp'; s.tent = { [ids[0]]: 884, [ids[1]]: 791 };
    const stats = { n0: { home: 316, statues: 2 }, n1: { close: 2 }, n2: { haul: 316 }, n3: { alone: 12 }, n4: { scares: 4 }, n5: { deep: 14 } };
    for (const [id, x] of Object.entries(stats)) s.stats[id] = { haul: 0, home: 1, deep: 0, statues: 0, close: 0, scares: 0, alone: 0, calm: 0, busts: 0, ...x };
    next(); look('slut', 9000);
  }

  // Två lag med en mobil var, och ingen har sagt vem den är: hundarna fyller på.
  const g = setup(2, 5);
  g.room.people = [];
  g.admin({ t: 'setGame', game: 'grottan' });
  g.admin({ t: 'start' });
  const s = g.room.grottan;
  const look = (what, ms = 0) => { g.clock.add(ms); snap(g, `tva-mobiler-${what}`); };
  look('intro', 2000);
  g.admin({ t: 'next' });
  s.deck = [gems(24), hazard('water'), gems(38), gems(44), hazard('fire'), hazard('water')];
  g.admin({ t: 'next' }); look('fynd', 2500);
  g.admin({ t: 'next' }); look('valj', 2500);
  g.admin({ t: 'home', who: s.inside[0] }); g.admin({ t: 'next' }); look('hem', 3000);
  g.admin({ t: 'next' }); look('hemma', 2500);
  while (s.step !== 'bust') g.admin({ t: 'next' });
  look('ras', 3000);
  g.admin({ t: 'next' }); look('uppe', 6000);
  s.cave = 3; g.admin({ t: 'next' }); look('slut', 9000);
}
