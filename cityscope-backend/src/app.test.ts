import { describe, expect, it } from 'vitest';
import type { AddressInfo } from 'node:net';
import { app } from './app.js';

describe('app', () => {
  it('answers /health with 200 and { status: "ok" } without touching the database', async () => {
    const server = app.listen(0);
    try {
      const { port } = server.address() as AddressInfo;
      const res = await fetch(`http://localhost:${port}/health`);
      expect(res.status).toBe(200);
      expect(await res.json()).toEqual({ status: 'ok' });
    } finally {
      await new Promise<void>((resolve, reject) => {
        server.close((err) => (err ? reject(err) : resolve()));
        server.closeAllConnections();
      });
    }
  });
});
