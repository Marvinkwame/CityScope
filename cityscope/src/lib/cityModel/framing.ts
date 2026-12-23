/** Where the shared camera stands, so both cities fit beside their words at one scale. */

import { BASE } from './blocks';
import type { ModelCity } from './blocks';

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface Lens {
  /** Width over height. */
  aspect: number;
  /** The tangent of half the vertical angle of view. */
  tan: number;
  /** The camera's angle above the ground, in radians. */
  tilt: number;
  /** The share of the view, across and up, that the models may fill. */
  room: { x: number; y: number };
}

/** The share of the free area the models fill, so none touches an edge. */
const FILL = 0.96;

/** A strip narrower than this would show a city as a dot, in pixels. */
const LEAST_ROOM = 40;

/**
 * What the words leave for the model: the space below them or beside them,
 * whichever is larger. If neither is any use it is the whole half, because a
 * city behind its words is better than one that can't be seen.
 */
export function freeArea(half: Rect, words: { width: number; height: number }): Rect {
  const below = { ...half, y: half.y + words.height, height: Math.max(0, half.height - words.height) };
  const beside = { ...half, x: half.x + words.width, width: Math.max(0, half.width - words.width) };
  const larger = below.width * below.height >= beside.width * beside.height ? below : beside;
  return Math.min(larger.width, larger.height) < LEAST_ROOM ? half : larger;
}

/**
 * The view to draw a half with. It is centred on the free area, so the model
 * is, and reaches past the free area to the half's edges, so a model that is
 * zoomed or turned is never cut off at the words.
 */
export function viewFor(half: Rect, free: Rect): { viewport: Rect; room: { x: number; y: number } } {
  const middleX = free.x + free.width / 2;
  const middleY = free.y + free.height / 2;
  const width = 2 * Math.max(middleX - half.x, half.x + half.width - middleX);
  const height = 2 * Math.max(middleY - half.y, half.y + half.height - middleY);
  return {
    viewport: { x: middleX - width / 2, y: middleY - height / 2, width, height },
    room: { x: (free.width * FILL) / width, y: (free.height * FILL) / height },
  };
}

/** The nearest the camera can stand, looking at the cities' middles, with every city in its room, slab and all. */
export function frameDistance(cities: readonly ModelCity[], { aspect, tan, tilt, room }: Lens): number {
  const sin = Math.sin(tilt);
  const cos = Math.cos(tilt);
  const across = tan * aspect * room.x;
  const upwards = tan * room.y;
  let distance = 0;
  for (const { count, x, z, height, outline } of cities) {
    for (const [cornerX, cornerZ] of outline) {
      for (let i = 0; i < count; i++) {
        const east = Math.abs(x[i] + cornerX * BASE.width);
        const south = z[i] + cornerZ * BASE.width;
        for (const y of [BASE.top - BASE.depth, height[i]]) {
          const towards = y * sin + south * cos;
          const up = Math.abs(y * cos - south * sin);
          distance = Math.max(distance, towards + east / across, towards + up / upwards);
        }
      }
    }
  }
  return distance;
}

const WIDEST_BAR = 140;
const BAR_KILOMETRES = [1, 2, 5, 10, 20];

/** The nearest view, where one kilometre fills the widest scale bar. */
export const NEAREST_METRES_PER_PIXEL = 1000 / WIDEST_BAR;

/** The longest round distance whose bar fits. */
export function scaleBar(metresPerPixel: number): { metres: number; pixels: number; label: string } {
  let kilometres = BAR_KILOMETRES[0];
  // Whole pixels, because 1 km at the nearest view works out a hair over the limit.
  for (const km of BAR_KILOMETRES) if (Math.round((km * 1000) / metresPerPixel) <= WIDEST_BAR) kilometres = km;
  const metres = kilometres * 1000;
  return { metres, pixels: Math.round(metres / metresPerPixel), label: `${kilometres} km` };
}
