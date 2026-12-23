import { useClockStore } from '../store/clockStore';
import { useDrawStore } from '../store/drawStore';
import { useFeatureStore } from '../store/featureStore';
import { useHeatmapStore } from '../store/heatmapStore';
import { useIsochroneStore } from '../store/isochroneStore';
import { useLayerStore } from '../store/layerStore';
import { useReachStore } from '../store/reachStore';
import { useRouteStore } from '../store/routeStore';

/**
 * Called when a tool or the heatmap turns on, so the blocks never share the
 * map. Turning Everyday reach off drops the selected block for both views.
 */
export function clearBlockViews(): void {
  useReachStore.getState().setEnabled(false);
  useClockStore.getState().close();
}

/**
 * Called before Everyday reach or the clock turns on. Each colours the blocks
 * and owns the whole map: the other one, the heatmap and the three tools go off.
 */
export function clearForBlockView(): void {
  clearBlockViews();
  useIsochroneStore.getState().setEnabled(false);
  useRouteStore.getState().setEnabled(false);
  useDrawStore.getState().setEnabled(false);
  const { layers, setLayers } = useLayerStore.getState();
  setLayers({ ...layers, heatmap: false });
  useHeatmapStore.getState().setClickOrigin(null);
  useFeatureStore.getState().clearFeature();
}
