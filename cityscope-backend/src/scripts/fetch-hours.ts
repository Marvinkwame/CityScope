// Downloads the supermarkets of one city with the opening hours they list on
// OpenStreetMap, as the map was at a given time, into hours-data-<cityId>.json.
//
// Usage: tsx src/scripts/fetch-hours.ts <cityId> --date <YYYY-MM-DDTHH:MM:SSZ>
//
// Give the date of the city's places (pois-data-<cityId>.json): hours:build
// matches the two by position, so they should show the same day.

import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { CITY_CONFIGS } from '../config/cities.js';
import { buildHoursQuery, hoursDataJson, readHoursAnswer } from '../lib/hoursSource.js';
import { overpassFetch } from '../lib/overpass.js';
import { hoursRecordName, writeFetchRecord } from '../lib/sourceDates.js';
import { isOverpassDate } from '../lib/streets.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function usage(): never {
  console.error('Usage: tsx fetch-hours.ts <cityId> --date <YYYY-MM-DDTHH:MM:SSZ>');
  console.error('Available cities:', CITY_CONFIGS.map((c) => c.id).join(', '));
  process.exit(1);
}

async function fetchHours(): Promise<void> {
  const args = process.argv.slice(2);
  const [cityId, flag, date] = args;
  if (args.length !== 3 || flag !== '--date') usage();
  if (!isOverpassDate(date)) {
    console.error('--date needs a UTC time like 2026-10-20T12:00:00Z');
    process.exit(1);
  }

  const city = CITY_CONFIGS.find((c) => c.id === cityId);
  if (!city) {
    console.error(`Unknown city: ${cityId}`);
    usage();
  }

  const { south, west, north, east } = city.fetchBounds;
  console.log(`Fetching supermarkets' opening hours for ${city.name} from Overpass API as of ${date}...`);
  const shops = readHoursAnswer(await overpassFetch(buildHoursQuery(`${south},${west},${north},${east}`, date)));
  if (shops.length === 0) {
    throw new Error(`No supermarkets found for ${city.name}; refusing to write an empty list`);
  }

  const outputPath = path.resolve(__dirname, `hours-data-${cityId}.json`);
  writeFileSync(outputPath, hoursDataJson(shops));
  const listing = shops.filter((shop) => shop.hours !== null).length;
  console.log(`Saved ${shops.length} supermarkets, ${listing} of them listing hours, to ${outputPath}`);

  // The map's own date is the one asked for: Overpass's stated base is the server's current state.
  const recordPath = path.resolve(__dirname, hoursRecordName(cityId));
  writeFetchRecord(recordPath, new Date().toISOString(), date);
  console.log(`Recorded the dates in ${recordPath}`);
}

fetchHours().catch((err) => {
  console.error('Fetch failed:', err);
  process.exit(1);
});
