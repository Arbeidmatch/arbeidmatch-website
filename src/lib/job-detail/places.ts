/**
 * ORDER 1285: where our own jobs are, for the map under View more. Our jobs carry only the place as text
 * (Trondheim, "Oslo and the surrounding areas", "Fyresdal Telemark"), so the map is drawn for a known town
 * named in that text and for nothing else: a place this list does not know gets no map, never a guess.
 * Market jobs bring their own point from RecOS.
 */

export type MapPoint = { lat: number; lon: number };

const PLACES: ReadonlyArray<readonly [string, number, number]> = [
  ["Trondheim", 63.4305, 10.3951],
  ["Ranheim", 63.429, 10.526],
  ["Stjørdal", 63.469, 10.917],
  ["Melhus", 63.285, 10.278],
  ["Orkanger", 63.309, 9.85],
  ["Steinkjer", 64.0149, 11.4954],
  ["Oslo", 59.9139, 10.7522],
  ["Kjeller", 59.975, 11.042],
  ["Lillestrøm", 59.956, 11.05],
  ["Strømmen", 59.9459, 11.0058],
  ["Asker", 59.8331, 10.4392],
  ["Sandvika", 59.891, 10.525],
  ["Drammen", 59.7441, 10.2045],
  ["Moss", 59.434, 10.6577],
  ["Fredrikstad", 59.2181, 10.9298],
  ["Sarpsborg", 59.284, 11.1096],
  ["Halden", 59.1243, 11.3875],
  ["Tønsberg", 59.2675, 10.4076],
  ["Larvik", 59.0533, 10.0352],
  ["Skien", 59.2096, 9.609],
  ["Fyresdal", 59.184, 8.089],
  ["Arendal", 58.4615, 8.7724],
  ["Kristiansand", 58.1467, 7.9956],
  ["Stavanger", 58.97, 5.7331],
  ["Sandnes", 58.8517, 5.7351],
  ["Haugesund", 59.4138, 5.268],
  ["Bergen", 60.3913, 5.3221],
  ["Ålesund", 62.4722, 6.1495],
  ["Molde", 62.7375, 7.1591],
  ["Hamar", 60.7945, 11.068],
  ["Gjøvik", 60.7957, 10.6915],
  ["Lillehammer", 61.1153, 10.4662],
  ["Bodø", 67.2804, 14.4049],
  ["Narvik", 68.4385, 17.4273],
  ["Harstad", 68.7984, 16.5417],
  ["Tromsø", 69.6492, 18.9553],
  ["Alta", 69.9689, 23.2716],
];

/** The first known town named in the place text, by its position in the text. */
export function placePoint(location: string | null | undefined): (MapPoint & { name: string }) | null {
  const text = String(location ?? "");
  if (!text.trim()) return null;
  let best: { at: number; name: string; lat: number; lon: number } | null = null;
  for (const [name, lat, lon] of PLACES) {
    const re = new RegExp(`(^|[^\\p{L}])${name}($|[^\\p{L}])`, "iu");
    const m = re.exec(text);
    if (!m) continue;
    const at = m.index + m[1].length;
    if (!best || at < best.at) best = { at, name, lat, lon };
  }
  return best ? { name: best.name, lat: best.lat, lon: best.lon } : null;
}

/** Our own map picture of a point: /api/job-map serves it from this site, so the visitor's browser asks no map host. */
export function ownMapSrc(p: MapPoint): string {
  return `/api/job-map?lat=${p.lat.toFixed(3)}&lon=${p.lon.toFixed(3)}`;
}
