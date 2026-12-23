import { describe, expect, it } from 'vitest';
import { REACH_CLASS } from '../../theme';
import {
  CLOCK_KEY,
  atMostLine,
  closedUntil,
  coveredLine,
  listedOnLine,
  noneOpenLine,
  openShareLine,
  openUntil,
  sliderWords,
  slotWords,
  tooFewLine,
} from './copy';

describe('slotWords', () => {
  it('names the day and the time, in full or short', () => {
    expect(slotWords(316, 'long')).toBe('Sunday 14:00');
    expect(slotWords(63, 'short')).toBe('Tue 7:30');
    expect(slotWords(0, 'long')).toBe('Monday 0:00');
  });
});

describe('openUntil', () => {
  it('gives the closing time', () => {
    expect(openUntil([480, 1320], 600)).toBe('Open until 22:00');
    expect(openUntil([480, 1335], 600)).toBe('Open until 22:15');
    expect(openUntil([480, 1440], 600)).toBe('Open until midnight');
  });

  it("reads on from Sunday night into Monday's first hours", () => {
    expect(openUntil([0, 120, 9960, 10080], 10000)).toBe('Open until 2:00');
    expect(openUntil([0, 120, 9960, 10080], 60)).toBe('Open until 2:00');
  });

  it('names the day when it closes more than a day later', () => {
    // Monday 6:00 to Saturday 22:00, and to Saturday's midnight, seen on Tuesday.
    expect(openUntil([360, 8520], 2000)).toBe('Open until Saturday 22:00');
    expect(openUntil([360, 8640], 2000)).toBe('Open until midnight on Saturday');
    expect(openUntil([360, 8640], 8000)).toBe('Open until midnight');
  });

  it('says so when it never closes', () => {
    expect(openUntil([0, 10080], 600)).toBe('Open day and night');
  });
});

describe('closedUntil', () => {
  it('gives the time alone when it opens later the same day', () => {
    expect(closedUntil([1875, 2760], 1860)).toBe('Closed. Opens 7:15');
  });

  it('names the day otherwise, over the end of the week too', () => {
    expect(closedUntil([450, 1320, 1890, 2760], 1400)).toBe('Closed. Opens Tuesday 7:30');
    expect(closedUntil([450, 1320], 9480)).toBe('Closed. Opens Monday 7:30');
    // Open only on Mondays, and it has just shut.
    expect(closedUntil([450, 1320], 1330)).toBe('Closed. Opens Monday 7:30');
  });
});

describe('the figures in words', () => {
  it('says how high the share could be, unless both read the same', () => {
    expect(atMostLine(0.13, 0.46)).toBe("At most 46%: some shops don't list their hours");
    expect(atMostLine(0.131, 0.129)).toBeNull();
    expect(atMostLine(1, 1)).toBeNull();
  });

  it('tells a screen reader the time and the figure, with how high it could be unless that reads the same', () => {
    expect(sliderWords(316, 0.13, 0.47)).toBe('Sunday 14:00, at least 13%, at most 47%');
    expect(sliderWords(316, 0.131, 0.129)).toBe('Sunday 14:00, at least 13%');
  });

  it('says why a city has no answer', () => {
    expect(tooFewLine({ cityName: 'London', listedShare: 0.48 })).toBe(
      "Only 48% of London's supermarkets list their hours, too few for a fair answer",
    );
  });

  it('gives the share of listed shops that are open', () => {
    expect(openShareLine(0.01)).toBe('Of the supermarkets that list their hours, 1% are open at this time.');
    expect(openShareLine(0)).toBe('Of the supermarkets that list their hours, 0% are open at this time.');
  });
});

describe('coveredLine', () => {
  it('says how much of the city is covered and how many of its shops list hours', () => {
    expect(coveredLine({ coverage: 'whole city', residents: 3_640_000 }, 0.93)).toBe(
      'Whole city, 3.6 M residents. 93% of its supermarkets list their hours',
    );
  });
});

describe('listedOnLine', () => {
  it('dates the hours, when the date is known', () => {
    expect(listedOnLine('2026-10-20T09:00:00Z')).toBe('Hours are as listed on OpenStreetMap on 20 Oct 2026, and can be wrong.');
    expect(listedOnLine(null)).toBe('Hours are as listed on OpenStreetMap, and can be wrong.');
  });
});

describe('noneOpenLine', () => {
  const shop = {};

  it('says nothing when a shop is open', () => {
    expect(noneOpenLine({ open: shop, closed: null, unlisted: null }, 15)).toBeNull();
  });

  it('says none is known to be open when one is near', () => {
    expect(noneOpenLine({ open: null, closed: shop, unlisted: null }, 15)).toBe('None known to be open within 15 minutes');
    expect(noneOpenLine({ open: null, closed: null, unlisted: shop }, 5)).toBe('None known to be open within 5 minutes');
  });

  it('says so when there is none at any hour', () => {
    expect(noneOpenLine({ open: null, closed: null, unlisted: null }, 15)).toBe('No supermarket within 15 minutes, at any hour');
  });
});

describe('CLOCK_KEY', () => {
  it("explains Everyday reach's three colours in this view's words", () => {
    expect(CLOCK_KEY).toEqual([
      { label: 'An open one within reach', colour: REACH_CLASS.allMet },
      { label: 'One within reach, none known to be open', colour: REACH_CLASS.oneMissing },
      { label: 'None within reach at any hour', colour: REACH_CLASS.twoPlusMissing },
    ]);
  });
});
