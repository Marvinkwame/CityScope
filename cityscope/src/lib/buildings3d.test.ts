import { expect, it } from 'vitest';
import { matches, paintAt } from '../test/mapboxEngine';
import { BUILDING_RISE, STANDING_BUILDINGS, buildingsHint } from './buildings3d';

it('draws only buildings that stand above ground', () => {
  expect(matches(STANDING_BUILDINGS, { extrude: 'true', underground: 'false' })).toBe(true);
  expect(matches(STANDING_BUILDINGS, { extrude: 'true' })).toBe(true);
  expect(matches(STANDING_BUILDINGS, { extrude: 'false', underground: 'false' })).toBe(false);
  expect(matches(STANDING_BUILDINGS, { extrude: 'true', underground: 'true' })).toBe(false);
});

it('raises buildings from flat at zoom 15 to full height at 15.4', () => {
  const at = (zoom: number) => paintAt('fill-extrusion', 'fill-extrusion-vertical-scale', BUILDING_RISE, { zoom });
  expect([at(15), at(15.4), at(18)]).toEqual([0, 1, 1]);
});

it('asks for a closer look only when 3D buildings are wanted and out of range', () => {
  const wanted = { is3D: true, buildingsOn: true, reachOn: false, zoomedIn: false };
  expect(buildingsHint(wanted)).toBe('Zoom in to see buildings in 3D');
  for (const change of [{ is3D: false }, { buildingsOn: false }, { reachOn: true }, { zoomedIn: true }]) {
    expect(buildingsHint({ ...wanted, ...change })).toBeNull();
  }
});
