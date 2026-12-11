import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import { retryUntil } from './retry.js';
import { parseTestServerUrl } from './testDatabaseUrl.js';

// Builds and removes the throwaway databases the integration tests run on. The API
// only reads; everything that writes goes through a client from connect(), so the
// locks sit here: a localhost-only address, and a database is dropped only when it
// carries DATABASE_MARK.

export const TEST_DATABASE = 'cityscope_test';
export const BASIC_DATABASE = 'cityscope_test_basic';
export const DATABASE_MARK = 'Made by the CityScope integration tests; safe to drop.';

// From this file's own location, so the working directory doesn't matter.
const SCRIPTS_DIR = fileURLToPath(new URL('../scripts/', import.meta.url));
const MIGRATIONS_DIR = path.join(SCRIPTS_DIR, 'migrations');
export const SETUP_SQL = path.join(SCRIPTS_DIR, 'setup-db.sql');

// A database that is still starting refuses connections for a few seconds, so
// connecting retries for up to 30 s. Each attempt has its own timeout: retryUntil
// only bounds the loop, and pg would otherwise wait forever on one that hangs.
const CONNECT_RETRY = { timeoutMs: 30_000, intervalMs: 500 };
const ATTEMPT_TIMEOUT_MS = 5_000;

export async function connect(url: string): Promise<pg.Client> {
  // Every address the harness uses comes from TEST_DATABASE_URL. Checking it again
  // here means no caller can hand this a database that is not on localhost.
  parseTestServerUrl(url);
  return retryUntil(async () => {
    const client = new pg.Client({ connectionString: url, ssl: false, connectionTimeoutMillis: ATTEMPT_TIMEOUT_MS });
    try {
      await client.connect();
      return client;
    } catch (error) {
      await client.end().catch(() => undefined);
      throw error;
    }
  }, CONNECT_RETRY);
}

// Identifiers can't be query parameters, so a name is checked before it goes into SQL.
function quotedName(admin: pg.Client, name: string): string {
  if (!/^[a-z_]+$/.test(name)) {
    throw new Error(`Refusing the database name "${name}": only a-z and _ are allowed`);
  }
  return admin.escapeIdentifier(name);
}

// undefined when there is no such database, null when it has no comment.
async function markOf(admin: pg.Client, name: string): Promise<string | null | undefined> {
  const result = await admin.query<{ mark: string | null }>(
    `SELECT shobj_description(oid, 'pg_database') AS mark FROM pg_database WHERE datname = $1`,
    [name],
  );
  return result.rows.length === 0 ? undefined : result.rows[0].mark;
}

function notOurs(name: string): Error {
  return new Error(
    `A database named ${name} exists that these tests did not make (it lacks the comment ` +
      `"${DATABASE_MARK}"). It was left untouched; rename or drop it yourself.`,
  );
}

// Makes the database afresh and marks it as the tests'. A marked leftover from an
// interrupted run is replaced; an unmarked database of that name stops the run.
export async function createMarkedDatabase(admin: pg.Client, name: string): Promise<void> {
  const quoted = quotedName(admin, name);
  const mark = await markOf(admin, name);
  if (mark !== undefined) {
    if (mark !== DATABASE_MARK) throw notOurs(name);
    await admin.query(`DROP DATABASE ${quoted} WITH (FORCE)`);
  }
  await admin.query(`CREATE DATABASE ${quoted}`);
  await admin.query(`COMMENT ON DATABASE ${quoted} IS ${admin.escapeLiteral(DATABASE_MARK)}`);
}

// Drops the database only if it carries the mark. A missing one is not an error.
export async function dropMarkedDatabase(admin: pg.Client, name: string): Promise<void> {
  const quoted = quotedName(admin, name);
  const mark = await markOf(admin, name);
  if (mark === undefined) return;
  if (mark !== DATABASE_MARK) throw notOurs(name);
  await admin.query(`DROP DATABASE ${quoted} WITH (FORCE)`);
}

// The migrations in name order (001, 002, ...), as the project applies them.
export function migrationFiles(): string[] {
  return readdirSync(MIGRATIONS_DIR)
    .filter((file) => file.endsWith('.sql'))
    .sort()
    .map((file) => path.join(MIGRATIONS_DIR, file));
}

// Each file is sent whole as one query, the way `npm run migrate` applies a migration.
export async function runSqlFiles(client: pg.Client, files: readonly string[]): Promise<void> {
  for (const file of files) {
    try {
      await client.query(readFileSync(file, 'utf8'));
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error);
      throw new Error(`${path.basename(file)} failed: ${reason}`, { cause: error });
    }
  }
}
