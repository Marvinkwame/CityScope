import CssBaseline from '@mui/material/CssBaseline';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { SHAPES_BRIEF, shapesLine } from '../../lib/cityModel/words';
import { NEED_IDS } from '../../lib/reach/model';
import { useCityStore } from '../../store/cityStore';
import type { City } from '../../store/cityStore';
import { useCompareStore } from '../../store/compareStore';
import type { Comparison } from '../../store/compareStore';
import { useReachStore } from '../../store/reachStore';
import { useUIStore } from '../../store/uiStore';
import { expectReadable, parseColour } from '../../test/contrast';
import { heldAnswer, stubApi } from '../../test/fetchStub';
import { headline } from '../../test/headline';
import { PHONE, SIDEWAYS_PHONE, setMediaMatcher } from '../../test/media';
import { reachPayload } from '../../test/reachFixture';
import { renderWithProviders } from '../../test/render';
import { INK } from '../../theme';
import CompareView from './CompareView';

const PARIS = { id: 'paris', name: 'Paris', coverage: 'the 20 arrondissements' };
const LONDON = { id: 'london', name: 'London', coverage: 'all 33 boroughs' };

const cityRow = (id: string, name: string): City => ({
  id,
  name,
  country: 'Testland',
  centerLng: 0,
  centerLat: 50,
  defaultZoom: 12,
  bounds: null,
});
const CITIES = [cityRow('berlin', 'Berlin'), cityRow('paris', 'Paris'), cityRow('london', 'London')];

type Routes = Parameters<typeof stubApi>[0];
const answer = (body: unknown) => () => ({ status: 200, body });

/** At 15 minutes, 75% of Paris can reach all six needs and 25% of London. At 20, everyone can. */
function stubCities(routes: Routes = {}) {
  return stubApi({
    '/api/cities': answer(CITIES),
    '/api/cities/berlin/reach': answer(reachPayload()),
    '/api/cities/paris/reach': answer(reachPayload({ city: PARIS, people: [300_000, 100_000] })),
    '/api/cities/london/reach': answer(reachPayload({ city: LONDON, people: [100_000, 300_000] })),
    ...routes,
  });
}

function openView(comparison: Partial<Comparison> = {}) {
  useCompareStore.getState().openWith({ a: 'paris', b: 'london', minutes: 15, needs: [...NEED_IDS], ...comparison });
  return renderWithProviders(
    <>
      <CssBaseline />
      <CompareView />
    </>,
  );
}

/** Opened, with the city names in place of their ids. */
async function openNamed(comparison: Partial<Comparison> = {}) {
  const view = openView(comparison);
  await screen.findByRole('region', { name: 'London' });
  return view;
}

const half = (name: string) => within(screen.getByRole('region', { name }));

async function openAndWait(comparison: Partial<Comparison> = {}) {
  const view = await openNamed(comparison);
  await half('Paris').findByText('of residents');
  await half('London').findByText('of residents');
  return view;
}

beforeEach(() => {
  // jsdom can't draw, and says so on the console when asked.
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
});
afterEach(() => {
  vi.restoreAllMocks();
});

it('shows both cities at the same time and needs', async () => {
  stubCities();
  await openAndWait();

  expect(screen.getByRole('dialog', { name: 'Compare two cities' })).toBeInTheDocument();
  for (const [name, share, coverage] of [
    ['Paris', '75%', 'The 20 arrondissements, 400,000 residents'],
    ['London', '25%', 'All 33 boroughs, 400,000 residents'],
  ]) {
    expect(half(name).getByText(share)).toBeInTheDocument();
    expect(half(name).getByText(coverage)).toBeInTheDocument();
    expect(half(name).getByText(`Hardest to reach: supermarkets, ${share}`)).toBeInTheDocument();
  }
  expect(headline()).toBe(
    '75% of people in Paris and 25% in London can walk to all six everyday needs within 15 minutes.',
  );
});

it('names the city whose figure is announced', async () => {
  stubCities();
  await openAndWait();

  for (const [name, figure] of [['Paris', '75%'], ['London', '25%']]) {
    const announced = half(name).getByText(figure).closest('[aria-live="polite"]');
    expect(announced).toHaveAttribute('aria-atomic', 'true');
    expect(announced).toHaveTextContent(new RegExp(`^${name}: ${figure}\\s*of residents$`));
  }
});

