import CssBaseline from '@mui/material/CssBaseline';
import { act, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { SHAPES_BRIEF, shapesLine } from '../../lib/cityModel/words';
import { atMostLine, weekTitle } from '../../lib/clock/copy';
import { weekShares } from '../../lib/clock/week';
import { percent } from '../../lib/reach/copy';
import { NEED_IDS, REACH_MINUTES } from '../../lib/reach/model';
import { columnsFor } from '../../lib/reach/summary';
import { useCityStore } from '../../store/cityStore';
import type { City } from '../../store/cityStore';
import { useClockStore } from '../../store/clockStore';
import { useCompareStore } from '../../store/compareStore';
import type { Comparison } from '../../store/compareStore';
import { useReachStore } from '../../store/reachStore';
import { useUIStore } from '../../store/uiStore';
import { expectReadable, parseColour } from '../../test/contrast';
import { heldAnswer, stubApi } from '../../test/fetchStub';
import { headline } from '../../test/headline';
import { hoursFile, tooFewHours } from '../../test/hoursFixture';
import { PHONE, SIDEWAYS_PHONE, setMediaMatcher } from '../../test/media';
import { FIXTURE_K, reachPayload } from '../../test/reachFixture';
import { renderWithProviders } from '../../test/render';
import { INK, INK_1 } from '../../theme';
import CompareView from './CompareView';

const TUE_14 = 76;
const FRI_20 = 232;
const SUN_14 = 316;

const cityRow = (id: string, name: string): City => ({
  id,
  name,
  country: 'Testland',
  centerLng: 0,
  centerLat: 50,
  defaultZoom: 12,
  bounds: null,
});
const NAMES: Record<string, string> = {
  berlin: 'Berlin',
  london: 'London',
  munich: 'Munich',
  'new-york': 'New York',
  paris: 'Paris',
};
const CITIES = Object.entries(NAMES).map(([id, name]) => cityRow(id, name));

const PARIS_PEOPLE: [number, number] = [300_000, 100_000];
const MUNICH_PEOPLE: [number, number] = [100_000, 300_000];

type Routes = Parameters<typeof stubApi>[0];
const answer = (body: unknown) => () => ({ status: 200, body });
const blocks = (id: string, people: [number, number]) =>
  reachPayload({ city: { id, name: NAMES[id], coverage: 'whole city' }, people });
const hours = (id: string) => hoursFile({ city: id, cityName: NAMES[id] });
const tooFew = (id: string, listedShare: number) => tooFewHours({ city: id, cityName: NAMES[id], listedShare });

/**
 * On a Sunday at 14:00, 75% of Paris has an open supermarket within 15 minutes
 * and 25% of Munich. London and New York don't list enough hours to say.
 */
function stubCities(routes: Routes = {}) {
  return stubApi({
    '/api/cities': answer(CITIES),
    '/api/cities/berlin/reach': answer(blocks('berlin', [200_000, 200_000])),
    '/api/cities/berlin/hours': answer(hours('berlin')),
    '/api/cities/paris/reach': answer(blocks('paris', PARIS_PEOPLE)),
    '/api/cities/paris/hours': answer(hours('paris')),
    '/api/cities/munich/reach': answer(blocks('munich', MUNICH_PEOPLE)),
    '/api/cities/munich/hours': answer(hours('munich')),
    '/api/cities/london/reach': answer(blocks('london', MUNICH_PEOPLE)),
    '/api/cities/london/hours': answer(tooFew('london', 0.47)),
    '/api/cities/new-york/reach': answer(blocks('new-york', MUNICH_PEOPLE)),
    '/api/cities/new-york/hours': answer(tooFew('new-york', 0.31)),
    ...routes,
  });
}

/** Opened on open supermarkets, with the city names in place of their ids. */
async function openClock(comparison: Partial<Comparison> = {}) {
  const asked = { a: 'paris', b: 'munich', minutes: 15, needs: [...NEED_IDS], slot: SUN_14, ...comparison } as Comparison;
  useCompareStore.getState().openWith(asked);
  const view = renderWithProviders(
    <>
      <CssBaseline />
      <CompareView />
    </>,
  );
  await screen.findByRole('region', { name: NAMES[asked.b] });
  return view;
}

async function openAndWait(comparison: Partial<Comparison> = {}) {
  const view = await openClock(comparison);
  await half('Paris').findByText(/^At least/);
  await half('Munich').findByText(/^At least/);
  return view;
}

const half = (name: string) => within(screen.getByRole('region', { name }));
const slider = () => screen.getByRole('slider', { name: 'Time of the week' });
const button = (name: string) => screen.getByRole('button', { name });
const compare = () => useCompareStore.getState();

beforeEach(() => {
  // jsdom can't draw, and says so on the console when asked.
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
});
afterEach(() => {
  vi.restoreAllMocks();
});

it('asks both cities about open supermarkets, on a Sunday at first', async () => {
  stubCities();
  const { user } = await openClock({ slot: undefined });
  expect(button('Everyday needs')).toHaveAttribute('aria-pressed', 'true');

  await user.click(button('Open supermarkets'));

  expect(await half('Paris').findByText('75%')).toBeInTheDocument();
  expect(await half('Munich').findByText('25%')).toBeInTheDocument();
  for (const name of ['Paris', 'Munich']) {
    expect(half(name).getByText(/^At least/)).toBeInTheDocument();
    expect(half(name).getByText('of residents')).toBeInTheDocument();
    expect(half(name).queryByText(/^Hardest to reach/)).not.toBeInTheDocument();
  }
  expect(screen.getByText('Sunday 14:00')).toBeInTheDocument();
  expect(button('Everyday needs')).toHaveAttribute('aria-pressed', 'false');
  expect(button('Open supermarkets')).toHaveAttribute('aria-pressed', 'true');
  expect(screen.queryByRole('button', { name: 'Pharmacy' })).not.toBeInTheDocument();
  expect(screen.getAllByRole('slider')).toEqual([slider()]);
});

it.each(REACH_MINUTES.flatMap((minutes) => [TUE_14, FRI_20, SUN_14].map((slot) => ({ minutes, slot }))))(
  "gives the map's figures at half hour $slot within $minutes minutes",
  async ({ minutes, slot }) => {
    stubCities();
    await openAndWait({ minutes, slot });

    for (const [name, id, people] of [['Paris', 'paris', PARIS_PEOPLE], ['Munich', 'munich', MUNICH_PEOPLE]] as const) {
      const { low, high } = weekShares(hours(id), columnsFor(blocks(id, people).features), minutes, FIXTURE_K);
      expect(half(name).getByText(percent(low[slot]))).toBeInTheDocument();
      expect(half(name).queryByText(/^At most/)?.textContent ?? null).toBe(atMostLine(low[slot], high[slot]));
    }
  },
);

it('gives the answer in one sentence, and changes it with the time', async () => {
  stubCities();
  const { user } = await openAndWait();
  expect(headline()).toBe(
    'On Sunday at 14:00, at least 75% of people in Paris and 25% in Munich can walk to an open supermarket within 15 minutes.',
  );

  act(() => slider().focus());
  await user.keyboard('{ArrowRight}');

  expect(headline()).toMatch(/^On Sunday at 14:30, at least 75%/);
  // The halves announce their figures already.
  expect(document.querySelector('[data-headline]')?.closest('[aria-live]')).toBeNull();
});

it("says how high a figure could be, because some shops don't list their hours", async () => {
  stubCities();
  await openAndWait({ minutes: 10 });

  expect(half('Paris').getByText('0%')).toBeInTheDocument();
  expect(half('Paris').getByText("At most 75%: some shops don't list their hours")).toBeInTheDocument();
});

it('moves both cities with the keyboard, and says so once', async () => {
  stubCities();
  const { user } = await openAndWait();
  const live = (name: string) => half(name).getByText(/^At least/).closest('[aria-live]');
  expect(live('Paris')).toHaveAttribute('aria-live', 'polite');

  act(() => slider().focus());
  await user.keyboard('{ArrowRight}');

  expect(screen.getByText('Sunday 14:30')).toBeInTheDocument();
  expect(slider()).toHaveAttribute('aria-valuetext', 'Sunday 14:30. Paris, at least 75%. Munich, at least 25%');
  expect(live('Paris')).toHaveAttribute('aria-live', 'off');
  expect(live('Munich')).toHaveAttribute('aria-live', 'off');

  act(() => slider().blur());
  expect(live('Paris')).toHaveAttribute('aria-live', 'polite');
});

it('names the city whose figure is announced', async () => {
  stubCities();
  await openAndWait();

  for (const [name, figure] of [['Paris', '75%'], ['Munich', '25%']]) {
    const announced = half(name).getByText(figure).closest('[aria-live="polite"]');
    expect(announced).toHaveAttribute('aria-atomic', 'true');
    expect(announced).toHaveTextContent(new RegExp(`^${name}: At least ${figure}\\s*of residents`));
  }
});

it('keeps room for the longest sentence, which nobody sees or hears', async () => {
  stubCities();
  await openAndWait();

  const room = screen.getByText(/^Wednesday at /).closest('[aria-hidden="true"]');
  expect(room).toHaveTextContent(/people in Paris and .* in Munich can walk to an open supermarket within 15 minutes\.$/);
  expect(room).not.toBeVisible();
});

it('plays a day an hour at a time, and stops when a time is picked', async () => {
  stubCities();
  await openAndWait();
  vi.useFakeTimers();

  fireEvent.click(button('Next 24 hours'));
  expect(screen.getByText('Sunday 14:00')).toBeInTheDocument();
  act(() => vi.advanceTimersByTime(600));
  expect(screen.getByText('Sunday 15:00')).toBeInTheDocument();
  expect(button('Stop')).toBeInTheDocument();
  expect(half('Paris').getByText(/^At least/).closest('[aria-live]')).toHaveAttribute('aria-live', 'off');

  fireEvent.keyDown(slider(), { key: 'ArrowRight' });
  act(() => vi.advanceTimersByTime(5000));
  expect(screen.getByText('Sunday 15:30')).toBeInTheDocument();
  expect(button('Next 24 hours')).toBeInTheDocument();
});

it('goes on playing when a city changes, and never shows the old figures under the new name', async () => {
  const berlin = heldAnswer();
  stubCities({ '/api/cities/berlin/hours': () => berlin.answer });
  await openAndWait();
  vi.useFakeTimers();
  fireEvent.click(button('Next 24 hours'));

  act(() => compare().setCity(1, 'berlin'));
  await act(() => vi.advanceTimersByTimeAsync(600));

  expect(half('Berlin').getByText('Loading opening hours…')).toBeInTheDocument();
  expect(half('Berlin').queryByText(/%$/)).not.toBeInTheDocument();
  expect(headline()).toBe(
    'On Sunday at 15:00, at least 75% of people in Paris can walk to an open supermarket within 15 minutes.',
  );
  expect(screen.getByText('Sunday 15:00')).toBeInTheDocument();

  berlin.release({ status: 200, body: hours('berlin') });
  await act(() => vi.advanceTimersByTimeAsync(600));
  expect(half('Berlin').getByText('50%')).toBeInTheDocument();
  expect(screen.getByText('Sunday 16:00')).toBeInTheDocument();
});

it("announces why a city can't answer, even while a day plays", async () => {
  stubCities();
  await openAndWait();
  vi.useFakeTimers();
  fireEvent.click(button('Next 24 hours'));

  act(() => compare().setCity(1, 'london'));
  await act(() => vi.advanceTimersByTimeAsync(600));

  expect(half('London').getByText(/^Only 47%/).closest('[aria-live]')).toHaveAttribute('aria-live', 'polite');
  expect(half('Paris').getByText(/^At least/).closest('[aria-live]')).toHaveAttribute('aria-live', 'off');
});

it("changes the walking time for both cities, and leaves the map's alone", async () => {
  stubCities();
  const { user } = await openAndWait();

  await user.click(screen.getByRole('combobox', { name: 'Walking time' }));
  await user.click(screen.getByRole('option', { name: 'Within 10 minutes' }));

  for (const name of ['Paris', 'Munich']) expect(half(name).getByText('0%')).toBeInTheDocument();
  expect(headline()).toMatch(/within 10 minutes\.$/);
  expect(useReachStore.getState().minutes).toBe(15);
});

it('shows Everyday needs at once when switched back before the hours arrive', async () => {
  const paris = heldAnswer();
  const munich = heldAnswer();
  stubCities({ '/api/cities/paris/hours': () => paris.answer, '/api/cities/munich/hours': () => munich.answer });
  const { user } = await openClock({ slot: undefined });
  await half('Paris').findByText('75%');

  await user.click(button('Open supermarkets'));
  expect(half('Paris').getByText('Loading opening hours…')).toBeInTheDocument();
  expect(half('Paris').queryByText(/%$/)).not.toBeInTheDocument();
  expect(headline()).toBe('Who can walk to an open supermarket within 15 minutes?');
  expect(slider()).toHaveAttribute('aria-valuetext', 'Sunday 14:00. Paris, loading. Munich, loading');

  await user.click(button('Everyday needs'));
  expect(half('Paris').getByText('75%')).toBeInTheDocument();
  expect(half('Munich').getByText('25%')).toBeInTheDocument();
  expect(headline()).toMatch(/can walk to all six everyday needs within 15 minutes\.$/);
  expect(screen.queryByText('Loading opening hours…')).not.toBeInTheDocument();
});

it('changing the question stops whichever is playing', async () => {
  stubCities();
  await openAndWait();
  vi.useFakeTimers();

  fireEvent.click(button('Next 24 hours'));
  fireEvent.click(button('Everyday needs'));
  act(() => vi.advanceTimersByTime(5000));
  expect(compare().slot).toBe(SUN_14);

  fireEvent.click(button('Play'));
  fireEvent.click(button('Open supermarkets'));
  act(() => vi.advanceTimersByTime(5000));
  expect(compare().minutes).toBe(5);
  expect(button('Next 24 hours')).toBeInTheDocument();
});

it('says the server may be waking up when the hours take long', async () => {
  vi.useFakeTimers();
  const { answer: never } = heldAnswer();
  stubCities({ '/api/cities/paris/hours': () => never, '/api/cities/munich/hours': () => never });
  useCompareStore.getState().openWith({ a: 'paris', b: 'munich', minutes: 15, needs: [...NEED_IDS], slot: SUN_14 });
  renderWithProviders(<CompareView />);

  await act(() => vi.advanceTimersByTimeAsync(4500));

  expect(screen.getAllByText('Loading opening hours…')).toHaveLength(2);
  expect(screen.getAllByText(/^Waking up the analysis server/)).toHaveLength(2);
});

it("says why a city can't answer, and offers one that can", async () => {
  stubCities();
  const { user } = await openClock({ b: 'london' });
  await half('Paris').findByText('75%');

  expect(
    await half('London').findByText("Only 47% of London's supermarkets list their hours, too few for a fair answer"),
  ).toBeInTheDocument();
  expect(half('London').queryByRole('button', { name: 'Show on the map: London' })).not.toBeInTheDocument();
  expect(half('Paris').getByRole('button', { name: 'Show on the map: Paris' })).toBeInTheDocument();
  expect(screen.getByText('Not enough listed hours')).toBeInTheDocument();
  expect(headline()).toMatch(/^On Sunday at 14:00, at least 75% of people in Paris can walk .* London lists too few opening hours to say\.$/);
  expect(slider()).toHaveAttribute('aria-valuetext', 'Sunday 14:00. Paris, at least 75%. London, no answer');

  await user.click(button('Show Munich instead'));

  expect(await half('Munich').findByText('25%')).toBeInTheDocument();
  // The button has gone, so the city it brought holds the reader's place.
  expect(screen.getByRole('region', { name: 'Munich' })).toHaveFocus();
});

const LONDON_REPLACED = 'In place of London, where too few supermarkets list their hours';
const LONDON_REPLACED_BRIEF = 'London lists too few opening hours, so Munich is shown.';

it("never starts on a city that can't answer, and says which one it replaced", async () => {
  stubCities();
  const { user } = await openClock({ b: 'london', slot: undefined });

  await user.click(button('Open supermarkets'));

  expect(await half('Munich').findByText('25%')).toBeInTheDocument();
  expect(half('Munich').getByText(LONDON_REPLACED)).toHaveAttribute('role', 'status');
  expect(screen.queryByText(LONDON_REPLACED_BRIEF)).not.toBeInTheDocument();
  expect(screen.queryByRole('region', { name: 'London' })).not.toBeInTheDocument();

  await user.click(button('Everyday needs'));

  expect(await half('London').findByText('25%')).toBeInTheDocument();
  expect(screen.queryByText(LONDON_REPLACED)).not.toBeInTheDocument();
});

it.each([
  ['a phone', PHONE],
  ['a phone on its side', SIDEWAYS_PHONE],
])('on %s, says which city was replaced once, above both', async (_where, media) => {
  setMediaMatcher(media);
  stubCities();
  const { user } = await openClock({ b: 'london', slot: undefined });

  await user.click(button('Open supermarkets'));

  expect(await half('Munich').findByText('25%')).toBeInTheDocument();
  expect(screen.getByText(LONDON_REPLACED_BRIEF)).toHaveAttribute('role', 'status');
  expect(screen.queryByText(LONDON_REPLACED)).not.toBeInTheDocument();
});

it('marks the cities with too few hours in the list, and still offers them', async () => {
  stubCities();
  const { user } = await openAndWait();
  const picker = () => screen.getByRole('combobox', { name: 'Second city' });

  await user.click(picker());
  expect(screen.getAllByRole('option').map((option) => option.textContent)).toEqual([
    'Berlin',
    'London too few hours listed',
    'Munich',
    'New York too few hours listed',
  ]);
  await user.click(screen.getByRole('option', { name: 'London too few hours listed' }));

  expect(await half('London').findByText(/^Only 47%/)).toBeInTheDocument();
  expect(picker()).toHaveTextContent(/^London$/);

  await user.click(button('Everyday needs'));
  await user.click(picker());
  expect(screen.getAllByRole('option').map((option) => option.textContent)).toEqual(['Berlin', 'London', 'Munich', 'New York']);
});

it('tells the truth when a listed city has too few hours after all', async () => {
  stubCities({ '/api/cities/munich/hours': answer(tooFew('munich', 0.6)) });
  const { user } = await openClock({ slot: undefined });

  await user.click(button('Open supermarkets'));

  expect(await half('Munich').findByText(/^Only 60%/)).toBeInTheDocument();
  expect(half('Munich').queryByText(/%$/)).not.toBeInTheDocument();
});

it('offers two different cities when neither can answer', async () => {
  stubCities();
  const { user } = await openClock({ a: 'london', b: 'new-york' });

  const offers = await screen.findAllByRole('button', { name: /instead$/ });
  expect(offers.map((offer) => offer.textContent)).toEqual(['Show Munich instead', 'Show Munich instead']);
  await user.click(offers[0]);

  expect(await half('Munich').findByText('25%')).toBeInTheDocument();
  await user.click(half('New York').getByRole('button', { name: 'Show Paris instead' }));
  expect(await half('Paris').findByText('75%')).toBeInTheDocument();
});

it("keeps one city on screen when the other's hours fail, and retries them", async () => {
  let up = false;
  stubCities({ '/api/cities/munich/hours': () => (up ? { status: 200, body: hours('munich') } : { status: 500 }) });
  const { user } = await openClock();

  expect(await half('Munich').findByText("Couldn't load opening hours")).toBeInTheDocument();
  expect(await half('Paris').findByText('75%')).toBeInTheDocument();

  up = true;
  await user.click(half('Munich').getByRole('button', { name: 'Retry' }));
  expect(await half('Munich').findByText('25%')).toBeInTheDocument();
  expect(screen.getByRole('region', { name: 'Munich' })).toHaveFocus();
});

it("retries the model of a city that can't answer", async () => {
  let up = false;
  stubCities({
    '/api/cities/london/reach': () => (up ? { status: 200, body: blocks('london', MUNICH_PEOPLE) } : { status: 500 }),
  });
  const { user } = await openClock({ b: 'london' });

  expect(await half('London').findByText(/^Only 47%/)).toBeInTheDocument();
  expect(await half('London').findByText("Couldn't load the model")).toBeInTheDocument();

  up = true;
  await user.click(half('London').getByRole('button', { name: 'Retry' }));
  expect(await half('London').findByText(/^Whole city/)).toBeInTheDocument();
  expect(half('London').queryByText("Couldn't load the model")).not.toBeInTheDocument();
  expect(screen.getByRole('region', { name: 'London' })).toHaveFocus();
});

it('says when a city has no opening hours yet, and offers one that has', async () => {
  stubCities({ '/api/cities/berlin/hours': () => ({ status: 404 }) });
  await openClock({ b: 'berlin' });

  expect(await half('Berlin').findByText('No opening hours for this city yet')).toBeInTheDocument();
  expect(half('Berlin').getByRole('button', { name: 'Show Munich instead' })).toBeInTheDocument();
  expect(screen.getByText('No answer')).toBeInTheDocument();
});

it('never offers a city itself', async () => {
  stubCities({ '/api/cities/munich/hours': () => ({ status: 404 }) });
  await openClock();

  expect(await half('Munich').findByText('No opening hours for this city yet')).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /instead$/ })).not.toBeInTheDocument();
});

