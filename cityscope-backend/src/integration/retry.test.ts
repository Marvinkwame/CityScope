import { expect, it } from 'vitest';
import { retryUntil } from './retry.js';

it('returns as soon as an attempt succeeds', async () => {
  let calls = 0;
  const value = await retryUntil(
    async () => {
      calls += 1;
      if (calls < 3) throw new Error('not yet');
      return 'up';
    },
    { timeoutMs: 1_000, intervalMs: 1 },
  );
  expect(value).toBe('up');
  expect(calls).toBe(3);
});

it('rejects with the last error after the timeout', async () => {
  await expect(
    retryUntil(
      async () => {
        throw new Error('still down');
      },
      { timeoutMs: 20, intervalMs: 5 },
    ),
  ).rejects.toThrow('still down');
});
