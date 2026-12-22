import { describe, expect, it } from 'vitest';
import { createBuildingBlocks } from './buildings';
import type { BuildingPiece } from './buildings';
import { NEED_IDS } from './model';
import type { ReachFeature, ReachProperties } from './model';

const LAT = 52.5;
/** Two neighbouring hexagons, block 0 around A and block 1 around B, sharing the edge halfway between. */
const A = 13.4;
const B = 13.405;
const EDGE = 13.4025;

function hexagon(lng: number): ReachFeature {
  const ring: [number, number][] = [
    [lng, LAT + 0.0018],
    [lng + 0.0025, LAT + 0.0009],
    [lng + 0.0025, LAT - 0.0009],
    [lng, LAT - 0.0018],
    [lng - 0.0025, LAT - 0.0009],
    [lng - 0.0025, LAT + 0.0009],
    [lng, LAT + 0.0018],
  ];
  const needs = Object.fromEntries(NEED_IDS.map((id) => [id, 400]));
  return {
    type: 'Feature',
    geometry: { type: 'Polygon', coordinates: [ring] },
    properties: { h: `block at ${lng}`, r: 100, ...needs } as ReachProperties,
  };
}

/** A square building's outline around a point, 0.0002 degrees wide. */
function square(lng: number, lat = LAT): number[][] {
  const d = 0.0001;
  return [
    [lng - d, lat - d],
    [lng + d, lat - d],
    [lng + d, lat + d],
    [lng - d, lat + d],
    [lng - d, lat - d],
  ];
}

const building = (id: number, lng: number, lat = LAT): BuildingPiece => ({
  id,
  geometry: { type: 'Polygon', coordinates: [square(lng, lat)] },
});

const MIDDLE: [number, number] = [A, LAT];
const start = () => createBuildingBlocks([hexagon(A), hexagon(B)]);

describe('createBuildingBlocks', () => {
  it('places a building in the hexagon holding its centre', () => {
    const blocks = start();
    expect(blocks.blockOf(building(1, A + 0.001))).toBe(0);
    expect(blocks.blockOf(building(2, B - 0.001))).toBe(1);
  });

  it('places one that crosses the line by its centre', () => {
    const blocks = start();
    expect(blocks.blockOf(building(1, EDGE - 0.00005))).toBe(0);
    expect(blocks.blockOf(building(2, EDGE + 0.00005))).toBe(1);
  });

  it('gives null to a building in no block, and never queues it', () => {
    const blocks = start();
    const away = building(1, 13.5, 52.6);
    expect(blocks.blockOf(away)).toBeNull();
    blocks.learn([away]);
    expect(blocks.takeWaiting(MIDDLE, 10)).toEqual([]);
  });

  it('keeps the first answer when another piece of the building turns up', () => {
    const blocks = start();
    blocks.learn([building(1, A)]);
    blocks.learn([building(1, B)]);
    expect(blocks.blockOf(building(1, B))).toBe(0);
    expect(blocks.takeWaiting(MIDDLE, 10)).toEqual([{ id: 1, block: 0 }]);
  });

  it('uses the first shape of a building with several', () => {
    const blocks = start();
    const twoParts: BuildingPiece = {
      id: 1,
      geometry: { type: 'MultiPolygon', coordinates: [[square(A)], [square(B)]] },
    };
    expect(blocks.blockOf(twoParts)).toBe(0);
  });

  it('skips a building with no id, or a shape that is not an area', () => {
    const blocks = start();
    const noId: BuildingPiece = { geometry: { type: 'Polygon', coordinates: [square(A)] } };
    const line: BuildingPiece = { id: 2, geometry: { type: 'LineString', coordinates: square(A) } };
    const empty: BuildingPiece = { id: 3, geometry: { type: 'Polygon', coordinates: [] } };
    blocks.learn([noId, line, empty]);
    expect(blocks.takeWaiting(MIDDLE, 10)).toEqual([]);
    expect([noId, line, empty].map((piece) => blocks.blockOf(piece))).toEqual([null, null, null]);
  });

  it('hands out waiting buildings nearest the middle first, once each', () => {
    const blocks = start();
    // North by 0.0009 is farther on the ground than east by 0.0012: a degree east is shorter here.
    blocks.learn([building(3, B), building(2, A, LAT + 0.0009), building(1, A + 0.0012)]);
    const take = () => blocks.takeWaiting(MIDDLE, 2).map(({ id }) => id);
    expect(take()).toEqual([1, 2]);
    expect(take()).toEqual([3]);
    expect(take()).toEqual([]);
  });

  it('hands out the block, so a colour chosen later still applies', () => {
    const blocks = start();
    blocks.learn([building(7, A)]);
    expect(blocks.takeWaiting(MIDDLE, 1)).toEqual([{ id: 7, block: 0 }]);
  });

  it('lists the buildings of chosen blocks, waiting or not', () => {
    const blocks = start();
    blocks.learn([building(1, A), building(2, B), building(3, B)]);
    blocks.takeWaiting(MIDDLE, 1);
    expect(blocks.inBlocks([1])).toEqual([2, 3]);
    expect(blocks.inBlocks([0, 1])).toEqual([1, 2, 3]);
    expect(blocks.inBlocks([])).toEqual([]);
  });

  it('starts empty for a new payload', () => {
    start().learn([building(1, A)]);
    const next = start();
    expect(next.inBlocks([0, 1])).toEqual([]);
    expect(next.takeWaiting(MIDDLE, 10)).toEqual([]);
  });
});
