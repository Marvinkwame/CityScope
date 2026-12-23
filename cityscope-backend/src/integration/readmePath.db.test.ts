import { afterAll, beforeAll, expect, inject, it } from 'vitest';
import { BASIC_DATABASE } from './harness.js';
import { startApp } from './startApp.js';
import type { RunningApp } from './startApp.js';

// The database a reader of the README's "Run it locally" has: the setup script and
// migrations 001 to 003, so none of the reach tables.
let app: RunningApp;

beforeAll(async () => {
  app = await startApp(inject('basicDatabaseUrl'), BASIC_DATABASE);
});

afterAll(async () => {
  await app?.close();
});

it('answers the reach payload with 404, not 500, before the reach tables exist', async () => {
  const res = await fetch(`${app.baseUrl}/api/cities/testville/reach`);
  expect(res.status).toBe(404);
  expect(await res.json()).toEqual({ error: 'No reach data for this city' });
});

it('answers the opening hours the same way', async () => {
  const res = await fetch(`${app.baseUrl}/api/cities/testville/hours`);
  expect(res.status).toBe(404);
  expect(await res.json()).toEqual({ error: 'No opening hours for this city' });
});

it('answers a block card the same way', async () => {
  const res = await fetch(`${app.baseUrl}/api/cities/testville/reach/89754e64d33ffff`);
  expect(res.status).toBe(404);
  expect(await res.json()).toEqual({ error: 'No reach data for this city' });
});
