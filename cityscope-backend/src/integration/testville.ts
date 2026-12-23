import { cellToBoundary, cellToLatLng, latLngToCell } from 'h3-js';
import type pg from 'pg';
import { buildHoursFile } from '../lib/hoursFile.js';
import type { HoursFile } from '../lib/hoursFile.js';
import { readWeek } from '../lib/openingHours.js';
import { buildReachPayload, encodePayload } from '../lib/reachPayload.js';
import type { CalibrationRow, CellRow, NearestRow, ReachInfo, ReachPayload } from '../lib/reachPayload.js';

// A hand-made city whose answers are known in advance, so a test can say what the
// database must return. Everything is inserted with SRID 4326, as [lng, lat].

export const TESTVILLE = 'testville';
export const OTHERTOWN = 'othertown';

// An H3 block (resolution 9) wholly inside District A, and a neighbour with no row.
export const TESTVILLE_CELL = latLngToCell(0.005, 0.005, 9); // '89754e64d33ffff'; its boundary ring is closed
export const UNKNOWN_CELL = '89754e64d07ffff';

const BUILT_AT = '2026-12-11T00:00:00.000Z';

const TESTVILLE_CALIBRATION: CalibrationRow = {
  method: 'network',
  metresPerMinute: 80,
  kLow: 75,
  kHigh: 85,
  agreement: { 5: 0.9, 10: 0.95, 15: 0.97, 20: 0.98 },
  stops: [5, 10, 15, 20],
  sampleSize: 60,
  checks: {},
  calibratedAt: BUILT_AT,
};

const TESTVILLE_METRES: readonly NearestRow[] = [
  { h3: TESTVILLE_CELL, need: 'sm', metres: 400 },
  { h3: TESTVILLE_CELL, need: 'pk', metres: 90 },
  { h3: TESTVILLE_CELL, need: 'dr', metres: 700 },
];

// The payload stored for Testville. Every date is fixed, so it is the same bytes every run.
export function testvillePayload(): ReachPayload {
  const ring = cellToBoundary(TESTVILLE_CELL, true).map(([lng, lat]): [number, number] => [lng, lat]);
  const cells: CellRow[] = [{ h3: TESTVILLE_CELL, residents: 1200, ring }];
  const fetched = { fetchedAt: BUILT_AT, osmBase: BUILT_AT };
  const info: ReachInfo = {
    city: TESTVILLE,
    cityName: 'Testville',
    coverage: 'Testville',
    builtAt: BUILT_AT,
    perHundredThousand: { sm: 1, ph: 1, dr: 1, sc: 1, pk: 1, st: 1 },
    places: fetched,
    parks: fetched,
    streets: fetched,
  };
  return buildReachPayload(cells, TESTVILLE_METRES, TESTVILLE_CALIBRATION, info);
}

// The opening hours stored for Testville: its one supermarket, on its one block's walk.
export function testvilleHours(): HoursFile {
  return buildHoursFile({
    city: TESTVILLE,
    cityName: 'Testville',
    timeZone: 'Europe/London',
    hoursAsOf: BUILT_AT,
    limitMetres: 1700,
    shops: [{ name: 'Testville Market', lng: 0.002, lat: 0.002, week: readWeek('Mo-Sa 08:00-20:00') }],
    near: [[{ shop: 0, metres: 400 }]],
  });
}

// A square from (west, south) to (east, north), as WKT.
function square(west: number, south: number, east: number, north: number): string {
  return `POLYGON((${west} ${south}, ${east} ${south}, ${east} ${north}, ${west} ${north}, ${west} ${south}))`;
}

const TESTVILLE_PLACES: readonly [name: string, category: string, lng: number, lat: number][] = [
  ['Testville Market', 'supermarket', 0.002, 0.002],
  ['Testville Pharmacy', 'pharmacy', 0.002, 0.008],
  ['Testville School', 'school', 0.008, 0.005],
  ['Testville Tram', 'tram_stop', 0.003, 0.005],
  ['East Cafe', 'cafe', 0.015, 0.003],
  ['East Doctors', 'doctors', 0.015, 0.007],
  // On the edge shared by District A and District B.
  ['Border Restaurant', 'restaurant', 0.01, 0.005],
  ['Outer Cafe', 'cafe', 0.03, 0.005],
];

async function insertCity(
  client: pg.Client,
  id: string,
  name: string,
  centreLng: number,
  centreLat: number,
): Promise<void> {
  await client.query(
    'INSERT INTO cities (id, name, country, center_lng, center_lat) VALUES ($1, $2, $3, $4, $5)',
    [id, name, 'Testland', centreLng, centreLat],
  );
}

async function insertDistrict(client: pg.Client, city: string, name: string, wkt: string): Promise<void> {
  await client.query(
    'INSERT INTO districts (name, geom, city_id) VALUES ($1, ST_Multi(ST_GeomFromText($2, 4326)), $3)',
    [name, wkt, city],
  );
}

