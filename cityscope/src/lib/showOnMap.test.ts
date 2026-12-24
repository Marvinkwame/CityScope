import { afterEach, expect, it } from 'vitest';
import { useCityStore } from '../store/cityStore';
import { useClockStore } from '../store/clockStore';
import type { City } from '../store/cityStore';
import { useCompareStore } from '../store/compareStore';
import { useIsochroneStore } from '../store/isochroneStore';
import { useLayerStore } from '../store/layerStore';
import { useReachStore } from '../store/reachStore';
import { resetStores } from '../test/stores';
import { showOnMap } from './showOnMap';

afterEach(resetStores);

const LONDON: City = {
  id: 'london',
  name: 'London',
  country: 'United Kingdom',
  centerLng: -0.1276,
  centerLat: 51.5072,
  defaultZoom: 11,
  bounds: null,
};

it('shows a compared city on the map with the same time and needs, and closes the comparison', () => {
  useCompareStore.getState().openWith({ a: 'paris', b: 'london', minutes: 10, needs: ['sm', 'st'] });

  showOnMap(LONDON, { minutes: 10, needs: ['sm', 'st'] });

  expect(useCityStore.getState().selectedCity).toEqual(LONDON);
  expect(useReachStore.getState()).toMatchObject({ enabled: true, minutes: 10, needs: ['sm', 'st'] });
  expect(useCompareStore.getState().open).toBe(false);
});

it('keeps the selected block when that city is already on the map', () => {
  useCityStore.getState().setCity(LONDON);
  useReachStore.setState({ enabled: true, selectedCell: '89195da49b7ffff' });

  showOnMap(LONDON, { minutes: 10, needs: ['sm'] });

  expect(useReachStore.getState()).toMatchObject({ enabled: true, selectedCell: '89195da49b7ffff' });
});

it("shows a compared city's open supermarkets on the map at the same time", () => {
  const { layers, setLayers } = useLayerStore.getState();
  setLayers({ ...layers, heatmap: true });
  useReachStore.getState().setEnabled(true);
  useCompareStore.getState().openWith({ a: 'paris', b: 'london', minutes: 10, needs: ['sm'], slot: 100 });

  showOnMap(LONDON, { minutes: 10, needs: ['sm'], slot: 100 });

  expect(useCityStore.getState().selectedCity).toEqual(LONDON);
  expect(useClockStore.getState()).toMatchObject({ enabled: true, slot: 100, mapSlot: 100 });
  expect(useReachStore.getState()).toMatchObject({ enabled: false, minutes: 10 });
  expect(useLayerStore.getState().layers.heatmap).toBe(false);
  expect(useCompareStore.getState().open).toBe(false);
});

it('keeps the block selected in open supermarkets when that city is already on the map', () => {
  useCityStore.getState().setCity(LONDON);
  useClockStore.getState().open(20);
  useReachStore.setState({ selectedCell: '89195da49b7ffff' });

  showOnMap(LONDON, { minutes: 10, needs: ['sm'], slot: 100 });

  expect(useClockStore.getState()).toMatchObject({ enabled: true, slot: 100 });
  expect(useReachStore.getState().selectedCell).toBe('89195da49b7ffff');
});

it('turns off whatever Everyday reach cannot share the map with', () => {
  const { layers, setLayers } = useLayerStore.getState();
  setLayers({ ...layers, heatmap: true });
  useIsochroneStore.getState().setEnabled(true);

  showOnMap(LONDON, { minutes: 15, needs: ['sm'] });

  expect(useLayerStore.getState().layers.heatmap).toBe(false);
  expect(useIsochroneStore.getState().enabled).toBe(false);
});
