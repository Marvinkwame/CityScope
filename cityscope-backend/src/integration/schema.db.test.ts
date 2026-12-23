import { afterAll, beforeAll, expect, inject, it } from 'vitest';
import type pg from 'pg';
import { DATABASE_MARK, connect, createMarkedDatabase, dropMarkedDatabase } from './harness.js';
import { parseTestServerUrl } from './testDatabaseUrl.js';

// Made and removed by the last two tests; never one of the suite's own databases.
const PROBE = 'cityscope_test_probe';

let db: pg.Client; // the database globalSetup built from the project's SQL
let admin: pg.Client; // the server itself, for the probe databases

beforeAll(async () => {
  db = await connect(inject('testDatabaseUrl'));
  admin = await connect(parseTestServerUrl(process.env.TEST_DATABASE_URL).href);
});

afterAll(async () => {
  await db?.end();
  await admin?.end();
});

async function probeExists(): Promise<boolean> {
  const result = await admin.query('SELECT 1 FROM pg_database WHERE datname = $1', [PROBE]);
  return result.rowCount === 1;
}

// globalSetup runs the files in name order and stops the run on any error, so 006's
// state means every migration ran. It runs them all twice; setup succeeding is the
// proof that the second run works too.
it('has every migration applied, through 006', async () => {
  const hours = await db.query("SELECT to_regclass('public.reach_hours') IS NOT NULL AS present");
  expect(hours.rows).toEqual([{ present: true }]);
  const walk = await db.query(`SELECT udt_name FROM information_schema.columns
    WHERE table_name = 'reach_nearest' AND column_name = 'walk'`);
  expect(walk.rows).toEqual([{ udt_name: 'geometry' }]);
  const check = await db.query(`SELECT 1 FROM pg_constraint WHERE conname = 'reach_nearest_walk_for_network'`);
  expect(check.rowCount).toBe(1);
});

it('rejects a network row without a walk (migration 005)', async () => {
  await db.query('BEGIN');
  try {
    await db.query(`INSERT INTO cities (id, name, country, center_lng, center_lat) VALUES ('probe', 'Probe', 'Nowhere', 0, 0)`);
    await db.query(`INSERT INTO reach_cells (city_id, h3, residents, outline, centre)
      VALUES ('probe', '89754e64d33ffff', 1, ST_GeomFromText('POLYGON((0 0,0.001 0,0.001 0.001,0 0))', 4326), ST_SetSRID(ST_MakePoint(0, 0), 4326))`);
    await expect(db.query(`INSERT INTO reach_nearest (city_id, h3, need, place_kind, place_id, metres, method)
      VALUES ('probe', '89754e64d33ffff', 'sm', 'poi', 1, 100, 'network')`)).rejects.toMatchObject({ code: '23514', constraint: 'reach_nearest_walk_for_network' });
  } finally {
    await db.query('ROLLBACK');
  }
});

it('refuses to drop a database of a test name that it did not mark', async () => {
  let made = false;
  await dropMarkedDatabase(admin, PROBE); // clears a marked leftover from a killed replacement test
  try {
    await admin.query(`CREATE DATABASE ${PROBE}`); // unmarked
    made = true;
    await expect(createMarkedDatabase(admin, PROBE)).rejects.toThrow(/did not make|untouched/);
    await expect(dropMarkedDatabase(admin, PROBE)).rejects.toThrow(/did not make|untouched/);
    expect(await probeExists()).toBe(true);
  } finally {
    // Only a probe this test made is removed (a database of that name that was already
    // there is left alone), and through the harness: marked first, then dropped.
    if (made) {
      await admin.query(`COMMENT ON DATABASE ${PROBE} IS ${admin.escapeLiteral(DATABASE_MARK)}`);
      await dropMarkedDatabase(admin, PROBE);
    }
  }
});

it('replaces a marked leftover', async () => {
  let made = false;
  try {
    await createMarkedDatabase(admin, PROBE);
    made = true;
    await createMarkedDatabase(admin, PROBE); // drops the marked one, makes it again
    await dropMarkedDatabase(admin, PROBE);
    expect(await probeExists()).toBe(false);
  } finally {
    // A missing database is not an error, so this matters only when a step above failed.
    if (made) await dropMarkedDatabase(admin, PROBE);
  }
});
