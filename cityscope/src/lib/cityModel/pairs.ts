/** Which cities open supermarkets can be asked of, and what stands in for the others. */

import { clockPartnerFor } from './words';

/** The two cities compared, by id. */
export interface Pair {
  a: string;
  b: string;
}

/**
 * The cities whose supermarkets list enough opening hours. The question has to
 * know them before any hours have loaded, so check this list whenever
 * `hours:build` has run: each city's `enough` says what it should be. If Munich
 * or Paris ever leaves it, the stand-ins below and in `clockPartnerFor` must
 * change too. A city wrongly listed here still says for itself that it can't
 * answer.
 */
const CLOCK_CITIES: readonly string[] = ['amsterdam', 'berlin', 'munich', 'paris'];

export function canAnswerByClock(cityId: string): boolean {
  return CLOCK_CITIES.includes(cityId);
}

/** The pair to ask about open supermarkets, with a stand-in for each city that can't answer. */
export function pairByClock({ a, b }: Pair): Pair {
  if (!canAnswerByClock(a) && !canAnswerByClock(b)) return { a: 'paris', b: 'munich' };
  if (!canAnswerByClock(a)) return { a: clockPartnerFor(b), b };
  if (!canAnswerByClock(b)) return { a, b: clockPartnerFor(a) };
  return { a, b };
}

/** The pair with the replaced cities back, unless one would then stand beside itself. */
export function pairRestored({ a, b }: Pair, replaced: Partial<Pair>): Pair {
  const restored = { a, b, ...replaced };
  return restored.a === restored.b ? { a, b } : restored;
}
