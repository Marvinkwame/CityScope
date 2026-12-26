/** The comparison's answer in one sentence, as plain data, so each colour and the menu inside it are a component's business. */

import { slotWords } from '../clock/copy';
import { DAY_SLOTS } from '../clock/model';
import { percent } from '../reach/copy';
import { NEED_IDS, REACH_NEEDS } from '../reach/model';
import type { NeedId, ReachMinutes } from '../reach/model';

/** Plain words, or something the sentence points out: the time asked about, a figure, or the walking time. */
export type Part = string | { time: string } | { figure: string } | { minutes: ReachMinutes };

interface Said {
  name: string;
  /** Null while it isn't known, or can't be. */
  share: number | null;
}

/** "99% of people in Paris and 9% in Munich", or null while neither is known. */
function peopleIn(cities: readonly Said[]): Part[] | null {
  const known = cities.flatMap(({ name, share }) => (share === null ? [] : [{ name, figure: percent(share) }]));
  if (known.length === 0) return null;
  return known.flatMap(({ name, figure }, i): Part[] =>
    i === 0 ? [{ figure }, ` of people in ${name}`] : [' and ', { figure }, ` in ${name}`],
  );
}

interface ClockQuestion {
  slot: number;
  /** Null where a menu below says it. */
  minutes: ReachMinutes | null;
  cities: readonly (Said & { tooFew: boolean })[];
  /** Leaves out why a city can't answer, which its half says. */
  brief: boolean;
}

/** Who can walk to an open supermarket at that time: "at least" always, so the words hold still while the time changes. */
export function clockHeadline({ slot, minutes, cities, brief }: ClockQuestion): Part[] {
  const people = peopleIn(cities);
  const walk: Part[] = [' can walk to an open supermarket', ...(minutes === null ? [] : [' within ', { minutes }])];
  const answer: Part[] = people
    ? ['On ', { time: slotWords(slot, 'long').replace(' ', ' at ') }, ', at least ', ...people, ...walk, '.']
    : ['Who', ...walk, '?'];

  const silent = cities.filter(({ tooFew }) => tooFew).map(({ name }) => name);
  if (brief || silent.length === 0) return answer;
  return [...answer, ` ${silent.join(' and ')} ${silent.length === 1 ? 'lists' : 'list'} too few opening hours to say.`];
}

/** The longest time of the week and the longest figure, for the room a sentence needs. */
const LONGEST_SLOT = 2 * DAY_SLOTS + 40;
const LONGEST_SHARE = 0.996;

/** The sentence at its longest while its time and figures change, with both cities known. */
export function clockRoom(question: ClockQuestion): Part[] {
  const cities = question.cities.map((city) => (city.tooFew ? city : { ...city, share: LONGEST_SHARE }));
  return clockHeadline({ ...question, slot: LONGEST_SLOT, cities });
}

const COUNT_WORDS: Readonly<Record<number, string>> = { 3: 'three', 4: 'four', 5: 'five' };

/** "all six everyday needs", "all four chosen needs", "a supermarket and a park". */
function needsWords(needs: readonly NeedId[]): string {
  if (needs.length === NEED_IDS.length) return 'all six everyday needs';
  if (needs.length > 2) return `all ${COUNT_WORDS[needs.length]} chosen needs`;
  return REACH_NEEDS.filter(({ id }) => needs.includes(id))
    .map(({ label }) => `a ${label.toLowerCase()}`)
    .join(' and ');
}

interface NeedsQuestion {
  needs: readonly NeedId[];
  minutes: ReachMinutes;
  cities: readonly Said[];
}

/** Who can walk to everything chosen. */
export function needsHeadline({ needs, minutes, cities }: NeedsQuestion): Part[] {
  const people = peopleIn(cities);
  const walk: Part[] = [` can walk to ${needsWords(needs)} within `, { minutes }];
  return people ? [...people, ...walk, '.'] : ['Who', ...walk, '?'];
}

/** The same at its longest while its times play. */
export function needsRoom(question: NeedsQuestion): Part[] {
  const cities = question.cities.map((city) => ({ ...city, share: LONGEST_SHARE }));
  return needsHeadline({ ...question, minutes: 20, cities });
}

/** The parts as one plain sentence. */
export function plain(parts: readonly Part[]): string {
  return parts
    .map((part) => {
      if (typeof part === 'string') return part;
      if ('time' in part) return part.time;
      return 'figure' in part ? part.figure : `${part.minutes} minutes`;
    })
    .join('');
}
