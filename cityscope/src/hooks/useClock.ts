import { pickStop } from '../lib/reach/model';
import type { ReachMinutes } from '../lib/reach/model';
import { useCityStore } from '../store/cityStore';
import { useClockStore } from '../store/clockStore';
import { useReachStore } from '../store/reachStore';
import { useCityClock } from './useCityClock';
import type { CityClock } from './useCityClock';

export interface Clock extends CityClock {
  /** The chosen walking time, or the nearest one this city offers. */
  minutes: ReachMinutes;
}

/** The map's city, by the hour; fetched when the view is switched on. */
export function useClock(): Clock {
  const cityId = useCityStore((s) => s.selectedCity.id);
  const enabled = useClockStore((s) => s.enabled);
  const wanted = useReachStore((s) => s.minutes);
  const clock = useCityClock(cityId, enabled);
  return { ...clock, minutes: pickStop(clock.payload?.meta.stops ?? [], wanted) ?? wanted };
}
