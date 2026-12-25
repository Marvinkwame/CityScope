/** A city's blocks as the measurements of a model: positions, heights and the shape of one block. */

import type { ReachPayload } from '../reach/model';

export interface ModelCity {
  id: string;
  count: number;
  /** Metres east of the city's middle. Index i is block i of the payload, here and below. */
  x: Float32Array;
  /** Metres south of the city's middle, so north is further away, as it is at the top of a map. */
  z: Float32Array;
  /** Metres. */
  height: Float32Array;
  /** A block's corners as [x, z] metres from its centre, always wound the same way. */
  outline: ReadonlyArray<readonly [number, number]>;
  /** How far the furthest block is from the middle. */
  radius: number;
}

/** Five times the map's columns: a whole city is seen from much further away. */
const METRES_PER_RESIDENT = 0.5;
/** So a block with a handful of residents is still a block. */
const LOWEST_COLUMN = 30;

/** The slab the blocks stand on: each block's shape, wide enough for neighbours to join, in metres below the ground. */
export const BASE = { width: 1.35, top: -2, depth: 260 } as const;

const METRES_PER_DEGREE_NORTH = 110_570;
const METRES_PER_DEGREE_EAST_AT_EQUATOR = 111_320;

type LngLat = readonly [number, number];

/** GeoJSON closes a ring by repeating its first point. */
function cornersOf(ring: ReadonlyArray<LngLat>): ReadonlyArray<LngLat> {
  return ring.slice(0, -1);
}

function centreOf(corners: ReadonlyArray<LngLat>): LngLat {
  let lng = 0;
  let lat = 0;
  for (const [cornerLng, cornerLat] of corners) {
    lng += cornerLng / corners.length;
    lat += cornerLat / corners.length;
  }
  return [lng, lat];
}

function halfway(values: ReadonlyArray<number>): number {
  let low = Infinity;
  let high = -Infinity;
  for (const v of values) {
    low = Math.min(low, v);
    high = Math.max(high, v);
  }
  return (low + high) / 2;
}

function woundOneWay(outline: [number, number][]): [number, number][] {
  const doubleArea = outline.reduce((sum, [x, z], i) => {
    const [nextX, nextZ] = outline[(i + 1) % outline.length];
    return sum + x * nextZ - nextX * z;
  }, 0);
  return doubleArea < 0 ? outline.reverse() : outline;
}

/**
 * Every block takes the middle block's shape, so the whole city can be drawn as
 * one shape repeated. In London, New York and Tokyo that is at most 2.1 m out,
 * on blocks about 400 m across.
 */
export function toModelCity({ meta, features }: ReachPayload): ModelCity {
  const count = features.length;
  const corners = features.map((f) => cornersOf(f.geometry.coordinates[0]));
  const centres = corners.map(centreOf);
  const middleLng = halfway(centres.map(([lng]) => lng));
  const middleLat = halfway(centres.map(([, lat]) => lat));
  const east = METRES_PER_DEGREE_EAST_AT_EQUATOR * Math.cos((middleLat * Math.PI) / 180);

  const x = new Float32Array(count);
  const z = new Float32Array(count);
  const height = new Float32Array(count);
  let radius = 0;
  let middleBlock = 0;
  let nearest = Infinity;
  for (let i = 0; i < count; i++) {
    x[i] = (centres[i][0] - middleLng) * east;
    z[i] = (middleLat - centres[i][1]) * METRES_PER_DEGREE_NORTH;
    height[i] = Math.max(LOWEST_COLUMN, features[i].properties.r * METRES_PER_RESIDENT);
    const distance = Math.hypot(x[i], z[i]);
    radius = Math.max(radius, distance);
    if (distance < nearest) {
      nearest = distance;
      middleBlock = i;
    }
  }

  const outline = (corners[middleBlock] ?? []).map(([lng, lat]): [number, number] => [
    (lng - centres[middleBlock][0]) * east,
    (centres[middleBlock][1] - lat) * METRES_PER_DEGREE_NORTH,
  ]);
  return { id: meta.city, count, x, z, height, outline: woundOneWay(outline), radius };
}

/** The class of a block whose city can't answer, after the three that say how many needs are missing. */
const NO_ANSWER = 3;

/** Classes for a whole city that can't answer, or hasn't yet. */
export function noAnswer(count: number): Uint8Array {
  return new Uint8Array(count).fill(NO_ANSWER);
}
