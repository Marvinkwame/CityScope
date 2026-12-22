/** The shape every block repeats: a column one metre tall, with its shading worked in. */

import type { ModelCity } from './blocks';

/** A side's brightness, from the one facing away from the light to the one facing it. */
const DARKEST_SIDE = 0.16;
const BRIGHTEST_SIDE = 0.5;
/** Which way the light comes from, in radians around the column. */
const LIGHT_FROM = 2.2;
/** How bright a side's foot is beside its head: neighbouring columns shade it. */
const FOOT = 0.4;

/**
 * Triangles with a brightness at each corner, three equal numbers as a colour.
 * The top is at full brightness, so a column's top is exactly the colour the
 * key shows. There is no underside: the view never goes below the ground.
 */
export function columnShape(
  outline: ModelCity['outline'],
  width: number,
): { positions: Float32Array; shades: Float32Array } {
  const positions: number[] = [];
  const shades: number[] = [];
  const corner = (x: number, y: number, z: number, shade: number) => {
    positions.push(x * width, y, z * width);
    shades.push(shade, shade, shade);
  };

  outline.forEach(([x, z], i) => {
    const [nextX, nextZ] = outline[(i + 1) % outline.length];
    const facing = Math.atan2(z + nextZ, x + nextX);
    const lit = (1 + Math.cos(facing - LIGHT_FROM)) / 2;
    const head = DARKEST_SIDE + (BRIGHTEST_SIDE - DARKEST_SIDE) * lit;
    const foot = head * FOOT;

    corner(0, 1, 0, 1);
    corner(nextX, 1, nextZ, 1);
    corner(x, 1, z, 1);

    corner(x, 0, z, foot);
    corner(x, 1, z, head);
    corner(nextX, 1, nextZ, head);

    corner(x, 0, z, foot);
    corner(nextX, 1, nextZ, head);
    corner(nextX, 0, nextZ, foot);
  });
  return { positions: Float32Array.from(positions), shades: Float32Array.from(shades) };
}
