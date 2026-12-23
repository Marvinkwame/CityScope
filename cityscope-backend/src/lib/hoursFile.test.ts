import { describe, expect, it } from 'vitest';
import { buildHoursFile, firstMismatch, shortlist } from './hoursFile';
import type { HoursFileInput, HoursShop } from './hoursFile';
import { readWeek } from './openingHours';

function shop(name: string | null, hours: string | null): HoursShop {
  return { name, lng: 13.4000049, lat: 52.5, week: hours === null ? null : readWeek(hours) };
}

const near = (...metres: [shop: number, metres: number][]) => metres.map(([s, m]) => ({ shop: s, metres: m }));

const WEEKDAYS = 'Mo-Sa 08:00-20:00';
const EVERY_DAY = 'Mo-Su 08:00-20:00';
const SUNDAY_14 = 6 * 48 + 28;

describe('shortlist', () => {
  const shops = [shop('A', WEEKDAYS), shop('B', EVERY_DAY), shop('C', WEEKDAYS), shop('D', null), shop('E', null)];

  it('keeps a further shop only when it opens at a time no nearer one does, and the nearest without hours', () => {
    expect(shortlist(near([3, 50], [0, 100], [1, 200], [2, 300], [4, 400]), shops)).toEqual({
      listed: near([0, 100], [1, 200]),
      unlisted: { shop: 3, metres: 50 },
    });
  });

  it('keeps the nearest shop with hours even when it is only open between two half hours', () => {
    const odd = [shop('Odd', 'Mo 10:05-10:25'), shop('B', EVERY_DAY)];
    expect(shortlist(near([0, 100], [1, 200]), odd).listed).toEqual(near([0, 100], [1, 200]));
    // Further away than another with hours, it would add nothing.
    expect(shortlist(near([1, 100], [0, 200]), odd).listed).toEqual(near([1, 100]));
  });

  it('has nothing to keep where no shop is near', () => {
    expect(shortlist([], shops)).toEqual({ listed: [], unlisted: null });
  });
});

const BASE: Omit<HoursFileInput, 'shops' | 'near'> = {
  city: 'berlin',
  cityName: 'Berlin',
  timeZone: 'Europe/Berlin',
  hoursAsOf: '2026-10-20T12:00:00Z',
  limitMetres: 1900,
};

describe('buildHoursFile', () => {
  it('holds each block’s shops, with equal weeks stored once', () => {
    const shops = [shop('Far', EVERY_DAY), shop('A', WEEKDAYS), shop(null, null), shop('B', EVERY_DAY), shop('C', EVERY_DAY)];
    const file = buildHoursFile({
      ...BASE,
      shops,
      // The first shop is near no block, so it is neither counted nor stored.
      near: [near([1, 100], [2, 150], [3, 200]), near([4, 90]), []],
    });
    if (!file.enough) throw new Error('expected enough hours');
    expect(file).toMatchObject({ ...BASE, enough: true, supermarkets: 4, listedShare: 0.75 });
    expect(file.weeks).toHaveLength(2);
    expect(file.weeks[0].slice(0, 4)).toEqual([480, 1200, 1920, 2640]);
    expect(file.shops).toEqual([
      ['A', 13.4, 52.5, 0],
      ['B', 13.4, 52.5, 1],
      [null, 13.4, 52.5, -1],
      ['C', 13.4, 52.5, 1],
    ]);
    expect(file.blocks).toEqual([
      [[0, 100, 1, 200], [2, 150]],
      [[3, 90], []],
      [[], []],
    ]);
  });

  it('gives the share of listed shops open at each half hour', () => {
    const file = buildHoursFile({
      ...BASE,
      shops: [shop('A', WEEKDAYS), shop('B', EVERY_DAY), shop('C', WEEKDAYS)],
      near: [near([0, 100], [1, 200], [2, 300])],
    });
    if (!file.enough) throw new Error('expected enough hours');
    expect(file.openShare).toHaveLength(336);
    expect(file.openShare[SUNDAY_14]).toBe(0.3333);
    expect(file.openShare[28]).toBe(1);
    expect(file.openShare[0]).toBe(0);
  });

  it('says only how many list their hours when fewer than three in four do', () => {
    const file = buildHoursFile({
      ...BASE,
      shops: [shop('A', WEEKDAYS), shop('B', EVERY_DAY), shop('C', null), shop('D', null)],
      near: [near([0, 100], [1, 200], [2, 300], [3, 400])],
    });
    expect(file).toEqual({
      city: 'berlin',
      cityName: 'Berlin',
      timeZone: 'Europe/Berlin',
      hoursAsOf: '2026-10-20T12:00:00Z',
      supermarkets: 4,
      listedShare: 0.5,
      enough: false,
    });
  });

  it('has not enough hours where there is no supermarket at all', () => {
    expect(buildHoursFile({ ...BASE, shops: [], near: [[]] })).toMatchObject({ enough: false, listedShare: 0 });
  });
});

describe('firstMismatch', () => {
  const found = [near([0, 100], [1, 200]), near([1, 300]), []];

  it('is null when every nearest shop is at Everyday reach’s metres, or both are past the limit', () => {
    expect(firstMismatch(found, [100, 300, 1901], 1900)).toBeNull();
    expect(firstMismatch(found, [100, 300, 65535], 1900)).toBeNull();
  });

  it('names the first block that differs', () => {
    expect(firstMismatch(found, [100, 301, 1901], 1900)).toBe(1);
    // Everyday reach has one just within the limit, and none was found.
    expect(firstMismatch(found, [100, 300, 1900], 1900)).toBe(2);
    // One was found where Everyday reach has none within the limit.
    expect(firstMismatch(found, [2000, 300, 1901], 1900)).toBe(0);
  });
});
