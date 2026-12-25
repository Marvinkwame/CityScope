/** The week in half hours, and the opening hours file. */

export const SLOTS = 336;
export const DAY_SLOTS = 48;
export const SLOT_MINUTES = 30;

// Keep the types below in step with cityscope-backend/src/lib/hoursFile.ts.

export interface HoursMeta {
  city: string;
  cityName: string;
  timeZone: string;
  /** When OpenStreetMap was read. */
  hoursAsOf: string | null;
  /** Supermarkets within a 20-minute walk of someone's home. */
  supermarkets: number;
  /** The share of those that list hours we can read. */
  listedShare: number;
}

/** A city whose supermarkets list their hours often enough to answer. */
export interface EnoughHours extends HoursMeta {
  enough: true;
  /** How far the shops below were looked for. */
  limitMetres: number;
  /** Each different week, flat: start, end, start, end, in minutes from Monday 0:00, sorted. */
  weeks: number[][];
  /** The last value indexes `weeks`, or is -1 for a shop that lists no hours. */
  shops: [name: string | null, lng: number, lat: number, week: number][];
  /** One entry per block, in the reach payload's order, each list flat (shop, metres…), nearest first. */
  blocks: [listed: number[], unlisted: number[]][];
  /** Per half hour, the share of the shops with hours that are open. */
  openShare: number[];
}

export type HoursFile = EnoughHours | (HoursMeta & { enough: false });

/** A half hour of the week: 0 is Monday 0:00, 335 Sunday 23:30. */
export function isSlot(v: unknown): v is number {
  return Number.isInteger(v) && (v as number) >= 0 && (v as number) < SLOTS;
}

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

/** The current half hour in a time zone. */
export function slotNow(timeZone: string, now: Date = new Date()): number {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    weekday: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(now);
  const read = (type: Intl.DateTimeFormatPartTypes) => parts.find((part) => part.type === type)?.value ?? '';
  const minutes = Number(read('hour')) * 60 + Number(read('minute'));
  return WEEKDAYS.indexOf(read('weekday')) * DAY_SLOTS + Math.floor(minutes / SLOT_MINUTES);
}

/** A step along the week; one that would leave it does nothing. */
export function moveSlot(slot: number, by: number): number {
  return isSlot(slot + by) ? slot + by : slot;
}

/** The same time a day on or back; Sunday leads to Monday. */
export function turnDay(slot: number, by: 1 | -1): number {
  return (slot + by * DAY_SLOTS + SLOTS) % SLOTS;
}

/** How long each hour shows while a day plays. */
export const PLAY_STEP_MS = 600;

/** The slot itself and the 24 hours after it, over the end of the week if need be. */
export function dayAhead(slot: number): number[] {
  return Array.from({ length: 25 }, (_, hour) => (slot + hour * 2) % SLOTS);
}
