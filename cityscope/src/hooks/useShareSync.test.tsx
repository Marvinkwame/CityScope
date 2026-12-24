import { act, waitFor } from '@testing-library/react';
import type { Map as MapboxMap } from 'mapbox-gl';
import { expect, it, vi } from 'vitest';
import { SHARE_HASH_PREFIX, decodeState, encodeState } from '../lib/shareCodec';
import type { ShareState } from '../lib/shareCodec';
import { useCityStore } from '../store/cityStore';
import type { City } from '../store/cityStore';
import { useClockStore } from '../store/clockStore';
import { useCompareStore } from '../store/compareStore';
import { useDrawStore } from '../store/drawStore';
import type { PolygonGeometry } from '../store/drawStore';
import { useIsochroneStore } from '../store/isochroneStore';
import { useLayerStore } from '../store/layerStore';
import { useMapStore } from '../store/mapStore';
import { useReachStore } from '../store/reachStore';
import { useRouteStore } from '../store/routeStore';
import { heldAnswer, stubApi } from '../test/fetchStub';
import type { StubAnswer } from '../test/fetchStub';
import { renderHookWithProviders } from '../test/render';
import { useCities } from './useCities';
import { useShareSync } from './useShareSync';

const CITIES: City[] = [
  { id: 'berlin', name: 'Berlin', country: 'Germany', centerLng: 13.4, centerLat: 52.5, defaultZoom: 11, bounds: null },
  { id: 'tokyo', name: 'Tokyo', country: 'Japan', centerLng: 139.7, centerLat: 35.7, defaultZoom: 11, bounds: null },
];
const CITY_LIST: StubAnswer = { status: 200, body: CITIES };

const LINK: ShareState = {
  v: 1,
  city: 'berlin',
  view: { lng: 13.4, lat: 52.5, zoom: 12, bearing: 0, pitch: 0 },
  layers: { roads: true, buildings: true, districts: false, heatmap: false },
  is3D: false,
  reach: { t: 10, n: ['sm', 'ph'] },
};

/** A map that records jumps and can be moved. jsdom has no WebGL for a real one. */
function fakeMap() {
  let lng = 13.4;
  const listeners = new Map<string, Set<() => void>>();
  const listening = (event: string) => {
    const forEvent = listeners.get(event) ?? new Set();
    listeners.set(event, forEvent);
    return forEvent;
  };
  const jumpTo = vi.fn();
  const map = {
    jumpTo,
    on: (event: string, listener: () => void) => listening(event).add(listener),
    off: (event: string, listener: () => void) => listening(event).delete(listener),
    getCenter: () => ({ lng, lat: 52.5 }),
    getZoom: () => 11,
    getBearing: () => 0,
    getPitch: () => 0,
  } as unknown as MapboxMap;
  const moveTo = (nextLng: number) => {
    lng = nextLng;
    listening('moveend').forEach((listener) => listener());
  };
  return { map, jumpTo, moveTo };
}

/** Returns the city list too: once it is there, so is the render that restores the link. */
const renderShareSync = () =>
  renderHookWithProviders(() => {
    useShareSync();
    return useCities().data;
  });

const setMap = (map: MapboxMap) => act(() => useMapStore.getState().setMap(map));
const setMinutes = (minutes: 5 | 10 | 20) => act(() => useReachStore.getState().setMinutes(minutes));
const advance = (ms: number) => act(() => vi.advanceTimersByTime(ms));

/** What the link in the address bar would restore, or null when there is none. */
const sharedState = () =>
  location.hash.startsWith(SHARE_HASH_PREFIX) ? decodeState(location.hash.slice(SHARE_HASH_PREFIX.length)) : null;

it('restores a shared link once, when both the map and the city list are ready', async () => {
  history.replaceState(null, '', `${SHARE_HASH_PREFIX}${encodeState(LINK)}`);
  stubApi({ '/api/cities': () => CITY_LIST });
  const { result } = renderShareSync();
  await waitFor(() => expect(result.current).toEqual(CITIES));
  expect(useReachStore.getState().enabled).toBe(false);

  const first = fakeMap();
  setMap(first.map);
  expect(first.jumpTo).toHaveBeenCalledOnce();
  expect(useReachStore.getState()).toMatchObject({ enabled: true, minutes: 10, needs: ['sm', 'ph'] });

  const second = fakeMap();
  setMap(second.map);
  expect(second.jumpTo).not.toHaveBeenCalled();
});

