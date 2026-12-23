import { describe, expect, it } from 'vitest';
import { REACH_MINUTES } from '../reach/model';
import { toColumns } from '../reach/summary';
import { hoursFile } from '../../test/hoursFixture';
import { FIXTURE_K, reachPayload } from '../../test/reachFixture';
import { SLOTS } from './model';
import { belongsTo, clockClasses, weekShares } from './week';

const hours = hoursFile();
const columns = toColumns(reachPayload().features);

const TUE_7 = 48 + 14;
const TUE_14 = 48 + 28;
const SUN_14 = 316;
const SUN_23 = 334;

/** The two shares at one half hour. */
function at(minutes: number, slot: number): [number, number] {
  const { low, high } = weekShares(hours, columns, minutes, FIXTURE_K);
  return [low[slot], high[slot]];
}

describe('weekShares', () => {
  it('counts residents with a shop known to be open within reach, and those who may have one', () => {
    expect(at(15, SUN_14)).toEqual([0.75, 0.75]);
    expect(at(10, SUN_14)).toEqual([0, 0.75]);
    expect(at(5, SUN_14)).toEqual([0, 0]);
    expect(at(15, SUN_23)).toEqual([0, 0.75]);
    expect(at(20, TUE_14)).toEqual([1, 1]);
  });

  it('counts a shop from the half hour it is open at', () => {
    expect(at(5, TUE_7)).toEqual([0, 0]);
    expect(at(5, TUE_7 + 1)).toEqual([0.75, 0.75]);
  });

  it('does not count a quarter-past opening until the next half hour', () => {
    const quarterPast = hoursFile({ weeks: [[1875, 2760], hours.weeks[1]] });
    const { low } = weekShares(quarterPast, columns, 5, FIXTURE_K);
    expect([low[TUE_7], low[TUE_7 + 1]]).toEqual([0, 0.75]);
  });

  it('is nothing for a city with no residents', () => {
    const empty = toColumns(reachPayload({ people: [0, 0] }).features);
    expect(Math.max(...weekShares(hours, empty, 15, FIXTURE_K).high)).toBe(0);
  });
});

describe('clockClasses', () => {
  it('tells an open one within reach from none known to be open, and from none at any hour', () => {
    expect([...clockClasses(hours, columns, 10, FIXTURE_K, SUN_14)]).toEqual([1, 2]);
    expect([...clockClasses(hours, columns, 15, FIXTURE_K, SUN_14)]).toEqual([0, 2]);
    expect([...clockClasses(hours, columns, 20, FIXTURE_K, SUN_14)]).toEqual([0, 1]);
  });

  it('colours exactly the residents the figure counts, at every half hour and limit', () => {
    for (const minutes of REACH_MINUTES) {
      const { low } = weekShares(hours, columns, minutes, FIXTURE_K);
      for (let slot = 0; slot < SLOTS; slot++) {
        const classes = clockClasses(hours, columns, minutes, FIXTURE_K, slot);
        const bright = classes.reduce((sum, cls, i) => sum + (cls === 0 ? columns.residents[i] : 0), 0);
        expect(low[slot], `${minutes} min, slot ${slot}`).toBe(bright / columns.total);
      }
    }
  });
});

describe('belongsTo', () => {
  it('is true for the hours of the same blocks', () => {
    expect(belongsTo(hours, columns)).toBe(true);
  });

  it('takes the nearest shop whether or not it lists its hours', () => {
    const nearestUnlisted = hoursFile({
      blocks: [
        [[1, 880], [2, 400]],
        [[0, 1600], []],
      ],
    });
    expect(belongsTo(nearestUnlisted, columns)).toBe(true);
  });

  it('is true for a block past the limit with no shop listed', () => {
    expect(belongsTo(hoursFile({ limitMetres: 1599, blocks: [hours.blocks[0], [[], []]] }), columns)).toBe(true);
  });

  it('is false when a block is missing or a distance has changed', () => {
    expect(belongsTo(hoursFile({ blocks: [hours.blocks[0]] }), columns)).toBe(false);
    expect(belongsTo(hoursFile({ blocks: [hours.blocks[0], [[0, 1601], []]] }), columns)).toBe(false);
    expect(belongsTo(hoursFile({ blocks: [hours.blocks[0], [[], []]] }), columns)).toBe(false);
  });
});
