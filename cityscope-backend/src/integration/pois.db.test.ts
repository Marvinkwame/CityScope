import { afterAll, beforeAll, describe, expect, inject, it } from 'vitest';
import { TEST_DATABASE } from './harness.js';
import { startApp } from './startApp.js';
import type { RunningApp } from './startApp.js';

interface Place {
  id: number;
  name: string;
  category: string;
  lat: number;
  lng: number;
}

interface CategoryCount {
  category: string;
  count: number;
}

interface AreaAnalysis {
  poiCount: number;
  areaKm2: number;
  densityPerKm2: number;
  topCategories: CategoryCount[];
}

interface Band {
  contour: number;
  poiCount: number;
  categoryCounts: Record<string, number>;
  pois: Place[];
}

interface Polygon {
  type: 'Polygon';
  coordinates: number[][][];
}

let app: RunningApp;

beforeAll(async () => {
  app = await startApp(inject('testDatabaseUrl'), TEST_DATABASE);
});

afterAll(async () => {
  await app?.close();
});

async function request<T>(path: string, body?: unknown): Promise<{ status: number; body: T }> {
  const res = await fetch(
    `${app.baseUrl}${path}`,
    body === undefined
      ? undefined
      : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) },
  );
  return { status: res.status, body: (await res.json()) as T };
}

// A closed rectangle, [lng, lat], from its west, south, east and north edges.
function rect(w: number, s: number, e: number, n: number): Polygon {
  return {
    type: 'Polygon',
    coordinates: [
      [
        [w, s],
        [e, s],
        [e, n],
        [w, n],
        [w, s],
      ],
    ],
  };
}

// Ties have no fixed order, so compare in a fixed one.
function sortByCategory(rows: CategoryCount[]): CategoryCount[] {
  return [...rows].sort((a, b) => a.category.localeCompare(b.category));
}

describe('places, drawn areas and isochrone bands on real PostGIS', () => {
  it("lists Testville's places without tram stops or Othertown's", async () => {
    const { status, body } = await request<Place[]>('/api/cities/testville/pois');
    expect(status).toBe(200);
    expect(body.map((p) => p.name).sort()).toEqual([
      'Border Restaurant',
      'East Cafe',
      'East Doctors',
      'Outer Cafe',
      'Testville Market',
      'Testville Pharmacy',
      'Testville School',
    ]);
    for (const p of body) {
      expect(typeof p.id).toBe('number');
      expect(typeof p.name).toBe('string');
      expect(typeof p.category).toBe('string');
      expect(typeof p.lat).toBe('number');
      expect(typeof p.lng).toBe('number');
    }
  });

  it('analyses a drawn area: the west half of District A', async () => {
    const { status, body } = await request<AreaAnalysis>('/api/cities/testville/pois/within', {
      polygon: rect(0, 0, 0.005, 0.01),
    });
    expect(status).toBe(200);
    expect(body.poiCount).toBe(2);
    expect(body.areaKm2).toBe(0.615);
    // no tram stop, no Othertown Market
    expect(sortByCategory(body.topCategories)).toEqual([
      { category: 'pharmacy', count: 1 },
      { category: 'supermarket', count: 1 },
    ]);
  });

  it('counts the edge place inside a drawn area that covers both districts', async () => {
    const { status, body } = await request<AreaAnalysis>('/api/cities/testville/pois/within', {
      polygon: rect(0, 0, 0.02, 0.01),
    });
    expect(status).toBe(200);
    expect(body.poiCount).toBe(6);
    expect(body.areaKm2).toBe(2.462);
  });

  it('has no Berlin-only place list from before CityScope had cities', async () => {
    const res = await fetch(`${app.baseUrl}/api/pois`);
    expect(res.status).toBe(404);
  });

  it('answers 400 to a body that is not a polygon', async () => {
    const { status } = await request<{ error: string }>('/api/cities/testville/pois/within', {
      polygon: { type: 'Point', coordinates: [0, 0] },
    });
    expect(status).toBe(400);
  });

  it('puts places in cumulative isochrone bands, keeping an empty one', async () => {
    const { status, body } = await request<{ bands: Band[] }>('/api/cities/testville/pois/in-isochrone', {
      contours: [
        { contour: 15, geometry: rect(0, 0, 0.02, 0.01) },
        { contour: 10, geometry: rect(0, 0, 0.005, 0.01) },
        { contour: 5, geometry: rect(0.0045, 0.0045, 0.0055, 0.0055) },
      ],
    });
    expect(status).toBe(200);
    expect(body.bands.map((b) => b.contour)).toEqual([5, 10, 15]);
    expect(body.bands.map((b) => b.poiCount)).toEqual([0, 2, 6]);

    const [five, ten] = body.bands;
    // sorted by category, then name
    expect(ten?.pois.map((p) => p.name)).toEqual(['Testville Pharmacy', 'Testville Market']);
    expect(ten?.categoryCounts).toEqual({ pharmacy: 1, supermarket: 1 });
    expect(five).toEqual({ contour: 5, poiCount: 0, categoryCounts: {}, pois: [] });
  });

  it('answers 400 to an empty contour list', async () => {
    const { status } = await request<{ error: string }>('/api/cities/testville/pois/in-isochrone', {
      contours: [],
    });
    expect(status).toBe(400);
  });
});
