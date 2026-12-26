import { describe, expect, it } from 'vitest';
import { NEED_IDS, REACH_MINUTES } from '../reach/model';
import type { NeedId } from '../reach/model';
import {
  clockPartnerFor,
  commonStops,
  coverageWords,
  hardestLine,
  partnerFor,
  replacedLine,
  replacedNote,
  SHAPES_BRIEF,
  shapesLine,
} from './words';

/** London's shares within 10 minutes. */
const LONDON: Record<NeedId, number> = { sm: 0.66, ph: 0.74, dr: 0.71, sc: 0.91, pk: 0.91, st: 0.54 };

describe('coverageWords', () => {
  it('says what is covered and how many people that is', () => {
    expect(coverageWords({ coverage: 'all 33 boroughs', residents: 9_800_000 })).toBe('All 33 boroughs, 9.8 M residents');
    expect(coverageWords({ coverage: 'whole city', residents: 888_663 })).toBe('Whole city, 889,000 residents');
  });
});

describe('hardestLine', () => {
  it('names the chosen need the fewest people can reach', () => {
    expect(hardestLine(LONDON, NEED_IDS)).toBe('Hardest to reach: stations, 54%');
    expect(hardestLine(LONDON, ['sm', 'ph'])).toBe('Hardest to reach: supermarkets, 66%');
  });

  it('takes the first in the order shown when two are level', () => {
    expect(hardestLine(LONDON, ['pk', 'sc'])).toBe('Hardest to reach: schools, 91%');
  });

  it('says nothing about a single need, whose share is already the figure', () => {
    expect(hardestLine(LONDON, ['st'])).toBeNull();
  });
});

describe('commonStops', () => {
  it('keeps the times both cities offer', () => {
    expect(commonStops([5, 10, 15, 20], [10, 15])).toEqual([10, 15]);
  });

  it("uses the other city's times while one is loading, and all of them while both are", () => {
    expect(commonStops(undefined, [10, 15])).toEqual([10, 15]);
    expect(commonStops([5, 10], undefined)).toEqual([5, 10]);
    expect(commonStops(undefined, undefined)).toEqual(REACH_MINUTES);
  });
});

describe('partnerFor', () => {
  it('is London, or Paris beside London', () => {
    expect(partnerFor('berlin')).toBe('london');
    expect(partnerFor('paris')).toBe('london');
    expect(partnerFor('london')).toBe('paris');
  });
});

describe('clockPartnerFor', () => {
  it('is Munich, or Paris beside Munich', () => {
    expect(clockPartnerFor('paris')).toBe('munich');
    expect(clockPartnerFor('london')).toBe('munich');
    expect(clockPartnerFor('munich')).toBe('paris');
  });
});

describe('a city that was replaced', () => {
  it('is named beside the one that took its place', () => {
    expect(replacedNote('London')).toBe('In place of London, where too few supermarkets list their hours');
  });

  it.each([
    [[], null],
    [[{ from: 'London', to: 'Munich' }], 'London lists too few opening hours, so Munich is shown.'],
    [
      [{ from: 'London', to: 'Paris' }, { from: 'Tokyo', to: 'Munich' }],
      'London and Tokyo list too few opening hours, so Paris and Munich are shown.',
    ],
  ])('is said in one line where room is short: %o', (swaps, line) => {
    expect(replacedLine(swaps)).toBe(line);
  });
});

describe('what the shapes mean', () => {
  it('says what a column is, its height and its brightness, for each question', () => {
    expect(shapesLine('clock')).toBe(
      'Each column is a block where people live. Taller means more people. Bright means they can walk to a supermarket that is open.',
    );
    expect(shapesLine('needs')).toBe(
      'Each column is a block where people live. Taller means more people. Bright means they can walk to everything chosen.',
    );
  });

  it('says less on a phone, whose key is beside it', () => {
    expect(SHAPES_BRIEF).toBe('Columns are blocks where people live. Taller means more.');
  });
});
