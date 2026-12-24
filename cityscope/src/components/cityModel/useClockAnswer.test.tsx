import { waitFor } from '@testing-library/react';
import { expect, it } from 'vitest';
import { stubApi } from '../../test/fetchStub';
import { HOURS_PATH, hoursFile, tooFewHours } from '../../test/hoursFixture';
import { REACH_PATH, reachPayload } from '../../test/reachFixture';
import { renderHookWithProviders } from '../../test/render';
import { useClockAnswer } from './useClockAnswer';

const drawn = reachPayload();

it("colours a city that can't answer once, not again at every half hour", async () => {
  stubApi({ [HOURS_PATH]: () => ({ status: 200, body: tooFewHours() }) });
  let slot = 316;
  const { result, rerender } = renderHookWithProviders(() => useClockAnswer(drawn.meta.city, true, drawn, 15, slot));
  await waitFor(() => expect(result.current.availability).toBe('too-few'));
  const grey = result.current.classes;
  expect(grey).toEqual(new Uint8Array([3, 3]));

  slot = 317;
  rerender();
  // The very same colours: new ones would fade the whole model from grey to grey.
  expect(result.current.classes).toBe(grey);
});

it('colours a city that can by the half hour', async () => {
  stubApi({
    [HOURS_PATH]: () => ({ status: 200, body: hoursFile() }),
    [REACH_PATH]: () => ({ status: 200, body: drawn }),
  });
  let slot = 316;
  const { result, rerender } = renderHookWithProviders(() => useClockAnswer(drawn.meta.city, true, drawn, 15, slot));
  await waitFor(() => expect(result.current.availability).toBe('ready'));
  const sunday = result.current.classes;

  slot = 0;
  rerender();
  expect(result.current.classes).not.toEqual(sunday);
});
