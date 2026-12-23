/**
 * The published form of one city's supermarket opening hours: for each block,
 * the few shops that can ever be its nearest open one. The browser puts it
 * together with the city's Everyday reach payload, whose blocks are in the
 * same order, to answer for any half hour of the week.
 *
 * It holds no build time, so the same data always gives the same bytes.
 */

import { isOpenAt } from './openingHours.js';
import type { Week } from './openingHours.js';
import type { NearShop } from './shopsNearBlocks.js';

/** Below this share of shops listing hours, "at least" and "at most" are too far apart to mean much. */
export const ENOUGH_LISTED = 0.75;

const SLOTS = 336;
const SLOT_MINUTES = 30;

export interface HoursShop {
  name: string | null;
  lng: number;
  lat: number;
  /** Null when it lists no hours, or none we can read. */
  week: Week | null;
}

export interface HoursFileInput {
  city: string;
  cityName: string;
  timeZone: string;
  /** When OpenStreetMap was read, or null when nobody recorded it. */
  hoursAsOf: string | null;
  limitMetres: number;
  shops: readonly HoursShop[];
  /** Per block, in the payload's order: the shops within the limit, nearest first. */
  near: readonly (readonly NearShop[])[];
}

interface HoursMeta {
  city: string;
  cityName: string;
  timeZone: string;
  hoursAsOf: string | null;
  /** Supermarkets within the limit of at least one block. */
  supermarkets: number;
  /** The share of those with hours we can read, to 4 decimals. */
  listedShare: number;
}

export type HoursFile =
  | (HoursMeta & { enough: false })
  | (HoursMeta & {
      enough: true;
      limitMetres: number;
      /** Each different week once, flat: start, end, start, end, in minutes from Monday 0:00. */
      weeks: number[][];
      /** Coordinates to 5 decimals; the last value indexes `weeks`, or is -1 when no hours are listed. */
      shops: [name: string | null, lng: number, lat: number, week: number][];
      /** Per block, each list flat: shop, metres, shop, metres. The second holds at most one shop. */
      blocks: [listed: number[], unlisted: number[]][];
      /** Per half hour, the share of the shops with hours that are open, to 4 decimals. */
      openShare: number[];
    });

const slotsByWeek = new WeakMap<Week, Uint8Array>();

/** 336 half hours, 1 where the week is open at that moment; worked out once per week. */
function openSlots(week: Week): Uint8Array {
  let slots = slotsByWeek.get(week);
  if (slots === undefined) {
    slots = Uint8Array.from({ length: SLOTS }, (_, slot) => (isOpenAt(week, slot * SLOT_MINUTES) ? 1 : 0));
    slotsByWeek.set(week, slots);
  }
  return slots;
}

const round4 = (value: number): number => Math.round(value * 1e4) / 1e4;
const round5 = (value: number): number => Math.round(value * 1e5) / 1e5;

/**
 * The shops a block needs, from all those near it: the nearest with hours, each
 * further one that is open at some half hour when no nearer one is, and the
 * nearest without hours. Every other shop could never change an answer.
 */
export function shortlist(
  near: readonly NearShop[],
  shops: readonly HoursShop[],
): { listed: NearShop[]; unlisted: NearShop | null } {
  const covered = new Uint8Array(SLOTS);
  const listed: NearShop[] = [];
  let unlisted: NearShop | null = null;
  for (const entry of near) {
    const { week } = shops[entry.shop];
    if (week === null) {
      unlisted ??= entry;
      continue;
    }
    const open = openSlots(week);
    let adds = listed.length === 0;
    for (let slot = 0; slot < SLOTS; slot += 1) {
      if (open[slot] === 1 && covered[slot] === 0) {
        covered[slot] = 1;
        adds = true;
      }
    }
    if (adds) listed.push(entry);
  }
  return { listed, unlisted };
}

export function buildHoursFile(input: HoursFileInput): HoursFile {
  const { city, cityName, timeZone, hoursAsOf, limitMetres, shops, near } = input;

  const inReach = new Set<number>();
  for (const list of near) for (const { shop } of list) inReach.add(shop);
  const withHours = [...inReach].map((shop) => shops[shop].week).filter((week) => week !== null);
  const share = inReach.size === 0 ? 0 : withHours.length / inReach.size;
  const meta: HoursMeta = {
    city,
    cityName,
    timeZone,
    hoursAsOf,
    supermarkets: inReach.size,
    listedShare: round4(share),
  };
  if (share < ENOUGH_LISTED) return { ...meta, enough: false };

  const weekIds = new Map<string, number>();
  const weeks: number[][] = [];
  const weekId = (week: Week): number => {
    const flat = week.flatMap(([start, end]) => [start, end]);
    const key = flat.join(',');
    let id = weekIds.get(key);
    if (id === undefined) {
      id = weeks.length;
      weekIds.set(key, id);
      weeks.push(flat);
    }
    return id;
  };

  const shopIds = new Map<number, number>();
  const stored: [string | null, number, number, number][] = [];
  const shopId = (shop: number): number => {
    let id = shopIds.get(shop);
    if (id === undefined) {
      id = stored.length;
      shopIds.set(shop, id);
      const { name, lng, lat, week } = shops[shop];
      stored.push([name, round5(lng), round5(lat), week === null ? -1 : weekId(week)]);
    }
    return id;
  };

  const flat = (entries: readonly NearShop[]): number[] => entries.flatMap(({ shop, metres }) => [shopId(shop), metres]);
  const blocks = near.map((list): [number[], number[]] => {
    const { listed, unlisted } = shortlist(list, shops);
    return [flat(listed), unlisted === null ? [] : flat([unlisted])];
  });

  const openShare = Array.from({ length: SLOTS }, (_, slot) => {
    let open = 0;
    for (const week of withHours) open += openSlots(week)[slot];
    return round4(open / withHours.length);
  });

  return { ...meta, enough: true, limitMetres, weeks, shops: stored, blocks, openShare };
}

/**
 * The first block whose nearest shop is not at Everyday reach's stored metres,
 * or null when all agree. Past the limit, both must have none.
 */
export function firstMismatch(
  near: readonly (readonly NearShop[])[],
  stored: readonly number[],
  limitMetres: number,
): number | null {
  const at = near.findIndex((list, block) => {
    const expected = stored[block] <= limitMetres ? stored[block] : undefined;
    return list[0]?.metres !== expected;
  });
  return at === -1 ? null : at;
}