it.each([
  ['a desktop', false],
  ['a phone', true],
])("shows a city's open supermarkets on the map at the same time, on %s", async (_where, phone) => {
  if (phone) setMediaMatcher(PHONE);
  stubCities();
  useUIStore.getState().setSidebarOpen(true);
  const { user } = await openAndWait({ minutes: 10, slot: FRI_20 });

  await user.click(half('Munich').getByRole('button', { name: 'Show on the map: Munich' }));

  expect(useCityStore.getState().selectedCity.id).toBe('munich');
  expect(useClockStore.getState()).toMatchObject({ enabled: true, slot: FRI_20 });
  expect(useReachStore.getState()).toMatchObject({ enabled: false, minutes: 10 });
  expect(compare().open).toBe(false);
  expect(useUIStore.getState().sidebarOpen).toBe(!phone);
});

it('on a phone, the walking time is picked inside the sentence', async () => {
  setMediaMatcher(PHONE);
  stubCities();
  const { user } = await openAndWait();
  expect(headline()).toBe(
    'On Sunday at 14:00, at least 75% of people in Paris and 25% in Munich can walk to an open supermarket within 15 minutes.',
  );
  const menu = screen.getByRole('combobox', { name: 'Walking time' });
  expect(menu.closest('[data-headline]')).toBeInTheDocument();

  await user.click(menu);
  await user.click(screen.getByRole('option', { name: '10 minutes' }));

  for (const name of ['Paris', 'Munich']) expect(half(name).getByText('0%')).toBeInTheDocument();
  expect(headline()).toMatch(/within 10 minutes\.$/);
});

