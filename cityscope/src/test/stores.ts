import { useCityStore } from '../store/cityStore';
import { useClockStore } from '../store/clockStore';
import { useCompareStore } from '../store/compareStore';
import { useDrawStore } from '../store/drawStore';
import { useFeatureStore } from '../store/featureStore';
import { useGeoSearchStore } from '../store/geoSearchStore';
import { useHeatmapStore } from '../store/heatmapStore';
import { useIsochroneStore } from '../store/isochroneStore';
import { useLayerStore } from '../store/layerStore';
import { useMapStore } from '../store/mapStore';
import { useReachStore } from '../store/reachStore';
import { useRouteStore } from '../store/routeStore';
import { useUIStore } from '../store/uiStore';

/** The stores are module singletons, so without this one test's clicks would reach the next. */
export function resetStores(): void {
  useCityStore.setState(useCityStore.getInitialState(), true);
  useClockStore.setState(useClockStore.getInitialState(), true);
  useCompareStore.setState(useCompareStore.getInitialState(), true);
  useDrawStore.setState(useDrawStore.getInitialState(), true);
  useFeatureStore.setState(useFeatureStore.getInitialState(), true);
  useGeoSearchStore.setState(useGeoSearchStore.getInitialState(), true);
  useHeatmapStore.setState(useHeatmapStore.getInitialState(), true);
  useIsochroneStore.setState(useIsochroneStore.getInitialState(), true);
  useLayerStore.setState(useLayerStore.getInitialState(), true);
  useMapStore.setState(useMapStore.getInitialState(), true);
  useReachStore.setState(useReachStore.getInitialState(), true);
  useRouteStore.setState(useRouteStore.getInitialState(), true);
  useUIStore.setState(useUIStore.getInitialState(), true);
}
