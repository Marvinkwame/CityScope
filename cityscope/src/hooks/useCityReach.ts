import { queryOptions, useQuery } from '@tanstack/react-query';
import type { UseQueryResult } from '@tanstack/react-query';
import { fetchReach, reachAvailability, shouldRetry } from '../lib/reach/api';
import type { ReachAvailability } from '../lib/reach/api';
import type { ReachPayload } from '../lib/reach/model';

const API_BASE = import.meta.env.VITE_API_URL ?? 'http://localhost:3001';

/**
 * A city's everyday reach payload (0.1 to 4.8 MB of GeoJSON), shared by the map
 * and the comparison. It stays cached until five minutes after its last reader
 * goes (TanStack's default `gcTime`, kept on purpose: holding every city's
 * parsed payload would cost too much memory). Structural sharing is off: it
 * would deep-compare every block on a refetch.
 */
export function cityReachQuery(cityId: string) {
  return queryOptions<ReachPayload, Error>({
    queryKey: ['reach', cityId],
    queryFn: () => fetchReach(API_BASE, cityId),
    staleTime: Infinity,
    retry: shouldRetry,
    structuralSharing: false,
    // Offline, TanStack would pause and say nothing. This way it fails, says so, and is fetched again once back online.
    networkMode: 'always',
    refetchOnReconnect: true,
  });
}

/** One city's payload, whatever the map is showing. */
export function useCityReach(cityId: string): UseQueryResult<ReachPayload, Error> & { availability: ReachAvailability } {
  const query = useQuery(cityReachQuery(cityId));
  const availability = reachAvailability({
    enabled: true,
    data: query.data,
    error: query.error,
    isFetching: query.isFetching,
  });
  return { ...query, availability };
}