async function insertPlace(
  client: pg.Client,
  city: string,
  name: string,
  category: string,
  lng: number,
  lat: number,
): Promise<void> {
  // pois.geom is generated from lng and lat.
  await client.query('INSERT INTO pois (name, category, lat, lng, city_id) VALUES ($1, $2, $3, $4, $5)', [
    name,
    category,
    lat,
    lng,
    city,
  ]);
}

async function seedReach(client: pg.Client): Promise<void> {
  const [lat, lng] = cellToLatLng(TESTVILLE_CELL);
  const outline = `POLYGON((${cellToBoundary(TESTVILLE_CELL, true)
    .map(([x, y]) => `${x} ${y}`)
    .join(', ')}))`;
  const centre = `POINT(${lng} ${lat})`;
  for (const [city, residents] of [
    [TESTVILLE, 1200],
    [OTHERTOWN, 10],
  ] as const) {
    await client.query(
      `INSERT INTO reach_cells (city_id, h3, residents, outline, centre)
       VALUES ($1, $2, $3, ST_GeomFromText($4, 4326), ST_GeomFromText($5, 4326))`,
      [city, TESTVILLE_CELL, residents, outline, centre],
    );
  }

  await client.query(
    `INSERT INTO reach_calibration (city_id, method, metres_per_minute, k_low, k_high, agreement, passing_stops, sample_size)
     VALUES ($1, 'network', 80, 75, 85, $2::jsonb, '{5,10,15,20}', 60)`,
    [TESTVILLE, JSON.stringify({ 5: 0.9, 10: 0.95, 15: 0.97, 20: 0.98 })],
  );

  const market = await client.query<{ id: number }>('SELECT id FROM pois WHERE city_id = $1 AND name = $2', [
    TESTVILLE,
    'Testville Market',
  ]);
  const green = await client.query<{ id: number }>('SELECT id FROM parks WHERE city_id = $1 AND name = $2', [
    TESTVILLE,
    'Testville Green',
  ]);
  const nearest: readonly [need: string, kind: 'poi' | 'park', id: number, metres: number, walk: string][] = [
    ['sm', 'poi', market.rows[0].id, 400, 'LINESTRING(0.00484 0.00523, 0.002 0.005, 0.002 0.002)'],
    // The walk ends mid-way along the park's south edge, away from the corner (0.006, 0.006), which is where the closest-point fallback lands.
    ['pk', 'park', green.rows[0].id, 90, 'LINESTRING(0.00484 0.00523, 0.007 0.006)'],
    // A place that no longer exists, as after a reload.
    ['dr', 'poi', 999999, 700, 'LINESTRING(0.00484 0.00523, 0.015 0.007)'],
  ];
  for (const [need, kind, id, metres, walk] of nearest) {
    await client.query(
      `INSERT INTO reach_nearest (city_id, h3, need, place_kind, place_id, metres, method, walk)
       VALUES ($1, $2, $3, $4, $5, $6, 'network', ST_GeomFromText($7, 4326))`,
      [TESTVILLE, TESTVILLE_CELL, need, kind, id, metres, walk],
    );
  }

  const { body, etag } = encodePayload(testvillePayload());
  await client.query('INSERT INTO reach_payloads (city_id, body, etag, built_at) VALUES ($1, $2, $3, $4)', [
    TESTVILLE,
    body,
    etag,
    BUILT_AT,
  ]);

  const hours = encodePayload(testvilleHours());
  await client.query('INSERT INTO reach_hours (city_id, body, etag, built_at) VALUES ($1, $2, $3, $4)', [
    TESTVILLE,
    hours.body,
    hours.etag,
    BUILT_AT,
  ]);
}

// Fills a freshly migrated database with Testville and Othertown, in one transaction.
export async function seedTestville(client: pg.Client): Promise<void> {
  await client.query('BEGIN');
  try {
    await insertCity(client, TESTVILLE, 'Testville', 0.01, 0.005);
    await insertDistrict(client, TESTVILLE, 'District A', square(0, 0, 0.01, 0.01));
    await insertDistrict(client, TESTVILLE, 'District B', square(0.01, 0, 0.02, 0.01));
    for (const [name, category, lng, lat] of TESTVILLE_PLACES) {
      await insertPlace(client, TESTVILLE, name, category, lng, lat);
    }
    await client.query(
      `INSERT INTO parks (city_id, osm_id, name, geom, area_m2)
       VALUES ($1, 'way/1', 'Testville Green', ST_Multi(ST_GeomFromText($2, 4326)), 49236)`,
      [TESTVILLE, square(0.006, 0.006, 0.008, 0.008)],
    );

    await insertCity(client, OTHERTOWN, 'Othertown', 0.005, 0.005);
    await insertDistrict(client, OTHERTOWN, 'Othertown Centre', square(0, 0, 0.01, 0.01));
    await insertPlace(client, OTHERTOWN, 'Othertown Market', 'supermarket', 0.002, 0.002);

    await seedReach(client);

    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  }
}
