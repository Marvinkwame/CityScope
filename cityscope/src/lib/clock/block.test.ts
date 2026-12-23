import { describe, expect, it } from 'vitest';
import { hoursFile } from '../../test/hoursFixture';
import { FIXTURE_K } from '../../test/reachFixture';
import { blockAt, blockHours } from './block';

const hours = hoursFile();
const TUE_14 = 48 + 28;
const SUN_14 = 316;

const CORNER = { name: 'Corner Market', lng: 13.401, lat: 52.501, minutes: 5 };
const STATION = { name: 'Station Market', lng: 13.402, lat: 52.502, minutes: 11 };

describe('blockAt', () => {
  it('names the nearest open shop, the nearer one that is shut, and the nearest that lists no hours', () => {
    expect(blockAt(hours, 0, 15, FIXTURE_K, SUN_14)).toEqual({
      open: { ...STATION, note: 'Open until 22:00' },
      closed: { ...CORNER, note: 'Closed. Opens Monday 7:30' },
      unlisted: { name: 'Unnamed supermarket', lng: 13.403, lat: 52.503, minutes: 10 },
    });
  });

  it('leaves the shut one out when the nearest is open', () => {
    expect(blockAt(hours, 0, 15, FIXTURE_K, TUE_14)).toMatchObject({
      open: { ...CORNER, note: 'Open until 22:00' },
      closed: null,
    });
  });

  it('looks no further than the walking time', () => {
    expect(blockAt(hours, 0, 10, FIXTURE_K, SUN_14).open).toBeNull();
    expect(blockAt(hours, 0, 10, FIXTURE_K, SUN_14).closed).not.toBeNull();
    expect(blockAt(hours, 0, 5, FIXTURE_K, SUN_14).unlisted).toBeNull();
    expect(blockAt(hours, 1, 15, FIXTURE_K, TUE_14)).toEqual({ open: null, closed: null, unlisted: null });
  });
});

describe('blockHours', () => {
  it('marks each half hour with an open shop within reach', () => {
    const near = blockHours(hours, 0, 5, FIXTURE_K);
    expect(near).toHaveLength(336);
    expect([near[14], near[15], near[43], near[44], near[SUN_14]]).toEqual([0, 1, 1, 0, 0]);
    expect(blockHours(hours, 0, 15, FIXTURE_K)[SUN_14]).toBe(1);
    expect(Math.max(...blockHours(hours, 1, 15, FIXTURE_K))).toBe(0);
  });
});
