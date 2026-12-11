// Safety checks that keep the database tests away from any real database.
// The owner's .env points at production, so these checks are strict on purpose.

const EXAMPLE = 'postgres://postgres:postgres@localhost:5432/postgres';

// The address with its password removed, so an error message never leaks it.
function withoutPassword(url: URL): string {
  const copy = new URL(url.href);
  copy.password = '';
  return copy.href;
}

// Accepts only a plain local server address. The host must be exactly
// "localhost": src/db.ts turns SSL off only for that name. A query string is
// refused because pg lets "?host=" override the host in the URL.
export function parseTestServerUrl(raw: string | undefined): URL {
  if (raw === undefined || raw === '') {
    throw new Error(`TEST_DATABASE_URL is not set. Set it to a local server, for example ${EXAMPLE}`);
  }
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new Error(`TEST_DATABASE_URL is not a valid address. Use the form ${EXAMPLE}`);
  }
  const shown = withoutPassword(url);
  if (url.protocol !== 'postgres:' && url.protocol !== 'postgresql:') {
    throw new Error(`TEST_DATABASE_URL must start with postgres:// or postgresql://, got ${shown}`);
  }
  if (url.hostname !== 'localhost') {
    throw new Error(`TEST_DATABASE_URL must use the host "localhost" exactly (not an IP address or a remote host), got ${shown}`);
  }
  if (raw.includes('?') || raw.includes('#')) {
    throw new Error(`TEST_DATABASE_URL must have no query string or fragment, got ${shown}`);
  }
  return url;
}

// The same server, with the database swapped.
export function testDatabaseUrl(server: URL, database: string): string {
  const copy = new URL(server.href);
  copy.pathname = `/${database}`;
  return copy.href;
}

// Last check before any request: the app's own pool must point at the test
// database on localhost, with no query string that could redirect it.
export function assertPoolTarget(connectionString: string | undefined, database: string): void {
  if (connectionString === undefined || connectionString === '') {
    throw new Error('The app pool has no connection string; refusing to run');
  }
  let url: URL;
  try {
    url = new URL(connectionString);
  } catch {
    throw new Error('The app pool connection string is not a valid address; refusing to run');
  }
  const shown = withoutPassword(url);
  if (url.hostname !== 'localhost') {
    throw new Error(`The app pool must connect to localhost, got ${shown}`);
  }
  if (connectionString.includes('?') || connectionString.includes('#')) {
    throw new Error(`The app pool address must have no query string or fragment, got ${shown}`);
  }
  if (url.pathname !== `/${database}`) {
    throw new Error(`The app pool must connect to the database "${database}", got ${shown}`);
  }
}
