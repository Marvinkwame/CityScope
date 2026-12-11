import path from 'node:path';
import type pg from 'pg';
// Brings vitest's own types into typecheck:scripts (test files aren't part of it),
// so the augmentation below has a module to extend. Erased at runtime.
import type {} from 'vitest';
import type { TestProject } from 'vitest/node';
import {
  BASIC_DATABASE,
  SETUP_SQL,
  TEST_DATABASE,
  connect,
  createMarkedDatabase,
  dropMarkedDatabase,
  migrationFiles,
  runSqlFiles,
} from './harness.js';
import { parseTestServerUrl, testDatabaseUrl } from './testDatabaseUrl.js';
import { seedTestville } from './testville.js';

// Runs once, in Vitest's main process, before any test file: builds the two marked
// databases from the project's own SQL and hands their addresses to the tests.

declare module 'vitest' {
  export interface ProvidedContext {
    testDatabaseUrl: string;
    basicDatabaseUrl: string;
  }
}

// The README's "Run it locally" applies only these migrations, so no reach tables.
const README_MIGRATIONS = ['001', '002', '003'];

// The server connection that makes the databases, kept for teardown.
let admin: pg.Client | undefined;
// The databases this run made: teardown drops these and nothing else.
const made: string[] = [];

function readmeMigrations(): string[] {
  const files = migrationFiles().filter((file) =>
    README_MIGRATIONS.some((prefix) => path.basename(file).startsWith(prefix)),
  );
  if (files.length !== README_MIGRATIONS.length) {
    throw new Error(`Expected one migration file each for ${README_MIGRATIONS.join(', ')}, found ${files.length}`);
  }
  return files;
}

// Makes a marked database, fills it on a connection of its own, and returns its address.
async function buildDatabase(
  server: URL,
  name: string,
  fill: (client: pg.Client) => Promise<void>,
): Promise<string> {
  if (admin === undefined) throw new Error('Not connected to the test server');
  await createMarkedDatabase(admin, name);
  made.push(name);
  const url = testDatabaseUrl(server, name);
  const client = await connect(url);
  try {
    await fill(client);
  } finally {
    await client.end();
  }
  return url;
}

export async function setup(project: TestProject): Promise<void> {
  // Throws, failing the run (never skipping it), when TEST_DATABASE_URL is unset or
  // not a plain localhost address.
  const server = parseTestServerUrl(process.env.TEST_DATABASE_URL);
  admin = await connect(server.href);

  const testUrl = await buildDatabase(server, TEST_DATABASE, async (client) => {
    // The setup script, every migration, then every migration again: each says it is
    // safe to rerun. Data comes only after the rerun, because 003 deletes and repairs
    // invalid districts.
    await runSqlFiles(client, [SETUP_SQL, ...migrationFiles(), ...migrationFiles()]);
    await seedTestville(client);
  });

  const basicUrl = await buildDatabase(server, BASIC_DATABASE, async (client) => {
    await runSqlFiles(client, [SETUP_SQL, ...readmeMigrations()]);
  });

  project.provide('testDatabaseUrl', testUrl);
  project.provide('basicDatabaseUrl', basicUrl);
}

// Vitest calls this at the end of the run, and also when setup threw part-way, so it
// drops whatever setup made, each only if it still carries the mark.
export async function teardown(): Promise<void> {
  const client = admin;
  admin = undefined;
  if (client === undefined) return;
  const failures: unknown[] = [];
  for (const name of made.splice(0).reverse()) {
    // One failed drop doesn't stop the other.
    await dropMarkedDatabase(client, name).catch((error: unknown) => {
      failures.push(error);
    });
  }
  await client.end();
  if (failures.length > 0) throw failures[0];
}
