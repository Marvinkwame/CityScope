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
