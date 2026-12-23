import { useQuery, useQueryClient } from '@tanstack/react-query';
import type { QueryClient } from '@tanstack/react-query';
import { HoursMismatchError, clockAvailability, fetchHours, shouldRetryClock } from '../lib/clock/api';
import type { ClockAvailability, ClockData } from '../lib/clock/api';
import type { HoursFile } from '../lib/clock/model';
import { belongsTo } from '../lib/clock/week';
import { fetchReach } from '../lib/reach/api';
import { pickStop } from '../lib/reach/model';
import type { ReachMinutes, ReachPayload } from '../lib/reach/model';
import { columnsFor } from '../lib/reach/summary';
import { useCityStore } from '../store/cityStore';
import { useClockStore } from '../store/clockStore';
import { useReachStore } from '../store/reachStore';
import { cityReachQuery } from './useCityReach';

const API_BASE = import.meta.env.VITE_API_URL ?? 'http://localhost:3001';

/**
 * A city's hours with the blocks they were built for. The blocks come from
 * Everyday reach's own cache, so the map keeps one copy whichever view is on.
 */
async function loadClock(queryClient: QueryClient, cityId: string): Promise<ClockData> {
  const hours = await fetchHours(API_BASE, cityId);
  if (!hours.enough) return { hours };

  const reach = cityReachQuery(cityId);
  // This query does the retrying; two layers of it would ask nine times.
  const payload = await queryClient.fetchQuery({ ...reach, retry: false });
  if (!payload.meta.passes || belongsTo(hours, columnsFor(payload.features))) return { hours, payload };

  // The browser may hold a day-old copy of either; fetch both past its cache, once.
  const [freshHours, freshPayload] = await Promise.all([
    fetchHours(API_BASE, cityId, 'reload'),
    fetchReach(API_BASE, cityId, 'reload'),
  ]);
  queryClient.setQueryData(reach.queryKey, freshPayload);
  if (!freshHours.enough) return { hours: freshHours };
  if (!belongsTo(freshHours, columnsFor(freshPayload.features))) throw new HoursMismatchError();
  return { hours: freshHours, payload: freshPayload };
}

export interface Clock {
  availability: ClockAvailability;
  hours: HoursFile | undefined;
  payload: ReachPayload | undefined;
  /** The chosen walking time, or the nearest one this city offers. */
  minutes: ReachMinutes;
  retry: () => void;
}

/** The map's city, by the hour; fetched when the view is switched on. */
export function useClock(): Clock {
  const cityId = useCityStore((s) => s.selectedCity.id);
  const enabled = useClockStore((s) => s.enabled);
  const wanted = useReachStore((s) => s.minutes);
  const queryClient = useQueryClient();

  const { data, error, refetch } = useQuery<ClockData, Error>({
    queryKey: ['clock', cityId],
    queryFn: () => loadClock(queryClient, cityId),
    enabled,
    staleTime: Infinity,
    retry: shouldRetryClock,
    structuralSharing: false,
    networkMode: 'always',
    refetchOnReconnect: true,
  });

  return {
    availability: clockAvailability({ enabled, data, error }),
    hours: data?.hours,
    payload: data?.payload,
    minutes: pickStop(data?.payload?.meta.stops ?? [], wanted) ?? wanted,
    retry: () => void refetch(),
  };
}
