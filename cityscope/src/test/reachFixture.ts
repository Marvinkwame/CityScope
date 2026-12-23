import { NEED_IDS, REACH_NEEDS } from '../lib/reach/model';
import type { CellCard, NeedId, ReachFeature, ReachMinutes, ReachPayload, ReachProperties } from '../lib/reach/model';

/** Metres walked in a minute. */
export const FIXTURE_K = 80;

/** Berlin is the city the app starts in. */
export const REACH_PATH = '/api/cities/berlin/reach';

export function cellPath(cell: string): string {
  return `${REACH_PATH}/${cell}`;
}

type BlockId = 'h1' | 'h2';

/** A five-minute walk, so within any limit the slider offers. */
const NEAR: Record<NeedId, number> = { sm: 400, ph: 400, dr: 400, sc: 400, pk: 400, st: 400 };

/**
 * h1 has everything near. h2's supermarket is exactly 20 minutes away. So of
 * the 400 residents, all six needs are met within 15 minutes for 75%, and
 * within 20 for 100%; without the supermarket it is 100% at 15.
 */
const BLOCKS: Record<BlockId, ReachProperties> = {
  h1: { h: 'h1', r: 300, ...NEAR },
  h2: { h: 'h2', r: 100, ...NEAR, sm: 1600 },
};

function blockFeature(properties: ReachProperties, lng: number): ReachFeature {
  const lat = 52.5;
  const ring: [number, number][] = [
    [lng, lat],
    [lng + 0.001, lat],
    [lng + 0.001, lat + 0.001],
    [lng, lat],
  ];
  return { type: 'Feature', geometry: { type: 'Polygon', coordinates: [ring] }, properties: { ...properties } };
}

interface PayloadOptions {
  builtAt?: string;
  passes?: boolean;
  city?: { id: string; name: string; coverage: string };
  stops?: ReachMinutes[];
  /** The residents of h1, with everything near, and of h2, with its far supermarket. */
  people?: [h1: number, h2: number];
}

export function reachPayload({
  builtAt = '2026-12-21T00:00:00.000Z',
  passes = true,
  city = { id: 'berlin', name: 'Berlin', coverage: 'whole city' },
  stops = [5, 10, 15, 20],
  people = [BLOCKS.h1.r, BLOCKS.h2.r],
}: PayloadOptions = {}): ReachPayload {
  return {
    type: 'FeatureCollection',
    meta: {
      city: city.id,
      cityName: city.name,
      coverage: city.coverage,
      residents: people[0] + people[1],
      method: 'network',
      metresPerMinute: FIXTURE_K,
      kLow: 70,
      kHigh: 90,
      agreement: { 5: 0.9, 10: 0.92, 15: 0.94, 20: 0.95 },
      stops,
      passes,
      sampleSize: 180,
      needs: REACH_NEEDS.map(({ id, label, iconCategory }) => ({
        id,
        label,
        source: 'OpenStreetMap',
        categories: [iconCategory],
      })),
      builtAt,
      sources: {
        places: 'OpenStreetMap',
        population: 'GHSL',
        placesFetchedAt: '2026-10-20T00:00:00.000Z',
        osmBase: '2026-10-20T00:00:00.000Z',
        parksFetchedAt: '2026-10-20T00:00:00.000Z',
        parksOsmBase: '2026-10-20T00:00:00.000Z',
        streetsFetchedAt: '2026-11-21T00:00:00.000Z',
        streetsOsmBase: '2026-11-21T00:00:00.000Z',
        calibratedAt: '2026-11-27T00:00:00.000Z',
      },
      completeness: {
        perHundredThousand: { sm: 30, ph: 20, dr: 50, sc: 25, pk: 60, st: 10 },
        checks: {},
      },
    },
    features: [
      blockFeature({ ...BLOCKS.h1, r: people[0] }, 13.4),
      blockFeature({ ...BLOCKS.h2, r: people[1] }, 13.41),
    ],
  };
}

/** The block's nearest place for each need, at the payload's own metres. */
export function cellCard(
  cell: BlockId,
  { metresPerMinute = FIXTURE_K }: { metresPerMinute?: number } = {},
): CellCard {
  const block = BLOCKS[cell];
  return {
    cell,
    residents: block.r,
    metresPerMinute,
    needs: NEED_IDS.map((need, i) => {
      const { label, iconCategory } = REACH_NEEDS[i];
      return {
        need,
        name: `Test ${label}`,
        category: iconCategory,
        lng: 13.4,
        lat: 52.5,
        metres: block[need],
        minutes: Math.ceil(block[need] / metresPerMinute),
      };
    }),
  };
}
