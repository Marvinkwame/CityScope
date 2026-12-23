import { afterEach, describe, expect, it } from 'vitest';
import { resetStores } from '../test/stores';
import { useClockStore } from './clockStore';

afterEach(resetStores);

const clock = () => useClockStore.getState();

describe('clockStore', () => {
  it('opens without a time, for the city to give its own', () => {
    clock().open();
    expect(clock()).toMatchObject({ enabled: true, slot: null, mapSlot: null });
  });

  it('opens at the time of a link', () => {
    clock().open(316);
    expect(clock()).toMatchObject({ enabled: true, slot: 316, mapSlot: 316 });
  });

  it('moves the figure alone while dragging, until the map catches up', () => {
    clock().open(316);
    clock().preview(40);
    expect(clock()).toMatchObject({ slot: 40, mapSlot: 316 });
    clock().settle();
    expect(clock()).toMatchObject({ slot: 40, mapSlot: 40 });
  });

  it('moves both at once when a time is picked', () => {
    clock().open(316);
    clock().setSlot(12);
    expect(clock()).toMatchObject({ slot: 12, mapSlot: 12 });
  });

  it('forgets the time when it closes', () => {
    clock().open(316);
    clock().close();
    expect(clock()).toMatchObject({ enabled: false, slot: null, mapSlot: null });
  });
});
