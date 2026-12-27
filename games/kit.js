// Det spelens motorer delar: lottning och minnet av vad som redan har spelats. Ren logik utan nätverk.

export const pick = (list, rng = Math.random) => list[Math.floor(rng() * list.length)];

export function shuffle(list, rng = Math.random) {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

// Spelens minne: room.spelat[bok] är det som har spelats, senast sist. Det följer med mellan kvällarna,
// så att inget kommer tillbaka förrän det andra har varit framme.
const book = (room, name) => {
  room.spelat ??= {};
  return (room.spelat[name] ??= []);
};
export function remember(room, name, id) {
  const b = book(room, name);
  const at = b.indexOf(id);
  if (at >= 0) b.splice(at, 1);
  b.push(id);
  if (b.length > 2000) b.splice(0, b.length - 2000);
}

// n saker ur list: först de som aldrig har spelats, i lottad ordning, sedan de som spelades för längst sedan.
// id säger vad en sak heter i boken.
export function draw(room, name, list, n, rng = Math.random, id = (x) => x.id) {
  const seen = new Map(book(room, name).map((k, i) => [k, i]));
  const fresh = shuffle(list.filter((x) => !seen.has(id(x))), rng);
  if (fresh.length >= n) return fresh.slice(0, n);
  const old = list.filter((x) => seen.has(id(x))).sort((a, b) => seen.get(id(a)) - seen.get(id(b)));
  return [...fresh, ...old].slice(0, n);
}

// Placeringarna ur poängen, bäst först. Lika poäng ger samma plats.
export function ranking(room, scores) {
  const rows = room.teams.map((t) => ({ team: t.id, score: scores[t.id] ?? 0 })).sort((a, b) => b.score - a.score);
  rows.forEach((r, i) => { r.place = i && rows[i - 1].score === r.score ? rows[i - 1].place : i + 1; });
  return rows;
}

// De i sällskapet som sitter i laget ikväll. Tomt om laget inte har sagt vilka de är.
export const seatedIn = (room, team) => (room.people ?? []).filter((p) => p.team === team);

// Vem som håller i en mobil: de i laget som satte sig med den, annars mobilens eget namn. Flera kan dela på en mobil.
export const holder = (room, dev) => ({ ids: seatedIn(room, dev.team).filter((p) => p.dev === dev.id).map((p) => p.id), name: dev.name ?? '' });

// Mobilerna som är med just nu. Servern håller room.online aktuell, och utan den räknas alla.
export const online = (room, dev) => !room.online || room.online.includes(dev.id);
export const phones = (room, team) => Object.values(room.devices ?? {}).filter((d) => d.role === 'team' && d.team === team && online(room, d));

// Ett lag utan ansluten mobil ska inte få hela rummet att vänta ut klockan. När alla lag som har en mobil är klara
// kortas tiden till GONE_MS, så länge kan värden svara åt de andra. Den blir aldrig längre av det, och aldrig kortare
// än till least. Har inget lag en mobil sköter värden allt, och då går klockan som vanligt.
export const GONE_MS = 8_000;
export function skipGone(room, g, ready, now, least = 0) {
  const ids = room.teams.map((t) => t.id);
  const late = ids.filter((id) => !ready(id));
  const ends = Math.max(now + GONE_MS, least);
  if (!late.length || g.endsAt == null || g.endsAt <= ends) return false;
  if (late.some((id) => phones(room, id).length) || !ids.some((id) => phones(room, id).length)) return false;
  g.endsAt = ends;
  return true;
}

// Det sista laget ska inte få hela rummet att vänta. När alla lag utom ett är klara har det högst LAST_MS kvar. Klockan
// blir aldrig längre av det, och tiden tar aldrig slut före least. Ett lag utan mobil sköts av skipGone eller värden.
export const LAST_MS = 15_000;
export function hurryLast(room, g, ready, now, { ms = LAST_MS, least = 0 } = {}) {
  const late = room.teams.filter((t) => !ready(t.id));
  const ends = Math.max(now + ms, least);
  if (late.length !== 1 || room.teams.length < 2 || !phones(room, late[0].id).length || g.endsAt == null || g.endsAt <= ends) return false;
  g.endsAt = ends;
  return true;
}

// En person är en röst. Delar flera på en mobil räknas den som så många, och en mobil utan namn räknas som en.
export const voices = (room) => (dev) => Math.max(1, (room.people ?? []).filter((p) => p.team && p.dev === dev).length);
// Är de här mobilerna fler än hälften av laget?
export function most(room, team, devs) {
  const voice = voices(room);
  const sum = (list) => list.reduce((n, id) => n + voice(id), 0);
  const here = phones(room, team).map((d) => d.id);
  return sum(here.filter((id) => devs.includes(id))) * 2 > sum(here);
}

// Rösterna i ett lag, { mobil: { id, at } }: det som flest har valt, och vid lika det som valdes senast.
export function elected(votes, voice = () => 1) {
  const sum = new Map();
  for (const [dev, v] of Object.entries(votes)) { const r = sum.get(v.id) ?? { n: 0, at: 0 }; sum.set(v.id, { n: r.n + voice(dev), at: Math.max(r.at, v.at) }); }
  return [...sum].sort((a, b) => b[1].n - a[1].n || b[1].at - a[1].at)[0]?.[0] ?? null;
}

// Laget röstar, och en röst går att ändra. Vill mer än hälften av laget samma sak är det valt, och då är svaret dess id.
// Annars är det null, och laget får enas. En ensam mobil bestämmer direkt.
export function vote(room, team, votes, dev, id, now) {
  if (phones(room, team).length < 2) return id;
  votes[dev] = { id, at: now };
  return most(room, team, Object.keys(votes).filter((x) => votes[x].id === id)) ? id : null;
}
// Rösterna som laget får se dem: vad, vilka i sällskapet som sitter vid mobilen, och om det är den egna.
export const ballots = (room, team, votes, own) => Object.entries(votes ?? {}).flatMap(([dev, v]) => {
  const d = Object.values(room.devices).find((x) => x.id === dev && x.role === 'team' && x.team === team);
  return d ? [{ id: v.id, by: holder(room, d).ids, mine: dev === own }] : [];
});

// Till händelseloggen: ett tal med svenskt decimalkomma, och en tabell i ren text där spalterna står rakt.
export const num = (v) => String(Math.round(v * 10) / 10).replace('.', ',');
export function table(rows) {
  const width = rows[0].map((_, i) => Math.max(...rows.map((r) => String(r[i] ?? '').length)));
  return rows.map((r) => r.map((c, i) => String(c ?? '').padEnd(width[i])).join('  ').trimEnd()).join('\n');
}
