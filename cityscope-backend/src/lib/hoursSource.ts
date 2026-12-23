/**
 * Where the supermarkets' opening hours come from: one dated Overpass answer
 * per city, saved as a small file, and matched to the supermarkets already in
 * the database by position. The places were loaded without their OpenStreetMap
 * ids, and a download for the same date holds the same shops at the same spots.
 */

/** A supermarket's position and the hours text it lists, or null when it lists none. */
export interface ListedShop {
  lat: number;
  lng: number;
  hours: string | null;
}

/** The query for one box ("south,west,north,east"). The filter is the one the places download uses for supermarkets. */
export function buildHoursQuery(bbox: string, date: string): string {
  return `[out:json][timeout:180][date:"${date}"];
nwr["shop"~"(^|;)supermarket(;|$)"](${bbox});
out center tags;`;
}

interface Element {
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  tags?: Record<string, string>;
}

/** The shops in an Overpass answer, in its order. An element without a position is left out, as in the places download. */
export function readHoursAnswer(body: unknown): ListedShop[] {
  const elements = (body as { elements?: unknown } | null)?.elements;
  if (!Array.isArray(elements)) throw new Error('The Overpass answer has no list of elements');

  const shops: ListedShop[] = [];
  for (const el of elements as Element[]) {
    const lat = el.lat ?? el.center?.lat;
    const lng = el.lon ?? el.center?.lon;
    if (lat === undefined || lng === undefined) continue;
    shops.push({ lat, lng, hours: el.tags?.opening_hours?.trim() || null });
  }
  return shops;
}

/** The file's text: a JSON list with one shop to a line, so a later download shows which shops changed. */
export function hoursDataJson(shops: readonly ListedShop[]): string {
  return `[\n${shops.map((shop) => JSON.stringify(shop)).join(',\n')}\n]\n`;
}

/** About 10 cm: finer than any two shops, coarser than what a number loses in storage. */
function positionKey(shop: { lat: number; lng: number }): string {
  return `${shop.lat.toFixed(6)},${shop.lng.toFixed(6)}`;
}

/** Each shop's listed text in order: null when it lists none, undefined when the list has no shop there. */
export function hoursByPosition(
  shops: readonly { lat: number; lng: number }[],
  listed: readonly ListedShop[],
): (string | null | undefined)[] {
  const byPosition = new Map<string, string | null>();
  for (const shop of listed) {
    const key = positionKey(shop);
    byPosition.set(key, byPosition.get(key) ?? shop.hours);
  }
  return shops.map((shop) => byPosition.get(positionKey(shop)));
}
