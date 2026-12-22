import { cellCentre } from './card';
import type { ReachFeature } from './model';

/**
 * Which block each of the map's buildings stands in, so a building can carry
 * its block's colour. Mapbox hands buildings over in pieces: the same one can
 * arrive from several tiles, cut differently in each. The first piece seen
 * decides for good, so a colour never changes as tiles load and a click always
 * agrees with it.
 */

export type BuildingId = string | number;

/** A building, or the part of one a tile holds, as Mapbox returns it. */
export interface BuildingPiece {
  id?: BuildingId;
  geometry: GeoJSON.Geometry;
}

export interface BuildingBlocks {
  /** Places every building not seen before, and queues those standing in a block. */
  learn(pieces: Iterable<BuildingPiece>): void;
  /** The block (its index in the payload) a building stands in, or null for none. Learns a new one. */
  blockOf(piece: BuildingPiece): number | null;
  /** Every learned building in these blocks. */
  inBlocks(blocks: Iterable<number>): BuildingId[];
  /** Takes up to `size` queued buildings off the queue, nearest `centre` first. */
  takeWaiting(centre: readonly [number, number], size: number): Array<{ id: BuildingId; block: number }>;
}

type Point = [number, number];
type Ring = ReadonlyArray<Point>;

/**
 * The side of a grid square in degrees. A block reaches about 200 m from its
 * centre, less than this in either direction in every city, so the block
 * holding a point has its centre in the point's square or one beside it.
 */
const GRID = 0.005;

function holds(ring: Ring, [x, y]: Point): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

/** The block holding a point, found through a grid of the blocks' centres. */
function blockFinder(features: ReadonlyArray<ReachFeature>): (point: Point) => number | null {
  const rings = features.map((f) => f.geometry.coordinates[0]);
  const grid = new Map<string, number[]>();
  const square = (n: number) => Math.floor(n / GRID);
  rings.forEach((ring, block) => {
    const [x, y] = cellCentre(ring);
    const key = `${square(x)},${square(y)}`;
    const here = grid.get(key);
    if (here) here.push(block);
    else grid.set(key, [block]);
  });

  return (point) => {
    const [gx, gy] = [square(point[0]), square(point[1])];
    for (let dx = -1; dx <= 1; dx++) {
      for (let dy = -1; dy <= 1; dy++) {
        for (const block of grid.get(`${gx + dx},${gy + dy}`) ?? []) {
          if (holds(rings[block], point)) return block;
        }
      }
    }
    return null;
  };
}

/** The outline of a building, of its first shape when it has several; none for anything without an area. */
function outline(geometry: GeoJSON.Geometry): Ring | undefined {
  if (geometry.type === 'Polygon') return geometry.coordinates[0] as Point[] | undefined;
  if (geometry.type === 'MultiPolygon') return geometry.coordinates[0]?.[0] as Point[] | undefined;
  return undefined;
}

export function createBuildingBlocks(features: ReadonlyArray<ReachFeature>): BuildingBlocks {
  const findBlock = blockFinder(features);
  const blockById = new Map<BuildingId, number | null>();
  const idsByBlock = new Map<number, BuildingId[]>();
  let waiting: Array<{ id: BuildingId; block: number; centre: Point }> = [];

  function blockOf(piece: BuildingPiece): number | null {
    const { id } = piece;
    if (id === undefined) return null;
    // Before the geometry is touched: Mapbox works a shape out only when it is
    // read, and most pieces are of buildings already placed.
    const known = blockById.get(id);
    if (known !== undefined) return known;

    const ring = outline(piece.geometry);
    if (!ring || ring.length === 0) return null;
    const centre = cellCentre(ring);
    const block = findBlock(centre);
    blockById.set(id, block);
    if (block !== null) {
      waiting.push({ id, block, centre });
      const ids = idsByBlock.get(block);
      if (ids) ids.push(id);
      else idsByBlock.set(block, [id]);
    }
    return block;
  }

  return {
    blockOf,
    learn(pieces) {
      for (const piece of pieces) blockOf(piece);
    },
    inBlocks(blocks) {
      return Array.from(blocks).flatMap((block) => idsByBlock.get(block) ?? []);
    },
    takeWaiting([lng, lat], size) {
      // A degree of longitude is shorter than one of latitude away from the equator.
      const squash = Math.cos((lat * Math.PI) / 180);
      const distance = ([x, y]: Point) => Math.hypot((x - lng) * squash, y - lat);
      const nearestFirst = waiting
        .map((building) => ({ building, away: distance(building.centre) }))
        .sort((a, b) => a.away - b.away)
        .map(({ building }) => building);
      waiting = nearestFirst.slice(size);
      return nearestFirst.slice(0, size).map(({ id, block }) => ({ id, block }));
    },
  };
}
