import { describe, expect, it } from 'vitest';
import { columnShape } from './columnShape';

const RADIUS = 200;
const HEXAGON = Array.from({ length: 6 }, (_, i): readonly [number, number] => {
  const angle = (i * Math.PI) / 3;
  return [RADIUS * Math.cos(angle), RADIUS * Math.sin(angle)];
});

type Point = [number, number, number];
interface Triangle {
  corners: Point[];
  shades: number[];
  normal: Point;
}

function triangles(): Triangle[] {
  const { positions, shades } = columnShape(HEXAGON, 1);
  return Array.from({ length: positions.length / 9 }, (_, t) => {
    const corners = [0, 1, 2].map((c): Point => {
      const at = (t * 3 + c) * 3;
      return [positions[at], positions[at + 1], positions[at + 2]];
    });
    const [a, b, c] = corners;
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    return {
      corners,
      shades: [0, 1, 2].map((corner) => shades[(t * 3 + corner) * 3]),
      normal: [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]],
    };
  });
}

const isTop = (t: Triangle) => t.corners.every(([, y]) => y === 1);

describe('columnShape', () => {
  it('has a top and six sides, and no underside', () => {
    expect(triangles()).toHaveLength(18);
    expect(triangles().filter(isTop)).toHaveLength(6);
  });

  it("leaves the top at full brightness, so it is exactly the key's colour", () => {
    for (const top of triangles().filter(isTop)) expect(top.shades).toEqual([1, 1, 1]);
  });

  it('darkens the sides, most of all at the foot', () => {
    for (const side of triangles().filter((t) => !isTop(t))) {
      const heads = side.shades.filter((_, i) => side.corners[i][1] === 1);
      const feet = side.shades.filter((_, i) => side.corners[i][1] === 0);
      expect(Math.max(...heads)).toBeLessThanOrEqual(0.501);
      expect(Math.max(...feet)).toBeLessThan(Math.min(...heads));
    }
  });

  it('faces outwards, or the columns would look inside out', () => {
    for (const { corners, normal } of triangles()) {
      if (corners.every(([, y]) => y === 1)) {
        expect(normal[1]).toBeGreaterThan(0);
        continue;
      }
      const middle = [0, 1, 2].map((axis) => (corners[0][axis] + corners[1][axis] + corners[2][axis]) / 3);
      expect(normal[0] * middle[0] + normal[2] * middle[2]).toBeGreaterThan(0);
    }
  });

  it('draws the block at the width asked for', () => {
    const { positions } = columnShape(HEXAGON, 0.5);
    const furthest = Math.max(...Array.from({ length: positions.length / 3 }, (_, i) => Math.hypot(positions[i * 3], positions[i * 3 + 2])));
    expect(furthest).toBeCloseTo(RADIUS / 2, 3);
  });
});
