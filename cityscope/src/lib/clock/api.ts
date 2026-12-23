import { ReachNotBuiltError } from '../reach/api';
import type { ReachPayload } from '../reach/model';
import type { HoursFile } from './model';

/** The city has no stored opening hours (the API answered 404). Normal, not a failure. */
export class HoursNotBuiltError extends Error {
  constructor() {
    super('No opening hours for this city');
    this.name = 'HoursNotBuiltError';
  }
}

/** The hours were built for other blocks than the city's, even when both are fetched afresh. */
export class HoursMismatchError extends Error {
  constructor() {
    super("The opening hours do not belong to the city's blocks");
    this.name = 'HoursMismatchError';
  }
}

export async function fetchHours(
  apiBase: string,
  cityId: string,
  cache: RequestCache = 'default',
): Promise<HoursFile> {
  const res = await fetch(`${apiBase}/api/cities/${cityId}/hours`, { cache });
  if (res.status === 404) throw new HoursNotBuiltError();
  if (!res.ok) throw new Error(`Failed to fetch opening hours: ${res.status}`);
  return res.json() as Promise<HoursFile>;
}

/** Neither a missing file nor two that don't belong together will change on a retry; anything else gets two more tries. */
export function shouldRetryClock(failureCount: number, error: unknown): boolean {
  if (error instanceof HoursNotBuiltError || error instanceof ReachNotBuiltError) return false;
  if (error instanceof HoursMismatchError) return false;
  return failureCount < 2;
}

/** A city's hours, and the blocks they belong to when there are enough hours to answer. */
export interface ClockData {
  hours: HoursFile;
  payload?: ReachPayload;
}

export type ClockAvailability = 'off' | 'loading' | 'ready' | 'not-built' | 'too-few' | 'error';

export function clockAvailability(q: {
  enabled: boolean;
  data: ClockData | undefined;
  error: unknown;
}): ClockAvailability {
  if (!q.enabled) return 'off';
  if (q.data) {
    if (!q.data.hours.enough) return 'too-few';
    return q.data.payload?.meta.passes ? 'ready' : 'not-built';
  }
  if (q.error instanceof HoursNotBuiltError || q.error instanceof ReachNotBuiltError) return 'not-built';
  return q.error ? 'error' : 'loading';
}
