import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Map as MapboxMap } from 'mapbox-gl';
import { useCityStore } from '../store/cityStore';
import type { City } from '../store/cityStore';
import { useClockStore } from '../store/clockStore';
import { useCompareStore } from '../store/compareStore';
import { useDrawStore } from '../store/drawStore';
import type { PolygonGeometry } from '../store/drawStore';
import { useFeatureStore } from '../store/featureStore';
import { useGeoSearchStore } from '../store/geoSearchStore';
import { useHeatmapStore } from '../store/heatmapStore';
import { useIsochroneStore } from '../store/isochroneStore';
import { useLayerStore } from '../store/layerStore';
import { useMapStore } from '../store/mapStore';
import { useReachStore } from '../store/reachStore';
import { useRouteStore } from '../store/routeStore';
import { resetStores } from '../test/stores';
import type { ShareReach, ShareState } from './shareCodec';
import { applyShareState, collectShareState, isHydrating } from './shareState';

const BERLIN: City = {
  id: 'berlin', name: 'Berlin', country: 'Germany', centerLng: 13.4, centerLat: 52.5, defaultZoom: 11, bounds: null,
};
const TOKYO: City = {
  id: 'tokyo', name: 'Tokyo', country: 'Japan', centerLng: 139.7, centerLat: 35.7, defaultZoom: 11, bounds: null,
};

const REACH: ShareReach = { t: 10, n: ['sm', 'ph'], c: 'abc' };

/** Nothing here is the app's starting state, so each part has to come from the link. */
const LINK: ShareState = {
  v: 1,
  city: 'tokyo',
  view: { lng: 139.7, lat: 35.7, zoom: 12, bearing: 10, pitch: 40 },
  layers: { roads: false, buildings: false, districts: true, heatmap: false },
  is3D: true,
};

const ORIGIN = { lng: 139.75, lat: 35.68 };
const POLYGON: PolygonGeometry = {
  type: 'Polygon',
  coordinates: [[[139.7, 35.6], [139.8, 35.6], [139.8, 35.7], [139.7, 35.6]]],
};

/** Opens a link on a map that only records where it is told to go. */
function open(link: ShareState) {
  const jumpTo = vi.fn();
  applyShareState(link, { jumpTo } as unknown as MapboxMap, [BERLIN, TOKYO]);
  return jumpTo;
}

/** A map standing at a link's view. */
function mapAt({ lng, lat, zoom, bearing, pitch }: ShareState['view']): MapboxMap {
  return {
    getCenter: () => ({ lng, lat }),
    getZoom: () => zoom,
    getBearing: () => bearing,
    getPitch: () => pitch,
  } as unknown as MapboxMap;
}

afterEach(() => {
  resetStores();
  vi.useRealTimers();
});

describe('applyShareState', () => {
  it('restores the city, layers, 3D, view and the reach entry', () => {
    const jumpTo = open({ ...LINK, reach: REACH });

    expect(useCityStore.getState().selectedCity).toEqual(TOKYO);
    expect(useLayerStore.getState().layers).toEqual(LINK.layers);
    expect(useMapStore.getState().is3D).toBe(true);
    expect(jumpTo).toHaveBeenCalledExactlyOnceWith({ center: [139.7, 35.7], zoom: 12, bearing: 10, pitch: 40 });
    expect(useReachStore.getState()).toMatchObject({
      enabled: true, minutes: 10, needs: ['sm', 'ph'], selectedCell: 'abc',
    });
  });

  it('a tool in the same link wins over reach', () => {
    open({
      ...LINK,
      reach: REACH,
      tool: { kind: 'isochrone', profile: 'cycling', contourMinutes: [10, 20], origin: ORIGIN },
    });

    expect(useIsochroneStore.getState()).toMatchObject({
      enabled: true, profile: 'cycling', contourMinutes: [10, 20], origin: ORIGIN,
    });
    expect(useReachStore.getState().enabled).toBe(false);
  });

  it('the heatmap in the same link wins over reach', () => {
    open({ ...LINK, reach: REACH, layers: { ...LINK.layers, heatmap: true } });

    expect(useLayerStore.getState().layers.heatmap).toBe(true);
    expect(useReachStore.getState().enabled).toBe(false);
  });

  it('opens the clock at its time, walk and block, in place of Everyday reach', () => {
    useReachStore.setState({ enabled: true, selectedCell: 'h2' });

    open({ ...LINK, clock: { s: 316, t: 10, c: 'abc' } });

    expect(useClockStore.getState()).toMatchObject({ enabled: true, slot: 316, mapSlot: 316 });
    expect(useReachStore.getState()).toMatchObject({ enabled: false, minutes: 10, selectedCell: 'abc' });
  });

  it('closes the clock when the link has none', () => {
    useClockStore.getState().open(40);

    open(LINK);

    expect(useClockStore.getState().enabled).toBe(false);
  });

  it('clears what belonged to the previous view', () => {
    const point = { lng: 13.4, lat: 52.5 };
    useFeatureStore.getState().selectFeature({
      type: 'districts', sourceLayerId: 'districts-fill', name: 'Mitte', coordinates: point, properties: {},
    });
    useHeatmapStore.getState().setClickOrigin(point);
    useGeoSearchStore.getState().setResult({ ...point, placeName: 'Berlin' });
    useIsochroneStore.setState({ enabled: true, origin: point });
    useRouteStore.setState({ enabled: true, origin: point, destination: point });
    useDrawStore.setState({ enabled: true, polygon: POLYGON });
    useReachStore.setState({ enabled: true, selectedCell: 'h2' });

    open(LINK);

    expect(useFeatureStore.getState().selectedFeature).toBeNull();
    expect(useHeatmapStore.getState().clickOrigin).toBeNull();
    expect(useGeoSearchStore.getState().result).toBeNull();
    expect(useIsochroneStore.getState()).toMatchObject({ enabled: false, origin: null });
    expect(useRouteStore.getState()).toMatchObject({ enabled: false, origin: null, destination: null });
    expect(useDrawStore.getState()).toMatchObject({ enabled: false, polygon: null });
    expect(useReachStore.getState()).toMatchObject({ enabled: false, selectedCell: null });
  });

  it('keeps the current city when the link names one it does not know', () => {
    open({ ...LINK, city: 'atlantis' });

    expect(useCityStore.getState().selectedCity.id).toBe('berlin');
    expect(useLayerStore.getState().layers).toEqual(LINK.layers);
  });

  it('counts as restoring until the next macrotask, so the city change does not move the map', () => {
    vi.useFakeTimers();
    open(LINK);

    expect(isHydrating()).toBe(true);
    vi.runAllTimers();
    expect(isHydrating()).toBe(false);
  });
});

