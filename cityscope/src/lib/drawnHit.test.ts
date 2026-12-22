import { describe, expect, it } from 'vitest';
import { drawnHit } from './drawnHit';

type Point = [number, number];

/** A square on the ground from `x` to `x + 10`, standing from `base` to `top`. */
const square = (x: number, top: number, base = 0) => ({
  base,
  top,
  geometry: {
    type: 'Polygon' as const,
    coordinates: [[[x, 0], [x + 10, 0], [x + 10, 10], [x, 10], [x, 0]] as Point[]],
  },
});

/**
 * The camera is to the west looking east and down at 45°, and the click lands on
 * the ground at `ground`: one metre up, the line of sight is one metre nearer.
 */
const looking = (ground: number) => (altitude: number): Point => [ground - altitude, 5];

describe('drawnHit', () => {
  it('takes the thing standing on the clicked ground once everything is flat', () => {
    expect(drawnHit([square(0, 0), square(10, 0)], looking(15))).toBe(1);
  });

  it('takes a nearer one only while it is tall enough to cover the click', () => {
    expect(drawnHit([square(0, 4), square(10, 0)], looking(15))).toBe(1);
    expect(drawnHit([square(0, 6), square(10, 0)], looking(15))).toBe(0);
  });

  it('takes the nearest of several the line of sight goes through, in any order', () => {
    const near = square(0, 20);
    const far = square(10, 20);
    expect(drawnHit([near, far], looking(15))).toBe(0);
    expect(drawnHit([far, near], looking(15))).toBe(1);
  });

  it('finds nothing when the line of sight passes over all of them', () => {
    expect(drawnHit([square(0, 4)], looking(15))).toBeNull();
    expect(drawnHit([], looking(15))).toBeNull();
  });

  it('finds nothing under a part that starts above the line of sight', () => {
    expect(drawnHit([square(0, 40, 20)], looking(15))).toBeNull();
    expect(drawnHit([square(0, 40, 10)], looking(15))).toBe(0);
  });

  it('works looking straight down', () => {
    expect(drawnHit([square(0, 30), square(10, 5)], () => [15, 5])).toBe(1);
  });

  it('looks into a courtyard, and at every shape of a building in several', () => {
    const ring = (from: number, to: number): Point[] => [[from, from], [to, from], [to, to], [from, to], [from, from]];
    const courtyard = { base: 0, top: 1, geometry: { type: 'Polygon' as const, coordinates: [ring(0, 10), ring(3, 7)] } };
    expect(drawnHit([courtyard], () => [5, 5])).toBeNull();
    expect(drawnHit([courtyard], () => [1, 5])).toBe(0);

    const two = { base: 0, top: 1, geometry: { type: 'MultiPolygon' as const, coordinates: [[ring(0, 2)], [ring(4, 6)]] } };
    expect(drawnHit([two], () => [5, 5])).toBe(0);
    expect(drawnHit([two], () => [3, 3])).toBeNull();
  });

  it('skips a shape with no area', () => {
    expect(drawnHit([{ base: 0, top: 9, geometry: { type: 'Point', coordinates: [15, 5] } }], looking(15))).toBeNull();
  });
});
