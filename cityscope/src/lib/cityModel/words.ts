/** What the comparison says about each city, kept pure so every word is tested. */

import { formatResidents, percent } from '../reach/copy';
import { NEED_IDS, REACH_MINUTES, REACH_NEEDS } from '../reach/model';
import type { NeedId, ReachMeta, ReachMinutes } from '../reach/model';

const COUNT_WORDS: Readonly<Record<number, string>> = { 3: 'three', 4: 'four', 5: 'five', 6: 'six' };

const PLURALS: Readonly<Record<NeedId, string>> = {
  sm: 'supermarkets',
  ph: 'pharmacies',
  dr: 'doctors',
  sc: 'schools',
  pk: 'parks',
  st: 'stations',
};

/** The words after a city's figure: "can walk to all six within 10 minutes". */
export function reachSentence(needs: readonly NeedId[], minutes: number): string {
  let what = `all ${COUNT_WORDS[needs.length] ?? needs.length}`;
  if (needs.length === 2) what = 'both';
  if (needs.length === 1) what = `a ${REACH_NEEDS.find((n) => n.id === needs[0])?.label.toLowerCase()}`;
  return `can walk to ${what} within ${minutes} minutes`;
}

/** "All 33 boroughs, 9.8 M residents": always beside the figure, because the cities cover very different areas. */
export function coverageWords({ coverage, residents }: Pick<ReachMeta, 'coverage' | 'residents'>): string {
  return `${coverage.charAt(0).toUpperCase()}${coverage.slice(1)}, ${formatResidents(residents)} residents`;
}

/** The chosen need the fewest residents can reach, or null for a single need, whose share is already the figure. */
export function hardestLine(perNeed: Record<NeedId, number>, needs: readonly NeedId[]): string | null {
  if (needs.length < 2) return null;
  const chosen = NEED_IDS.filter((id) => needs.includes(id));
  const hardest = chosen.reduce((worst, id) => (perNeed[id] < perNeed[worst] ? id : worst));
  return `Hardest to reach: ${PLURALS[hardest]}, ${percent(perNeed[hardest])}`;
}

/** The times both cities offer. A city still loading holds nothing back. */
export function commonStops(
  a: readonly ReachMinutes[] | undefined,
  b: readonly ReachMinutes[] | undefined,
): readonly ReachMinutes[] {
  if (!a || !b) return a ?? b ?? REACH_MINUTES;
  return a.filter((stop) => b.includes(stop));
}

/** The city to put beside this one: London, the largest, or Paris beside London, the starkest pair. */
export function partnerFor(cityId: string): string {
  return cityId === 'london' ? 'paris' : 'london';
}

/** The same for open supermarkets, which only four cities can answer: Munich, whose week changes most, or Paris beside Munich. */
export function clockPartnerFor(cityId: string): 'munich' | 'paris' {
  return cityId === 'munich' ? 'paris' : 'munich';
}

/** On a computer, under the city that took its place. */
export function replacedNote(name: string): string {
  return `In place of ${name}, where too few supermarkets list their hours`;
}

/** The same on a phone, once for both cities. Null when neither was replaced. */
export function replacedLine(swaps: readonly { from: string; to: string }[]): string | null {
  if (swaps.length === 0) return null;
  const one = swaps.length === 1;
  const names = (which: 'from' | 'to') => swaps.map((swap) => swap[which]).join(' and ');
  return `${names('from')} ${one ? 'lists' : 'list'} too few opening hours, so ${names('to')} ${one ? 'is' : 'are'} shown.`;
}
