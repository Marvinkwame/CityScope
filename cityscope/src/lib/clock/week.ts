/**
 * Who can walk to an open supermarket, for the whole week. "Low" counts only
 * shops whose listed hours say they are open; "high" adds every nearby shop
 * that lists none. A walk is within the limit by Everyday reach's own rule.
 */

import { isWithin } from '../reach/summary';
import type { ReachColumns } from '../reach/summary';
import { SLOTS, SLOT_MINUTES } from './model';
import type { EnoughHours } from './model';

const openByFile = new WeakMap<EnoughHours, Uint8Array[]>();

/** For each of the file's weeks, 1 at every half hour it is open; worked out once per file. */
export function openSlots(hours: EnoughHours): readonly Uint8Array[] {
  let open = openByFile.get(hours);
  if (!open) {
    open = hours.weeks.map((week) => {
      const slots = new Uint8Array(SLOTS);
      for (let i = 0; i < week.length; i += 2) {
        slots.fill(1, Math.ceil(week[i] / SLOT_MINUTES), Math.ceil(week[i + 1] / SLOT_MINUTES));
      }
      return slots;
    });
    openByFile.set(hours, open);
  }
  return open;
}

/** Marks in `into` each half hour when one of the block's listed shops within the limit is open. */
export function markOpen(hours: EnoughHours, block: number, minutes: number, k: number, into: Uint8Array): void {
  const open = openSlots(hours);
  const listed = hours.blocks[block][0];
  for (let i = 0; i < listed.length && isWithin(listed[i + 1], minutes, k); i += 2) {
    const slots = open[hours.shops[listed[i]][3]];
    for (let slot = 0; slot < SLOTS; slot++) into[slot] |= slots[slot];
  }
}

function hasUnlisted(hours: EnoughHours, block: number, minutes: number, k: number): boolean {
  const unlisted = hours.blocks[block][1];
  return unlisted.length > 0 && isWithin(unlisted[1], minutes, k);
}

export interface WeekShares {
  /** Per half hour, the share of residents with a shop known to be open within reach. */
  low: Float64Array;
  /** The same, counting also those with one nearby that lists no hours. */
  high: Float64Array;
}

export function weekShares(hours: EnoughHours, columns: ReachColumns, minutes: number, k: number): WeekShares {
  const low = new Float64Array(SLOTS);
  const high = new Float64Array(SLOTS);
  if (columns.total === 0) return { low, high };

  const open = new Uint8Array(SLOTS);
  for (let block = 0; block < hours.blocks.length; block++) {
    const residents = columns.residents[block];
    open.fill(0);
    markOpen(hours, block, minutes, k, open);
    const maybe = hasUnlisted(hours, block, minutes, k) ? 1 : 0;
    for (let slot = 0; slot < SLOTS; slot++) {
      low[slot] += residents * open[slot];
      high[slot] += residents * (open[slot] | maybe);
    }
  }
  for (let slot = 0; slot < SLOTS; slot++) {
    low[slot] /= columns.total;
    high[slot] /= columns.total;
  }
  return { low, high };
}

/**
 * Each block's colour class at a half hour, in Everyday reach's three: 0 when a
 * shop known to be open is within the limit, 1 when one is but none is known to
 * be open, 2 when there is none at any hour.
 */
export function clockClasses(
  hours: EnoughHours,
  columns: ReachColumns,
  minutes: number,
  k: number,
  slot: number,
): Uint8Array {
  const open = openSlots(hours);
  const nearest = columns.metres.sm;
  const classes = new Uint8Array(hours.blocks.length);
  for (let block = 0; block < classes.length; block++) {
    if (!isWithin(nearest[block], minutes, k)) {
      classes[block] = 2;
      continue;
    }
    classes[block] = 1;
    const listed = hours.blocks[block][0];
    for (let i = 0; i < listed.length && isWithin(listed[i + 1], minutes, k); i += 2) {
      if (open[hours.shops[listed[i]][3]][slot] === 1) {
        classes[block] = 0;
        break;
      }
    }
  }
  return classes;
}

/**
 * Whether the hours were built for these very blocks. The two files are cached
 * separately, so after a rebuild a browser can hold one old and one new: their
 * nearest supermarkets would then differ, or the number of blocks.
 */
export function belongsTo(hours: EnoughHours, columns: ReachColumns): boolean {
  const nearest = columns.metres.sm;
  if (hours.blocks.length !== nearest.length) return false;
  return hours.blocks.every(([listed, unlisted], block) => {
    const found = Math.min(listed[1] ?? Infinity, unlisted[1] ?? Infinity);
    return found === (nearest[block] <= hours.limitMetres ? nearest[block] : Infinity);
  });
}
