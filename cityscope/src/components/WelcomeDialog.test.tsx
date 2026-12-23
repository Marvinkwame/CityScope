import { screen, waitFor } from '@testing-library/react';
import type { Map as MapboxMap } from 'mapbox-gl';
import { beforeEach, expect, it, vi } from 'vitest';
import { useClockStore } from '../store/clockStore';
import { useMapStore } from '../store/mapStore';
import { useReachStore } from '../store/reachStore';
import { useUIStore } from '../store/uiStore';
import { stubApi } from '../test/fetchStub';
import { renderWithProviders } from '../test/render';
import WelcomeDialog from './WelcomeDialog';

const CITIES = ['berlin', 'tokyo'].map((id) => ({
  id, name: id, country: '', centerLng: 0, centerLat: 0, defaultZoom: 11, bounds: null,
}));

const windowWidth = window.innerWidth;

beforeEach(() => {
  stubApi({ '/api/cities': () => ({ status: 200, body: CITIES }) });
  useMapStore.setState({ map: { jumpTo: vi.fn() } as unknown as MapboxMap });
  useUIStore.setState({ welcomeOpen: true, sidebarOpen: false });
  return () => {
    window.innerWidth = windowWidth;
  };
});

async function choose(title: string) {
  const { user } = renderWithProviders(<WelcomeDialog />);
  const example = await screen.findByRole('button', { name: new RegExp(title) });
  await waitFor(() => expect(example).toBeEnabled());
  await user.click(example);
}

it('asks where Berlin can shop on a Sunday', async () => {
  await choose('Where can Berlin buy food on a Sunday');

  expect(useClockStore.getState()).toMatchObject({ enabled: true, slot: 316, mapSlot: 316 });
  expect(useReachStore.getState()).toMatchObject({ enabled: false, minutes: 15 });
  expect(useMapStore.getState().is3D).toBe(true);
  expect(useUIStore.getState().welcomeOpen).toBe(false);
});

// The map's own card or bar answers on a phone, where an open sidebar would cover it.
it.each([
  { title: 'Where can Berlin buy food on a Sunday', width: 1280, opens: true },
  { title: 'Where can Berlin buy food on a Sunday', width: 375, opens: false },
  { title: 'Everyday needs within 15 minutes in Tokyo', width: 1280, opens: true },
  { title: 'Everyday needs within 15 minutes in Tokyo', width: 375, opens: false },
  { title: '15 minutes on foot from Alexanderplatz', width: 375, opens: true },
])('$title at $width px: sidebar open $opens', async ({ title, width, opens }) => {
  window.innerWidth = width;
  await choose(title);
  expect(useUIStore.getState().sidebarOpen).toBe(opens);
});
