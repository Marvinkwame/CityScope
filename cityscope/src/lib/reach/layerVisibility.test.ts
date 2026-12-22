import { describe, expect, it } from 'vitest';
import { paintAt } from '../../test/mapboxEngine';
import { buildingRise } from '../buildings3d';
import { reachPaint } from './expressions';
import { reachLayerVisibility, reachPickLayers } from './layerVisibility';

const ON = { enabled: true, ready: true, is3D: true, buildingsOn: true };
const HIDDEN = { fill: false, extrusion: false, painted: false, selection: false };

describe('reachLayerVisibility', () => {
  it('shows the flat fill alone in 2D', () => {
    for (const buildingsOn of [true, false]) {
      expect(reachLayerVisibility({ ...ON, is3D: false, buildingsOn })).toEqual({
        fill: true,
        extrusion: false,
        painted: false,
        selection: true,
        hideBuildingExtrusion: true,
      });
    }
  });

  it('shows the columns, the painted buildings and the ground tint in 3D', () => {
    expect(reachLayerVisibility(ON)).toEqual({
      fill: true,
      extrusion: true,
      painted: true,
      selection: true,
      hideBuildingExtrusion: true,
    });
  });

  it('shows the columns alone in 3D with Buildings off', () => {
    expect(reachLayerVisibility({ ...ON, buildingsOn: false })).toEqual({
      fill: false,
      extrusion: true,
      painted: false,
      selection: true,
      hideBuildingExtrusion: true,
    });
  });

  it('shows nothing and hides no buildings when off', () => {
    expect(reachLayerVisibility({ ...ON, enabled: false })).toEqual({ ...HIDDEN, hideBuildingExtrusion: false });
  });

  it('hides the plain 3D buildings as soon as it is on, before its own layers are ready', () => {
    expect(reachLayerVisibility({ ...ON, ready: false })).toEqual({ ...HIDDEN, hideBuildingExtrusion: true });
  });
});

describe('reachPickLayers', () => {
  it('picks the flat blocks in 2D', () => {
    expect(reachPickLayers({ is3D: false, buildingsOn: true, zoom: 16 })).toEqual([{ layer: 'reach-fill', scale: 1 }]);
  });

  it('picks columns until the buildings rise, then a building before the ground behind it', () => {
    const layersAt = (zoom: number) => reachPickLayers({ is3D: true, buildingsOn: true, zoom }).map((p) => p.layer);
    expect(layersAt(14.9)).toEqual(['reach-extrusion']);
    expect(layersAt(15)).toEqual(['reach-buildings', 'reach-fill']);
  });

  it('says how tall the map draws what it picks, on the way from columns to buildings', () => {
    const { columnScale } = reachPaint({ is3D: true, buildingsOn: true });
    for (const zoom of [13, 14.4, 14.7, 14.9]) {
      const [columns] = reachPickLayers({ is3D: true, buildingsOn: true, zoom });
      const drawn = paintAt('fill-extrusion', 'fill-extrusion-vertical-scale', columnScale, { zoom });
      expect(columns.scale).toBeCloseTo(drawn as number, 10);
    }
    for (const zoom of [15, 15.2, 16]) {
      const [buildings, ground] = reachPickLayers({ is3D: true, buildingsOn: true, zoom });
      expect(buildings.scale).toBe(buildingRise(zoom));
      expect(ground.scale).toBe(1);
    }
  });

  it('picks columns at every zoom with Buildings off', () => {
    expect(reachPickLayers({ is3D: true, buildingsOn: false, zoom: 16 })).toEqual([
      { layer: 'reach-extrusion', scale: 1 },
    ]);
  });
});
