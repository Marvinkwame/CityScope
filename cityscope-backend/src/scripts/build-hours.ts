// Builds one city's supermarket opening hours and stores them for the API.
//
// 1. Reads the city's blocks and supermarkets from the database, and the hours
//    the supermarkets list from hours-data-<cityId>.json (fetch:hours).
// 2. Walks from every supermarket along the same streets as reach:build, up to
//    20 minutes at the fast end of the city's walking pace.
// 3. Keeps, per block, the few shops that can ever be its nearest open one,
//    and stores them as one compressed file in reach_hours.
//
// Usage: tsx src/scripts/build-hours.ts <cityId>
//
// Run it last, after reach:publish: the hours belong to the published reach. It
// writes nothing unless every block's nearest supermarket is at exactly the
// metres Everyday reach stored.

import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { PoolClient } from 'pg';
import { CITY_CONFIGS } from '../config/cities.js';
import type { CityConfig } from '../config/cities.js';
import pool from '../db.js';
import { announceTarget } from '../lib/dbTarget.js';
import { buildHoursFile, firstMismatch } from '../lib/hoursFile.js';
import type { HoursFile, HoursShop } from '../lib/hoursFile.js';
import { hoursByPosition } from '../lib/hoursSource.js';
import type { ListedShop } from '../lib/hoursSource.js';
import { NONE_FOUND_METRES } from '../lib/needs.js';
import { joinBlocks } from '../lib/networkNearest.js';
import type { BlockInput } from '../lib/networkNearest.js';
import { readWeek } from '../lib/openingHours.js';
import { encodePayload } from '../lib/reachPayload.js';
import { shopsNearBlocks } from '../lib/shopsNearBlocks.js';
import { hoursRecordName, readFetchRecord } from '../lib/sourceDates.js';
import { loadStreetNetwork } from '../lib/streetNetwork.js';
import type { StreetNetwork } from '../lib/streetNetwork.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

/** The longest walk the app offers, in minutes. */
const LONGEST_WALK_MINUTES = 20;

/** More supermarkets than this missing from the hours file means it is from another day than the places. */
const MOST_UNMATCHED = 0.01;

function usage(): never {
  console.error('Usage: tsx src/scripts/build-hours.ts <cityId>');
  console.error('Available cities:', CITY_CONFIGS.map((c) => c.id).join(', '));
  process.exit(1);
}

const count = (n: number): string => n.toLocaleString('en-GB');
const seconds = (since: number): string => `${((performance.now() - since) / 1000).toFixed(1)} s`;

function readListedShops(cityId: string): ListedShop[] {
  const file = path.resolve(__dirname, `hours-data-${cityId}.json`);
  try {
    return JSON.parse(readFileSync(file, 'utf8')) as ListedShop[];
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === 'ENOENT') {
      throw new Error(`No opening hours for ${cityId}. Run npm run fetch:hours -- ${cityId} --date <time> first`);
    }
    throw err;
  }
}

const PUBLISHED_SQL = `
  SELECT cal.method, cal.k_high
  FROM reach_payloads p
  JOIN reach_calibration cal ON cal.city_id = p.city_id
  WHERE p.city_id = $1
`;

// In the payload's order, so block i here is block i there. A block with no
// supermarket at all reads as the payload writes it.
const BLOCKS_SQL = `
  SELECT c.h3, ST_X(c.centre) AS lng, ST_Y(c.centre) AS lat, COALESCE(n.metres, $2::int) AS metres
  FROM reach_cells c
  LEFT JOIN reach_nearest n ON n.city_id = c.city_id AND n.h3 = c.h3 AND n.need = 'sm'
  WHERE c.city_id = $1
  ORDER BY c.h3
`;

const SHOPS_SQL = `SELECT name, lng, lat FROM pois WHERE city_id = $1 AND category = 'supermarket' ORDER BY id`;

const UPSERT_HOURS_SQL = `
  INSERT INTO reach_hours (city_id, body, etag, built_at)
  VALUES ($1, $2, $3, now())
  ON CONFLICT (city_id) DO UPDATE SET
    body = EXCLUDED.body,
    etag = EXCLUDED.etag,
    built_at = EXCLUDED.built_at
`;

