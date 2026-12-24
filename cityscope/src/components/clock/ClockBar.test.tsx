import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { Map as MapboxMap } from 'mapbox-gl';
import { applyShareState } from '../../lib/shareState';
import type { ShareState } from '../../lib/shareCodec';
import { useCityStore } from '../../store/cityStore';
import type { City } from '../../store/cityStore';
import { useClockStore } from '../../store/clockStore';
import { useCompareStore } from '../../store/compareStore';
import { useReachStore } from '../../store/reachStore';
import { useUIStore } from '../../store/uiStore';
import { heldAnswer, stubApi } from '../../test/fetchStub';
import type { StubAnswer } from '../../test/fetchStub';
import { HOURS_PATH, hoursFile, tooFewHours } from '../../test/hoursFixture';
import { PHONE, SIDEWAYS_PHONE, TABLET, setMediaMatcher } from '../../test/media';
import { REACH_PATH, reachPayload } from '../../test/reachFixture';
import { renderWithProviders } from '../../test/render';
import ClockBar from './ClockBar';

const TUE_14 = 48 + 28;
const SUN_14 = 316;

const LONDON: City = {
  id: 'london', name: 'London', country: 'UK', centerLng: -0.1, centerLat: 51.5, defaultZoom: 11, bounds: null,
};

/** A shared link, or the welcome example: Berlin on a Sunday at 14:00. */
const SUNDAY_LINK: ShareState = {
  v: 1,
  city: 'berlin',
  view: { lng: 13.4, lat: 52.5, zoom: 10, bearing: 0, pitch: 0 },
  layers: { roads: false, buildings: true, districts: false, heatmap: false },
  is3D: false,
  clock: { s: SUN_14, t: 15 },
};

const clock = () => useClockStore.getState();
const reach = () => useReachStore.getState();

const READY = {
  [HOURS_PATH]: (): StubAnswer => ({ status: 200, body: hoursFile() }),
  [REACH_PATH]: (): StubAnswer => ({ status: 200, body: reachPayload() }),
};

/** The bar as the app has it: another one for each city. */
function Bar() {
  return <ClockBar key={useCityStore((s) => s.selectedCity.id)} />;
}

const bar = () => screen.getByRole('region', { name: 'Open supermarkets' });
const chart = () => screen.getByRole('slider', { name: 'Time of the week' });
const button = (name: string) => screen.getByRole('button', { name });
/** The figure and its words, as they are read out. */
const figure = () => bar().textContent;

async function openBar(slot?: number, { minutes = 15 as 5 | 10 | 15 | 20 } = {}) {
  stubApi(READY);
  reach().setMinutes(minutes);
  clock().open(slot);
  const view = renderWithProviders(<Bar />);
  await screen.findByRole('slider');
  return view;
}

/** Makes the chart 336 px wide at the left edge, so a pixel is a half hour, and lets it hold the pointer. */
function measureChart() {
  const el = chart();
  el.getBoundingClientRect = () => ({ left: 0, width: 336 }) as DOMRect;
  el.setPointerCapture = () => {};
  return el;
}

describe('the figure', () => {
  it("opens at the city's own time", async () => {
    vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-27T13:20:00Z') });
    await openBar();

    expect(bar()).toHaveTextContent('Sunday 14:00');
    expect(figure()).toContain('At least75%can walk to an open supermarket within 15 minutes');
  });

  it('says how high it could be, unless that reads the same', async () => {
    await openBar(SUN_14, { minutes: 10 });
    expect(figure()).toContain('At least0%can walk to an open supermarket within 10 minutes');
    expect(figure()).toContain("At most 75%: some shops don't list their hours");

    act(() => reach().setMinutes(15));
    expect(figure()).toContain('At least75%');
    expect(figure()).not.toContain('At most');
  });

  it('is read out as it changes, but not over the chart, which says it itself', async () => {
    const { user } = await openBar(SUN_14, { minutes: 10 });
    const live = () => bar().querySelector('[aria-live]')?.getAttribute('aria-live');
    expect(live()).toBe('polite');

    act(() => chart().focus());
    expect(live()).toBe('off');
    expect(chart()).toHaveAttribute('aria-valuetext', 'Sunday 14:00, at least 0%, at most 75%');

    await user.tab({ shift: true });
    expect(button('Close open supermarkets')).toHaveFocus();
    expect(live()).toBe('polite');
  });
});

