import { act, screen, waitFor, within } from '@testing-library/react';
import { expect, it } from 'vitest';
import type { CellCard } from '../../lib/reach/model';
import { useReachStore } from '../../store/reachStore';
import { heldAnswer, stubApi } from '../../test/fetchStub';
import type { StubAnswer, StubCall } from '../../test/fetchStub';
import { REACH_PATH, cellCard, cellPath, reachPayload } from '../../test/reachFixture';
import { PHONE, setMediaMatcher } from '../../test/media';
import { renderWithProviders } from '../../test/render';
import ReachCard from './ReachCard';

const STALE_NOTE = "This block's data has changed since the map loaded. Reload to update.";
const LOADING = 'Loading this block…';

/**
 * A new build date for every test. The app tries to heal a stale card once per
 * build and block, and remembers that for as long as the page is open.
 */
let builds = 0;
const nextBuild = () => new Date(Date.UTC(2026, 0, ++builds)).toISOString();

const select = (cell: string) => act(() => useReachStore.getState().selectCell(cell));

const placeList = () => screen.queryByRole('list', { name: 'Nearest everyday places' });
const findPlaces = async () =>
  within(await screen.findByRole('list', { name: 'Nearest everyday places' })).getAllByRole('listitem');

/** Everyday reach on, the map's data loaded, and the far block h2 selected. */
function openBlock(card: (call: StubCall) => StubAnswer | Promise<StubAnswer>) {
  const payload = reachPayload({ builtAt: nextBuild() });
  const calls = stubApi({ [REACH_PATH]: () => ({ status: 200, body: payload }), [cellPath('h2')]: card });
  useReachStore.setState({ enabled: true });
  const { user } = renderWithProviders(<ReachCard />);
  select('h2');
  return { calls, user };
}

const upToDate = (): StubAnswer => ({ status: 200, body: cellCard('h2') });

/** The same card with changes to its supermarket. */
function withSupermarket(card: CellCard, change: { name?: string; metres?: number }): CellCard {
  return { ...card, needs: card.needs.map((n) => (n.need === 'sm' ? { ...n, ...change } : n)) };
}

it('shows a loading line, then each need with its minutes and whether it is within the limit', async () => {
  const { answer, release } = heldAnswer();
  openBlock(() => answer);
  expect(await screen.findByText(LOADING)).toBeInTheDocument();
  expect(screen.getByText('This block · about 100 residents')).toBeInTheDocument();

  act(() => release(upToDate()));

  // At 15 minutes: the supermarket is 20 away, everything else 5.
  expect(
    await screen.findByRole('button', { name: 'Supermarket: Test Supermarket, ~20 min, not within. Show on map' }),
  ).toBeInTheDocument();
  expect(screen.queryByText(LOADING)).not.toBeInTheDocument();
  const [supermarket, ...others] = await findPlaces();
  expect(supermarket).toHaveTextContent('~20 min');
  expect(supermarket).toHaveTextContent('not within');
  expect(others).toHaveLength(5);
  expect(others[0]).toHaveTextContent('Test Pharmacy');
  for (const place of others) {
    expect(place).toHaveTextContent('~5 min');
    expect(place).toHaveTextContent('within');
    expect(place).not.toHaveTextContent('not within');
  }
  expect(screen.queryByText(STALE_NOTE)).not.toBeInTheDocument();
});

it('the close button clears the selected block', async () => {
  const { user } = openBlock(upToDate);
  await findPlaces();

  await user.click(screen.getByRole('button', { name: 'Close block card' }));

  await waitFor(() => expect(placeList()).not.toBeInTheDocument());
  expect(useReachStore.getState().selectedCell).toBeNull();
});

it('replaces a card that no longer matches the map with a fresh one', async () => {
  const outdated = withSupermarket(cellCard('h2'), { name: 'Closed Supermarket', metres: 1200 });
  const { answer, release } = heldAnswer();
  openBlock(({ cache }) => (cache === 'reload' ? answer : { status: 200, body: outdated }));
  expect(await screen.findByText(STALE_NOTE)).toBeInTheDocument();
  expect(screen.getByText('Closed Supermarket')).toBeInTheDocument();

  act(() => release(upToDate()));

  expect(await screen.findByText('Test Supermarket')).toBeInTheDocument();
  expect(screen.queryByText(STALE_NOTE)).not.toBeInTheDocument();
});

it('fetches a stale card and the map data past the browser cache once, even if they still differ', async () => {
  const stillStale = cellCard('h2', { metresPerMinute: 75 });
  const { calls } = openBlock(({ cache }) => ({
    status: 200,
    body: cache === 'reload' ? withSupermarket(stillStale, { name: 'Refetched Supermarket' }) : stillStale,
  }));

  // Once the refetched card is on screen, a second attempt would already have been made.
  expect(await screen.findByText('Refetched Supermarket')).toBeInTheDocument();
  expect(screen.getByText(STALE_NOTE)).toBeInTheDocument();
  const reloads = calls.filter((call) => call.cache === 'reload').map((call) => call.path);
  expect(reloads.sort()).toEqual([REACH_PATH, cellPath('h2')]);
});

it('drops a block the API does not know from the selection', async () => {
  const { answer, release } = heldAnswer();
  openBlock(() => answer);
  await screen.findByText(LOADING);

  act(() => release({ status: 404, body: { error: 'No such block' } }));

  await waitFor(() => expect(placeList()).not.toBeInTheDocument());
  expect(useReachStore.getState().selectedCell).toBeNull();
});

it("says when a block's places could not load, and still shows the minutes", async () => {
  openBlock(() => ({ status: 500 }));

  expect(await screen.findByText("Couldn't load this block's places")).toBeInTheDocument();
  const places = await findPlaces();
  expect(places).toHaveLength(6);
  expect(places[0]).toHaveTextContent('~20 min');
  expect(places[1]).toHaveTextContent('~5 min');
});

it('does not ask for a block the loaded map data does not list', async () => {
  const { calls } = openBlock(upToDate);
  await findPlaces();

  select('elsewhere');

  await waitFor(() => expect(placeList()).not.toBeInTheDocument());
  expect(calls.map((call) => call.path)).not.toContain(cellPath('elsewhere'));
});

it('on a phone, Back to the city clears the selected block', async () => {
  setMediaMatcher(PHONE);
  const { user } = openBlock(upToDate);
  await findPlaces();
  expect(screen.queryByRole('button', { name: 'Close block card' })).not.toBeInTheDocument();

  await user.click(screen.getByRole('button', { name: 'Back to the city' }));

  await waitFor(() => expect(placeList()).not.toBeInTheDocument());
  expect(useReachStore.getState().selectedCell).toBeNull();
});
