import CssBaseline from '@mui/material/CssBaseline';
import { act, screen } from '@testing-library/react';
import { expect, it } from 'vitest';
import { useReachStore } from '../../store/reachStore';
import { READABLE, parseColour, textContrasts } from '../../test/contrast';
import type { Rgb } from '../../test/contrast';
import { stubApi } from '../../test/fetchStub';
import { REACH_PATH, cellCard, cellPath, reachPayload } from '../../test/reachFixture';
import { renderWithProviders } from '../../test/render';
import { REACH_CLASS, ROLE, SURFACE } from '../../theme';
import LayerSwitchRow from '../LayerSwitchRow';
import ReachCard from './ReachCard';
import ReachPanel from './ReachPanel';

const SIDEBAR = parseColour(SURFACE.panelTop);
/** The card lets a little of the map through, so its worst case is over the brightest blocks. */
const BRIGHTEST_MAP = parseColour(REACH_CLASS.allMet);

/** Every text must be readable. `including` proves that the ones this is about were measured. */
function expectReadable(root: Element, surface: Rgb, including: readonly string[]) {
  const texts = textContrasts(root, surface);
  expect(texts.map((t) => t.text)).toEqual(expect.arrayContaining([...including]));
  expect(texts.filter((t) => t.contrast < READABLE)).toEqual([]);
}

it('all the text in the Everyday reach panel is readable, with one need chosen and the method open', async () => {
  stubApi({ [REACH_PATH]: () => ({ status: 200, body: reachPayload() }) });
  useReachStore.setState({ enabled: true, needs: ['sm'] });
  const { container, user } = renderWithProviders(
    <>
      <CssBaseline />
      <ReachPanel />
    </>,
  );
  await user.click(await screen.findByRole('button', { name: 'How this is measured' }));

  expectReadable(container, SIDEBAR, [
    'At least one need stays chosen',
    'Within the limit, by need',
    'Agreement with Mapbox',
    '20',
    'Pharmacy',
  ]);
});

it('all the text on the block card is readable over the brightest map, unchosen needs included', async () => {
  stubApi({
    [REACH_PATH]: () => ({ status: 200, body: reachPayload() }),
    [cellPath('h2')]: () => ({ status: 200, body: cellCard('h2') }),
  });
  useReachStore.setState({ enabled: true, needs: ['sm'] });
  const { container } = renderWithProviders(
    <>
      <CssBaseline />
      <ReachCard />
    </>,
  );
  act(() => useReachStore.getState().selectCell('h2'));
  await screen.findByText('Test Pharmacy');

  expectReadable(container, BRIGHTEST_MAP, ['Supermarket', 'Pharmacy', 'Test Pharmacy', '~5 min']);
});

it('a layer that cannot be turned on says why in readable text', () => {
  const { container } = renderWithProviders(
    <LayerSwitchRow label="Everyday reach" colour={ROLE.answer} on={false} onChange={() => {}} disabled caption="Not built for this city yet" />,
  );

  expectReadable(container, SIDEBAR, ['Everyday reach', 'Not built for this city yet']);
});
