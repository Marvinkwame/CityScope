import CssBaseline from '@mui/material/CssBaseline';
import { act, screen } from '@testing-library/react';
import { it } from 'vitest';
import { useClockStore } from '../../store/clockStore';
import { useMapStore } from '../../store/mapStore';
import { useReachStore } from '../../store/reachStore';
import { useUIStore } from '../../store/uiStore';
import { expectReadable, parseColour } from '../../test/contrast';
import { stubApi } from '../../test/fetchStub';
import type { StubAnswer } from '../../test/fetchStub';
import { HOURS_PATH, hoursFile } from '../../test/hoursFixture';
import { PHONE, setMediaMatcher } from '../../test/media';
import { REACH_PATH, reachPayload } from '../../test/reachFixture';
import { renderWithProviders } from '../../test/render';
import { REACH_CLASS, SURFACE } from '../../theme';
import ClockBar from './ClockBar';
import ClockPanel from './ClockPanel';

const SUN_14 = 316;
/** The bar lets a little of the map through, so its worst case is over the brightest blocks. */
const BRIGHTEST_MAP = parseColour(REACH_CLASS.allMet);

async function openBar(hours: () => StubAnswer) {
  stubApi({ [HOURS_PATH]: hours, [REACH_PATH]: () => ({ status: 200, body: reachPayload() }) });
  useClockStore.getState().open(SUN_14);
  const { container } = renderWithProviders(
    <>
      <CssBaseline />
      <ClockBar />
    </>,
  );
  return container;
}

const READY = () => ({ status: 200, body: hoursFile() });

it("all the text in the bar is readable over the brightest map, with a block's card", async () => {
  useReachStore.getState().setMinutes(10);
  const page = await openBar(READY);
  await screen.findByRole('slider');
  act(() => useReachStore.getState().selectCell('h1'));

  expectReadable(page, BRIGHTEST_MAP, [
    'At least',
    'Sunday 14:00',
    'Now',
    'Next 24 hours',
    'Mon',
    'Sun',
    'Corner Market',
    'Closed. Opens Monday 7:30',
    'None known to be open within 10 minutes',
  ]);
});

it("all the text in a phone's bar is readable, with a block and without", async () => {
  setMediaMatcher(PHONE);
  useUIStore.setState({ sidebarOpen: false });
  const page = await openBar(READY);
  await screen.findByRole('slider');
  expectReadable(page, BRIGHTEST_MAP, ['Sun 14:00', 'Adjust', 'Tue', '12:00']);

  act(() => useReachStore.getState().selectCell('h1'));
  expectReadable(page, BRIGHTEST_MAP, ['Back to the city', 'Station Market', 'Open until 22:00', 'Hours not listed']);
});

it('a failure is said in readable text', async () => {
  const page = await openBar(() => ({ status: 500 }));
  await screen.findByText("Couldn't load opening hours");
  expectReadable(page, BRIGHTEST_MAP, ["Couldn't load opening hours", 'Retry']);
});

it('all the text in the panel is readable, with the method open', async () => {
  stubApi({ [HOURS_PATH]: READY, [REACH_PATH]: () => ({ status: 200, body: reachPayload() }) });
  useClockStore.getState().open(SUN_14);
  useMapStore.setState({ is3D: true });
  const { container, user } = renderWithProviders(
    <>
      <CssBaseline />
      <ClockPanel />
    </>,
  );
  await user.click(await screen.findByRole('button', { name: 'How this is measured' }));

  expectReadable(container, parseColour(SURFACE.panelTop), [
    'minutes',
    'An open one within reach',
    'A few kiosks are mapped as supermarkets, and count.',
  ]);
});
