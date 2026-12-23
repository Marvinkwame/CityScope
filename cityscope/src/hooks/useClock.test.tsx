import { act, waitFor } from '@testing-library/react';
import { expect, it } from 'vitest';
import { useClockStore } from '../store/clockStore';
import { useReachStore } from '../store/reachStore';
import { stubApi } from '../test/fetchStub';
import type { StubCall } from '../test/fetchStub';
import { HOURS_PATH, hoursFile, tooFewHours } from '../test/hoursFixture';
import { REACH_PATH, reachPayload } from '../test/reachFixture';
import { renderHookWithProviders } from '../test/render';
import { useClock } from './useClock';
import { useReachPayload } from './useReachPayload';

const OLD_HOURS = hoursFile({
  blocks: [
    [[0, 390], []],
    [[0, 1600], []],
  ],
});

/** Renders the hook with the switch on, and says what it asked the API for. */
function openClock(routes: Parameters<typeof stubApi>[0]) {
  const calls = stubApi(routes);
  useClockStore.getState().open(316);
  return { calls, ...renderHookWithProviders(useClock) };
}

const asked = (calls: StubCall[]) => calls.map(({ path, cache }) => [path, cache]);

it('fetches the hours, then the blocks they belong to', async () => {
  const { calls, result } = openClock({
    [HOURS_PATH]: () => ({ status: 200, body: hoursFile() }),
    [REACH_PATH]: () => ({ status: 200, body: reachPayload() }),
  });

  expect(result.current.availability).toBe('loading');
  await waitFor(() => expect(result.current.availability).toBe('ready'));
  expect(result.current.hours).toEqual(hoursFile());
  expect(result.current.payload).toEqual(reachPayload());
  expect(asked(calls)).toEqual([
    [HOURS_PATH, 'default'],
    [REACH_PATH, 'default'],
  ]);
});

it('hands Everyday reach the very same blocks', async () => {
  const { calls, result, queryClient } = openClock({
    [HOURS_PATH]: () => ({ status: 200, body: hoursFile() }),
    [REACH_PATH]: () => ({ status: 200, body: reachPayload() }),
  });
  await waitFor(() => expect(result.current.availability).toBe('ready'));

  useReachStore.getState().setEnabled(true);
  const reach = renderHookWithProviders(useReachPayload, { queryClient });

  expect(reach.result.current.data).toBe(result.current.payload);
  expect(calls).toHaveLength(2);
});

it('does not fetch the blocks for a city with too few hours', async () => {
  const { calls, result } = openClock({ [HOURS_PATH]: () => ({ status: 200, body: tooFewHours() }) });

  await waitFor(() => expect(result.current.availability).toBe('too-few'));
  expect(result.current.hours).toEqual(tooFewHours());
  expect(calls).toHaveLength(1);
});

it('fetches both again, past the browser cache, when they do not belong together', async () => {
  const { calls, result, queryClient } = openClock({
    [HOURS_PATH]: ({ cache }) => ({ status: 200, body: cache === 'reload' ? hoursFile() : OLD_HOURS }),
    [REACH_PATH]: () => ({ status: 200, body: reachPayload() }),
  });

  await waitFor(() => expect(result.current.availability).toBe('ready'));
  expect(asked(calls)).toEqual([
    [HOURS_PATH, 'default'],
    [REACH_PATH, 'default'],
    [HOURS_PATH, 'reload'],
    [REACH_PATH, 'reload'],
  ]);
  expect(queryClient.getQueryData(['reach', 'berlin'])).toBe(result.current.payload);
});

it('says it failed when they still differ, without asking a third time', async () => {
  const { calls, result } = openClock({
    [HOURS_PATH]: () => ({ status: 200, body: OLD_HOURS }),
    [REACH_PATH]: () => ({ status: 200, body: reachPayload() }),
  });

  await waitFor(() => expect(result.current.availability).toBe('error'));
  expect(calls).toHaveLength(4);
});

it('says a city has none when the API does not know its hours, without retrying', async () => {
  const { calls, result } = openClock({ [HOURS_PATH]: () => ({ status: 404 }) });

  await waitFor(() => expect(result.current.availability).toBe('not-built'));
  expect(calls).toHaveLength(1);
});

it.each([
  ['are missing', { status: 404 }],
  ['are not reliable enough to show', { status: 200, body: reachPayload({ passes: false }) }],
])('says a city has none when its blocks %s', async (_what, answer) => {
  const { calls, result } = openClock({
    [HOURS_PATH]: () => ({ status: 200, body: hoursFile() }),
    [REACH_PATH]: () => answer,
  });

  await waitFor(() => expect(result.current.availability).toBe('not-built'));
  expect(calls).toHaveLength(2);
});

it('tries a failing request three times in all, and again when asked', async () => {
  let down = true;
  const { calls, result } = openClock({
    [HOURS_PATH]: () => (down ? { status: 500 } : { status: 200, body: hoursFile() }),
    [REACH_PATH]: () => ({ status: 200, body: reachPayload() }),
  });
  await waitFor(() => expect(result.current.availability).toBe('error'));
  expect(calls).toHaveLength(3);

  down = false;
  act(() => result.current.retry());
  await waitFor(() => expect(result.current.availability).toBe('ready'));
});

it('asks for the blocks no more often than for the hours when only they fail', async () => {
  const { calls, result } = openClock({
    [HOURS_PATH]: () => ({ status: 200, body: hoursFile() }),
    [REACH_PATH]: () => ({ status: 500 }),
  });

  await waitFor(() => expect(result.current.availability).toBe('error'));
  expect(calls.filter(({ path }) => path === REACH_PATH)).toHaveLength(3);
});

it('fetches nothing while the switch is off', () => {
  const calls = stubApi({});
  const { result } = renderHookWithProviders(useClock);

  expect(result.current.availability).toBe('off');
  expect(calls).toHaveLength(0);
});

it('uses a walking time the city offers, and leaves the chosen one alone', async () => {
  useReachStore.getState().setMinutes(20);
  const { result } = openClock({
    [HOURS_PATH]: () => ({ status: 200, body: hoursFile() }),
    [REACH_PATH]: () => ({ status: 200, body: reachPayload({ stops: [5, 10, 15] }) }),
  });

  await waitFor(() => expect(result.current.availability).toBe('ready'));
  expect(result.current.minutes).toBe(15);
  expect(useReachStore.getState().minutes).toBe(20);
});
