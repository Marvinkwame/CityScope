import { act, screen, waitFor, within } from '@testing-library/react';
import { expect, it } from 'vitest';
import { useClockStore } from '../store/clockStore';
import { useUIStore } from '../store/uiStore';
import { stubApi } from '../test/fetchStub';
import type { StubAnswer } from '../test/fetchStub';
import { HOURS_PATH, hoursFile } from '../test/hoursFixture';
import { REACH_PATH, reachPayload } from '../test/reachFixture';
import { renderWithProviders } from '../test/render';
import ServerStatusPill from './ServerStatusPill';
import ClockBar from './clock/ClockBar';

const OUT_OF_REACH = "Couldn't reach the server";

/** The pill, saying the city list failed, and the open supermarkets bar, whose own answers can fail too. */
async function openPage({ hoursFail }: { hoursFail: boolean }) {
  const server = { citiesFail: true, hoursFail, cityRequests: 0 };
  const failing = (fails: boolean, body: unknown): StubAnswer => (fails ? { status: 500 } : { status: 200, body });
  stubApi({
    '/api/cities': () => {
      server.cityRequests += 1;
      return failing(server.citiesFail, []);
    },
    [HOURS_PATH]: () => failing(server.hoursFail, hoursFile()),
    [REACH_PATH]: () => ({ status: 200, body: reachPayload() }),
  });
  useUIStore.setState({ welcomeOpen: false });
  const { user } = renderWithProviders(
    <>
      <ServerStatusPill />
      <ClockBar />
    </>,
  );
  await screen.findByText(OUT_OF_REACH);
  return { user, server };
}

it('says when the server is out of reach, beside an open supermarkets bar that works too', async () => {
  const { user, server } = await openPage({ hoursFail: false });

  act(() => useClockStore.getState().open());
  // The bar says what it waits for itself.
  expect(screen.queryByText(OUT_OF_REACH)).toBeNull();
  await screen.findByRole('slider');
  expect(screen.getByText(OUT_OF_REACH)).toBeInTheDocument();

  server.citiesFail = false;
  await user.click(screen.getByRole('button', { name: 'Retry' }));
  await waitFor(() => expect(screen.queryByText(OUT_OF_REACH)).toBeNull());
});

it('leaves it to the bar when its hours fail too, and one Retry asks for both', async () => {
  const { user, server } = await openPage({ hoursFail: true });

  act(() => useClockStore.getState().open());
  await screen.findByText("Couldn't load opening hours");
  expect(screen.queryByText(OUT_OF_REACH)).toBeNull();

  Object.assign(server, { citiesFail: false, hoursFail: false, cityRequests: 0 });
  await user.click(within(screen.getByRole('region', { name: 'Open supermarkets' })).getByRole('button', { name: 'Retry' }));
  await screen.findByRole('slider');
  expect(server.cityRequests).toBe(1);
  expect(screen.queryByText(OUT_OF_REACH)).toBeNull();
});
