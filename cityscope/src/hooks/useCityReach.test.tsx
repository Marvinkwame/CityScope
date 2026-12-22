import { waitFor } from '@testing-library/react';
import { expect, it } from 'vitest';
import { useReachStore } from '../store/reachStore';
import { stubApi } from '../test/fetchStub';
import { REACH_PATH, reachPayload } from '../test/reachFixture';
import { renderHookWithProviders } from '../test/render';
import { useCityReach } from './useCityReach';
import { useReachPayload } from './useReachPayload';

it('does not fetch a city again that the map has already loaded', async () => {
  const calls = stubApi({ [REACH_PATH]: () => ({ status: 200, body: reachPayload() }) });
  useReachStore.getState().setEnabled(true);
  const map = renderHookWithProviders(useReachPayload);
  await waitFor(() => expect(map.result.current.availability).toBe('ready'));

  const compared = renderHookWithProviders(() => useCityReach('berlin'), { queryClient: map.queryClient });

  expect(compared.result.current.data).toBe(map.result.current.data);
  expect(calls).toHaveLength(1);
});

it.each([
  ['ready', { status: 200, body: reachPayload() }],
  ['not-reliable', { status: 200, body: reachPayload({ passes: false }) }],
  ['not-built', { status: 404 }],
  ['error', { status: 500 }],
] as const)('says a city is %s though the map has reach switched off', async (availability, answer) => {
  stubApi({ '/api/cities/london/reach': () => answer });
  const { result } = renderHookWithProviders(() => useCityReach('london'));

  expect(result.current.availability).toBe('loading');
  await waitFor(() => expect(result.current.availability).toBe(availability));
});
