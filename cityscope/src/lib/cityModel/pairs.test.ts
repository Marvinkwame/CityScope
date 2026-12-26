import { describe, expect, it } from 'vitest';
import { canAnswerByClock, pairByClock, pairRestored } from './pairs';
import type { Pair } from './pairs';

describe('canAnswerByClock', () => {
  it('knows the four cities with enough listed hours', () => {
    const all = ['amsterdam', 'berlin', 'london', 'munich', 'new-york', 'paris', 'sydney', 'tokyo'];
    expect(all.filter(canAnswerByClock)).toEqual(['amsterdam', 'berlin', 'munich', 'paris']);
  });
});

describe('pairByClock', () => {
  it.each<[Pair, Pair]>([
    [{ a: 'paris', b: 'london' }, { a: 'paris', b: 'munich' }],
    [{ a: 'london', b: 'paris' }, { a: 'munich', b: 'paris' }],
    [{ a: 'munich', b: 'tokyo' }, { a: 'munich', b: 'paris' }],
    [{ a: 'sydney', b: 'new-york' }, { a: 'paris', b: 'munich' }],
    [{ a: 'berlin', b: 'amsterdam' }, { a: 'berlin', b: 'amsterdam' }],
  ])('gives open supermarkets a pair that can answer: %o', (asked, given) => {
    expect(pairByClock(asked)).toEqual(given);
  });

  // Fails when Munich or Paris leaves the list, whose stand-ins then have to change too.
  it('never puts in a city that is not on the list itself', () => {
    const ids = ['amsterdam', 'berlin', 'london', 'munich', 'new-york', 'paris', 'sydney', 'tokyo'];
    for (const a of ids) {
      for (const b of ids.filter((id) => id !== a)) {
        const pair = pairByClock({ a, b });
        expect([a, b, canAnswerByClock(pair.a), canAnswerByClock(pair.b)]).toEqual([a, b, true, true]);
        expect(pair.a).not.toBe(pair.b);
      }
    }
  });
});

describe('pairRestored', () => {
  it.each<[Pair, Partial<Pair>, Pair]>([
    [{ a: 'paris', b: 'munich' }, { b: 'london' }, { a: 'paris', b: 'london' }],
    [{ a: 'paris', b: 'munich' }, { a: 'sydney', b: 'tokyo' }, { a: 'sydney', b: 'tokyo' }],
    [{ a: 'london', b: 'munich' }, { b: 'london' }, { a: 'london', b: 'munich' }],
    [{ a: 'paris', b: 'munich' }, {}, { a: 'paris', b: 'munich' }],
  ])('puts back what was replaced, but never beside itself: %o with %o', (pair, replaced, given) => {
    expect(pairRestored(pair, replaced)).toEqual(given);
  });
});
