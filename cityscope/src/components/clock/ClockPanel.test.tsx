import { act, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { useClockStore } from '../../store/clockStore';
import { useCompareStore } from '../../store/compareStore';
import { useMapStore } from '../../store/mapStore';
import { useReachStore } from '../../store/reachStore';
import { heldAnswer, stubApi } from '../../test/fetchStub';
import type { StubAnswer } from '../../test/fetchStub';
import { HOURS_PATH, hoursFile, tooFewHours } from '../../test/hoursFixture';
import { REACH_PATH, reachPayload } from '../../test/reachFixture';
import { renderWithProviders } from '../../test/render';
import Sidebar from '../Sidebar';
import ClockBar from './ClockBar';

const TUE_14 = 76;
const SUN_14 = 316;
const HOLIDAYS = "An ordinary week: public holidays aren't included. Only supermarkets count, not kiosks or corner shops.";

const switchFor = (name: string) => screen.getByRole('switch', { name });
const clockSwitch = () => switchFor('Open supermarkets');
const walkingTime = () => screen.getByRole('slider', { name: 'Time limit' });

function answerWith(hours: () => StubAnswer | Promise<StubAnswer> = () => ({ status: 200, body: hoursFile() })) {
  stubApi({
    [HOURS_PATH]: hours,
    [REACH_PATH]: () => ({ status: 200, body: reachPayload({ people: [300_000, 100_000] }) }),
    '/api/cities/berlin/pois': () => ({ status: 200, body: [] }),
  });
}

/** The sidebar and the bar, because the switch, its panel and the figure are one piece to the person using them. */
async function turnClockOn() {
  answerWith();
  const { user } = renderWithProviders(
    <>
      <Sidebar />
      <ClockBar />
    </>,
  );
  await user.click(clockSwitch());
  await screen.findByText(HOLIDAYS);
  return user;
}

it.each(['Everyday reach', 'POI Heatmap'])('turning it on turns %s off, and the other way round', async (other) => {
  answerWith();
  const { user } = renderWithProviders(<Sidebar />);
  await user.click(switchFor(other));
  expect(switchFor(other)).toBeChecked();

  await user.click(clockSwitch());
  expect(clockSwitch()).toBeChecked();
  expect(switchFor(other)).not.toBeChecked();

  await user.click(switchFor(other));
  expect(clockSwitch()).not.toBeChecked();
  await waitFor(() => expect(screen.queryByText(HOLIDAYS)).toBeNull());
});

it('says it is loading beside the switch', async () => {
  const { answer, release } = heldAnswer();
  answerWith(() => answer);
  const { user } = renderWithProviders(<Sidebar />);
  await user.click(clockSwitch());
  expect(screen.getByRole('progressbar')).toBeInTheDocument();
  expect(screen.queryByText(HOLIDAYS)).toBeNull();

  release({ status: 200, body: hoursFile() });
  await screen.findByText(HOLIDAYS);
  expect(screen.queryByRole('progressbar')).toBeNull();
});

it("compares the map's city with another, at the same time and walking time", async () => {
  const user = await turnClockOn();
  act(() => {
    useClockStore.getState().setSlot(100);
    useReachStore.getState().setMinutes(10);
  });

  await user.click(screen.getByRole('button', { name: 'Compare with another city' }));

  expect(useCompareStore.getState()).toMatchObject({
    open: true,
    question: 'clock',
    a: 'berlin',
    b: 'munich',
    minutes: 10,
    slot: 100,
  });
});

it('says what is covered, and how much of it lists its hours', async () => {
  await turnClockOn();
  expect(screen.getByText('Whole city, 400,000 residents. 75% of its supermarkets list their hours')).toBeInTheDocument();
});

it('shares the walking time with Everyday reach, both ways', async () => {
  useReachStore.getState().setMinutes(20);
  const user = await turnClockOn();
  expect(walkingTime()).toHaveAttribute('aria-valuetext', '20 minutes');

  act(() => walkingTime().focus());
  await user.keyboard('{ArrowLeft}');
  await user.click(switchFor('Everyday reach'));

  await screen.findByText(/within 15 minutes' walk of all six/);
  expect(walkingTime()).toHaveAttribute('aria-valuetext', '15 minutes');
});

it('closing the bar hands the keyboard to the switch, or to the edge of a closed panel', async () => {
  const user = await turnClockOn();
  await user.click(screen.getByRole('button', { name: 'Close open supermarkets' }));
  expect(clockSwitch()).not.toBeChecked();
  expect(clockSwitch()).toHaveFocus();

  await user.click(clockSwitch());
  await user.click(screen.getByRole('button', { name: 'Collapse panel' }));
  await user.click(screen.getByRole('button', { name: 'Close open supermarkets' }));
  expect(screen.getByRole('button', { name: 'Expand panel' })).toHaveFocus();
});

it("changes the bar's figure with the walking time", async () => {
  const user = await turnClockOn();
  act(() => useClockStore.getState().setSlot(SUN_14));
  const bar = screen.getByRole('region', { name: 'Open supermarkets' });
  expect(bar).toHaveTextContent('At least75%can walk to an open supermarket within 15 minutes');

  act(() => walkingTime().focus());
  await user.keyboard('{ArrowLeft}');

  expect(bar).toHaveTextContent('At least0%can walk to an open supermarket within 10 minutes');
});

describe("the map's key", () => {
  const CLASSES = ['An open one within reach', 'One within reach, none known to be open', 'None within reach at any hour'];
  const entries = () =>
    within(screen.getByRole('list', { name: 'Blocks on the map' }))
      .getAllByRole('listitem')
      .map((entry) => entry.textContent);

  it('names the three colours in 2D', async () => {
    await turnClockOn();
    expect(entries()).toEqual(CLASSES);
  });

  it('also explains height and the grey buildings in 3D', async () => {
    useMapStore.setState({ is3D: true });
    await turnClockOn();
    expect(entries()).toEqual([...CLASSES, 'No residents counted']);
    expect(screen.getByText(/^Column height shows residents\./)).toBeInTheDocument();
    // Its own key says when to zoom in, so the Buildings row doesn't.
    expect(switchFor('Buildings')).not.toHaveAccessibleDescription();
  });
});

it('says how it is measured, with the share of shops open at the chosen time', async () => {
  const user = await turnClockOn();
  act(() => useClockStore.getState().setSlot(TUE_14));
  const how = screen.getByRole('button', { name: 'How this is measured' });
  expect(how).toHaveAttribute('aria-expanded', 'false');
  await user.click(how);

  expect(how).toHaveAttribute('aria-expanded', 'true');
  expect(screen.getByText('Hours are as listed on OpenStreetMap on 20 Oct 2026, and can be wrong.')).toBeInTheDocument();
  expect(screen.getByText('Of the supermarkets that list their hours, 90% are open at this time.')).toBeInTheDocument();

  act(() => useClockStore.getState().setSlot(SUN_14));
  expect(screen.getByText('Of the supermarkets that list their hours, 1% are open at this time.')).toBeInTheDocument();
});

it('in a city with too few hours, stays on and leaves the reason to the bar', async () => {
  answerWith(() => ({ status: 200, body: tooFewHours() }));
  const { user } = renderWithProviders(
    <>
      <Sidebar />
      <ClockBar />
    </>,
  );
  await user.click(clockSwitch());

  await screen.findByText(/^Only 48% of Berlin's supermarkets list their hours/);
  expect(clockSwitch()).toBeChecked();
  expect(clockSwitch()).toBeEnabled();
  expect(screen.queryByText(HOLIDAYS)).toBeNull();
});
