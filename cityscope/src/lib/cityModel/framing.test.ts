import { describe, expect, it } from 'vitest';
import { BASE } from './blocks';
import type { ModelCity } from './blocks';
import { NEAREST_METRES_PER_PIXEL, frameDistance, freeArea, scaleBar, viewFor } from './framing';
import type { Lens, Rect } from './framing';

/** A square block this far from its centre to each corner, along the axes. */
const squareBlock = (reach: number): ModelCity['outline'] => [[reach, 0], [0, reach], [-reach, 0], [0, -reach]];

function city(blocks: [x: number, z: number, height: number][], reach = 200): ModelCity {
  return {
    id: 'test',
    count: blocks.length,
    x: Float32Array.from(blocks, (b) => b[0]),
    z: Float32Array.from(blocks, (b) => b[1]),
    height: Float32Array.from(blocks, (b) => b[2]),
    outline: squareBlock(reach),
    radius: Math.max(...blocks.map(([x, z]) => Math.hypot(x, z))),
  };
}

const right = (r: Rect) => r.x + r.width;
const bottom = (r: Rect) => r.y + r.height;

describe('freeArea', () => {
  it('is the space below the words on an ordinary screen', () => {
    expect(freeArea({ x: 0, y: 0, width: 640, height: 668 }, { width: 240, height: 180 })).toEqual({
      x: 0,
      y: 180,
      width: 640,
      height: 488,
    });
  });

  it('is the space beside them on a phone held sideways', () => {
    expect(freeArea({ x: 406, y: 48, width: 406, height: 243 }, { width: 240, height: 150 })).toEqual({
      x: 646,
      y: 48,
      width: 166,
      height: 243,
    });
  });

  it('is the whole half when the words leave no room worth using, so a city is always framed', () => {
    const half = { x: 320, y: 0, width: 320, height: 130 };
    expect(freeArea(half, { width: 320, height: 122 })).toEqual(half);
    expect(freeArea(half, { width: 320, height: 160 })).toEqual(half);
  });
});

describe('viewFor', () => {
  const half = { x: 640, y: 48, width: 640, height: 668 };
  const free = { x: 640, y: 228, width: 640, height: 488 };

  it('looks at the middle of the free area and still covers the whole half', () => {
    const { viewport } = viewFor(half, free);

    expect(viewport.x + viewport.width / 2).toBe(free.x + free.width / 2);
    expect(viewport.y + viewport.height / 2).toBe(free.y + free.height / 2);
    expect(viewport.x).toBeLessThanOrEqual(half.x);
    expect(viewport.y).toBeLessThanOrEqual(half.y);
    expect(right(viewport)).toBeGreaterThanOrEqual(right(half));
    expect(bottom(viewport)).toBeGreaterThanOrEqual(bottom(half));
  });

  it('gives the model the free area, less a small margin', () => {
    const { viewport, room } = viewFor(half, free);

    expect(room.x * viewport.width).toBeCloseTo(free.width * 0.96, 6);
    expect(room.y * viewport.height).toBeCloseTo(free.height * 0.96, 6);
  });
});

describe('frameDistance', () => {
  const lens: Lens = { aspect: 1.2, tan: Math.tan((16 * Math.PI) / 180), tilt: 0.82, room: { x: 0.9, y: 0.7 } };
  const wide = city([
    [-20_000, 0, 200],
    [20_000, 3000, 900],
    [0, -9000, 30],
  ]);
  const deep = city([
    [0, -24_000, 4400],
    [500, 24_000, 100],
  ]);

  // Few and small, like Sydney, so one block is a good part of the city.
  const small = city(
    [
      [-900, 700, 60],
      [900, -700, 900],
    ],
    400,
  );

  /** How far across its room the furthest corner of any column or of the slab under it lands: 1 is the edge. */
  function spread(cities: ModelCity[], distance: number): number {
    const sin = Math.sin(lens.tilt);
    const cos = Math.cos(lens.tilt);
    let most = 0;
    for (const c of cities) {
      for (let i = 0; i < c.count; i++) {
        for (const [cornerX, cornerZ] of c.outline) {
          for (const y of [BASE.top - BASE.depth, c.height[i]]) {
            const x = c.x[i] + cornerX * BASE.width;
            const z = c.z[i] + cornerZ * BASE.width;
            const ahead = distance - (y * sin + z * cos);
            const across = Math.abs(x) / (ahead * lens.tan * lens.aspect * lens.room.x);
            const up = Math.abs(y * cos - z * sin) / (ahead * lens.tan * lens.room.y);
            most = Math.max(most, across, up);
          }
        }
      }
    }
    return most;
  }

  it.each([
    ['a wide city', [wide]],
    ['a deep, tall city', [deep]],
    ['both at once', [wide, deep]],
    ['a small city of large blocks', [small]],
  ])('fits all of %s, slab and all, and no further away than it has to be', (_name, cities) => {
    const most = spread(cities, frameDistance(cities, lens));

    expect(most).toBeLessThanOrEqual(1.000001);
    expect(most).toBeGreaterThan(0.999);
  });
});

describe('scaleBar', () => {
  it('is the longest round distance that fits', () => {
    expect(scaleBar(100)).toEqual({ metres: 10_000, pixels: 100, label: '10 km' });
    expect(scaleBar(60)).toEqual({ metres: 5000, pixels: 83, label: '5 km' });
    expect(scaleBar(400)).toEqual({ metres: 20_000, pixels: 50, label: '20 km' });
  });

  it('is 1 km at the nearest view', () => {
    expect(scaleBar(NEAREST_METRES_PER_PIXEL)).toEqual({ metres: 1000, pixels: 140, label: '1 km' });
  });
});
