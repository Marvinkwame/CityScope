import { describe, expect, it } from 'vitest';
import { contrast, drawnOver, parseColour } from './test/contrast';
import type { Rgb } from './test/contrast';
import { REACH_CLASS, REACH_FILL_OPACITY, REACH_SELECTION, REACH_WALK, SURFACE } from './theme';

/** The colour at the flat fill's layer opacity over the land tint (straight alpha, 8-bit sRGB). */
const flat = (c: string): Rgb => drawnOver(c, parseColour(SURFACE.land), REACH_FILL_OPACITY);
const solid = parseColour;

describe('reach class contrast', () => {
  it('keeps neighbouring classes at least 2:1 apart in the flat fill', () => {
    expect(contrast(flat(REACH_CLASS.allMet), flat(REACH_CLASS.oneMissing))).toBeGreaterThanOrEqual(2);
    expect(contrast(flat(REACH_CLASS.oneMissing), flat(REACH_CLASS.twoPlusMissing))).toBeGreaterThanOrEqual(2);
  });

  it('keeps neighbouring classes at least 2:1 apart as solid 3D columns', () => {
    expect(contrast(solid(REACH_CLASS.allMet), solid(REACH_CLASS.oneMissing))).toBeGreaterThanOrEqual(2);
    expect(contrast(solid(REACH_CLASS.oneMissing), solid(REACH_CLASS.twoPlusMissing))).toBeGreaterThanOrEqual(2);
  });

  // Buildings nobody is counted in stand among painted ones, and mustn't read as an answer.
  it('keeps the no-residents grey at least 1.4:1 from the two darker classes', () => {
    expect(contrast(solid(SURFACE.uncounted), solid(REACH_CLASS.oneMissing))).toBeGreaterThanOrEqual(1.4);
    expect(contrast(solid(SURFACE.uncounted), solid(REACH_CLASS.twoPlusMissing))).toBeGreaterThanOrEqual(1.4);
  });

  it('keeps the selection casing at least 3:1 from the strongest class', () => {
    expect(contrast(solid(REACH_SELECTION.casing), flat(REACH_CLASS.allMet))).toBeGreaterThanOrEqual(3);
  });

  // A walk is the answer colour, the same hue as the brightest class, so on its
  // own it vanishes over a block where every need is met.
  it('keeps the walk casing at least 3:1 from the strongest class', () => {
    expect(contrast(solid(REACH_WALK.casing), flat(REACH_CLASS.allMet))).toBeGreaterThanOrEqual(3);
  });

  it('keeps the walk line at least 3:1 from its casing', () => {
    expect(contrast(solid(REACH_WALK.line), solid(REACH_WALK.casing))).toBeGreaterThanOrEqual(3);
  });

  // Most blocks at 5 minutes are in the darkest class, so it must still read as
  // filled rather than as bare land.
  it('keeps the darkest class at least 1.5:1 from the land in the flat fill', () => {
    expect(contrast(flat(REACH_CLASS.twoPlusMissing), solid(SURFACE.land))).toBeGreaterThanOrEqual(1.5);
  });
});
