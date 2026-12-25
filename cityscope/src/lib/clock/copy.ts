/** Every word and figure of the open supermarkets view, kept pure so each is tested. */

import { REACH_CLASS } from '../../theme';
import { coverageWords } from '../cityModel/words';
import { formatDate, percent } from '../reach/copy';
import type { ReachMeta } from '../reach/model';
import { openRuns } from './chart';
import { DAY_SLOTS, SLOT_MINUTES } from './model';
import type { HoursMeta } from './model';

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const DAY_MINUTES = 1440;
const WEEK_MINUTES = 7 * DAY_MINUTES;

/** A day of the week, 0 for Monday: "Sunday", or "Sun". */
export function dayName(day: number, length: 'long' | 'short'): string {
  return length === 'long' ? DAYS[day] : DAYS[day].slice(0, 3);
}

/** Minutes from Monday 0:00 as a time of day: 450 -> "7:30". */
function clockTime(minute: number): string {
  const ofDay = minute % DAY_MINUTES;
  return `${Math.floor(ofDay / 60)}:${String(ofDay % 60).padStart(2, '0')}`;
}

/** "Sunday 14:00", or "Sun 14:00" where room is short. */
export function slotWords(slot: number, length: 'long' | 'short'): string {
  return `${dayName(Math.floor(slot / DAY_SLOTS), length)} ${clockTime(slot * SLOT_MINUTES)}`;
}

/** When a shop open at `minute` closes. Sunday night reads on into Monday's first hours. */
export function openUntil(week: readonly number[], minute: number): string {
  let i = 0;
  while (i < week.length && !(week[i] <= minute && minute < week[i + 1])) i += 2;
  let end = week[i + 1];
  if (end === WEEK_MINUTES && week[0] === 0) end += week[1];
  if (end - minute > WEEK_MINUTES) return 'Open day and night';

  const atMidnight = end % DAY_MINUTES === 0;
  if (end - minute <= DAY_MINUTES) return `Open until ${atMidnight ? 'midnight' : clockTime(end)}`;
  // Midnight belongs to the day it ends.
  const day = dayName(Math.floor((end - 1) / DAY_MINUTES) % 7, 'long');
  return atMidnight ? `Open until midnight on ${day}` : `Open until ${day} ${clockTime(end)}`;
}

/** When a shop shut at `minute` opens next. */
export function closedUntil(week: readonly number[], minute: number): string {
  let next = week[0];
  for (let i = 0; i < week.length; i += 2) {
    if (week[i] > minute) {
      next = week[i];
      break;
    }
  }
  const today = Math.floor(minute / DAY_MINUTES);
  const day = Math.floor(next / DAY_MINUTES);
  const when = day === today && next > minute ? clockTime(next) : `${dayName(day, 'long')} ${clockTime(next)}`;
  return `Closed. Opens ${when}`;
}

/** The line under the figure, or null when both shares read the same. */
export function atMostLine(low: number, high: number): string | null {
  return percent(low) === percent(high) ? null : `At most ${percent(high)}: some shops don't list their hours`;
}

/** What to say of a block with no shop known to be open, or null when it has one. */
export function noneOpenLine(
  { open, closed, unlisted }: { open: object | null; closed: object | null; unlisted: object | null },
  minutes: number,
): string | null {
  if (open) return null;
  if (closed || unlisted) return `None known to be open within ${minutes} minutes`;
  return `No supermarket within ${minutes} minutes, at any hour`;
}

function sharesWords(low: number, high: number): string {
  return `at least ${percent(low)}${percent(low) === percent(high) ? '' : `, at most ${percent(high)}`}`;
}

/** The chart's value for a screen reader. The figure keeps quiet meanwhile, so this says how high it could be too. */
export function sliderWords(slot: number, low: number, high: number): string {
  return `${slotWords(slot, 'long')}, ${sharesWords(low, high)}`;
}

