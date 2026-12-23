import { act, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { NEED_IDS } from '../lib/reach/model';
import { useCompareStore } from '../store/compareStore';
import { renderWithProviders } from '../test/render';
import CompareGate from './CompareGate';

afterEach(() => {
  vi.restoreAllMocks();
});

const open = () =>
  act(() => useCompareStore.getState().openWith({ a: 'paris', b: 'london', minutes: 10, needs: [...NEED_IDS] }));

it('downloads nothing until the comparison is opened, then shows it', async () => {
  const load = vi.fn(() => Promise.resolve({ default: () => <p>Both cities</p> }));
  renderWithProviders(<CompareGate load={load} />);
  expect(load).not.toHaveBeenCalled();

  open();

  expect(await screen.findByText('Both cities')).toBeInTheDocument();
  expect(load).toHaveBeenCalledTimes(1);
});

it('says it is opening while it downloads, and can be closed', async () => {
  const { user } = renderWithProviders(<CompareGate load={() => new Promise(() => {})} />);
  open();

  expect(await screen.findByText('Opening the 3D view…')).toBeInTheDocument();
  await user.keyboard('{Escape}');
  expect(useCompareStore.getState().open).toBe(false);
});

it('says what to do when it cannot be downloaded, and closes', async () => {
  // React reports a caught error on the console too.
  vi.spyOn(console, 'error').mockImplementation(() => {});
  const { user } = renderWithProviders(<CompareGate load={() => Promise.reject(new Error('offline'))} />);
  open();

  expect(await screen.findByText("The 3D view couldn't load. Reload the page and try again.")).toBeInTheDocument();
  expect(screen.getByRole('dialog', { name: 'Compare two cities' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Reload' })).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Close' }));
  expect(useCompareStore.getState().open).toBe(false);
});
