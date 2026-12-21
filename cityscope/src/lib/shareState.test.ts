import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Map as MapboxMap } from 'mapbox-gl';
import { useCityStore } from '../store/cityStore';
import type { City } from '../store/cityStore';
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
import { applyShareState, isHydrating } from './shareState';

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

/** Opens a link on a map that only records where it is told to go. */
function open(link: ShareState) {
  const jumpTo = vi.fn();
  applyShareState(link, { jumpTo } as unknown as MapboxMap, [BERLIN, TOKYO]);
  return jumpTo;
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
    const origin = { lng: 139.75, lat: 35.68 };
    open({ ...LINK, reach: REACH, tool: { kind: 'isochrone', profile: 'cycling', contourMinutes: [10, 20], origin } });

    expect(useIsochroneStore.getState()).toMatchObject({
      enabled: true, profile: 'cycling', contourMinutes: [10, 20], origin,
    });
    expect(useReachStore.getState().enabled).toBe(false);
  });

  it('the heatmap in the same link wins over reach', () => {
    open({ ...LINK, reach: REACH, layers: { ...LINK.layers, heatmap: true } });

    expect(useLayerStore.getState().layers.heatmap).toBe(true);
    expect(useReachStore.getState().enabled).toBe(false);
  });

  it('clears what belonged to the previous view', () => {
    const point = { lng: 13.4, lat: 52.5 };
    useFeatureStore.getState().selectFeature({
      type: 'districts', sourceLayerId: 'districts-fill', name: 'Mitte', coordinates: point, properties: {},
    });
    useHeatmapStore.getState().setClickOrigin(point);
    useGeoSearchStore.getState().setResult({ ...point, placeName: 'Berlin' });
    useRouteStore.getState().setEnabled(true);
    useRouteStore.getState().setOrigin(point);
    useReachStore.setState({ enabled: true, selectedCell: 'h2' });

    open(LINK);

    expect(useFeatureStore.getState().selectedFeature).toBeNull();
    expect(useHeatmapStore.getState().clickOrigin).toBeNull();
    expect(useGeoSearchStore.getState().result).toBeNull();
    expect(useRouteStore.getState()).toMatchObject({ enabled: false, origin: null });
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
