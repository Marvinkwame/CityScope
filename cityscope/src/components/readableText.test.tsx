import type { ReactElement } from 'react';
import CssBaseline from '@mui/material/CssBaseline';
import { screen } from '@testing-library/react';
import { it } from 'vitest';
import { useDrawStore } from '../store/drawStore';
import { useFeatureStore } from '../store/featureStore';
import { useIsochroneStore } from '../store/isochroneStore';
import { useLayerStore } from '../store/layerStore';
import { useRouteStore } from '../store/routeStore';
import { expectReadable, parseColour } from '../test/contrast';
import { stubApi } from '../test/fetchStub';
import { renderWithProviders } from '../test/render';
import { INK, INK_1, REACH_CLASS, SURFACE } from '../theme';
import FeaturePanel from './FeaturePanel';
import MapCardSlot from './MapCardSlot';
import Navbar from './Navbar';
import Sidebar from './Sidebar';
import CategoryBars from './results/CategoryBars';
import PlaceList from './results/PlaceList';

const PAGE = parseColour(INK);
const SIDEBAR = parseColour(SURFACE.panelTop);
const DRAWER = parseColour(INK_1);
/** A map card lets a little of the map through. This is the brightest the map gets. */
const BRIGHTEST_MAP = parseColour(REACH_CLASS.allMet);

const A = { lng: 13.4, lat: 52.5 };
const B = { lng: 13.41, lat: 52.51 };
const SQUARE = [[[13.4, 52.5], [13.41, 52.5], [13.41, 52.51], [13.4, 52.5]]];

/** Seven categories, so the bars end with a "more" line. */
const COUNTS = ['restaurant', 'cafe', 'supermarket', 'pharmacy', 'school', 'park', 'bar', 'hospital', 'bank'].map(
  (category, i) => ({ category, count: 20 - i }),
);
const PLACES = [{ id: 1, name: 'Test Café', category: 'cafe', ...A }];

const ISOCHRONE = '/isochrone/v1/mapbox/walking/13.4,52.5';
const IN_ISOCHRONE = '/api/cities/berlin/pois/in-isochrone';
const outline = {
  type: 'FeatureCollection',
  features: [{ type: 'Feature', properties: { contour: 15 }, geometry: { type: 'Polygon', coordinates: SQUARE } }],
};

/** With the app's page styles, which give text its colour unless a component says otherwise. */
function renderPage(ui: ReactElement) {
  return renderWithProviders(
    <>
      <CssBaseline />
      {ui}
    </>,
  ).container;
}

it('all the text in the top bar is readable', () => {
  stubApi({ '/api/cities': () => ({ status: 200, body: [] }) });

  expectReadable(renderPage(<Navbar />), PAGE, ['LAT', 'LON', 'Z', '2D', '3D']);
});

it("all the text in the sidebar is readable, with the heatmap's key open", () => {
  stubApi({ '/api/cities/berlin/pois': () => ({ status: 200, body: [] }) });
  useLayerStore.setState((s) => ({ layers: { ...s.layers, heatmap: true } }));

  expectReadable(renderPage(<Sidebar />), SIDEBAR, ['POI Density', 'Medium', '52.5200°N', 'OSM · MAPBOX']);
});

it('all the text for an isochrone and its places is readable', async () => {
  stubApi({
    [ISOCHRONE]: () => ({ status: 200, body: outline }),
    [IN_ISOCHRONE]: () => ({
      status: 200,
      body: { bands: [{ contour: 15, poiCount: 1, categoryCounts: { cafe: 1 }, pois: PLACES }] },
    }),
  });
  useIsochroneStore.setState({ enabled: true, origin: A });
  const page = renderPage(<Sidebar />);
  await screen.findByText('Test Café');

  expectReadable(page, SIDEBAR, ['Travel mode', 'Max time (minutes)', 'Places', '100%']);
});

it('an isochrone with no places in it says so in readable text', async () => {
  stubApi({
    [ISOCHRONE]: () => ({ status: 200, body: outline }),
    [IN_ISOCHRONE]: () => ({ status: 200, body: { bands: [{ contour: 15, poiCount: 0, categoryCounts: {}, pois: [] }] } }),
  });
  useIsochroneStore.setState({ enabled: true, origin: A });
  const page = renderPage(<Sidebar />);
  await screen.findByText(/^No places within/);

  expectReadable(page, SIDEBAR, ['Travel mode']);
});

it('all the text for a route is readable while its ends are still to be set', () => {
  useRouteStore.setState({ enabled: true });

  expectReadable(renderPage(<Sidebar />), SIDEBAR, ['Travel mode', 'Set A', 'Set B', 'click map…']);
});

it('all the text for a route and its steps is readable', async () => {
  const step = { distance: 250, maneuver: { instruction: 'Walk north', type: 'depart' } };
  stubApi({
    '/directions/v5/mapbox/walking/13.4,52.5;13.41,52.51': () => ({
      status: 200,
      body: {
        routes: [{ distance: 1200, duration: 900, geometry: { type: 'LineString', coordinates: [] }, legs: [{ steps: [step] }] }],
      },
    }),
  });
  useRouteStore.setState({ enabled: true, origin: A, destination: B });
  const page = renderPage(<Sidebar />);
  await screen.findByText('Walk north');

  expectReadable(page, SIDEBAR, ['250 m', 'Distance', 'Duration', 'min']);
});

it('all the text for a drawn area is readable', async () => {
  stubApi({
    '/api/cities/berlin/pois/within': () => ({
      status: 200,
      body: { poiCount: 144, areaKm2: 1.5, densityPerKm2: 96, topCategories: COUNTS },
    }),
  });
  useDrawStore.setState({ enabled: true, polygon: { type: 'Polygon', coordinates: SQUARE } });
  const page = renderPage(<Sidebar />);
  await screen.findByText('144');

  expectReadable(page, SIDEBAR, ['POIs', 'km²', '/km²']);
});

it("all the text in a district's panel is readable", async () => {
  stubApi({
    '/api/cities/berlin/districts/7/stats': () => ({
      status: 200,
      body: {
        districtId: 7,
        name: 'Mitte',
        poiCount: 144,
        areaKm2: 1.5,
        densityPerKm2: 96,
        topCategories: COUNTS,
        cityAvgDensity: 60,
        densityVsCityPct: 60,
      },
    }),
  });
  useFeatureStore.setState({
    selectedFeature: { type: 'districts', sourceLayerId: 'd', featureId: 7, name: 'Mitte', coordinates: A, properties: {} },
  });
  const page = renderPage(<FeaturePanel />);
  await screen.findByText('144');

  expectReadable(page, DRAWER, ['Mitte', '52.50000', 'POIs', 'km²']);
});

it("all the text in a road's panel is readable", () => {
  useFeatureStore.setState({
    selectedFeature: { type: 'roads', sourceLayerId: 'r', name: 'Test Street', coordinates: A, properties: { class: 'primary' } },
  });

  expectReadable(renderPage(<FeaturePanel />), DRAWER, ['Test Street', '52.50000', 'Properties', 'class', 'primary']);
});

it('all the text for places on a map card is readable over the brightest map', async () => {
  const page = renderPage(
    <MapCardSlot visible>
      <CategoryBars counts={COUNTS} total={144} />
      <PlaceList title="Nearest" places={[{ ...PLACES[0], meta: '120 m' }]} />
    </MapCardSlot>,
  );

  expectReadable(page, BRIGHTEST_MAP, ['Nearest', 'Test Café', '120 m']);
});