describe('moving through the week', () => {
  it('moves by the keyboard', async () => {
    await openBar(TUE_14);
    expect(chart()).toHaveAttribute('aria-valuetext', 'Tuesday 14:00, at least 75%');

    const moves: [string, string][] = [
      ['ArrowRight', 'Tuesday 14:30'],
      ['ArrowLeft', 'Tuesday 14:00'],
      ['PageUp', 'Wednesday 14:00'],
      ['PageDown', 'Tuesday 14:00'],
      ['ArrowUp', 'Tuesday 14:30'],
      ['ArrowDown', 'Tuesday 14:00'],
      ['End', 'Sunday 23:30'],
      ['Home', 'Monday 0:00'],
    ];
    for (const [key, words] of moves) {
      fireEvent.keyDown(chart(), { key });
      expect(chart().getAttribute('aria-valuetext'), key).toContain(words);
    }
    expect(chart()).toHaveAttribute('aria-valuenow', '0');
  });

  it("leaves the browser's own shortcuts alone", async () => {
    await openBar(TUE_14);
    expect(fireEvent.keyDown(chart(), { key: 'ArrowLeft', altKey: true })).toBe(true);
    expect(clock().slot).toBe(TUE_14);
  });

  it('moves the figure at once, and the map when it has rested', async () => {
    await openBar(TUE_14);
    vi.useFakeTimers();

    fireEvent.keyDown(chart(), { key: 'End' });
    expect(bar()).toHaveTextContent('Sunday 23:30');
    act(() => vi.advanceTimersByTime(149));
    expect(clock().mapSlot).toBe(TUE_14);
    act(() => vi.advanceTimersByTime(1));
    expect(clock().mapSlot).toBe(335);
  });

  it('follows the pointer past its edges, and lets the map catch up when it is let go', async () => {
    await openBar(TUE_14);
    vi.useFakeTimers();
    const el = measureChart();

    fireEvent.pointerMove(el, { clientX: 200 });
    expect(clock().slot).toBe(TUE_14);

    fireEvent.pointerDown(el, { clientX: 100, button: 0 });
    expect(clock()).toMatchObject({ slot: 100, mapSlot: TUE_14 });
    fireEvent.pointerMove(el, { clientX: 900 });
    expect(clock()).toMatchObject({ slot: 335, mapSlot: TUE_14 });
    fireEvent.pointerUp(el);
    expect(clock().mapSlot).toBe(335);

    fireEvent.pointerMove(el, { clientX: 10 });
    expect(clock().slot).toBe(335);
  });

  it('goes back to now', async () => {
    vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-27T13:20:00Z') });
    const { user } = await openBar(TUE_14);
    await user.click(button('Now'));
    expect(clock()).toMatchObject({ slot: SUN_14, mapSlot: SUN_14 });
  });

  it('plays a day in hours, and stops when a time is picked', async () => {
    await openBar(SUN_14);
    vi.useFakeTimers();

    fireEvent.click(button('Next 24 hours'));
    act(() => vi.advanceTimersByTime(600));
    expect(clock()).toMatchObject({ slot: SUN_14 + 2, mapSlot: SUN_14 + 2 });
    act(() => vi.advanceTimersByTime(23 * 600));
    expect(bar()).toHaveTextContent('Monday 14:00');

    fireEvent.click(button('Next 24 hours'));
    act(() => vi.advanceTimersByTime(600));
    fireEvent.keyDown(chart(), { key: 'Home' });
    act(() => vi.advanceTimersByTime(5000));
    expect(clock().slot).toBe(0);
    expect(button('Next 24 hours')).toBeInTheDocument();
  });

  it('stops playing on a second press', async () => {
    await openBar(SUN_14);
    vi.useFakeTimers();
    fireEvent.click(button('Next 24 hours'));
    fireEvent.click(button('Stop'));
    act(() => vi.advanceTimersByTime(5000));
    expect(clock().slot).toBe(SUN_14);
  });

  it('stops playing when its handle is grabbed, even without moving it', async () => {
    await openBar(SUN_14);
    const el = measureChart();
    vi.useFakeTimers();
    fireEvent.click(button('Next 24 hours'));

    fireEvent.pointerDown(el, { button: 0, clientX: SUN_14 + 0.5, pointerId: 1 });
    act(() => vi.advanceTimersByTime(5000));
    expect(clock().slot).toBe(SUN_14);
    expect(button('Next 24 hours')).toBeInTheDocument();
  });

  it('stops playing when the comparison opens over it', async () => {
    await openBar(SUN_14);
    vi.useFakeTimers();
    fireEvent.click(button('Next 24 hours'));

    act(() => useCompareStore.getState().openWith({ a: 'berlin', b: 'munich', minutes: 15, needs: ['sm'], slot: SUN_14 }));
    act(() => vi.advanceTimersByTime(5000));
    expect(clock().slot).toBe(SUN_14);
  });

  it('stops playing when a link or an example gives another time', async () => {
    await openBar(TUE_14);
    vi.useFakeTimers();
    fireEvent.click(button('Next 24 hours'));

    act(() => {
      applyShareState(SUNDAY_LINK, { jumpTo() {} } as unknown as MapboxMap, []);
    });
    act(() => vi.advanceTimersByTime(5000));
    expect(clock()).toMatchObject({ slot: SUN_14, mapSlot: SUN_14 });
    expect(button('Next 24 hours')).toBeInTheDocument();
  });
});

