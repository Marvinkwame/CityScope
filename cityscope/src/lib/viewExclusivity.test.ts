import { afterEach, describe, expect, it } from 'vitest';
import { useClockStore } from '../store/clockStore';
import { useDrawStore } from '../store/drawStore';
import { useFeatureStore } from '../store/featureStore';
import type { SelectedFeature } from '../store/featureStore';
import { useHeatmapStore } from '../store/heatmapStore';
import { useIsochroneStore } from '../store/isochroneStore';
import { useLayerStore } from '../store/layerStore';
import { useReachStore } from '../store/reachStore';
import { useRouteStore } from '../store/routeStore';
import { resetStores } from '../test/stores';
import { clearBlockViews, clearForBlockView } from './viewExclusivity';

const FEATURE: SelectedFeature = {
  type: 'buildings',
  sourceLayerId: 'building',
  name: 'Hall',
  coordinates: { lng: 1, lat: 2 },
  properties: {},
};

afterEach(resetStores);

describe('clearForBlockView', () => {
  it('turns off the heatmap and every tool', () => {
    useIsochroneStore.setState({ enabled: true });
    useRouteStore.setState({ enabled: true });
    useDrawStore.setState({ enabled: true });
    useLayerStore.setState({ layers: { roads: true, buildings: true, districts: true, heatmap: true } });
    useHeatmapStore.setState({ clickOrigin: { lng: 1, lat: 2 } });
    useFeatureStore.setState({ selectedFeature: FEATURE });

    clearForBlockView();

    expect(useIsochroneStore.getState().enabled).toBe(false);
    expect(useRouteStore.getState().enabled).toBe(false);
    expect(useDrawStore.getState().enabled).toBe(false);
    expect(useLayerStore.getState().layers.heatmap).toBe(false);
    expect(useHeatmapStore.getState().clickOrigin).toBeNull();
    expect(useFeatureStore.getState().selectedFeature).toBeNull();
  });

  it('leaves the other layers as they were', () => {
    useLayerStore.setState({ layers: { roads: false, buildings: true, districts: true, heatmap: true } });
    clearForBlockView();
    expect(useLayerStore.getState().layers).toEqual({
      roads: false,
      buildings: true,
      districts: true,
      heatmap: false,
    });
  });

  it('turns off the other block view and drops its block, but keeps the walking time they share', () => {
    useReachStore.setState({ enabled: true, minutes: 10, selectedCell: 'h1' });
    useClockStore.getState().open(316);

    clearForBlockView();

    expect(useReachStore.getState()).toMatchObject({ enabled: false, minutes: 10, selectedCell: null });
    expect(useClockStore.getState().enabled).toBe(false);
  });
});

describe('clearBlockViews', () => {
  it('turns Everyday reach off and leaves the heatmap alone', () => {
    useReachStore.setState({ enabled: true });
    useLayerStore.setState({ layers: { roads: true, buildings: true, districts: false, heatmap: true } });
    useHeatmapStore.setState({ clickOrigin: { lng: 1, lat: 2 } });

    clearBlockViews();

    expect(useReachStore.getState().enabled).toBe(false);
    expect(useLayerStore.getState().layers.heatmap).toBe(true);
    expect(useHeatmapStore.getState().clickOrigin).toEqual({ lng: 1, lat: 2 });
  });

  it('turns the clock off with its block', () => {
    useClockStore.getState().open(316);
    useReachStore.getState().selectCell('h1');

    clearBlockViews();

    expect(useClockStore.getState().enabled).toBe(false);
    expect(useReachStore.getState().selectedCell).toBeNull();
  });
});
