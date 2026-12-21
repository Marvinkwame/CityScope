import { screen, waitFor } from '@testing-library/react';
import { beforeEach, expect, it } from 'vitest';
import { useLayerStore } from '../store/layerStore';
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
