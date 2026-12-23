import { describe, it, expect } from 'vitest';
import { decodeState, effectiveClock, effectiveReach, encodeState } from './shareCodec';
import { EXAMPLES } from './examples';
import { NEED_IDS } from './reach/model';

describe('EXAMPLES', () => {
  // The decoder is strict about tool contents and drops an invalid tool
  // silently, so a typo in a hand-written example would only surface at
  // runtime as an example that "does nothing".
  it.each(EXAMPLES.map((e) => [e.id, e] as const))(
    '%s round-trips through the share codec unchanged',
    (_id, example) => {
      expect(decodeState(encodeState(example.state))).toEqual(example.state);
    },
  );

  it('has unique ids', () => {
    const ids = EXAMPLES.map((e) => e.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('keeps POI counts out of the kickers, which would go stale on a re-seed', () => {
    for (const e of EXAMPLES) expect(e.kicker).not.toMatch(/\d/);
  });

  it('has one example that opens Everyday reach', () => {
    const reach = EXAMPLES.filter((e) => effectiveReach(e.state));
    expect(reach.map((e) => e.id)).toEqual(['tokyo-reach']);
  });

  it('has one example that opens the clock, on a Sunday afternoon', () => {
    const timed = EXAMPLES.filter((e) => effectiveClock(e.state));
    expect(timed.map((e) => e.id)).toEqual(['berlin-sunday']);
    expect(timed[0].state.clock).toEqual({ s: 316, t: 15 });
  });

  it('has one example that compares two cities, at the time that tells them apart most', () => {
    const compared = EXAMPLES.filter((e) => e.state.compare);
    expect(compared.map((e) => e.id)).toEqual(['paris-london']);
    expect(compared[0].state.compare).toEqual({ a: 'paris', b: 'london', t: 10, n: NEED_IDS });
  });
});
