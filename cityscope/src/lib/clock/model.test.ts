import { describe, expect, it } from 'vitest';
import { dayAhead, isSlot, moveSlot, slotNow, turnDay } from './model';

describe('slotNow', () => {
  it("is the time in the city, whatever the visitor's own zone", () => {
    // 13:20 UTC on Sunday 27 December 2026 is 14:20 in Berlin.
    expect(slotNow('Europe/Berlin', new Date('2026-12-27T13:20:00Z'))).toBe(316);
    expect(slotNow('America/New_York', new Date('2026-12-27T13:20:00Z'))).toBe(6 * 48 + 16);
  });

  it('is already the next day where it is, and the week turns there too', () => {
    expect(slotNow('Asia/Tokyo', new Date('2026-12-27T16:00:00Z'))).toBe(2);
    expect(slotNow('Europe/Berlin', new Date('2026-12-27T23:00:00Z'))).toBe(0);
    expect(slotNow('Europe/Berlin', new Date('2026-12-27T22:59:00Z'))).toBe(335);
  });

  it('follows summer time', () => {
    expect(slotNow('Europe/Berlin', new Date('2026-07-05T12:00:00Z'))).toBe(316);
  });
});

describe('moving through the week', () => {
  it('stays put when a step would leave the week', () => {
    expect(moveSlot(0, -1)).toBe(0);
    expect(moveSlot(335, 1)).toBe(335);
    expect(moveSlot(10, -48)).toBe(10);
    expect(moveSlot(300, 48)).toBe(300);
    expect(moveSlot(100, 48)).toBe(148);
  });

  it('turns a day at the same time, from Sunday to Monday and back', () => {
    expect(turnDay(316, 1)).toBe(28);
    expect(turnDay(28, -1)).toBe(316);
    expect(turnDay(100, 1)).toBe(148);
  });

  it('plays a day in 24 hourly steps, over the end of the week', () => {
    const slots = dayAhead(316);
    expect(slots).toHaveLength(25);
    expect(slots.slice(0, 2)).toEqual([316, 318]);
    expect(slots[10]).toBe(0);
    expect(slots.at(-1)).toBe(28);
  });

  it('knows a half hour of the week from anything else', () => {
    expect([0, 335].every(isSlot)).toBe(true);
    for (const v of [336, -1, 1.5, '5', null, undefined, NaN]) expect(isSlot(v), String(v)).toBe(false);
  });
});
