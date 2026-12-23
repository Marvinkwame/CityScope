import { useCityStore } from '../store/cityStore';
import type { City } from '../store/cityStore';
import { useCompareStore } from '../store/compareStore';
import type { Comparison } from '../store/compareStore';
import { useReachStore } from '../store/reachStore';
import { clearForBlockView } from './viewExclusivity';

/** Leaves the comparison for one of its cities on the map, with the same question asked of it. */
export function showOnMap(city: City, { minutes, needs }: Pick<Comparison, 'minutes' | 'needs'>): void {
  clearForBlockView();
  useCityStore.getState().setCity(city);
  const reach = useReachStore.getState();
  reach.setMinutes(minutes);
  reach.setNeeds(needs);
  reach.setEnabled(true);
  useCompareStore.getState().close();
}
