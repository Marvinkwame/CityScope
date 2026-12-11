import http from 'node:http';
import { afterAll, beforeAll, describe, expect, inject, it } from 'vitest';
import { encodePayload } from '../lib/reachPayload.js';
import { TEST_DATABASE } from './harness.js';
import { startApp } from './startApp.js';
import type { RunningApp } from './startApp.js';
import { OTHERTOWN, TESTVILLE, TESTVILLE_CELL, UNKNOWN_CELL, testvillePayload } from './testville.js';

let app: RunningApp;

beforeAll(async () => {
  app = await startApp(inject('testDatabaseUrl'), TEST_DATABASE);
});

afterAll(async () => {
  await app?.close();
});

interface RawResponse {
  status: number;
  headers: http.IncomingHttpHeaders;
  body: Buffer;
}

// fetch decompresses Brotli by itself, so it cannot show the bytes the server sent.
function rawGet(path: string, headers: Record<string, string>): Promise<RawResponse> {
  return new Promise((resolve, reject) => {
    http
      .get(`${app.baseUrl}${path}`, { headers }, (res) => {
        const chunks: Buffer[] = [];
        res.on('data', (chunk: Buffer) => chunks.push(chunk));
        res.on('end', () =>
          resolve({ status: res.statusCode ?? 0, headers: res.headers, body: Buffer.concat(chunks) }),
        );
        res.on('error', reject);
      })
      .on('error', reject);
  });
}

interface CardNeed {
  need: string;
}

interface Card {
  cell: string;
  residents: number;
  metresPerMinute: number;
  needs: CardNeed[];
}

const stored = encodePayload(testvillePayload());

describe('the reach payload and block card on real PostGIS', () => {
  it('serves the stored Brotli bytes as they are', async () => {
    const r = await rawGet(`/api/cities/${TESTVILLE}/reach`, { 'accept-encoding': 'br' });
    expect(r.status).toBe(200);
    expect(r.headers['content-encoding']).toBe('br');
    expect(r.headers.etag).toBe(stored.etag);
    expect(r.headers['cache-control']).toBe('public, max-age=86400');
    expect(r.headers.vary).toMatch(/Accept-Encoding/i);
    expect(r.body.equals(stored.body)).toBe(true);
  });

  it('serves the same payload decompressed to a client without Brotli', async () => {
    const r = await rawGet(`/api/cities/${TESTVILLE}/reach`, { 'accept-encoding': 'identity' });
    expect(r.status).toBe(200);
    expect(r.headers['content-encoding']).toBeUndefined();
    expect(r.headers.etag).toBe(stored.etag);
    expect(JSON.parse(r.body.toString('utf8'))).toEqual(JSON.parse(JSON.stringify(testvillePayload())));
  });

  it('answers 304 with no body to a client holding the current ETag', async () => {
    const r = await rawGet(`/api/cities/${TESTVILLE}/reach`, { 'if-none-match': stored.etag });
    expect(r.status).toBe(304);
    expect(r.body.length).toBe(0);
    expect(r.headers.etag).toBe(stored.etag);
  });

  it('answers 404 for a city with no payload', async () => {
    const res = await fetch(`${app.baseUrl}/api/cities/${OTHERTOWN}/reach`);
    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ error: 'No reach data for this city' });
  });

  it("shows a block card: six needs in order, minutes rounded up, walks, a park placed at its walk's end", async () => {
    const res = await fetch(`${app.baseUrl}/api/cities/${TESTVILLE}/reach/${TESTVILLE_CELL}`);
    expect(res.status).toBe(200);
    const card = (await res.json()) as Card;
    expect(card).toMatchObject({ cell: TESTVILLE_CELL, residents: 1200, metresPerMinute: 80 });
    expect(card.needs.map((n) => n.need)).toEqual(['sm', 'ph', 'dr', 'sc', 'pk', 'st']);
    expect(card.needs[0]).toEqual({
      need: 'sm',
      name: 'Testville Market',
      category: 'supermarket',
      lng: 0.002,
      lat: 0.002,
      metres: 400,
      minutes: 5,
      walk: [
        [0.00484, 0.00523],
        [0.002, 0.005],
        [0.002, 0.002],
      ],
    });
    expect(card.needs[4]).toEqual({
      need: 'pk',
      name: 'Testville Green',
      category: 'park',
      lng: 0.006,
      lat: 0.006,
      metres: 130,
      minutes: 2,
      walk: [
        [0.00484, 0.00523],
        [0.006, 0.006],
      ],
    });
    const empty = { name: null, category: null, lng: null, lat: null, metres: null, minutes: null, walk: null };
    // its place id no longer exists, as after a reload
    expect(card.needs[2]).toEqual({ need: 'dr', ...empty });
    expect(card.needs[1]).toEqual({ need: 'ph', ...empty });
  });

  it('answers 404 for an unknown block, 400 for a malformed id, 404 for a city never calibrated', async () => {
    const unknown = await fetch(`${app.baseUrl}/api/cities/${TESTVILLE}/reach/${UNKNOWN_CELL}`);
    expect(unknown.status).toBe(404);
    expect(await unknown.json()).toEqual({ error: 'No such cell in this city' });

    const malformed = await fetch(`${app.baseUrl}/api/cities/${TESTVILLE}/reach/not-a-cell`);
    expect(malformed.status).toBe(400);
    expect(await malformed.json()).toEqual({ error: 'Invalid cell id' });

    const uncalibrated = await fetch(`${app.baseUrl}/api/cities/${OTHERTOWN}/reach/${TESTVILLE_CELL}`);
    expect(uncalibrated.status).toBe(404);
    expect(await uncalibrated.json()).toEqual({ error: 'No reach data for this city' });
  });
});
