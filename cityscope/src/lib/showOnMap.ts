import { useCityStore } from '../store/cityStore';
import type { City } from '../store/cityStore';
import { useClockStore } from '../store/clockStore';
import { useCompareStore } from '../store/compareStore';
import type { Comparison } from '../store/compareStore';
import { useReachStore } from '../store/reachStore';
import { clearForBlockView } from './viewExclusivity';

/** Leaves the comparison for one of its cities on the map, with the same question asked of it. */
export function showOnMap(city: City, { minutes, needs, slot }: Pick<Comparison, 'minutes' | 'needs' | 'slot'>): void {
  const { enabled, selectedCell } = useReachStore.getState();
  const asked = slot === undefined ? enabled : useClockStore.getState().enabled;
  const back = asked && city.id === useCityStore.getState().selectedCity.id;

  clearForBlockView();
  useCityStore.getState().setCity(city);
  const reach = useReachStore.getState();
  reach.setMinutes(minutes);
  if (slot === undefined) {
    reach.setNeeds(needs);
    reach.setEnabled(true);
  } else {
    useClockStore.getState().open(slot);
  }
  // Coming back to the city that was on the map finds its block still selected.
  if (back) reach.selectCell(selectedCell);
  useCompareStore.getState().close();
}
