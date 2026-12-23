import type { Request, Response } from 'express';
import { promisify } from 'node:util';
import { brotliDecompress } from 'node:zlib';
import pool from '../db.js';
import { REACH_CACHE_CONTROL, acceptsBrotli, isFresh, isMissingTable } from '../lib/reachHttp.js';

const decompress = promisify(brotliDecompress);

/** Where a city's ready-made answer is stored, and what to say when it has none. */
export interface StoredPayload {
  table: 'reach_payloads' | 'reach_hours';
  missing: string;
}

/**
 * Answers with the one Brotli file stored for the city in the URL. The bytes
 * are served as they are, and nothing is computed per request.
 */
export async function serveStored(req: Request, res: Response, { table, missing }: StoredPayload): Promise<void> {
  try {
    const cityId = req.params.cityId;

    const current = await pool.query<{ etag: string }>(`SELECT etag FROM ${table} WHERE city_id = $1`, [cityId]);
    if (current.rows.length === 0) {
      res.status(404).json({ error: missing });
      return;
    }

    // Answered before the body is read: a client that already holds the
    // current payload costs one small query.
    if (isFresh(req.get('If-None-Match'), current.rows[0].etag)) {
      res
        .status(304)
        .vary('Accept-Encoding')
        .set({
          ETag: current.rows[0].etag,
          'Cache-Control': REACH_CACHE_CONTROL,
        })
        .end();
      return;
    }

    // The etag is read again with the body, so the two sent together always
    // belong to each other even if the city was republished in between.
    const stored = await pool.query<{ body: Buffer; etag: string }>(
      `SELECT body, etag FROM ${table} WHERE city_id = $1`,
      [cityId],
    );
    if (stored.rows.length === 0) {
      res.status(404).json({ error: missing });
      return;
    }
    const { body, etag } = stored.rows[0];

    // The bytes to send are ready before any header is set, so a failed
    // decompression ends in a plain 500, never one carrying the payload's
    // ETag and a day-long Cache-Control that a cache could keep.
    const brotli = acceptsBrotli(req.get('Accept-Encoding'));
    const bytes = brotli ? body : await decompress(body);

    // vary() adds to any Vary header already set, rather than replacing it.
    res.status(200).vary('Accept-Encoding').set({
      ETag: etag,
      'Cache-Control': REACH_CACHE_CONTROL,
      'Content-Type': 'application/json',
      'Content-Length': String(bytes.length),
    });
    if (brotli) res.set('Content-Encoding', 'br');
    res.end(bytes);
  } catch (err) {
    // Before its migration the table does not exist: that is no data, not a fault.
    if (isMissingTable(err)) {
      res.status(404).json({ error: missing });
      return;
    }
    console.error(`Failed to serve from ${table}:`, err);
    res.status(500).json({ error: 'Internal server error' });
  }
}
