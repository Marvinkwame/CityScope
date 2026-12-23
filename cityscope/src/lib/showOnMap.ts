import { useCityStore } from '../store/cityStore';
import type { City } from '../store/cityStore';
import { useCompareStore } from '../store/compareStore';
import type { Comparison } from '../store/compareStore';
import { useReachStore } from '../store/reachStore';
import { clearForBlockView } from './viewExclusivity';

/** Leaves the comparison for one of its cities on the map, with the same question asked of it. */
export function showOnMap(city: City, { minutes, needs }: Pick<Comparison, 'minutes' | 'needs'>): void {
  const before = useReachStore.getState();
  const back = before.enabled && city.id === useCityStore.getState().selectedCity.id;

  clearForBlockView();
  useCityStore.getState().setCity(city);
  const reach = useReachStore.getState();
  reach.setMinutes(minutes);
  reach.setNeeds(needs);
  reach.setEnabled(true);
  // Coming back to the city that was on the map finds its block still selected.
  if (back) reach.selectCell(before.selectedCell);
  useCompareStore.getState().close();
}
