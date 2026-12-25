import { describe, expect, it } from 'vitest';
import { REACH_CLASS } from '../../theme';
import {
  CLOCK_KEY,
  atMostLine,
  blockHoursWords,
  closedUntil,
  coveredLine,
  hoursCredit,
  listedOnLine,
  noneOpenLine,
  openShareLine,
  openUntil,
  pairWords,
  sliderWords,
  slotWords,
  tooFewLine,
  weekTitle,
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

  it('tells a screen reader both cities at once', () => {
    const paris = { name: 'Paris', shares: { low: 0.99, high: 0.995 } };
    expect(pairWords(316, [paris, { name: 'Munich', shares: { low: 0.09, high: 0.28 } }])).toBe(
      'Sunday 14:00. Paris, at least 99%, at most 99.5%. Munich, at least 9%, at most 28%',
    );
    expect(pairWords(76, [{ name: 'Berlin', shares: { low: 0.96, high: 0.96 } }, { name: 'London', shares: null }])).toBe(
      'Tuesday 14:00. Berlin, at least 96%. London, no answer',
    );
    expect(pairWords(76, [{ name: 'Berlin', shares: null, loading: true }, { name: 'London', shares: null }])).toBe(
      'Tuesday 14:00. Berlin, loading. London, no answer',
    );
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

describe('blockHoursWords', () => {
  /** A week of half hours, open over these [day, from, to] stretches, in hours. */
  function week(...stretches: [day: number, from: number, to: number][]): Uint8Array {
    const open = new Uint8Array(336);
    for (const [day, from, to] of stretches) open.fill(1, day * 48 + from * 2, day * 48 + to * 2);
    return open;
  }
  const inWeek = (...stretches: [number, number, number][]) => blockHoursWords(week(...stretches), 0, 336);
  const start = 'When this block has an open one within reach: ';

  it('says days that follow each other with the same hours together', () => {
    const weekdays = [0, 1, 2, 3, 4].map((day): [number, number, number] => [day, 7.5, 22]);
    expect(inWeek(...weekdays, [5, 7.5, 22], [6, 8, 22])).toBe(`${start}Monday to Saturday, 7:30 to 22:00; Sunday, 8:00 to 22:00`);
    expect(inWeek(...weekdays, [5, 8, 20], [6, 8, 20])).toBe(`${start}Monday to Friday, 7:30 to 22:00; Saturday and Sunday, 8:00 to 20:00`);
  });

  it('says days with none, and several stretches in a day', () => {
    expect(inWeek([0, 8, 12], [0, 14, 24])).toBe(
      `${start}Monday, 8:00 to 12:00 and 14:00 to midnight; Tuesday to Sunday, none known`,
    );
  });

  it('says so when every day is the same', () => {
    expect(blockHoursWords(new Uint8Array(336).fill(1), 0, 336)).toBe(`${start}every day, all day`);
    expect(inWeek()).toBe(`${start}every day, none known`);
  });

  it('says only the day shown', () => {
    const open = week([1, 7, 21], [6, 10, 16]);
    expect(blockHoursWords(open, 6 * 48, 7 * 48)).toBe(`${start}Sunday, 10:00 to 16:00`);
    expect(blockHoursWords(open, 0, 48)).toBe(`${start}Monday, none known`);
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

describe('hoursCredit', () => {
  it('dates the hours when the date is known, and always says what they leave out', () => {
    expect(hoursCredit('2026-10-20T12:00:00Z')).toBe(
      'Hours are as listed on 20 Oct 2026. They can be wrong, and leave out public holidays.',
    );
    expect(hoursCredit(null)).toBe('Hours can be wrong, and leave out public holidays.');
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
      { label: 'An open one within reach', brief: 'An open one', colour: REACH_CLASS.allMet },
      { label: 'One within reach, none known to be open', brief: 'None known to be open', colour: REACH_CLASS.oneMissing },
      { label: 'None within reach at any hour', brief: 'None at any hour', colour: REACH_CLASS.twoPlusMissing },
    ]);
  });
});

describe('weekTitle', () => {
  it('says what the week chart shows, in fewer words on a phone', () => {
    expect(weekTitle(15, false)).toBe('Share of residents with an open supermarket within 15 minutes, through the week');
    expect(weekTitle(15, true)).toBe('Residents with an open one');
  });
});
