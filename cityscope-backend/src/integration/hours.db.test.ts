import { afterAll, beforeAll, describe, expect, inject, it } from 'vitest';
import type pg from 'pg';
import { encodePayload } from '../lib/reachPayload.js';
import { TEST_DATABASE, connect } from './harness.js';
import { rawGet } from './rawGet.js';
import { startApp } from './startApp.js';
import type { RunningApp } from './startApp.js';
import { OTHERTOWN, TESTVILLE, testvilleHours } from './testville.js';

let app: RunningApp;
let db: pg.Client;

beforeAll(async () => {
  app = await startApp(inject('testDatabaseUrl'), TEST_DATABASE);
  db = await connect(inject('testDatabaseUrl'));
});

afterAll(async () => {
  await db?.end();
  await app?.close();
});

const stored = encodePayload(testvilleHours());
const hoursUrl = (city: string): string => `${app.baseUrl}/api/cities/${city}/hours`;

describe("a city's opening hours on real PostgreSQL", () => {
  it('serves the stored Brotli bytes as they are', async () => {
    const r = await rawGet(hoursUrl(TESTVILLE), { 'accept-encoding': 'br' });
    expect(r.status).toBe(200);
    expect(r.headers['content-encoding']).toBe('br');
    expect(r.headers['content-type']).toMatch(/^application\/json/);
    expect(r.headers.etag).toBe(stored.etag);
    expect(r.headers['cache-control']).toBe('public, max-age=86400');
    expect(r.headers.vary).toMatch(/Accept-Encoding/i);
    expect(r.body.equals(stored.body)).toBe(true);
  });

  it('serves them decompressed to a client without Brotli', async () => {
    const r = await rawGet(hoursUrl(TESTVILLE), { 'accept-encoding': 'identity' });
    expect(r.status).toBe(200);
    expect(r.headers['content-encoding']).toBeUndefined();
    expect(JSON.parse(r.body.toString('utf8'))).toEqual(testvilleHours());
  });

  it('answers 304 with no body to a client holding the current ETag', async () => {
    const r = await rawGet(hoursUrl(TESTVILLE), { 'if-none-match': stored.etag });
    expect(r.status).toBe(304);
    expect(r.body.length).toBe(0);
    expect(r.headers.etag).toBe(stored.etag);
  });

  it('answers 404 for a city with no hours', async () => {
    const res = await fetch(hoursUrl(OTHERTOWN));
    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ error: 'No opening hours for this city' });
  });

  it('keeps them when the same reach is published again, and removes them with a payload that is deleted', async () => {
    const count = async (): Promise<number> =>
      (await db.query('SELECT 1 FROM reach_hours WHERE city_id = $1', [TESTVILLE])).rowCount ?? 0;
    await db.query('BEGIN');
    try {
      // What reach:publish does to a city that is already published.
      await db.query(
        `INSERT INTO reach_payloads (city_id, body, etag, built_at) VALUES ($1, '\\x00', '"new"', now())
         ON CONFLICT (city_id) DO UPDATE SET body = EXCLUDED.body, etag = EXCLUDED.etag, built_at = EXCLUDED.built_at`,
        [TESTVILLE],
      );
      expect(await count()).toBe(1);
      // What reach:build, reach:calibrate and the place reloads do.
      await db.query('DELETE FROM reach_payloads WHERE city_id = $1', [TESTVILLE]);
      expect(await count()).toBe(0);
    } finally {
      await db.query('ROLLBACK');
    }
  });

  it('refuses hours for a city with no published reach', async () => {
    await expect(
      db.query(`INSERT INTO reach_hours (city_id, body, etag, built_at) VALUES ($1, '\\x00', '"x"', now())`, [OTHERTOWN]),
    ).rejects.toMatchObject({ code: '23503' });
  });
});
