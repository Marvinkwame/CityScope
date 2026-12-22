import { act, screen, waitFor } from '@testing-library/react';
import type { Map as MapboxMap } from 'mapbox-gl';
import { beforeEach, expect, it } from 'vitest';
import { useCityStore } from '../store/cityStore';
import { useLayerStore } from '../store/layerStore';
import { useMapStore } from '../store/mapStore';
import { stubApi } from '../test/fetchStub';
import { REACH_PATH, reachPayload } from '../test/reachFixture';
import { renderWithProviders } from '../test/render';
import Sidebar from './Sidebar';

const HEADLINE = "of residents live within 15 minutes' walk of all six everyday needs";
const TOOLS = ['Isochrone', 'Route Planning', 'Draw Area'];

const switchFor = (name: string) => screen.getByLabelText(name);

beforeEach(() => {
  stubApi({
    [REACH_PATH]: () => ({ status: 200, body: reachPayload() }),
    '/api/cities/berlin/pois': () => ({ status: 200, body: [] }),
  });
});

async function openWithReachOn() {
  const { user } = renderWithProviders(<Sidebar />);
  await user.click(switchFor('Everyday reach'));
  await screen.findByText(HEADLINE);
  return user;
}

it('turning Everyday reach on turns the heatmap off', async () => {
  const { user } = renderWithProviders(<Sidebar />);
  await user.click(switchFor('POI Heatmap'));
  expect(switchFor('POI Heatmap')).toBeChecked();

  await user.click(switchFor('Everyday reach'));

  expect(switchFor('Everyday reach')).toBeChecked();
  expect(switchFor('POI Heatmap')).not.toBeChecked();
});

it.each(TOOLS)('turning Everyday reach on turns %s off', async (tool) => {
  const { user } = renderWithProviders(<Sidebar />);
  await user.click(switchFor(tool));
  expect(switchFor(tool)).toBeChecked();

  await user.click(switchFor('Everyday reach'));

  expect(switchFor('Everyday reach')).toBeChecked();
  expect(switchFor(tool)).not.toBeChecked();
});

it.each(['POI Heatmap', ...TOOLS])('turning %s on turns Everyday reach off and closes its panel', async (name) => {
  const user = await openWithReachOn();

  await user.click(switchFor(name));

  expect(switchFor(name)).toBeChecked();
  expect(switchFor('Everyday reach')).not.toBeChecked();
  await waitFor(() => expect(screen.queryByText(HEADLINE)).not.toBeInTheDocument());
});

it('leaves the other layers as they were when Everyday reach turns on', async () => {
  useLayerStore.getState().setLayers({ roads: false, buildings: true, districts: true, heatmap: true });
  await openWithReachOn();

  expect(switchFor('Roads')).not.toBeChecked();
  expect(switchFor('Buildings')).toBeChecked();
  expect(switchFor('Districts')).toBeChecked();
});

/** Just enough of a map to read its zoom and hear it change. */
function fakeMap(zoom: number) {
  const heard = new Set<() => void>();
  return {
    getZoom: () => zoom,
    on: (_type: string, listener: () => void) => heard.add(listener),
    off: (_type: string, listener: () => void) => heard.delete(listener),
    zoomTo(next: number) {
      zoom = next;
      heard.forEach((listener) => listener());
    },
  };
}

it('tells you to zoom in for 3D buildings, until you have', () => {
  const map = fakeMap(12);
  useMapStore.setState({ is3D: true, map: map as unknown as MapboxMap });
  renderWithProviders(<Sidebar />);
  expect(switchFor('Buildings')).toHaveAccessibleDescription('Zoom in to see buildings in 3D');

  act(() => map.zoomTo(15.2));

  expect(switchFor('Buildings')).not.toHaveAccessibleDescription();
});

it.each([
  { id: 'new-york', name: 'New York', centerLat: 40.7128, centerLng: -74.006, shown: '40.7128°N 74.0060°W' },
  { id: 'sydney', name: 'Sydney', centerLat: -33.8688, centerLng: 151.2093, shown: '33.8688°S 151.2093°E' },
])('gives $name its own hemispheres in the footer', ({ shown, ...city }) => {
  useCityStore.setState({ selectedCity: { ...useCityStore.getState().selectedCity, ...city } });
  renderWithProviders(<Sidebar />);
  expect(screen.getByText(shown)).toBeInTheDocument();
});
