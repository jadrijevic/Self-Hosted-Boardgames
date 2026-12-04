// Kartans projektion, delad mellan kartbygget, servern och sidorna: Mercator i en ruta på
// 1000 × 1000 enheter, där x = 0 är 180° väst och y = 0 är 85° nord. Polerna klipps.
export const SIZE = 1000;
export function project(lat, lon) {
  const phi = (Math.max(-80, Math.min(84, lat)) * Math.PI) / 180;
  return [((lon + 180) / 360) * SIZE, ((1 - Math.log(Math.tan(Math.PI / 4 + phi / 2)) / Math.PI) / 2) * SIZE];
}
// Ett avstånd i km blir ungefär så många enheter på latituden lat.
export const kmToUnits = (km, lat) => (km / (40075 * Math.cos((lat * Math.PI) / 180))) * SIZE;
// Tillbaka från rutan till grader, för den som pekar på kartan.
export function unproject(x, y) {
  const lon = (x / SIZE) * 360 - 180;
  const lat = (Math.atan(Math.sinh(Math.PI * (1 - (2 * y) / SIZE))) * 180) / Math.PI;
  return [lat, lon];
}
// En ruta i kartan kring en punkt, width km bred, med bredd/höjd = aspect.
export function boxAround(lat, lon, widthKm, aspect = 1.4) {
  const [x, y] = project(lat, lon);
  const w = kmToUnits(widthKm, lat);
  const h = w / aspect;
  return [x - w / 2, y - h / 2, w, h];
}
