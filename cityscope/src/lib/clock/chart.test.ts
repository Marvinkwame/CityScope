import { describe, expect, it } from 'vitest';
import { openRuns, slotAt, stepArea } from './chart';

const shares = Float64Array.of(0, 0.5, 0.5, 1, 1, 0.25);

describe('stepArea', () => {
  it('starts and ends on the baseline, with a step only where the share changes', () => {
    expect(stepArea(shares, 0, 6)).toBe('M0 100H1V50H3V0H5V75H6V100Z');
  });

  it('draws a part of the week from its own left edge', () => {
    expect(stepArea(shares, 2, 4)).toBe('M0 100H0V50H1V0H2V100Z');
  });

  it('is flat when nobody can shop', () => {
    expect(stepArea(new Float64Array(6), 0, 6)).toBe('M0 100H6V100Z');
  });
});

describe('slotAt', () => {
  it('is the half hour under the pointer', () => {
    expect(slotAt(0, 672, 0, 336)).toBe(0);
    expect(slotAt(633, 672, 0, 336)).toBe(316);
    expect(slotAt(150, 300, 288, 336)).toBe(312);
  });

  it('stays in the range shown past either end', () => {
    expect(slotAt(-40, 300, 288, 336)).toBe(288);
    expect(slotAt(300, 300, 288, 336)).toBe(335);
    expect(slotAt(900, 300, 288, 336)).toBe(335);
  });

  it('is the first half hour of a chart with no width yet', () => {
    expect(slotAt(10, 0, 48, 96)).toBe(48);
  });
});

describe('openRuns', () => {
  it('joins neighbouring half hours, from the left edge of the range', () => {
    const open = Uint8Array.of(1, 1, 0, 1, 1, 1, 0, 1);
    expect(openRuns(open, 0, 8)).toEqual([[0, 2], [3, 3], [7, 1]]);
    expect(openRuns(open, 1, 5)).toEqual([[0, 1], [2, 2]]);
  });
});
