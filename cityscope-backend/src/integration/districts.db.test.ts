import { afterAll, beforeAll, describe, expect, inject, it } from 'vitest';
import { TEST_DATABASE } from './harness.js';
import { startApp } from './startApp.js';
import type { RunningApp } from './startApp.js';

interface CategoryCount {
  category: string;
  count: number;
}

interface DistrictStats {
  districtId: number;
  name: string;
  poiCount: number;
  areaKm2: number;
  densityPerKm2: number;
  topCategories: CategoryCount[];
  cityAvgDensity: number;
  densityVsCityPct: number | null;
}

interface DistrictCollection {
  type: string;
  features: { id: number; properties: { name: string }; geometry: { type: string } }[];
}

interface Place {
  name: string;
  category: string;
  lat: number;
  lng: number;
}

let app: RunningApp;

beforeAll(async () => {
  app = await startApp(inject('testDatabaseUrl'), TEST_DATABASE);
});

afterAll(async () => {
  await app?.close();
});

async function getJson<T>(path: string): Promise<{ status: number; body: T }> {
  const res = await fetch(`${app.baseUrl}${path}`);
  return { status: res.status, body: (await res.json()) as T };
}

async function districts(city: string): Promise<DistrictCollection> {
  const { status, body } = await getJson<DistrictCollection>(`/api/cities/${city}/districts`);
  expect(status).toBe(200);
  return body;
}

// District ids are generated, so each test finds them by name.
async function idOf(city: string, name: string): Promise<number> {
  const feature = (await districts(city)).features.find((f) => f.properties.name === name);
  if (feature === undefined) throw new Error(`No district called ${name} in ${city}`);
  return feature.id;
}

async function stats(id: number | string): Promise<DistrictStats> {
  const { status, body } = await getJson<DistrictStats>(`/api/cities/testville/districts/${id}/stats`);
  expect(status).toBe(200);
  return body;
}

// Ties have no fixed order, so compare in a fixed one.
function sortByCategory(rows: CategoryCount[]): CategoryCount[] {
  return [...rows].sort((a, b) => a.category.localeCompare(b.category));
}

describe('districts and their statistics on real PostGIS', () => {
  it("lists Testville's two outlines", async () => {
    const collection = await districts('testville');
    expect(collection.type).toBe('FeatureCollection');
    expect(collection.features.map((f) => f.properties.name).sort()).toEqual(['District A', 'District B']);
    for (const feature of collection.features) expect(feature.geometry.type).toBe('MultiPolygon');
  });

  it('counts District A', async () => {
    const s = await stats(await idOf('testville', 'District A'));
    expect(s).toMatchObject({
      name: 'District A',
      poiCount: 3,
      areaKm2: 1.231,
      densityPerKm2: 2.4,
      cityAvgDensity: 2,
      densityVsCityPct: 20,
    });
    // 0.01° × 0.01° at the equator on the WGS84 ellipsoid = 1.2309 km²; a sphere would give 1.236
    expect(sortByCategory(s.topCategories)).toEqual([
      { category: 'pharmacy', count: 1 },
      { category: 'school', count: 1 },
      { category: 'supermarket', count: 1 },
    ]); // no tram_stop
  });

  it('counts District B', async () => {
    expect(await stats(await idOf('testville', 'District B'))).toMatchObject({
      poiCount: 2,
      areaKm2: 1.231,
      densityVsCityPct: -20,
    });
  });

  it('counts a place on the shared edge in neither district, by rule', async () => {
    // ST_Contains is false on an outline, so a place exactly on the line between two
    // districts belongs to neither. That is the rule, not an accident: no place in the
    // eight cities sits exactly on an outline (checked 2026-12-11).
    const { status, body } = await getJson<Place[]>('/api/cities/testville/pois');
    expect(status).toBe(200);
    const inBothDistricts = body.filter((p) => p.lng >= 0 && p.lng <= 0.02 && p.lat >= 0 && p.lat <= 0.01);
    expect(inBothDistricts).toHaveLength(6);
    const border = inBothDistricts.find((p) => p.name === 'Border Restaurant');
    expect(border?.lng).toBe(0.01);

    const a = await stats(await idOf('testville', 'District A'));
    const b = await stats(await idOf('testville', 'District B'));
    expect(a.poiCount + b.poiCount).toBe(5);
  });

  it("answers 404 for an unknown district and for another city's district", async () => {
    const unknown = await getJson<{ error: string }>('/api/cities/testville/districts/999999/stats');
    expect(unknown.status).toBe(404);
    expect(unknown.body).toEqual({ error: 'District not found' });

    const otherId = await idOf('othertown', 'Othertown Centre');
    const other = await getJson<{ error: string }>(`/api/cities/testville/districts/${otherId}/stats`);
    expect(other.status).toBe(404);
    expect(other.body).toEqual({ error: 'District not found' });
  });

  it('has no Berlin-only district list from before CityScope had cities', async () => {
    const res = await fetch(`${app.baseUrl}/api/districts`);
    expect(res.status).toBe(404);
  });

  it('has no route for one district outline, which the app never used', async () => {
    const id = await idOf('testville', 'District A');
    const res = await fetch(`${app.baseUrl}/api/cities/testville/districts/${id}`);
    expect(res.status).toBe(404);
  });

  it.each(['abc', '1.5', '-1', '1e3', '2147483648'])(
    'answers 400 for the district id %s, which is not a whole number the database can hold',
    async (id) => {
      const res = await getJson<{ error: string }>(`/api/cities/testville/districts/${id}/stats`);
      expect(res.status).toBe(400);
      expect(res.body).toEqual({ error: 'Invalid district id' });
    },
  );
});