/** The same for two cities' charts under one slider. A city without shares can't answer, unless it is still loading. */
export function pairWords(
  slot: number,
  cities: readonly { name: string; shares: { low: number; high: number } | null; loading?: boolean }[],
): string {
  const said = cities.map(({ name, shares, loading }) => {
    if (shares) return `${name}, ${sharesWords(shares.low, shares.high)}`;
    return `${name}, ${loading ? 'loading' : 'no answer'}`;
  });
  return [slotWords(slot, 'long'), ...said].join('. ');
}

/** One day's open half hours: "8:00 to 12:00 and 14:00 to midnight". */
function dayHours(open: Uint8Array, day: number): string {
  const runs = openRuns(open, day * DAY_SLOTS, (day + 1) * DAY_SLOTS);
  if (runs.length === 0) return 'none known';
  if (runs[0][1] === DAY_SLOTS) return 'all day';
  return runs
    .map(([first, length]) => {
      const end = first + length;
      return `${clockTime(first * SLOT_MINUTES)} to ${end === DAY_SLOTS ? 'midnight' : clockTime(end * SLOT_MINUTES)}`;
    })
    .join(' and ');
}

function dayRange(first: number, last: number): string {
  if (first === last) return DAYS[first];
  if (last - first === 6) return 'every day';
  return `${DAYS[first]} ${last - first === 1 ? 'and' : 'to'} ${DAYS[last]}`;
}

/**
 * A block's open hours for a screen reader, over the whole days from one half
 * hour to another. Days that follow each other with the same hours are said
 * together.
 */
export function blockHoursWords(open: Uint8Array, from: number, to: number): string {
  const groups: { first: number; last: number; hours: string }[] = [];
  for (let day = from / DAY_SLOTS; day < to / DAY_SLOTS; day++) {
    const hours = dayHours(open, day);
    const before = groups.at(-1);
    if (before?.hours === hours) before.last = day;
    else groups.push({ first: day, last: day, hours });
  }
  const said = groups.map(({ first, last, hours }) => `${dayRange(first, last)}, ${hours}`).join('; ');
  return `When this block has an open one within reach: ${said}`;
}

export function tooFewLine({ cityName, listedShare }: Pick<HoursMeta, 'cityName' | 'listedShare'>): string {
  return `Only ${percent(listedShare)} of ${cityName}'s supermarkets list their hours, too few for a fair answer`;
}

/** How much of the city is covered, and how many of its supermarkets the figure can speak for. */
export function coveredLine(meta: Pick<ReachMeta, 'coverage' | 'residents'>, listedShare: number): string {
  return `${coverageWords(meta)}. ${percent(listedShare)} of its supermarkets list their hours`;
}

export function listedOnLine(hoursAsOf: string | null): string {
  return `Hours are as listed on OpenStreetMap${hoursAsOf ? ` on ${formatDate(hoursAsOf)}` : ''}, and can be wrong.`;
}

/** The same in the comparison's credits, which have no panel beside them to say what the hours leave out. */
export function hoursCredit(hoursAsOf: string | null): string {
  const limits = 'be wrong, and leave out public holidays.';
  return hoursAsOf ? `Hours are as listed on ${formatDate(hoursAsOf)}. They can ${limits}` : `Hours can ${limits}`;
}

export function openShareLine(share: number): string {
  return `Of the supermarkets that list their hours, ${percent(share)} are open at this time.`;
}

/** The title of two cities' week charts, whose own sentence says the rest on a phone. */
export function weekTitle(minutes: number, brief: boolean): string {
  if (brief) return 'Residents with an open one';
  return `Share of residents with an open supermarket within ${minutes} minutes, through the week`;
}

/** What the map's colours mean here: Everyday reach's three, in this view's words, and in fewer for a phone. */
export const CLOCK_KEY: readonly { label: string; brief: string; colour: string }[] = [
  { label: 'An open one within reach', brief: 'An open one', colour: REACH_CLASS.allMet },
  { label: 'One within reach, none known to be open', brief: 'None known to be open', colour: REACH_CLASS.oneMissing },
  { label: 'None within reach at any hour', brief: 'None at any hour', colour: REACH_CLASS.twoPlusMissing },
];
