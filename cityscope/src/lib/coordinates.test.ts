import { expect, it } from 'vitest';
import { formatLat, formatLng } from './coordinates';

it('names the hemisphere instead of printing a minus sign', () => {
  expect(formatLat(40.7128)).toBe('40.7128°N');
  expect(formatLat(-33.8688)).toBe('33.8688°S');
  expect(formatLng(151.2093)).toBe('151.2093°E');
  expect(formatLng(-74.006)).toBe('74.0060°W');
});
