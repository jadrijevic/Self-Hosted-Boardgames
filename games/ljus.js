// Lamporna i huset, gemensamt för alla spel. Spelet säger vilken stämning som ska råda (MOODS i server/hemma.js)
// och servern gör det. Värden väljer rummen i lobbyn. Utan valda rum är det lamporna i högtalarens rum.

export function lampor(room) {
  const rum = (room.rum ?? []).filter((r) => (room.settings?.ljusrum ?? []).includes(r.id));
  if (rum.length) return rum.flatMap((r) => r.lights ?? []);
  return (room.speakers ?? []).find((s) => s.id === room.settings?.hogtalare)?.lights ?? [];
}

// Det spelet lägger i sin effect: stämningen och lamporna, eller null när lamporna inte är med.
export function ljus(room, mode) {
  if (room.settings?.ljus !== true) return null;
  const lights = lampor(room);
  return lights.length ? { mode, lights } : null;
}
