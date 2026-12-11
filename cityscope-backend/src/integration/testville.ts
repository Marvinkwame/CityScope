import type pg from 'pg';

// A hand-made city whose answers are known in advance, so a test can say what the
// database must return. Everything is inserted with SRID 4326, as [lng, lat].

export const TESTVILLE = 'testville';
export const OTHERTOWN = 'othertown';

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

    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  }
}
