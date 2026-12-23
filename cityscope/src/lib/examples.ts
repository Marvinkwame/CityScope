import type SvgIcon from '@mui/material/SvgIcon';
import DirectionsWalkIcon from '@mui/icons-material/DirectionsWalk';
import HexagonOutlinedIcon from '@mui/icons-material/HexagonOutlined';
import LocationCityIcon from '@mui/icons-material/LocationCity';
import PentagonIcon from '@mui/icons-material/Pentagon';
import StorefrontIcon from '@mui/icons-material/Storefront';
import type { ShareState } from './shareCodec';

export interface Example {
  id: string;
  title: string;
  /** The city and the kind of analysis. No POI counts: they go stale on a re-seed. */
  kicker: string;
  icon: typeof SvgIcon;
  /** Applied with applyShareState, exactly like a shared link. */
  state: ShareState;
}

/**
 * The welcome card's one-click examples, one per analysis style. The
 * Shoreditch polygon was checked against production data: 244 POIs in
 * 0.61 km², led by restaurants, cafes, bars and pubs. The Tokyo reach
 * example was chosen on a figure of 81% within 15 minutes of all six needs
 * (range 80–89%, measured 2026-11-06). Paris and London differ most at 10
 * minutes: 95% against 33% (measured 2026-12-22). On a Sunday at 14:00 at least
 * 13% of Berliners can walk to an open supermarket within 15 minutes, against
 * 96% on a Tuesday (measured 2026-12-23).
 */
export const EXAMPLES: ReadonlyArray<Example> = [
  {
    id: 'alexanderplatz-walk',
    title: '15 minutes on foot from Alexanderplatz',
    kicker: 'Berlin · reachability',
    icon: DirectionsWalkIcon,
    state: {
      v: 1,
      city: 'berlin',
      view: { lng: 13.4132, lat: 52.5219, zoom: 13.8, bearing: 0, pitch: 0 },
      layers: { roads: true, buildings: true, districts: false, heatmap: false },
      is3D: false,
      tool: {
        kind: 'isochrone',
        profile: 'walking',
        contourMinutes: [5, 10, 15],
        origin: { lng: 13.4132, lat: 52.5219 },
      },
    },
  },
  {
    id: 'shoreditch-area',
    title: "What's inside Shoreditch?",
    kicker: 'London · drawn-area analysis',
    icon: PentagonIcon,
    state: {
      v: 1,
      city: 'london',
      view: { lng: -0.0785, lat: 51.5247, zoom: 15.2, bearing: 0, pitch: 0 },
      layers: { roads: true, buildings: true, districts: false, heatmap: false },
      is3D: false,
      tool: {
        kind: 'draw',
        polygon: {
          type: 'Polygon',
          coordinates: [[
            [-0.087, 51.5265],
            [-0.0735, 51.5285],
            [-0.07, 51.523],
            [-0.08, 51.5205],
            [-0.087, 51.5265],
          ]],
        },
      },
    },
  },
  {
    id: 'tokyo-reach',
    title: 'Everyday needs within 15 minutes in Tokyo',
    kicker: 'Tokyo · everyday reach',
    icon: HexagonOutlinedIcon,
    state: {
      v: 1,
      city: 'tokyo',
      view: { lng: 139.735, lat: 35.685, zoom: 11.3, bearing: -20, pitch: 60 },
      layers: { roads: true, buildings: true, districts: false, heatmap: false },
      is3D: true,
      reach: { t: 15, n: ['sm', 'ph', 'dr', 'sc', 'pk', 'st'] },
    },
  },
  {
    id: 'berlin-sunday',
    title: 'Where can Berlin buy food on a Sunday?',
    kicker: 'Berlin · opening hours',
    icon: StorefrontIcon,
    state: {
      v: 1,
      city: 'berlin',
      view: { lng: 13.4, lat: 52.5, zoom: 10.6, bearing: -20, pitch: 60 },
      layers: { roads: true, buildings: true, districts: false, heatmap: false },
      is3D: true,
      clock: { s: 316, t: 15 },
    },
  },
  {
    id: 'paris-london',
    title: 'Paris and London, side by side',
    kicker: 'Two cities · everyday reach',
    icon: LocationCityIcon,
    state: {
      v: 1,
      city: 'paris',
      view: { lng: 2.3522, lat: 48.8566, zoom: 12, bearing: 0, pitch: 0 },
      layers: { roads: true, buildings: true, districts: false, heatmap: false },
      is3D: false,
      compare: { a: 'paris', b: 'london', t: 10, n: ['sm', 'ph', 'dr', 'sc', 'pk', 'st'] },
    },
  },
];