describe('collectShareState', () => {
  const links: [string, ShareState][] = [
    ['a view alone', LINK],
    ['Everyday reach with a block', { ...LINK, reach: REACH }],
    ['the clock with a block', { ...LINK, clock: { s: 316, t: 10, c: 'abc' } }],
    [
      'an isochrone',
      { ...LINK, tool: { kind: 'isochrone', profile: 'cycling', contourMinutes: [10, 20], origin: ORIGIN } },
    ],
    [
      'a route',
      { ...LINK, tool: { kind: 'route', profile: 'driving', origin: ORIGIN, destination: { lng: 139.8, lat: 35.7 } } },
    ],
    ['a drawn area', { ...LINK, tool: { kind: 'draw', polygon: POLYGON } }],
  ];

  it.each(links)('after opening a link to %s, gives the same link back', (_name, link) => {
    open(link);

    expect(collectShareState(mapAt(link.view))).toEqual(link);
  });
});

it('leaves the clock out of the link until its time is known', () => {
  useClockStore.getState().open();

  expect(collectShareState(mapAt(LINK.view))).not.toHaveProperty('clock');
});

describe('a comparison in the link', () => {
  const COMPARE = { a: 'berlin', b: 'tokyo', t: 10, n: ['sm', 'ph'] } as const;
  const link: ShareState = { ...LINK, compare: { ...COMPARE, n: [...COMPARE.n] } };

  it('opens on its two cities, time and needs, over the rest of the view', () => {
    open(link);

    expect(useCompareStore.getState()).toMatchObject({ open: true, a: 'berlin', b: 'tokyo', minutes: 10, needs: ['sm', 'ph'] });
    expect(useCityStore.getState().selectedCity).toEqual(TOKYO);
  });

  it('opens on open supermarkets when it carries a half hour', () => {
    open({ ...link, compare: { ...COMPARE, n: ['sm', 'ph'], s: 100 } });
    expect(useCompareStore.getState()).toMatchObject({ open: true, question: 'clock', slot: 100, minutes: 10 });

    open(link);
    expect(useCompareStore.getState().question).toBe('needs');
  });

  it('opens nothing when a city is unknown', () => {
    open({ ...link, compare: { ...COMPARE, n: ['sm'], b: 'atlantis' } });

    expect(useCompareStore.getState().open).toBe(false);
    expect(useCityStore.getState().selectedCity).toEqual(TOKYO);
  });

  it('closes an open comparison when the link has none, because a link is a whole view', () => {
    open(link);
    open(LINK);

    expect(useCompareStore.getState().open).toBe(false);
  });

  it('is collected only while the comparison is open', () => {
    open(link);
    expect(collectShareState(mapAt(LINK.view)).compare).toEqual(COMPARE);

    useCompareStore.getState().close();
    expect(collectShareState(mapAt(LINK.view))).not.toHaveProperty('compare');
  });

  it('is collected with its half hour while it asks about open supermarkets', () => {
    open({ ...link, compare: { ...COMPARE, n: ['sm', 'ph'], s: 100 } });
    expect(collectShareState(mapAt(LINK.view)).compare).toEqual({ ...COMPARE, s: 100 });

    useCompareStore.getState().ask('needs');
    expect(collectShareState(mapAt(LINK.view)).compare).toEqual(COMPARE);
  });
});
