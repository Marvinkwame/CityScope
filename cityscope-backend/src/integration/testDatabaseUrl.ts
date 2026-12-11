import pg from 'pg';

// Safety checks that keep the database tests away from any real database.
// The owner's .env points at production, so these checks are strict on purpose.

const EXAMPLE = 'postgres://postgres:postgres@localhost:5432/postgres';

// The address with its password removed, so an error message never leaks it.
function withoutPassword(url: URL): string {
  const copy = new URL(url.href);
  copy.password = '';
  return copy.href;
}

// One checker for both entry points, so they cannot drift apart. It checks the
// address as the URL parser reads it and then as pg will read it: pg-connection-string
// can parse an odd address (a space, a backslash) differently from the URL parser,
// and pg is the one that connects. Constructing a Client does not connect.
function checkAddress(raw: string, label: string): { url: URL; database: string | undefined } {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new Error(`${label} is not a valid address. Use the form ${EXAMPLE}`);
  }
  const shown = withoutPassword(url);
  if (url.protocol !== 'postgres:' && url.protocol !== 'postgresql:') {
    throw new Error(`${label} must start with postgres:// or postgresql://, got ${shown}`);
  }
  if (url.hostname !== 'localhost') {
    throw new Error(`${label} must use the host "localhost" exactly (not an IP address or a remote host), got ${shown}`);
  }
  if (raw.includes('?') || raw.includes('#')) {
    throw new Error(`${label} must have no query string or fragment, got ${shown}`);
  }
  if (raw.includes('\\') || /\s/.test(raw)) {
    throw new Error(`${label} must have no backslash or whitespace, got ${shown}`);
  }
  const client = new pg.Client({ connectionString: raw });
  if (client.host !== 'localhost') {
    throw new Error(`${label}: pg would connect to "${String(client.host)}", not localhost, for ${shown}`);
  }
  return { url, database: client.database };
}

// Accepts only a plain local server address. The host must be exactly
// "localhost": src/db.ts turns SSL off only for that name. A query string is
// refused because pg lets "?host=" override the host in the URL.
export function parseTestServerUrl(raw: string | undefined): URL {
  if (raw === undefined || raw === '') {
    throw new Error(`TEST_DATABASE_URL is not set. Set it to a local server, for example ${EXAMPLE}`);
  }
  return checkAddress(raw, 'TEST_DATABASE_URL').url;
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
  const { url, database: actual } = checkAddress(connectionString, 'The app pool address');
  if (url.pathname !== `/${database}` || actual !== database) {
    throw new Error(`The app pool must connect to the database "${database}", got ${withoutPassword(url)}`);
  }
}
