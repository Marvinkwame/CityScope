import { useQuery, useQueryClient } from '@tanstack/react-query';
import type { City } from '../store/cityStore';

const API_BASE = import.meta.env.VITE_API_URL ?? 'http://localhost:3001';

async function fetchCities(): Promise<City[]> {
  const res = await fetch(`${API_BASE}/api/cities`);
  if (!res.ok) throw new Error(`Failed to fetch cities: ${res.status}`);
  return res.json() as Promise<City[]>;
}

const QUERY_KEY = ['cities'] as const;

export function useCities() {
  return useQuery({
    queryKey: QUERY_KEY,
    queryFn: fetchCities,
    staleTime: Infinity,
  });
}

/** Asks for the city list again if it failed, and does nothing otherwise. */
export function useRetryFailedCities(): () => void {
  const queryClient = useQueryClient();
  return () =>
    void queryClient.refetchQueries({ queryKey: QUERY_KEY, predicate: (query) => query.state.status === 'error' });
}
