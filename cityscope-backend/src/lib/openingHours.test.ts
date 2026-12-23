import { describe, expect, it } from 'vitest';
import { isOpenAt, readWeek } from './openingHours';

/** A span on one day (Monday is 0), from minutes after its midnight. */
const day = (d: number, start: number, end: number): [number, number] => [d * 1440 + start, d * 1440 + end];

describe('readWeek', () => {
  it('reads a range of days and a day off', () => {
    expect(readWeek('Mo-Sa 07:00-22:00; Su off')).toEqual([0, 1, 2, 3, 4, 5].map((d) => day(d, 420, 1320)));
    expect(readWeek('Mo-Sa 07:00-22:00; Su closed')).toEqual([0, 1, 2, 3, 4, 5].map((d) => day(d, 420, 1320)));
  });

  it('reads always open as one span', () => {
    expect(readWeek('24/7')).toEqual([[0, 10080]]);
    expect(readWeek('00:00-24:00')).toEqual([[0, 10080]]);
    expect(readWeek('Mo-Su 00:00-24:00')).toEqual([[0, 10080]]);
  });

  it('lets a semicolon replace the hours of the days it names', () => {
    expect(readWeek('Mo-Su 08:00-20:00; We 10:00-12:00')?.[2]).toEqual(day(2, 600, 720));
    expect(readWeek('24/7; Su off')).toEqual([[0, 8640]]);
  });

  it('lets a comma before a day add to them', () => {
    expect(readWeek('Mo-Sa 08:00-20:00, Su 10:00-16:00')).toHaveLength(7);
    expect(readWeek('Mo 08:00-12:00, Mo 11:00-15:00')).toEqual([day(0, 480, 900)]);
  });

  it('reads a comma before a time as another span of the same days', () => {
    expect(readWeek('Mo 08:00-12:00, 14:00-18:00')).toEqual([day(0, 480, 720), day(0, 840, 1080)]);
    expect(readWeek('Mo,Tu 08:00-12:00,14:00-18:00')).toHaveLength(4);
  });

  it('reads hours without days as every day', () => {
    expect(readWeek('08:00-20:00')).toEqual([0, 1, 2, 3, 4, 5, 6].map((d) => day(d, 480, 1200)));
  });

  it('wraps a range of days around the week', () => {
    expect(readWeek('Sa-Mo 10:00-12:00')).toEqual([day(0, 600, 720), day(5, 600, 720), day(6, 600, 720)]);
  });

  it('carries hours past midnight into the next day, and Sunday’s into Monday', () => {
    expect(readWeek('Su 22:00-02:00')).toEqual([
      [0, 120],
      [9960, 10080],
    ]);
  });

  it('keeps the last hours of a night whose next day has its own rule', () => {
    expect(readWeek('Fr 20:00-02:00; Sa 10:00-18:00')).toEqual([[6960, 7320], day(5, 600, 1080)]);
  });

  it('skips rules for holidays, and holidays inside a list of days', () => {
    const plain = readWeek('Mo-Sa 08:00-20:00');
    expect(plain).toHaveLength(6);
    for (const text of [
      'Mo-Sa 08:00-20:00; PH off',
      'Mo-Sa 08:00-20:00, PH off',
      'Mo-Sa,PH 08:00-20:00',
      'PH,Mo-Sa 08:00-20:00',
      'Mo-Sa 08:00-20:00; PH,Su off',
      'Mo-Sa 08:00-20:00; PH,SH 10:00-12:00',
      'SH Mo-Fr 09:00-12:00; Mo-Sa 08:00-20:00',
    ]) {
      expect(readWeek(text), text).toEqual(plain);
    }
  });

  it('forgives spacing, long dashes, a colon after the days and a last semicolon', () => {
    const plain = readWeek('Mo-Sa 08:00-20:00');
    for (const text of ['  Mo-Sa   08:00 - 20:00 ', 'Mo–Sa 8:00–20:00', 'Mo-Sa: 08:00-20:00', 'Mo-Sa 08:00-20:00;']) {
      expect(readWeek(text), text).toEqual(plain);
    }
  });

  it.each([
    '',
    'Mo-Fr',
    '09:00+',
    'Mo-Fr 09:00-18:00 "by appointment"',
    'Jan-Mar Mo-Fr 09:00-18:00',
    'sunrise-sunset',
    'Mo[1] 10:00-12:00',
    'Mo 25:00-26:00',
    'Mo 24:00-02:00',
    'Mo 10:00-24:30',
    'Mo 10:75-11:00',
    'Mo-Fr 08:00-20:00 || "ask"',
    'Mo-Fr 08:00-12:00 14:00-18:00',
    'Mo-Fr 08:00',
    'Mo-Fr 24/7',
    'mo-fr 08:00-20:00',
    'yes',
  ])('gives up on %j rather than guess', (text) => {
    expect(readWeek(text)).toBeNull();
  });

  it('counts a week that is never open as not listed', () => {
    expect(readWeek('Mo-Su off')).toBeNull();
    expect(readWeek('off')).toBeNull();
    expect(readWeek('PH 10:00-12:00')).toBeNull();
  });
});

describe('isOpenAt', () => {
  it('is open at its first minute and closed at its last', () => {
    const week = readWeek('Mo 08:00-12:00') ?? [];
    expect([479, 480, 719, 720].map((minute) => isOpenAt(week, minute))).toEqual([false, true, true, false]);
  });

  it('is open before Monday’s first opening when Sunday’s hours run over', () => {
    const week = readWeek('Su 22:00-02:00') ?? [];
    expect([0, 119, 120, 9960, 10079].map((minute) => isOpenAt(week, minute))).toEqual([true, true, false, true, true]);
  });
});