it('leaves a hash that is not a share link alone', async () => {
  history.replaceState(null, '', '#about');
  stubApi({ '/api/cities': () => CITY_LIST });
  const { result } = renderShareSync();
  await waitFor(() => expect(result.current).toEqual(CITIES));

  vi.useFakeTimers();
  const { map, jumpTo } = fakeMap();
  setMap(map);
  advance(1000);

  expect(jumpTo).not.toHaveBeenCalled();
  expect(useReachStore.getState().enabled).toBe(false);
  expect(location.hash).toBe('#about');
});

it('does not write a link before the page has restored', async () => {
  // Before the city list arrives, writing would replace the very link still to be restored.
  history.replaceState(null, '', `${SHARE_HASH_PREFIX}${encodeState(LINK)}`);
  const { answer, release } = heldAnswer();
  stubApi({ '/api/cities': () => answer });
  vi.useFakeTimers();
  const { result } = renderShareSync();
  const { map, jumpTo } = fakeMap();
  setMap(map);

  setMinutes(20);
  advance(1000);
  expect(sharedState()).toEqual(LINK);

  vi.useRealTimers();
  release(CITY_LIST);
  await waitFor(() => expect(result.current).toEqual(CITIES));
  expect(jumpTo).toHaveBeenCalledOnce();
  expect(useReachStore.getState().minutes).toBe(10);
});

/** A page opened without a link, past the point of restoring one, with the clock stopped. */
async function openPlainPage() {
  stubApi({ '/api/cities': () => CITY_LIST });
  const { result } = renderShareSync();
  const page = fakeMap();
  setMap(page.map);
  await waitFor(() => expect(result.current).toEqual(CITIES));
  vi.useFakeTimers();
  return page;
}

it('writes the link 400 ms after the last change', async () => {
  const { moveTo } = await openPlainPage();

  act(() => useReachStore.getState().setEnabled(true));
  advance(399);
  setMinutes(20);
  advance(399);
  expect(location.hash).toBe('');
  advance(1);
  expect(sharedState()).toMatchObject({ city: 'berlin', view: { lng: 13.4 }, reach: { t: 20 } });

  moveTo(13.5);
  advance(400);
  expect(sharedState()).toMatchObject({ view: { lng: 13.5 }, reach: { t: 20 } });
});

it("keeps the browser's note of an open comparison when it writes the link", async () => {
  await openPlainPage();
  history.replaceState({ comparing: true }, '');

  setMinutes(20);
  act(() => useReachStore.getState().setEnabled(true));
  advance(400);

  expect(sharedState()).toMatchObject({ reach: { t: 20 } });
  expect(history.state).toEqual({ comparing: true });
});

const POINT = { lng: 13.41, lat: 52.51 };
const CITY_CENTRE = { lng: 13.4, lat: 52.5 };
const POLYGON: PolygonGeometry = {
  type: 'Polygon',
  coordinates: [[[13.3, 52.5], [13.4, 52.5], [13.4, 52.6], [13.3, 52.5]]],
};

const changes: [string, () => void, object][] = [
  ['the city', () => useCityStore.getState().setCity(CITIES[1]), { city: 'tokyo' }],
  ['a layer', () => useLayerStore.getState().toggleLayer('districts'), { layers: { districts: true } }],
  ['3D', () => useMapStore.getState().setIs3D(true), { is3D: true }],
  ['Everyday reach', () => useReachStore.getState().setEnabled(true), { reach: { t: 15 } }],
  ['the time on the clock', () => useClockStore.getState().open(316), { clock: { s: 316, t: 15 } }],
  [
    'the comparison',
    () => useCompareStore.getState().openWith({ a: 'berlin', b: 'tokyo', minutes: 10, needs: ['sm'] }),
    { compare: { a: 'berlin', b: 'tokyo', t: 10, n: ['sm'] } },
  ],
  [
    'the isochrone',
    () => useIsochroneStore.setState({ enabled: true, origin: POINT }),
    { tool: { kind: 'isochrone', origin: POINT } },
  ],
  [
    'the route',
    () => useRouteStore.setState({ enabled: true, origin: POINT, destination: CITY_CENTRE }),
    { tool: { kind: 'route', origin: POINT, destination: CITY_CENTRE } },
  ],
  [
    'the drawn area',
    () => useDrawStore.setState({ enabled: true, polygon: POLYGON }),
    { tool: { kind: 'draw', polygon: POLYGON } },
  ],
];

it.each(changes)('changing %s updates the link', async (_name, change, expected) => {
  await openPlainPage();

  act(change);
  advance(400);

  expect(sharedState()).toMatchObject(expected);
});
