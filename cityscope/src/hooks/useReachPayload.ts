import { useQuery } from '@tanstack/react-query';
import type { UseQueryResult } from '@tanstack/react-query';
import { useCityStore } from '../store/cityStore';
import { useReachStore } from '../store/reachStore';
import { reachAvailability } from '../lib/reach/api';
import type { ReachAvailability } from '../lib/reach/api';
import type { ReachPayload } from '../lib/reach/model';
import { cityReachQuery } from './useCityReach';

/** The payload of the map's city, fetched when the layer is switched on. */
export function useReachPayload(): UseQueryResult<ReachPayload, Error> & { availability: ReachAvailability } {
  const cityId = useCityStore((s) => s.selectedCity.id);
  const enabled = useReachStore((s) => s.enabled);

  const query = useQuery({ ...cityReachQuery(cityId), enabled });

  const availability = reachAvailability({
    enabled,
    data: query.data,
    error: query.error,
    isFetching: query.isFetching,
  });
  return { ...query, availability };
}
