import { act, renderHook } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';
import type { ReachMinutes } from '../lib/reach/model';
import { usePlay } from './usePlay';

const STOPS: readonly ReachMinutes[] = [5, 10, 15];

beforeEach(() => {
  vi.useFakeTimers();
});

function play() {
  const shown: ReachMinutes[] = [];
  const view = renderHook(() => usePlay(STOPS, (minutes) => shown.push(minutes)));
  act(() => view.result.current.toggle());
  return { ...view, shown };
}

const pass = (ms: number) => act(() => vi.advanceTimersByTime(ms));

it('starts at the first time and steps once a second to the last, then stops', () => {
  const { result, shown } = play();
  expect(shown).toEqual([5]);
  expect(result.current.playing).toBe(true);

  pass(1000);
  expect(shown).toEqual([5, 10]);
  pass(1000);
  expect(shown).toEqual([5, 10, 15]);
  expect(result.current.playing).toBe(false);

  pass(5000);
  expect(shown).toEqual([5, 10, 15]);
});

it('stops where it is when asked, and starts from the beginning again', () => {
  const { result, shown } = play();
  pass(1000);
  act(() => result.current.toggle());
  pass(5000);
  expect(shown).toEqual([5, 10]);
  expect(result.current.playing).toBe(false);

  act(() => result.current.toggle());
  expect(shown).toEqual([5, 10, 5]);
});

it('steps through any list, as fast as it is told', () => {
  const shown: string[] = [];
  const { result } = renderHook(() => usePlay(['a', 'b', 'c'], (letter) => shown.push(letter), 600));
  act(() => result.current.toggle());

  pass(599);
  expect(shown).toEqual(['a']);
  pass(601);
  expect(shown).toEqual(['a', 'b', 'c']);
  expect(result.current.playing).toBe(false);
});

it('stops when the view closes', () => {
  const { shown, unmount } = play();
  unmount();
  pass(5000);
  expect(shown).toEqual([5]);
});
