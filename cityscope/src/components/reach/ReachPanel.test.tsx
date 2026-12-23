import { act, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { useCompareStore } from '../../store/compareStore';
import { useMapStore } from '../../store/mapStore';
import { useReachStore } from '../../store/reachStore';
import { stubApi } from '../../test/fetchStub';
import { REACH_PATH, reachPayload } from '../../test/reachFixture';
import { renderWithProviders } from '../../test/render';
import Sidebar from '../Sidebar';

const ALL_SIX_IN_15 = "of residents live within 15 minutes' walk of all six everyday needs";

/** The announced headline that holds this sentence. A need's bar shows percentages too, so look only in here. */
async function headline(sentence: string) {
  const region = (await screen.findByText(sentence)).closest<HTMLElement>('[aria-live="polite"]');
  if (!region) throw new Error('The headline sentence is not in an announced region');
  return within(region);
}

const reachSwitch = () => screen.getByLabelText('Everyday reach');
const needToggles = () => within(screen.getByRole('group', { name: 'Everyday needs' }));

/**
 * The sidebar, because the switch and the panel are one piece to the person
 * using them. Its sections fade in with a CSS animation, which jsdom never
 * runs, so these tests can't ask `toBeVisible`.
 */
async function turnReachOn() {
  const { user } = renderWithProviders(<Sidebar />);
  await user.click(reachSwitch());
  return user;
}

async function turnReachOnAndWait() {
  stubApi({ [REACH_PATH]: () => ({ status: 200, body: reachPayload() }) });
  const user = await turnReachOn();
  await headline(ALL_SIX_IN_15);
  return user;
}

it('turning Everyday reach on shows the headline the payload implies', async () => {
  stubApi({ [REACH_PATH]: () => ({ status: 200, body: reachPayload() }) });
  await turnReachOn();

  expect((await headline(ALL_SIX_IN_15)).getByText('75%')).toBeInTheDocument();
  expect(reachSwitch()).toBeChecked();
});

it('choosing another time stop changes the headline', async () => {
  const user = await turnReachOnAndWait();

  const slider = screen.getByRole('slider', { name: 'Time limit' });
  act(() => slider.focus());
  await user.keyboard('{ArrowRight}');

  // The far supermarket is exactly 20 minutes away, and "within" includes the limit.
  const changed = await headline("of residents live within 20 minutes' walk of all six everyday needs");
  expect(changed.getByText('100%')).toBeInTheDocument();
  // The headline also follows a slider still being dragged. The map, the block
  // card and the link read the store.
  expect(useReachStore.getState().minutes).toBe(20);
});

it('turning a need off changes the headline', async () => {
  const user = await turnReachOnAndWait();

  const supermarket = needToggles().getByRole('button', { name: 'Supermarket' });
  expect(supermarket).toBePressed();
  await user.click(supermarket);

  const changed = await headline("of residents live within 15 minutes' walk of all five chosen needs");
  expect(changed.getByText('100%')).toBeInTheDocument();
  expect(supermarket).not.toBePressed();
});

it('keeps the last chosen need: its toggle is disabled and the panel says why', async () => {
  const user = await turnReachOnAndWait();
  const lastNeedHint = 'At least one need stays chosen';
  expect(screen.queryByText(lastNeedHint)).not.toBeInTheDocument();

  const toggles = needToggles();
  for (const name of ['Supermarket', 'Pharmacy', 'Doctor', 'School', 'Park']) {
    await user.click(toggles.getByRole('button', { name }));
  }

  await headline("of residents live within 15 minutes' walk of a station");
  expect(toggles.getByRole('button', { name: 'Station' })).toBeDisabled();
  expect(toggles.getByRole('button', { name: 'Supermarket' })).toBeEnabled();
  expect(screen.getByText(lastNeedHint)).toBeInTheDocument();
});

it('a failed payload says so, and Retry fetches it again', async () => {
  let failing = true;
  stubApi({ [REACH_PATH]: () => (failing ? { status: 500 } : { status: 200, body: reachPayload() }) });
  const user = await turnReachOn();
  expect(await screen.findByText("Couldn't load Everyday reach")).toBeInTheDocument();

  failing = false;
  await user.click(screen.getByRole('button', { name: 'Retry' }));

  expect((await headline(ALL_SIX_IN_15)).getByText('75%')).toBeInTheDocument();
  expect(screen.queryByText("Couldn't load Everyday reach")).not.toBeInTheDocument();
});

it('a city with no reach data turns the switch off and says why', async () => {
  stubApi({ [REACH_PATH]: () => ({ status: 404, body: { error: 'No reach data for this city' } }) });
  await turnReachOn();

  await waitFor(() => expect(reachSwitch()).toHaveAccessibleDescription('Not built for this city yet'));
  expect(reachSwitch()).not.toBeChecked();
  expect(reachSwitch()).toBeDisabled();
});

it('a payload that fails the reliability bar turns the switch off and says why', async () => {
  stubApi({ [REACH_PATH]: () => ({ status: 200, body: reachPayload({ passes: false }) }) });
  await turnReachOn();

  await waitFor(() => expect(reachSwitch()).toHaveAccessibleDescription('Estimate not reliable here yet'));
  expect(reachSwitch()).not.toBeChecked();
  expect(reachSwitch()).toBeDisabled();
  expect(screen.queryByText(ALL_SIX_IN_15)).not.toBeInTheDocument();
});

describe("the map's key", () => {
  const CLASSES = ['All met', 'One missing', 'Two or more missing'];
  const entries = () =>
    within(screen.getByRole('list', { name: 'Blocks on the map' }))
      .getAllByRole('listitem')
      .map((entry) => entry.textContent);

  it('names the three classes and says nothing about height in 2D', async () => {
    await turnReachOnAndWait();
    expect(entries()).toEqual(CLASSES);
    expect(screen.queryByText(/height shows residents/i)).not.toBeInTheDocument();
  });

  it('explains the painted buildings in 3D, and only the columns once Buildings is off', async () => {
    useMapStore.setState({ is3D: true });
    const user = await turnReachOnAndWait();
    expect(entries()).toEqual([...CLASSES, 'No residents counted']);
    expect(
      screen.getByText(
        "Column height shows residents. Zoom in and real buildings take their block's colour: the walk is measured from the block's centre, not from each building.",
      ),
    ).toBeInTheDocument();

    await user.click(screen.getByLabelText('Buildings'));

    expect(entries()).toEqual(CLASSES);
    expect(screen.getByText('Column height shows residents.')).toBeInTheDocument();
  });
});

it("opens a comparison on the map's city, time and needs", async () => {
  const user = await turnReachOnAndWait();
  await user.click(needToggles().getByRole('button', { name: 'Park' }));

  await user.click(screen.getByRole('button', { name: 'Compare with another city' }));

  expect(useCompareStore.getState()).toMatchObject({
    open: true,
    a: 'berlin',
    b: 'london',
    minutes: 15,
    needs: ['sm', 'ph', 'dr', 'sc', 'st'],
  });
});