describe('a block', () => {
  it('shows its open, shut and unlisted shops, and the hours it can shop', async () => {
    const { user } = await openBar(SUN_14);
    act(() => reach().selectCell('h1'));

    const card = screen.getByRole('region', { name: 'This block' });
    expect(card).toHaveTextContent('about 300 residents');
    expect(within(card).getAllByRole('listitem').map((row) => row.textContent)).toEqual([
      'Station MarketOpen until 22:0011 min',
      'Corner MarketClosed. Opens Monday 7:305 min',
      "Unnamed supermarket, 10 min, doesn't list its hours",
    ]);
    // One run of open hours a day.
    const strip = screen.getByRole('img', {
      name: 'When this block has an open one within reach: Monday to Saturday, 7:30 to 22:00; Sunday, 8:00 to 22:00',
    });
    expect(strip.querySelectorAll('rect')).toHaveLength(7);
    // The city's figure stays.
    expect(figure()).toContain('At least75%');

    await user.click(button('Close block card'));
    expect(reach().selectedCell).toBeNull();
    expect(screen.queryByRole('region', { name: 'This block' })).toBeNull();
    expect(chart()).toHaveFocus();
  });

  it('says when none is known to be open, and when none is within reach', async () => {
    await openBar(SUN_14, { minutes: 10 });
    act(() => reach().selectCell('h1'));
    expect(screen.getByRole('region', { name: 'This block' })).toHaveTextContent('None known to be open within 10 minutes');

    act(() => reach().selectCell('h2'));
    expect(screen.getByRole('region', { name: 'This block' })).toHaveTextContent('No supermarket within 10 minutes, at any hour');
  });
});

describe('where the bar is narrow', () => {
  it('on a phone, swaps the day buttons for arrows when a block is selected, and goes back to the city', async () => {
    setMediaMatcher(PHONE);
    useUIStore.setState({ sidebarOpen: false });
    const { user } = await openBar(SUN_14);

    expect(bar()).toHaveTextContent('Sun 14:00');
    expect(button('Sunday')).toHaveAttribute('aria-pressed', 'true');
    await user.click(button('Tuesday'));
    expect(clock()).toMatchObject({ slot: TUE_14, mapSlot: TUE_14 });
    await user.click(button('Sunday'));

    act(() => reach().selectCell('h1'));
    expect(screen.queryByRole('button', { name: 'Tuesday' })).toBeNull();
    expect(screen.getAllByRole('listitem').map((row) => row.textContent)).toEqual([
      'Station MarketOpen until 22:0011 min',
      'Corner MarketClosed. Opens Monday 7:305 min',
      'Unnamed supermarketHours not listed10 min',
    ]);
    expect(bar()).not.toHaveTextContent('At least');
    expect(screen.getByRole('img', { name: 'When this block has an open one within reach: Sunday, 8:00 to 22:00' })).toBeInTheDocument();
    await user.click(button('Next day'));
    expect(clock().slot).toBe(28);
    await user.click(button('Previous day'));
    expect(clock().slot).toBe(SUN_14);

    await user.click(button('Back to the city'));
    expect(reach().selectedCell).toBeNull();
    expect(button('Tuesday')).toBeInTheDocument();
  });

  it('on a phone, opens the sidebar for the walking time', async () => {
    setMediaMatcher(PHONE);
    useUIStore.setState({ sidebarOpen: false });
    const { user } = await openBar(SUN_14);
    await user.click(button('Adjust'));
    expect(useUIStore.getState().sidebarOpen).toBe(true);
  });

  it('on a tablet, gives way beside the open sidebar and takes its room back without it', async () => {
    setMediaMatcher(TABLET);
    useUIStore.setState({ sidebarOpen: true });
    await openBar(SUN_14);
    expect(button('Tuesday')).toBeInTheDocument();

    act(() => useUIStore.getState().setSidebarOpen(false));
    expect(screen.queryByRole('button', { name: 'Tuesday' })).toBeNull();
  });

  it('drags along the day shown', async () => {
    setMediaMatcher(PHONE);
    await openBar(SUN_14);
    const el = measureChart();
    fireEvent.pointerDown(el, { clientX: 0, button: 0 });
    expect(clock().slot).toBe(6 * 48);
    fireEvent.pointerMove(el, { clientX: 168 });
    expect(clock().slot).toBe(6 * 48 + 24);
  });

  it('on a short screen says it in one line, and shows one row for a block', async () => {
    setMediaMatcher(SIDEWAYS_PHONE);
    await openBar(SUN_14, { minutes: 10 });
    expect(figure()).toContain('At least 0% have an open supermarket within 10 minutes, at most 75%');

    act(() => reach().selectCell('h1'));
    expect(screen.getAllByRole('listitem').map((row) => row.textContent)).toEqual(['None known to be open within 10 minutes']);
    act(() => reach().setMinutes(15));
    expect(screen.getAllByRole('listitem').map((row) => row.textContent)).toEqual(['Station MarketOpen until 22:0011 min']);
    fireEvent.click(button('Back to the city'));
    expect(reach().selectedCell).toBeNull();
  });
});