it('on its side, a phone leaves the walking time to the menu below', async () => {
  setMediaMatcher(SIDEWAYS_PHONE);
  stubCities();
  await openAndWait();

  expect(headline()).toBe(
    'On Sunday at 14:00, at least 75% of people in Paris and 25% in Munich can walk to an open supermarket.',
  );
  expect(screen.getByRole('combobox', { name: 'Walking time' }).closest('[data-headline]')).toBeNull();
  // Its narrow columns are for the figures; the sentence says of whom.
  expect(screen.queryByText('of residents')).not.toBeInTheDocument();
});

it('on a phone, shows a day at a time', async () => {
  setMediaMatcher(PHONE);
  stubCities();
  const { user } = await openAndWait({ minutes: 10 });

  expect(screen.getByRole('dialog', { name: 'Compare two cities' })).toBeInTheDocument();
  expect(half('Paris').getByText('At most 75%')).toBeInTheDocument();
  const key = within(screen.getByRole('list', { name: 'Block colours' }));
  expect(key.getAllByRole('listitem').map((item) => item.textContent)).toEqual([
    'An open one',
    'None known to be open',
    'None at any hour',
  ]);

  expect(screen.getByText('Sun 14:00')).toBeInTheDocument();
  await user.click(button('Previous day'));
  expect(screen.getByText('Sat 14:00')).toBeInTheDocument();
  await user.click(button('Next day'));
  expect(screen.getByText('Sun 14:00')).toBeInTheDocument();
});

