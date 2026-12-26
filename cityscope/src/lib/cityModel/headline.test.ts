import { describe, expect, it } from 'vitest';
import { SLOTS } from '../clock/model';
import { NEED_IDS, REACH_MINUTES } from '../reach/model';
import type { NeedId, ReachMinutes } from '../reach/model';
import { clockHeadline, clockRoom, needsHeadline, needsRoom, plain } from './headline';

const SUN_14 = 316;
const PARIS = { name: 'Paris', share: 0.99, tooFew: false };
const MUNICH = { name: 'Munich', share: 0.09, tooFew: false };
const LONDON = { name: 'London', share: null, tooFew: true };
const NEW_YORK = { name: 'New York', share: null, tooFew: true };
const loading = <T extends object>(city: T) => ({ ...city, share: null });

describe('clockHeadline', () => {
  const clock = { slot: SUN_14, minutes: 15 as ReachMinutes | null, brief: false };

  it.each([
    [
      'both cities at that time',
      { ...clock, cities: [PARIS, MUNICH] },
      'On Sunday at 14:00, at least 99% of people in Paris and 9% in Munich can walk to an open supermarket within 15 minutes.',
    ],
    [
      'nothing of the walking time where a menu says it',
      { ...clock, minutes: null, cities: [PARIS, MUNICH] },
      'On Sunday at 14:00, at least 99% of people in Paris and 9% in Munich can walk to an open supermarket.',
    ],
    [
      'only the city it knows, while the other loads',
      { ...clock, cities: [loading(PARIS), MUNICH] },
      'On Sunday at 14:00, at least 9% of people in Munich can walk to an open supermarket within 15 minutes.',
    ],
    [
      "why a city isn't in it",
      { ...clock, cities: [PARIS, LONDON] },
      'On Sunday at 14:00, at least 99% of people in Paris can walk to an open supermarket within 15 minutes. London lists too few opening hours to say.',
    ],
    [
      'no reason where room is short',
      { ...clock, brief: true, cities: [PARIS, LONDON] },
      'On Sunday at 14:00, at least 99% of people in Paris can walk to an open supermarket within 15 minutes.',
    ],
    [
      'the question while both load',
      { ...clock, cities: [loading(PARIS), loading(MUNICH)] },
      'Who can walk to an open supermarket within 15 minutes?',
    ],
    [
      'why neither can answer',
      { ...clock, cities: [LONDON, NEW_YORK] },
      'Who can walk to an open supermarket within 15 minutes? London and New York list too few opening hours to say.',
    ],
  ])('says %s', (_what, asked, sentence) => {
    expect(plain(clockHeadline(asked))).toBe(sentence);
  });

  it('marks the time, the figures and the walking time, for their colours and the menu', () => {
    const parts = clockHeadline({ ...clock, cities: [PARIS, MUNICH] });
    expect(parts.filter((part) => typeof part !== 'string')).toEqual([
      { time: 'Sunday at 14:00' },
      { figure: '99%' },
      { figure: '9%' },
      { minutes: 15 },
    ]);
  });
});

describe('needsHeadline', () => {
  const cities = [
    { name: 'Paris', share: 0.95 },
    { name: 'London', share: 0.33 },
  ];
  const said = 'Paris and 33% in London can walk to';

  it.each<[readonly NeedId[], string]>([
    [NEED_IDS, `95% of people in ${said} all six everyday needs within 10 minutes.`],
    [['sm', 'ph', 'dr', 'sc'], `95% of people in ${said} all four chosen needs within 10 minutes.`],
    [['pk', 'sm'], `95% of people in ${said} a supermarket and a park within 10 minutes.`],
    [['sm'], `95% of people in ${said} a supermarket within 10 minutes.`],
  ])('says what %j come to', (needs, sentence) => {
    expect(plain(needsHeadline({ needs, minutes: 10, cities }))).toBe(sentence);
  });

  it('asks the question until a city is known', () => {
    const none = cities.map((city) => ({ ...city, share: null }));
    expect(plain(needsHeadline({ needs: NEED_IDS, minutes: 10, cities: none }))).toBe(
      'Who can walk to all six everyday needs within 10 minutes?',
    );
  });
});

describe('the room a sentence needs', () => {
  const SHARES = [null, 0, 0.001, 0.09, 0.5, 0.994, 0.996, 1];
  const longest = (sentences: readonly string[]) => Math.max(...sentences.map((said) => said.length));

  it("is the longest it gets while its time and figures change, so the models don't move", () => {
    const question = { slot: SUN_14, minutes: 15 as const, brief: false };
    const said = Array.from({ length: SLOTS }, (_, slot) =>
      SHARES.map((share) => plain(clockHeadline({ ...question, slot, cities: [{ ...PARIS, share }, MUNICH] }))),
    ).flat();
    const room = plain(clockRoom({ ...question, cities: [loading(PARIS), MUNICH] }));
    expect(room).toMatch(/^On Wednesday at .*Paris and .*Munich/);
    expect(room.length).toBeGreaterThanOrEqual(longest(said));
  });

  it("counts why a city can't answer", () => {
    const room = plain(clockRoom({ slot: SUN_14, minutes: 15, brief: false, cities: [PARIS, LONDON] }));
    expect(room).toMatch(/ of people in Paris can walk .* London lists too few opening hours to say\.$/);
  });

  it('holds for Everyday needs as its times play', () => {
    const cities = [{ name: 'Paris', share: null }, { name: 'London', share: 0.33 }];
    const said = REACH_MINUTES.flatMap((minutes) =>
      SHARES.map((share) =>
        plain(needsHeadline({ needs: NEED_IDS, minutes, cities: cities.map((city) => ({ ...city, share })) })),
      ),
    );
    expect(plain(needsRoom({ needs: NEED_IDS, minutes: 5, cities })).length).toBeGreaterThanOrEqual(longest(said));
  });
});
