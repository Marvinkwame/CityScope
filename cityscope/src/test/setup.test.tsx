import { expect, it } from 'vitest';

it('a request no test answered fails, and never reaches the network', async () => {
  // Nothing listens on port 1, so without the guard this fails too, but for another reason.
  await expect(fetch('http://localhost:1/api/cities')).rejects.toThrow('stubApi');
});
