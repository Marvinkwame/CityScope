import { act, renderHook, waitFor } from '@testing-library/react';
import { StrictMode } from 'react';
import { expect, it } from 'vitest';
import { useCompareStore } from '../store/compareStore';
import { useCompareHistory } from './useCompareHistory';

const compare = () => useCompareStore.getState();
const open = () => act(() => compare().openWith({ a: 'berlin', b: 'tokyo', minutes: 10, needs: ['sm'] }));
/** The browser moves through its history a moment after it is asked to. */
const isOpen = (expected: boolean) => waitFor(() => expect(compare().open).toBe(expected));

// Twice over in development, as the app runs there.
const start = () => renderHook(() => useCompareHistory(), { wrapper: StrictMode });

it("the browser's Back closes the comparison and stays on the page, and Forward opens it again", async () => {
  history.replaceState(null, '', '#map');
  start();
  open();
  history.replaceState(history.state, '', '#comparison');

  history.back();
  await isOpen(false);
  expect(location.hash).toBe('#map');

  history.forward();
  await isOpen(true);
  expect(compare()).toMatchObject({ a: 'berlin', b: 'tokyo', minutes: 10, needs: ['sm'] });
  expect(location.hash).toBe('#comparison');
});

it('closing it any other way leaves no extra step behind', async () => {
  history.replaceState(null, '', '#map');
  start();
  open();
  history.replaceState(history.state, '', '#comparison');

  act(() => compare().close());
  await waitFor(() => expect(location.hash).toBe('#map'));

  open();
  history.back();
  await isOpen(false);
  expect(location.hash).toBe('#map');
});

it('adds no second step when the page was reloaded during a comparison', () => {
  const first = start();
  open();
  const steps = history.length;
  first.unmount();
  act(() => compare().close());

  start();
  open();
  expect(history.length).toBe(steps);
});
