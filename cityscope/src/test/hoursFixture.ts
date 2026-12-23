import type { EnoughHours, HoursFile, HoursMeta } from '../lib/clock/model';

/** Berlin is the city the app starts in. */
export const HOURS_PATH = '/api/cities/berlin/hours';

const DAY = 1440;
const EVERY_DAY = [0, 1, 2, 3, 4, 5, 6];

/** The same hours on each of the days, as the file stores a week. */
function week(days: readonly number[], from: number, to: number): number[] {
  return days.flatMap((day) => [day * DAY + from, day * DAY + to]);
}

const META: HoursMeta = {
  city: 'berlin',
  cityName: 'Berlin',
  timeZone: 'Europe/Berlin',
  hoursAsOf: '2026-10-20T12:00:00Z',
  supermarkets: 4,
  listedShare: 0.75,
};

/**
 * The hours that belong to `reachPayload()`'s two blocks, at its 80 metres a
 * minute. h1 (300 residents) has Corner Market 5 minutes away, shut on
 * Sundays; a shop with no name and no hours at 10; and Station Market at 11,
 * open every day. h2 (100 residents) has only Corner Market, exactly 20 away.
 */
export function hoursFile(overrides: Partial<EnoughHours> = {}): EnoughHours {
  return {
    ...META,
    enough: true,
    limitMetres: 1800,
    weeks: [week([0, 1, 2, 3, 4, 5], 450, 1320), week(EVERY_DAY, 480, 1320)],
    shops: [
      ['Corner Market', 13.401, 52.501, 0],
      ['Station Market', 13.402, 52.502, 1],
      [null, 13.403, 52.503, -1],
    ],
    blocks: [
      [[0, 400, 1, 880], [2, 800]],
      [[0, 1600], []],
    ],
    openShare: Array.from({ length: 336 }, (_, slot) => (slot >= 288 ? 0.01 : 0.9)),
    ...overrides,
  };
}

/** What a city under the line answers: its share, and nothing to draw. */
export function tooFewHours(overrides: Partial<HoursMeta> = {}): HoursFile {
  return { ...META, listedShare: 0.48, ...overrides, enough: false };
}