it.each([
  ['a desktop', null],
  ['a phone', PHONE],
  ['a phone on its side', SIDEWAYS_PHONE],
])('always shows the caution, the key and the credits on %s', async (_where, media) => {
  if (media) setMediaMatcher(media);
  stubCities();
  await openAndWait();

  expect(screen.getByText('Not a ranking: each city covers a different area')).toBeInTheDocument();
  expect(screen.getByText(/^Population: GHSL, European Commission JRC \(CC BY 4\.0\)/)).toHaveTextContent(
    'Hours are as listed on 20 Oct 2026. They can be wrong, and leave out public holidays.',
  );
  expect(within(screen.getByRole('list', { name: 'Block colours' })).getAllByRole('listitem')).toHaveLength(3);
});

it.each([
  ['a desktop', null],
  ['a phone', PHONE],
  ['a phone on its side', SIDEWAYS_PHONE],
])('says what the shapes mean once on %s', async (_where, media) => {
  if (media) setMediaMatcher(media);
  stubCities();
  await openAndWait();

  expect(screen.queryAllByText(shapesLine('clock'))).toHaveLength(media ? 0 : 1);
  expect(screen.queryAllByText(SHAPES_BRIEF)).toHaveLength(media ? 1 : 0);
});

it.each([
  ['a desktop', null],
  ['a phone', PHONE],
  ['a phone on its side', SIDEWAYS_PHONE],
])('says what the week chart shows and how to read it on %s', async (_where, media) => {
  if (media) setMediaMatcher(media);
  stubCities();
  await openAndWait();

  const title = screen.getByText(weekTitle(15, media !== null));
  expect(title.parentElement).toHaveTextContent(/at least\s*at most$/);
  // Each city's own, hidden from screen readers, which hear the figures from the slider.
  for (const end of ['100%', '0']) {
    const marks = screen.getAllByText(end);
    expect(marks).toHaveLength(2);
    for (const mark of marks) expect(mark.closest('[aria-hidden="true"]')).toBeInTheDocument();
  }
});

