import { describe, expect, it } from 'vitest';
import { FADE_MS, RISE_MS, fadeShare, riseShare } from './motion';

describe('riseShare', () => {
  it('starts flat and ends at full height, in the middle and at the edge', () => {
    for (const where of [0, 0.5, 1]) {
      expect(riseShare(0, where)).toBe(0);
      expect(riseShare(RISE_MS, where)).toBe(1);
      expect(riseShare(RISE_MS * 3, where)).toBe(1);
    }
  });

  it('rises from the middle outwards', () => {
    expect(riseShare(300, 0)).toBeGreaterThan(riseShare(300, 0.5));
    expect(riseShare(600, 0.5)).toBeGreaterThan(riseShare(600, 1));
  });

  it('never sinks on the way up', () => {
    let last = 0;
    for (let ms = 0; ms <= RISE_MS; ms += 50) {
      expect(riseShare(ms, 0.7)).toBeGreaterThanOrEqual(last);
      last = riseShare(ms, 0.7);
    }
  });
});

describe('fadeShare', () => {
  it('goes from none of the new colour to all of it', () => {
    expect(fadeShare(0)).toBe(0);
    expect(fadeShare(FADE_MS / 2)).toBeCloseTo(0.5, 5);
    expect(fadeShare(FADE_MS)).toBe(1);
    expect(fadeShare(FADE_MS * 2)).toBe(1);
  });
});
