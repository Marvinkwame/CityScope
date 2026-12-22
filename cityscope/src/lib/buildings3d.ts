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

/** The buildings' vertical scale: flat when they appear, then rising to full height. */
export const BUILDING_RISE: ExpressionSpecification = [
  'interpolate',
  ['linear'],
  ['zoom'],
  BUILDINGS_FROM_ZOOM,
  0,
  BUILDINGS_FULL_ZOOM,
  1,
];

interface BuildingsHintInput {
  is3D: boolean;
  buildingsOn: boolean;
  reachOn: boolean;
  zoomedIn: boolean;
}

/** Why no 3D buildings show although they are wanted, or null. Everyday reach has its own key for this. */
export function buildingsHint({ is3D, buildingsOn, reachOn, zoomedIn }: BuildingsHintInput): string | null {
  return is3D && buildingsOn && !reachOn && !zoomedIn ? 'Zoom in to see buildings in 3D' : null;
}
