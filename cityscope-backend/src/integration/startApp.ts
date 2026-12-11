import { createServer } from 'node:http';
import { assertPoolTarget } from './testDatabaseUrl.js';

// Starts the real Express app on a free port, on one test database.
//
// db.ts builds its pool from DATABASE_URL when it is first imported, and a static
// import would run before any line of the importing file. So the address is set
// first and db.ts and app.ts are loaded with import(), here and nowhere else in
// the database tests. Vitest gives each test file its own modules, so each file
// gets its own pool.

export interface RunningApp {
  baseUrl: string;
  port: number;
  close(): Promise<void>;
}

export async function startApp(databaseUrl: string, database: string): Promise<RunningApp> {
  process.env.DATABASE_URL = databaseUrl;
  const { default: pool } = await import('../db.js');
  // The last lock: the pool the routes query must be on localhost, on this database.
  assertPoolTarget(pool.options.connectionString, database);
  const { app } = await import('../app.js');

  const server = createServer(app);
  await new Promise<void>((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, () => {
      server.off('error', reject);
      resolve();
    });
  });
  const address = server.address();
  if (address === null || typeof address === 'string') {
    throw new Error('The test server has no port');
  }

  return {
    baseUrl: `http://localhost:${address.port}`,
    port: address.port,
    async close() {
      try {
        await new Promise<void>((resolve, reject) => {
          server.close((error) => (error ? reject(error) : resolve()));
          server.closeAllConnections();
        });
      } finally {
        await pool.end();
      }
    },
  };
}
