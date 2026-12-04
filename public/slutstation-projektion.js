// Kartans projektion, delad mellan kartbygget, servern och sidorna: Mercator i en ruta på
// 1000 × 1000 enheter, där x = 0 är 180° väst och y = 0 är 85° nord. Polerna klipps.
export const SIZE = 1000;
export function project(lat, lon) {
  const phi = (Math.max(-80, Math.min(84, lat)) * Math.PI) / 180;
  return [((lon + 180) / 360) * SIZE, ((1 - Math.log(Math.tan(Math.PI / 4 + phi / 2)) / Math.PI) / 2) * SIZE];
}
// Ett avstånd i km blir ungefär så många enheter på latituden lat.
export const kmToUnits = (km, lat) => (km / (40075 * Math.cos((lat * Math.PI) / 180))) * SIZE;
