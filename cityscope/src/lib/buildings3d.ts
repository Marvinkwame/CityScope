import type { ExpressionSpecification } from 'mapbox-gl';

/**
 * When Mapbox's own buildings stand up in 3D. Its tiles hold only a few
 * buildings before zoom 15 (Midtown New York has about 25 at 14.95), so drawing
 * them sooner makes a city look half missing.
 */
export const BUILDINGS_FROM_ZOOM = 15;

/** The zoom at which buildings reach their full height. */
export const BUILDINGS_FULL_ZOOM = 15.4;

/** Buildings with a height to draw, above ground. Mapbox writes both flags as text. */
export const STANDING_BUILDINGS: ExpressionSpecification = [
  'all',
  ['==', ['get', 'extrude'], 'true'],
  ['!=', ['get', 'underground'], 'true'],
];

/**
 * How much of their height buildings have as they appear. Never flat: every city
 * opens at a whole-number zoom, so the + button stops exactly where they start.
 */
const FIRST_RISE = 0.5;

/** The buildings' vertical scale: half their height when they appear, then rising to all of it. */
export const BUILDING_RISE: ExpressionSpecification = [
  'interpolate',
  ['linear'],
  ['zoom'],
  BUILDINGS_FROM_ZOOM,
  FIRST_RISE,
  BUILDINGS_FULL_ZOOM,
  1,
];

/** A linear `interpolate` between two zooms, for code that needs the value the map is drawing. */
export function betweenZooms(zoom: number, from: [number, number], to: [number, number]): number {
  const along = Math.min(1, Math.max(0, (zoom - from[0]) / (to[0] - from[0])));
  return from[1] + along * (to[1] - from[1]);
}

/** The value of `BUILDING_RISE` at a zoom. */
export function buildingRise(zoom: number): number {
  return betweenZooms(zoom, [BUILDINGS_FROM_ZOOM, FIRST_RISE], [BUILDINGS_FULL_ZOOM, 1]);
}

interface BuildingsHintInput {
  is3D: boolean;
  buildingsOn: boolean;
  /** Everyday reach or the clock is colouring the blocks. */
  blocksOn: boolean;
  zoomedIn: boolean;
}

/** Why no 3D buildings show although they are wanted, or null. The block views have their own key for this. */
export function buildingsHint({ is3D, buildingsOn, blocksOn, zoomedIn }: BuildingsHintInput): string | null {
  return is3D && buildingsOn && !blocksOn && !zoomedIn ? 'Zoom in to see buildings in 3D' : null;
}