/** The city's supermarkets with the week each lists. Throws when too many are not in the hours file. */
async function readShops(client: PoolClient, cityId: string, listed: readonly ListedShop[]): Promise<HoursShop[]> {
  const { rows } = await client.query<{ name: string | null; lng: number; lat: number }>(SHOPS_SQL, [cityId]);
  if (rows.length === 0) throw new Error(`No supermarkets for ${cityId}; run seed:pois first`);

  const texts = hoursByPosition(rows, listed);
  const unmatched = texts.filter((text) => text === undefined).length;
  const unread = texts.filter((text) => typeof text === 'string' && readWeek(text) === null).length;
  console.log(
    `Supermarkets: ${count(rows.length)}, ${count(unmatched)} not in the hours file, ` +
      `${count(unread)} listing hours we don't read`,
  );
  if (unmatched > rows.length * MOST_UNMATCHED) {
    throw new Error(
      `${count(unmatched)} of ${count(rows.length)} supermarkets are not in hours-data-${cityId}.json; ` +
        `fetch it again for the date of the city's places`,
    );
  }
  return rows.map((row, i) => {
    const text = texts[i];
    return { ...row, week: text ? readWeek(text) : null };
  });
}

async function build(
  client: PoolClient,
  city: CityConfig,
  network: StreetNetwork,
  listed: readonly ListedShop[],
): Promise<{ file: HoursFile; etag: string; bytes: number }> {
  const published = await client.query<{ method: string; k_high: number }>(PUBLISHED_SQL, [city.id]);
  if (published.rows.length === 0) {
    throw new Error(`No published reach for ${city.id}. Run reach:build, reach:calibrate and reach:publish first`);
  }
  const { method, k_high: kHigh } = published.rows[0];
  if (method !== 'network') {
    throw new Error(`${city.id}'s reach was measured by "${method}"; opening hours need walks along the streets`);
  }

  const { rows: blocks } = await client.query<BlockInput & { metres: number }>(BLOCKS_SQL, [city.id, NONE_FOUND_METRES]);
  const shops = await readShops(client, city.id, listed);

  const limitMetres = Math.floor(LONGEST_WALK_MINUTES * kHigh);
  const searchStartedAt = performance.now();
  const { joins } = joinBlocks(network.index, blocks);
  const near = shopsNearBlocks(network, joins, shops, limitMetres);
  console.log(`Searched ${count(limitMetres)} m around every supermarket (${seconds(searchStartedAt)})`);

  const wrong = firstMismatch(
    near,
    blocks.map((b) => b.metres),
    limitMetres,
  );
  if (wrong !== null) {
    throw new Error(
      `Block ${blocks[wrong].h3}: the nearest supermarket is ${near[wrong][0]?.metres ?? 'not found'} m away here, ` +
        `but ${blocks[wrong].metres} m in Everyday reach. The streets or places have changed since reach:build; nothing was written`,
    );
  }
  console.log(`Every one of ${count(blocks.length)} blocks has its nearest supermarket where Everyday reach has it`);

  const file = buildHoursFile({
    city: city.id,
    cityName: city.name,
    timeZone: city.timeZone,
    hoursAsOf: readFetchRecord(path.resolve(__dirname, hoursRecordName(city.id))).osmBase,
    limitMetres,
    shops,
    near,
  });
  const { body, etag } = encodePayload(file);
  await client.query(UPSERT_HOURS_SQL, [city.id, body, etag]);
  return { file, etag, bytes: body.length };
}

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  if (args.length !== 1 || args[0].startsWith('--')) usage();
  const city = CITY_CONFIGS.find((c) => c.id === args[0]);
  if (!city) {
    console.error(`Unknown city: ${args[0]}`);
    usage();
  }

  // This script writes, so it names its target before connecting.
  announceTarget();

  // Both files are read before any connection or transaction is opened.
  const listed = readListedShops(city.id);
  const network = await loadStreetNetwork(city.id);

  const client = await pool.connect();
  try {
    await client.query('BEGIN ISOLATION LEVEL REPEATABLE READ');
    try {
      const { file, etag, bytes } = await build(client, city, network, listed);
      await client.query('COMMIT');
      console.log(
        `${city.name}: ${count(file.supermarkets)} supermarkets near homes, ` +
          `${(file.listedShare * 100).toFixed(1)}% with hours, ${file.enough ? 'enough' : 'too few'} for an answer`,
      );
      if (file.enough) {
        const pairs = file.blocks.map(([withHours]) => withHours.length / 2);
        console.log(
          `Stored: ${count(file.shops.length)} shops, ${count(file.weeks.length)} different weeks, ` +
            `at most ${Math.max(...pairs)} shops with hours for one block`,
        );
      }
      console.log(`Compressed: ${count(bytes)} bytes. ETag: ${etag}`);
    } catch (err) {
      // A failed ROLLBACK must not hide the error that caused it.
      await client.query('ROLLBACK').catch(() => undefined);
      throw err;
    }
  } finally {
    client.release();
    await pool.end();
  }
}

main().catch((err) => {
  console.error('Building the hours failed:', err instanceof Error ? err.message : err);
  process.exit(1);
});