it("the week chart's title follows the walking time", async () => {
  stubCities();
  await openAndWait();
  act(() => compare().setMinutes(20));
  expect(screen.getByText(weekTitle(20, false))).toBeInTheDocument();
});

it("gives a city that can't answer no scale, and keeps its words clear of the time's line", async () => {
  stubCities();
  await openClock({ b: 'london' });
  await half('Paris').findByText('75%');
  await half('London').findByText(/^Only 47%/);

  expect(screen.getAllByText('100%')).toHaveLength(1);
  expect(screen.getAllByText('0')).toHaveLength(1);
  const words = getComputedStyle(screen.getByText('Not enough listed hours'));
  expect(parseColour(words.backgroundColor)).toEqual(parseColour(INK_1));
  expect(words.position).toBe('relative');
  expect(Number(words.zIndex)).toBeGreaterThan(0);
});

it("explains the grey of a city that can't answer, only while there is one", async () => {
  const london = heldAnswer();
  stubCities({ '/api/cities/london/hours': () => london.answer });
  await openAndWait();
  const key = () =>
    within(screen.getByRole('list', { name: 'Block colours' }))
      .getAllByRole('listitem')
      .map((item) => item.textContent);
  expect(key()).toHaveLength(3);

  act(() => compare().setCity(1, 'london'));
  await half('London').findByText('Loading opening hours…');
  expect(key()).toHaveLength(3);

  london.release({ status: 200, body: tooFew('london', 0.47) });
  await half('London').findByText(/^Only 47%/);
  expect(key()).toHaveLength(4);
  expect(key().at(-1)).toBe('No answer');
});

it('can be read everywhere', async () => {
  stubCities();
  await openClock({ b: 'london' });
  await half('Paris').findByText('75%');
  await half('London').findByText(/^Only 47%/);

  expectReadable(screen.getByRole('dialog'), parseColour(INK), [
    'Everyday needs',
    'Open supermarkets',
    'of residents',
    'Sunday at 14:00',
    ', at least',
    'Show Munich instead',
    'Sunday 14:00',
    'Within 15 minutes',
    'Not enough listed hours',
    weekTitle(15, false),
    'at least',
    'at most',
    '100%',
    shapesLine('clock'),
    'An open one within reach',
    'No answer',
    'Tue',
  ]);
});
