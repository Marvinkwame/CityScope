import type { Map as MapboxMap } from 'mapbox-gl';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { workAsTilesArrive } from './tileWork';

type Listener = (event: { sourceId?: string; tile?: unknown }) => void;

function fakeMap() {
  const listeners = new Map<string, Set<Listener>>();
  const heard = (type: string) => listeners.get(type) ?? listeners.set(type, new Set()).get(type)!;
  const map = {
    moving: false,
    isMoving: () => map.moving,
    on: (type: string, listener: Listener) => heard(type).add(listener),
    off: (type: string, listener: Listener) => heard(type).delete(listener),
    fire: (type: string, event = {}) => heard(type).forEach((listener) => listener(event)),
    tile: (sourceId = 'composite') => map.fire('sourcedata', { sourceId, tile: {} }),
  };
  return map;
}

let map: ReturnType<typeof fakeMap>;
const work = vi.fn<(tilesArrived: boolean) => boolean>();
let stop: () => void;

beforeEach(() => {
  vi.useFakeTimers();
  map = fakeMap();
  work.mockReset().mockReturnValue(false);
  stop = workAsTilesArrive(map as unknown as MapboxMap, 'composite', work);
  vi.runAllTimers();
  // The tiles already there when it starts are work too.
  expect(work.mock.calls).toEqual([[true]]);
  work.mockClear();
});

afterEach(() => {
  stop();
  vi.useRealTimers();
});

it('works as soon as tiles arrive, without waiting for the rest of the map to load', () => {
  map.tile();
  vi.runAllTimers();
  expect(work.mock.calls).toEqual([[true]]);
});

it('works once for tiles arriving together, and not for other sources', () => {
  map.tile('reach-source');
  vi.runAllTimers();
  expect(work).not.toHaveBeenCalled();

  map.tile();
  map.tile();
  vi.runAllTimers();
  expect(work).toHaveBeenCalledTimes(1);
});

it('waits while the map is being moved, then works when it stops', () => {
  map.moving = true;
  map.tile();
  vi.runAllTimers();
  expect(work).not.toHaveBeenCalled();

  map.moving = false;
  map.fire('moveend');
  vi.runAllTimers();
  expect(work.mock.calls).toEqual([[true]]);
});

it('looks for tiles after every move, since Mapbox says nothing when one comes back from its cache', () => {
  map.fire('moveend');
  vi.runAllTimers();
  expect(work.mock.calls).toEqual([[true]]);
});

it('carries on until there is nothing left, saying whether tiles arrived since', () => {
  work.mockReturnValueOnce(true).mockReturnValueOnce(true);
  map.tile();
  vi.runAllTimers();
  expect(work.mock.calls).toEqual([[true], [false], [false]]);
});

it('does nothing once stopped', () => {
  map.tile();
  stop();
  map.tile();
  map.fire('moveend');
  vi.runAllTimers();
  expect(work).not.toHaveBeenCalled();
});