it('changing the time changes both cities, and leaves the map alone', async () => {
  stubCities();
  const { user } = await openAndWait();

  act(() => screen.getByRole('slider', { name: 'Time limit' }).focus());
  await user.keyboard('{ArrowRight}');

  expect(half('Paris').getByText('100%')).toBeInTheDocument();
  expect(half('London').getByText('100%')).toBeInTheDocument();
  expect(useReachStore.getState().minutes).toBe(15);
});

it('changing the needs changes both cities', async () => {
  stubCities();
  const { user } = await openAndWait();

  await user.click(screen.getByRole('button', { name: 'Supermarket' }));

  expect(half('London').getByText('100%')).toBeInTheDocument();
  expect(headline()).toMatch(/can walk to all five chosen needs within 15 minutes\.$/);
});

it('offers only the times both cities have', async () => {
  stubCities({ '/api/cities/london/reach': answer(reachPayload({ city: LONDON, stops: [10, 15] })) });
  await openAndWait({ minutes: 20 });

  const slider = screen.getByRole('slider', { name: 'Time limit' });
  expect(slider).toHaveAttribute('min', '10');
  expect(slider).toHaveAttribute('max', '15');
  expect(headline()).toMatch(/within 15 minutes\.$/);
});

it('has no play button when there is only one time to show', async () => {
  stubCities({ '/api/cities/london/reach': answer(reachPayload({ city: LONDON, stops: [15] })) });
  await openAndWait();

  expect(screen.queryByRole('button', { name: 'Play' })).not.toBeInTheDocument();
});

it('plays through the times, and moving the slider stops it', async () => {
  stubCities();
  await openAndWait();
  vi.useFakeTimers();
  const shows = (minutes: number) => expect(headline()).toMatch(new RegExp(` within ${minutes} minutes\\.$`));

  fireEvent.click(screen.getByRole('button', { name: 'Play' }));
  shows(5);
  act(() => vi.advanceTimersByTime(1000));
  shows(10);
  expect(screen.getByRole('button', { name: 'Stop' })).toBeInTheDocument();

  fireEvent.keyDown(screen.getByRole('slider', { name: 'Time limit' }), { key: 'ArrowRight' });
  act(() => vi.advanceTimersByTime(5000));
  shows(15);
  expect(screen.getByRole('button', { name: 'Play' })).toBeInTheDocument();
});

it('changes a city, but does not offer the one already on the other side', async () => {
  stubCities();
  const { user } = await openAndWait();

  await user.click(screen.getByRole('combobox', { name: 'Second city' }));
  const options = screen.getAllByRole('option').map((option) => option.textContent);
  expect(options).toEqual(['Berlin', 'London']);
  await user.click(screen.getByRole('option', { name: 'Berlin' }));

  expect(await half('Berlin').findByText('75%')).toBeInTheDocument();
  expect(screen.queryByRole('region', { name: 'London' })).not.toBeInTheDocument();
  expect(screen.getByRole('combobox', { name: 'Second city' })).toHaveFocus();
});

it('shows the first city to arrive while the other loads', async () => {
  const london = heldAnswer();
  stubCities({ '/api/cities/london/reach': () => london.answer });
  await openNamed();

  expect(await half('Paris').findByText('75%')).toBeInTheDocument();
  expect(half('London').getByText('Loading London…')).toBeInTheDocument();
  expect(headline()).toMatch(/^75% of people in Paris can walk to/);

  london.release({ status: 200, body: reachPayload({ city: LONDON, people: [100_000, 300_000] }) });
  expect(await half('London').findByText('25%')).toBeInTheDocument();
});

it('says the server may be waking up when a city takes long', async () => {
  vi.useFakeTimers();
  const { answer: never } = heldAnswer();
  stubCities({ '/api/cities': () => never, '/api/cities/paris/reach': () => never, '/api/cities/london/reach': () => never });
  openView();
  expect(screen.queryByText(/^Waking up the analysis server/)).not.toBeInTheDocument();

  act(() => vi.advanceTimersByTime(4000));

  expect(screen.getAllByText(/^Waking up the analysis server/)).toHaveLength(2);
});

