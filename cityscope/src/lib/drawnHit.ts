import { insideRing } from './ring';
import type { Point, Ring } from './ring';

/** Something standing on the map as it is drawn: its shape on the ground, and the heights it starts and ends at, in metres. */
export interface Standing {
  geometry: GeoJSON.Geometry;
  base: number;
  top: number;
}

/** Every ring of a shape. A point is in the shape when an odd number of them hold it, so holes count as outside. */
function ringsOf(geometry: GeoJSON.Geometry): Ring[] {
  if (geometry.type === 'Polygon') return geometry.coordinates.map((ring) => ring as Point[]);
  if (geometry.type === 'MultiPolygon') return geometry.coordinates.flat().map((ring) => ring as Point[]);
  return [];
}

/**
 * How far along `from` to `to` (0 to 1) a line first meets a shape's edge, or
 * null when it never does.
 */
function firstCrossing(rings: Ring[], from: Point, to: Point): number | null {
  const [dx, dy] = [to[0] - from[0], to[1] - from[1]];
  let first: number | null = null;
  for (const ring of rings) {
    for (let i = 1; i < ring.length; i++) {
      const [ax, ay] = ring[i - 1];
      const [ex, ey] = [ring[i][0] - ax, ring[i][1] - ay];
      const cross = dx * ey - dy * ex;
      if (cross === 0) continue;
      const along = ((ax - from[0]) * ey - (ay - from[1]) * ex) / cross;
      const onEdge = ((ax - from[0]) * dy - (ay - from[1]) * dx) / cross;
      if (along >= 0 && along <= 1 && onEdge >= 0 && onEdge <= 1 && (first === null || along < first)) first = along;
    }
  }
  return first;
}

/**
 * Which of these a click lands on as they are drawn, or null for none. Mapbox's
 * own hit test takes everything at its full height, whatever its vertical
 * scale, so while things sink or rise it also returns ones that no longer, or
 * don't yet, stand in the way.
 *
 * `lineOfSight` gives the point the clicked line of sight passes over at an
 * altitude in metres. It is a straight line coming down from the camera, so the
 * thing met at the highest altitude is the one in front.
 */
export function drawnHit(candidates: readonly Standing[], lineOfSight: (altitude: number) => Point): number | null {
  let front: number | null = null;
  let highest = -Infinity;
  candidates.forEach(({ geometry, base, top }, i) => {
    const rings = ringsOf(geometry);
    const from = lineOfSight(top);
    let met: number | null = null;
    if (rings.filter((ring) => insideRing(ring, from)).length % 2 === 1) {
      met = top;
    } else {
      const along = firstCrossing(rings, from, lineOfSight(base));
      if (along !== null) met = top - along * (top - base);
    }
    if (met !== null && met > highest) {
      highest = met;
      front = i;
    }
  });
  return front;
}
