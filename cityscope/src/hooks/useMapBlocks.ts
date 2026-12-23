import { useMemo } from 'react';
import { blockAt } from '../lib/clock/block';
import { clockClasses } from '../lib/clock/week';
import type { ReachPayload } from '../lib/reach/model';
import { columnsFor, missingClasses } from '../lib/reach/summary';
import { useClockStore } from '../store/clockStore';
import { useReachStore } from '../store/reachStore';
import { useClock } from './useClock';
import { useReachPayload } from './useReachPayload';

export interface BlockPin {
  lngLat: [number, number];
  name: string;
  open: boolean;
}

export interface MapBlocks {
  /** Everyday reach is on, or the clock is and has, or may yet have, an answer. */
  on: boolean;
  /** The blocks and their colours are both here. */
  ready: boolean;
  payload: ReachPayload | undefined;
  /** Each block's colour class, in the payload's order: the same array until something it depends on changes. */
  classes: Uint8Array | null;
  /** The clock's shops for the selected block. Everyday reach's places come with its walks instead. */
  pins: readonly BlockPin[];
}

/** What the map draws of the blocks, whichever of the two views is on. */
export function useMapBlocks(): MapBlocks {
  const reachOn = useReachStore((s) => s.enabled);
  const needs = useReachStore((s) => s.needs);
  const reachMinutes = useReachStore((s) => s.minutes);
  const selectedCell = useReachStore((s) => s.selectedCell);
  const reach = useReachPayload();

  const slot = useClockStore((s) => s.mapSlot);
  const clock = useClock();
  const clockOn = clock.availability === 'loading' || clock.availability === 'ready';
  const hours = clock.availability === 'ready' && clock.hours?.enough ? clock.hours : null;

  // Usually one object, whichever view is on. But each view can replace an old
  // copy, so the map takes the one its panel and figure are using.
  const payload = reachOn ? reach.data : (clock.payload ?? reach.data);

  const reachClasses = useMemo(
    () =>
      reachOn && payload
        ? missingClasses(columnsFor(payload.features), needs, reachMinutes, payload.meta.metresPerMinute)
        : null,
    [reachOn, payload, needs, reachMinutes],
  );
  const hourClasses = useMemo(
    () =>
      hours && payload && slot !== null
        ? clockClasses(hours, columnsFor(payload.features), clock.minutes, payload.meta.metresPerMinute, slot)
        : null,
    [hours, payload, clock.minutes, slot],
  );

  // As text, so the pins stay the same objects, and in place, while the hour
  // changes but the shops don't.
  const pinText = useMemo(() => {
    if (!hours || !payload || slot === null || selectedCell === null) return '[]';
    const block = payload.features.findIndex((f) => f.properties.h === selectedCell);
    if (block === -1) return '[]';
    const { open, closed } = blockAt(hours, block, clock.minutes, payload.meta.metresPerMinute, slot);
    const pins: BlockPin[] = [];
    if (open) pins.push({ lngLat: [open.lng, open.lat], name: open.name, open: true });
    if (closed) pins.push({ lngLat: [closed.lng, closed.lat], name: closed.name, open: false });
    return JSON.stringify(pins);
  }, [hours, payload, clock.minutes, slot, selectedCell]);
  const pins = useMemo(() => JSON.parse(pinText) as BlockPin[], [pinText]);

  if (reachOn) return { on: true, ready: reach.availability === 'ready', payload, classes: reachClasses, pins };
  return { on: clockOn, ready: hourClasses !== null, payload, classes: hourClasses, pins };
}