it('keeps one city on screen when the other fails, and retries it', async () => {
  let up = false;
  stubCities({
    '/api/cities/london/reach': () =>
      up ? { status: 200, body: reachPayload({ city: LONDON, people: [100_000, 300_000] }) } : { status: 500 },
  });
  const { user } = await openNamed();

  expect(await half('London').findByText("Couldn't load Everyday reach")).toBeInTheDocument();
  expect(await half('Paris').findByText('75%')).toBeInTheDocument();

  up = true;
  await user.click(half('London').getByRole('button', { name: 'Retry' }));
  expect(await half('London').findByText('25%')).toBeInTheDocument();
  // The button has gone, so the city it belonged to holds the reader's place.
  expect(screen.getByRole('region', { name: 'London' })).toHaveFocus();
});

it.each([
  ['has no data', { status: 404 }, 'Not built for this city yet'],
  ['has an estimate that is not reliable', { status: 200, body: reachPayload({ city: LONDON, passes: false }) }, 'Estimate not reliable here yet'],
])('says when a city %s', async (_what, londonAnswer, words) => {
  stubCities({ '/api/cities/london/reach': () => londonAnswer });
  await openNamed();

  expect(await half('London').findByText(words)).toBeInTheDocument();
  expect(half('London').queryByText(/%$/)).not.toBeInTheDocument();
});

it('still gives the figures when the browser has no 3D', async () => {
  stubCities();
  await openAndWait();

  expect(screen.getByText("This browser can't show the 3D model")).toBeInTheDocument();
  expect(half('Paris').getByText('75%')).toBeInTheDocument();
});

it.each([
  ['a desktop', false],
  ['a phone', true],
])('always shows the caution, the key and the credits on %s', async (_where, phone) => {
  if (phone) setMediaMatcher(PHONE);
  stubCities();
  await openAndWait();

  expect(screen.getByText('Not a ranking: each city covers a different area')).toBeInTheDocument();
  expect(screen.getByText(/^Population: GHSL, European Commission JRC \(CC BY 4\.0\)/)).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'OpenStreetMap' })).toHaveAttribute('href', 'https://www.openstreetmap.org/copyright');
  const key = within(screen.getByRole('list', { name: 'Block colours' }));
  expect(key.getAllByRole('listitem').map((item) => item.textContent)).toEqual(['All met', 'One missing', 'Two or more missing']);
  expect(screen.queryAllByText(/^Hardest to reach/)).toHaveLength(phone ? 0 : 2);
});

it.each([
  ['a desktop', null],
  ['a phone', PHONE],
  ['a phone on its side', SIDEWAYS_PHONE],
])('says what the shapes mean once on %s', async (_where, media) => {
  if (media) setMediaMatcher(media);
  stubCities();
  await openAndWait();

  expect(screen.queryAllByText(shapesLine('needs'))).toHaveLength(media ? 0 : 1);
  expect(screen.queryAllByText(SHAPES_BRIEF)).toHaveLength(media ? 1 : 0);
});

it.each([
  ['a desktop', false],
  ['a phone', true],
])('shows either city on the map with the same time and needs, on %s', async (_where, phone) => {
  if (phone) setMediaMatcher(PHONE);
  stubCities();
  useUIStore.getState().setSidebarOpen(true);
  const { user } = await openAndWait({ minutes: 10, needs: ['sm', 'pk'] });

  await user.click(half('London').getByRole('button', { name: 'Show on the map: London' }));

  expect(useCityStore.getState().selectedCity.id).toBe('london');
  expect(useReachStore.getState()).toMatchObject({ enabled: true, minutes: 10, needs: ['sm', 'pk'] });
  expect(useCompareStore.getState().open).toBe(false);
  // On a phone the side panel would cover the map it is showing.
  expect(useUIStore.getState().sidebarOpen).toBe(!phone);
});

it('closes with Escape and with the close button', async () => {
  stubCities();
  const { user } = await openAndWait();
  await user.keyboard('{Escape}');
  expect(useCompareStore.getState().open).toBe(false);

  act(() => useCompareStore.setState({ open: true }));
  await user.click(screen.getByRole('button', { name: 'Close' }));
  await waitFor(() => expect(useCompareStore.getState().open).toBe(false));
});

it('can be read everywhere, with one need chosen', async () => {
  stubCities();
  await openAndWait({ needs: ['sm'] });

  expectReadable(screen.getByRole('dialog'), parseColour(INK), [
    'Compare two cities',
    'All 33 boroughs, 400,000 residents',
    'of residents',
    'At least one need stays chosen',
    'Not a ranking: each city covers a different area',
    'Pharmacy',
    '20',
  ]);
});
