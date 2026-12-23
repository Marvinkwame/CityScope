/** One block at one half hour: the shops to name, and the hours it can shop at all. */

import { isWithin } from '../reach/summary';
import { closedUntil, openUntil } from './copy';
import { SLOTS, SLOT_MINUTES } from './model';
import type { EnoughHours } from './model';
import { markOpen, openSlots } from './week';

export interface ShopView {
  name: string;
  lng: number;
  lat: number;
  /** The walk, rounded up, as on the everyday reach card. */
  minutes: number;
}

export interface TimedShopView extends ShopView {
  /** "Open until 22:00", or when it opens next. */
  note: string;
}

export interface BlockView {
  open: TimedShopView | null;
  /** Only when it is nearer than the open one, or when none is open. */
  closed: TimedShopView | null;
  /** The nearest that lists no hours. */
  unlisted: ShopView | null;
}

function shopView(hours: EnoughHours, shop: number, metres: number, k: number): ShopView {
  const [name, lng, lat] = hours.shops[shop];
  return { name: name ?? 'Unnamed supermarket', lng, lat, minutes: Math.ceil(metres / k) };
}

export function blockAt(hours: EnoughHours, block: number, minutes: number, k: number, slot: number): BlockView {
  const [listed, unlisted] = hours.blocks[block];
  const open = openSlots(hours);
  const view: BlockView = { open: null, closed: null, unlisted: null };

  // Nearest first, so the first shut one is the nearest shop with hours.
  for (let i = 0; i < listed.length && isWithin(listed[i + 1], minutes, k) && view.open === null; i += 2) {
    const [shop, metres] = [listed[i], listed[i + 1]];
    const id = hours.shops[shop][3];
    const minute = slot * SLOT_MINUTES;
    if (open[id][slot] === 1) {
      view.open = { ...shopView(hours, shop, metres, k), note: openUntil(hours.weeks[id], minute) };
    } else if (view.closed === null) {
      view.closed = { ...shopView(hours, shop, metres, k), note: closedUntil(hours.weeks[id], minute) };
    }
  }
  if (unlisted.length > 0 && isWithin(unlisted[1], minutes, k)) {
    view.unlisted = shopView(hours, unlisted[0], unlisted[1], k);
  }
  return view;
}

/** The week's half hours, 1 when a shop known to be open is within the block's reach. */
export function blockHours(hours: EnoughHours, block: number, minutes: number, k: number): Uint8Array {
  const open = new Uint8Array(SLOTS);
  markOpen(hours, block, minutes, k, open);
  return open;
}
