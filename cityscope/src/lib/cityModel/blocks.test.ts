import { describe, expect, it } from 'vitest';
import { reachPayload } from '../../test/reachFixture';
import type { ReachPayload } from '../reach/model';
import { noAnswer, toModelCity } from './blocks';

/** The fixture's two blocks: 0.01° of longitude apart, with 300 and 100 residents. */
const twoBlocks = () => reachPayload();

const LNG = 13.4;
const LAT = 52.5;
const HEXAGON: [number, number][] = [
  [LNG + 0.002, LAT],
  [LNG + 0.001, LAT + 0.0015],
  [LNG - 0.001, LAT + 0.0015],
  [LNG - 0.002, LAT],
  [LNG - 0.001, LAT - 0.0015],
  [LNG + 0.001, LAT - 0.0015],
];

function oneBlock(ring: [number, number][], residents = 300): ReachPayload {
  const payload = twoBlocks();
  const [first] = payload.features;
  return {
    ...payload,
    features: [
      {
        ...first,
        geometry: { type: 'Polygon', coordinates: [[...ring, ring[0]]] },
        properties: { ...first.properties, r: residents },
      },
    ],
  };
}

const signedArea = (ring: ReadonlyArray<readonly [number, number]>) =>
  ring.reduce((sum, [x, z], i) => {
    const [nextX, nextZ] = ring[(i + 1) % ring.length];
    return sum + (x * nextZ - nextX * z) / 2;
  }, 0);

describe('toModelCity', () => {
  it("places each block in metres from the city's middle", () => {
    const city = toModelCity(twoBlocks());

    expect(city).toMatchObject({ id: 'berlin', count: 2 });
    expect(city.x[1] - city.x[0]).toBeCloseTo(677.7, 0);
    expect(city.x[0]).toBeCloseTo(-city.x[1], 3);
    expect(city.radius).toBeCloseTo(677.7 / 2, 0);
  });

  it('puts north further away, as it is at the top of the map', () => {
    const payload = twoBlocks();
    payload.features[1].geometry.coordinates[0] = payload.features[1].geometry.coordinates[0].map(([lng, lat]) => [lng, lat + 0.01]);
    const city = toModelCity(payload);

    expect(city.z[1] - city.z[0]).toBeCloseTo(-1105.7, 0);
  });

  it('makes each column half a metre tall per resident', () => {
    expect([...toModelCity(twoBlocks()).height]).toEqual([150, 50]);
  });

  it('keeps a nearly empty block tall enough to see', () => {
    expect([...toModelCity(oneBlock(HEXAGON, 10)).height]).toEqual([30]);
  });

  it("takes the block's corners once each, though the map data repeats the first", () => {
    expect(toModelCity(oneBlock(HEXAGON)).outline).toHaveLength(6);
  });

  it('winds the corners the same way whichever way the map data does', () => {
    const forwards = signedArea(toModelCity(oneBlock(HEXAGON)).outline);
    const backwards = signedArea(toModelCity(oneBlock([...HEXAGON].reverse())).outline);

    expect(Math.sign(backwards)).toBe(Math.sign(forwards));
  });
});

describe('noAnswer', () => {
  it('puts every block in the class after the three that answer', () => {
    expect(noAnswer(3)).toEqual(new Uint8Array([3, 3, 3]));
  });
});
