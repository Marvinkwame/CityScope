import { expect, it } from 'vitest';
import { matches, paintAt } from '../test/mapboxEngine';
import { BUILDING_RISE, STANDING_BUILDINGS, buildingRise, buildingsHint } from './buildings3d';

it('draws only buildings that stand above ground', () => {
  expect(matches(STANDING_BUILDINGS, { extrude: 'true', underground: 'false' })).toBe(true);
  expect(matches(STANDING_BUILDINGS, { extrude: 'true' })).toBe(true);
  expect(matches(STANDING_BUILDINGS, { extrude: 'false', underground: 'false' })).toBe(false);
  expect(matches(STANDING_BUILDINGS, { extrude: 'true', underground: 'true' })).toBe(false);
});

it('stands buildings at half height at zoom 15, where the + button stops, and at full height from 15.4', () => {
  const at = (zoom: number) => paintAt('fill-extrusion', 'fill-extrusion-vertical-scale', BUILDING_RISE, { zoom });
  expect([at(15), at(15.4), at(18)]).toEqual([0.5, 1, 1]);
});

it('knows how tall the map draws a building at any zoom', () => {
  for (const zoom of [15, 15.1, 15.3, 15.4, 18]) {
    const drawn = paintAt('fill-extrusion', 'fill-extrusion-vertical-scale', BUILDING_RISE, { zoom });
    expect(buildingRise(zoom)).toBeCloseTo(drawn as number, 10);
  }
});

it('asks for a closer look only when 3D buildings are wanted and out of range', () => {
  const wanted = { is3D: true, buildingsOn: true, blocksOn: false, zoomedIn: false };
  expect(buildingsHint(wanted)).toBe('Zoom in to see buildings in 3D');
  for (const change of [{ is3D: false }, { buildingsOn: false }, { blocksOn: true }, { zoomedIn: true }]) {
    expect(buildingsHint({ ...wanted, ...change })).toBeNull();
  }
});