describe('when there is no chart', () => {
  function openWith(answer: () => StubAnswer | Promise<StubAnswer>) {
    stubApi({ ...READY, [HOURS_PATH]: answer });
    clock().open(SUN_14);
    return renderWithProviders(<Bar />);
  }

  it('says it is loading, and why when that takes long', async () => {
    const { answer, release } = heldAnswer();
    vi.useFakeTimers();
    openWith(() => answer);

    expect(bar()).toHaveTextContent('Loading opening hours…');
    expect(bar()).not.toHaveTextContent('Waking up');
    act(() => vi.advanceTimersByTime(4000));
    expect(bar()).toHaveTextContent('Waking up the analysis server');

    vi.useRealTimers();
    release({ status: 200, body: hoursFile() });
    await screen.findByRole('slider');
  });

  it('says a city has too few hours', async () => {
    openWith(() => ({ status: 200, body: tooFewHours() }));
    await waitFor(() =>
      expect(bar()).toHaveTextContent("Only 48% of Berlin's supermarkets list their hours, too few for a fair answer"),
    );
    expect(screen.queryByRole('slider')).toBeNull();
    expect(clock().enabled).toBe(true);
  });

  it('says a city has none yet', async () => {
    openWith(() => ({ status: 404 }));
    await waitFor(() => expect(bar()).toHaveTextContent('No opening hours for this city yet'));
  });

  it('says it failed, tries again when asked, and keeps the keyboard there', async () => {
    let down = true;
    const { user } = openWith(() => (down ? { status: 500 } : { status: 200, body: hoursFile() }));
    await waitFor(() => expect(bar()).toHaveTextContent("Couldn't load opening hours"));

    down = false;
    await user.click(button('Retry'));
    await screen.findByRole('slider');
    expect(bar()).toHaveFocus();
  });
});

it("drops the old city's figure and stops playing when the city changes, but keeps the time", async () => {
  await openBar(SUN_14);
  const { answer } = heldAnswer();
  stubApi({ ...READY, '/api/cities/london/hours': () => answer });
  vi.useFakeTimers();
  fireEvent.click(button('Next 24 hours'));

  act(() => useCityStore.getState().setCity(LONDON));
  expect(bar()).toHaveTextContent('Loading opening hours…');
  expect(bar()).not.toHaveTextContent('75%');
  act(() => vi.advanceTimersByTime(3000));
  expect(clock().slot).toBe(SUN_14);
});

it('gives the map the last time picked, even if the city changes before it has rested', async () => {
  await openBar(TUE_14);
  const { answer } = heldAnswer();
  stubApi({ ...READY, '/api/cities/london/hours': () => answer });
  fireEvent.keyDown(chart(), { key: 'End' });
  expect(clock().mapSlot).toBe(TUE_14);
  act(() => useCityStore.getState().setCity(LONDON));
  expect(clock()).toMatchObject({ slot: 335, mapSlot: 335 });
});

it('closing it turns the view off and clears the block', async () => {
  const { user } = await openBar(SUN_14);
  act(() => reach().selectCell('h1'));

  await user.click(button('Close open supermarkets'));

  expect(clock().enabled).toBe(false);
  expect(reach().selectedCell).toBeNull();
  expect(screen.queryByRole('region')).toBeNull();
});
