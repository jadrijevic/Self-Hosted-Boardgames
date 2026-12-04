// Uträknade ledtrådar: avstånd och riktning från Säffle, solen, klockan och Säffle-måttet.
// Allt räknas ur koordinater, tidszon och folkmängd, aldrig ur en språkmodell, och blir därför
// sant för just den dag man spelar.

export const HOME = { name: 'Säffle', lat: 59.133, lon: 12.933, tz: 'Europe/Stockholm', pop: 9000 };

const RAD = Math.PI / 180;
const R_KM = 6371.0088;

// Storcirkelavståndet i km (haversine; felet mot ellipsoiden är under 0,5 %).
export function distanceKm(a, b) {
  const dLat = (b.lat - a.lat) * RAD;
  const dLon = (b.lon - a.lon) * RAD;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * RAD) * Math.cos(b.lat * RAD) * Math.sin(dLon / 2) ** 2;
  return 2 * R_KM * Math.asin(Math.min(1, Math.sqrt(h)));
}

// Riktningen från a mot b i grader, 0 = norr, 90 = öster. Kompasskursen (loxodromen), alltså
// riktningen på en vanlig karta: Sydney ligger åt sydost, fast storcirkeln börjar åt öster.
export function bearing(a, b) {
  let dLon = (b.lon - a.lon) * RAD;
  if (Math.abs(dLon) > Math.PI) dLon -= Math.sign(dLon) * 2 * Math.PI;
  const dPsi = Math.log(Math.tan(Math.PI / 4 + (b.lat * RAD) / 2) / Math.tan(Math.PI / 4 + (a.lat * RAD) / 2));
  return ((Math.atan2(dLon, dPsi) / RAD) + 360) % 360;
}
const DIRS = ['norr', 'nordost', 'öster', 'sydost', 'söder', 'sydväst', 'väster', 'nordväst'];
export const direction = (deg) => DIRS[Math.round(deg / 45) % 8];

// Svenska mil, avrundat så att det låter som man säger: 4 mil, 19 mil, 280 mil, 1 600 mil.
export function mil(km) {
  const m = km / 10;
  if (m < 10) return Math.max(1, Math.round(m));
  if (m < 100) return Math.round(m);
  if (m < 1000) return Math.round(m / 10) * 10;
  return Math.round(m / 100) * 100;
}
export const num = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');

// Solens deklination och tidsekvationen för ett ögonblick (NOAA:s förenklade formel, fel några minuter).
function sun(ms) {
  const d = new Date(ms);
  const start = Date.UTC(d.getUTCFullYear(), 0, 1);
  const day = (ms - start) / 86_400_000; // dagar sedan nyår, med bråkdel
  const g = (2 * Math.PI / 365) * (day - 0.5);
  const eqt = 229.18 * (0.000075 + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g) - 0.014615 * Math.cos(2 * g) - 0.040849 * Math.sin(2 * g));
  const decl = 0.006918 - 0.399912 * Math.cos(g) + 0.070257 * Math.sin(g) - 0.006758 * Math.cos(2 * g)
    + 0.000907 * Math.sin(2 * g) - 0.002697 * Math.cos(3 * g) + 0.00148 * Math.sin(3 * g);
  return { decl, eqt };
}

// Hur länge solen är uppe en dag, i minuter. -1 om den inte går upp, 1440 om den inte går ner.
export function dayLength(lat, ms) {
  const { decl } = sun(ms);
  const cosH = (Math.sin(-0.833 * RAD) - Math.sin(lat * RAD) * Math.sin(decl)) / (Math.cos(lat * RAD) * Math.cos(decl));
  if (cosH >= 1) return -1;
  if (cosH <= -1) return 1440;
  return Math.round((8 * Math.acos(cosH)) / RAD);
}

// Solens höjd över horisonten i grader, just nu på platsen.
export function sunAltitude(lat, lon, ms) {
  const { decl, eqt } = sun(ms);
  const d = new Date(ms);
  const minutes = d.getUTCHours() * 60 + d.getUTCMinutes() + d.getUTCSeconds() / 60;
  const ha = ((minutes + eqt + 4 * lon) / 4 - 180) * RAD;
  return Math.asin(Math.sin(lat * RAD) * Math.sin(decl) + Math.cos(lat * RAD) * Math.cos(decl) * Math.cos(ha)) / RAD;
}
export const sky = (alt) => (alt > 4 ? 'dag' : alt > -6 ? 'skymning' : 'natt');

// Klockan på en plats som "15.00".
export function clockAt(tz, ms) {
  return new Intl.DateTimeFormat('sv-SE', { timeZone: tz, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(ms)).replace(':', '.');
}
// Skillnaden i minuter mellan platsens klocka och Säffles.
export function offsetMinutes(tz, ms) {
  const parts = (zone) => {
    const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: zone, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric' })
      .formatToParts(new Date(ms)).map((x) => [x.type, x.value]));
    return Date.UTC(p.year, p.month - 1, p.day, p.hour % 24, p.minute);
  };
  return Math.round((parts(tz) - parts(HOME.tz)) / 60_000);
}

const hm = (min) => {
  const h = Math.floor(min / 60);
  const m = min % 60;
  const th = `${h} ${h === 1 ? 'timme' : 'timmar'}`;
  const tm = `${m} ${m === 1 ? 'minut' : 'minuter'}`;
  return h && m ? `${th} och ${tm}` : h ? th : tm;
};

// Ledtråden om solen, eller null om den inte säger något (under en halvtimmes skillnad).
export function sunClue(place, ms) {
  const there = dayLength(place.lat, ms);
  const home = dayLength(HOME.lat, ms);
  if (there === -1) return home === -1 ? null : 'Idag går solen inte upp alls här.';
  if (there === 1440) return 'Idag går solen inte ner alls här.';
  const diff = there - (home === -1 ? 0 : home);
  if (Math.abs(diff) < 30) return null;
  return `Idag är solen uppe ${hm(there)} här, ${hm(Math.abs(diff))} ${diff > 0 ? 'längre' : 'kortare'} än i Säffle.`;
}

// Ledtråden om klockan, eller null om platsen har samma klocka som Säffle.
export function clockClue(place, ms) {
  const diff = offsetMinutes(place.tz, ms);
  if (!diff) return null;
  return `När klockan är ${clockAt(HOME.tz, ms)} i Säffle är den ${clockAt(place.tz, ms)} här.`;
}

// Säffle-måttet: hur många Säffle det ryms i platsens folkmängd.
export function saffleClue(place) {
  if (!place.pop) return null;
  const r = place.pop / HOME.pop;
  if (r < 1.5) return null;
  if (r < 2.5) return 'Här bor ungefär dubbelt så många som i Säffle.';
  const n = r < 10 ? Math.round(r) : r < 100 ? Math.round(r / 5) * 5 : Number(r.toPrecision(2));
  return `Här bor lika många som i ungefär ${num(n)} Säffle.`;
}

// Den sista ledtråden: avstånd och riktning, och vad platsen är.
export function distanceClue(place, where) {
  const km = distanceKm(HOME, place);
  const dir = direction(bearing(HOME, place));
  return `Jag är ${num(mil(km))} mil ${dir} om Säffle, ${where}.`;
}
