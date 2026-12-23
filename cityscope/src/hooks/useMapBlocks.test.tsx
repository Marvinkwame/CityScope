import { act, waitFor } from '@testing-library/react';
import { expect, it } from 'vitest';
import { clockClasses } from '../lib/clock/week';
import { columnsFor, missingClasses } from '../lib/reach/summary';
import { useClockStore } from '../store/clockStore';
import { useReachStore } from '../store/reachStore';
import { stubApi } from '../test/fetchStub';
import type { StubAnswer } from '../test/fetchStub';
import { HOURS_PATH, hoursFile, tooFewHours } from '../test/hoursFixture';
import { FIXTURE_K, REACH_PATH, reachPayload } from '../test/reachFixture';
import { renderHookWithProviders } from '../test/render';
import { useMapBlocks } from './useMapBlocks';

const TUE_14 = 48 + 28;
const SUN_14 = 316;

const columns = columnsFor(reachPayload().features);
const atHour = (slot: number, minutes = 15) => clockClasses(hoursFile(), columns, minutes, FIXTURE_K, slot);

const clock = () => useClockStore.getState();

function renderBlocks(hours: StubAnswer = { status: 200, body: hoursFile() }) {
  stubApi({
    [HOURS_PATH]: () => hours,
    [REACH_PATH]: () => ({ status: 200, body: reachPayload() }),
  });
  return renderHookWithProviders(useMapBlocks);
}

/** The clock on at a time, with its blocks on the map. */
async function renderClock(slot: number) {
  clock().open(slot);
  const view = renderBlocks();
  await waitFor(() => expect(view.result.current.ready).toBe(true));
  return view;
}

it("gives Everyday reach's classes while reach is on", async () => {
  useReachStore.setState({ enabled: true, minutes: 15, needs: ['sm'] });
  const { result } = renderBlocks();
  expect(result.current).toMatchObject({ on: true, ready: false });

  await waitFor(() => expect(result.current.ready).toBe(true));
  expect(result.current.classes).toEqual(missingClasses(columns, ['sm'], 15, FIXTURE_K));
  expect(result.current.payload).toEqual(reachPayload());
});

it("gives the clock's classes at the time the map shows, not the one being dragged", async () => {
  const { result } = await renderClock(TUE_14);
  expect(result.current.classes).toEqual(atHour(TUE_14));

  act(() => useReachStore.getState().setMinutes(10));
  act(() => clock().preview(SUN_14));
  expect(result.current.classes).toEqual(atHour(TUE_14, 10));
  act(() => clock().settle());
  expect(result.current.classes).toEqual(atHour(SUN_14, 10));
  expect(result.current.classes).not.toEqual(atHour(TUE_14, 10));
});

it('keeps the same payload and classes when nothing changed', async () => {
  const { result, rerender } = await renderClock(TUE_14);
  const { payload, classes } = result.current;

  rerender();
  act(() => clock().preview(SUN_14));

  expect(result.current.payload).toBe(payload);
  expect(result.current.classes).toBe(classes);
});

it('hands over the same blocks when one view gives way to the other', async () => {
  const { result } = await renderClock(TUE_14);
  const { payload } = result.current;

  act(() => {
    clock().close();
    useReachStore.getState().setEnabled(true);
  });

  expect(result.current).toMatchObject({ on: true, ready: true });
  expect(result.current.payload).toBe(payload);
});

it('is on but not ready until the time is known', async () => {
  clock().open();
  const { result } = renderBlocks();

  await waitFor(() => expect(result.current.payload).toBeDefined());
  expect(result.current).toMatchObject({ on: true, ready: false, classes: null });
});

it.each([
  ['a city with too few hours', { status: 200, body: tooFewHours() }],
  ['a city with no hours', { status: 404 }],
  ['a failure', { status: 500 }],
])('is off for %s', async (_what, answer) => {
  clock().open(TUE_14);
  const { result } = renderBlocks(answer);

  expect(result.current.on).toBe(true);
  await waitFor(() => expect(result.current).toMatchObject({ on: false, ready: false, classes: null }));
});

it('is off while neither view is on', () => {
  expect(renderBlocks().result.current).toMatchObject({ on: false, ready: false, classes: null, pins: [] });
});

it('pins the open shop and the nearer shut one, and nothing without a selected block', async () => {
  const { result } = await renderClock(SUN_14);
  expect(result.current.pins).toEqual([]);

  act(() => useReachStore.getState().selectCell('h1'));

  expect(result.current.pins).toEqual([
    { lngLat: [13.402, 52.502], name: 'Station Market', open: true },
    { lngLat: [13.401, 52.501], name: 'Corner Market', open: false },
  ]);
});

it('keeps the same pins while the same shops are open and shut', async () => {
  const { result } = await renderClock(SUN_14);
  act(() => useReachStore.getState().selectCell('h1'));
  const { pins } = result.current;

  act(() => clock().setSlot(SUN_14 + 2));

  expect(result.current.pins).toBe(pins);
});
