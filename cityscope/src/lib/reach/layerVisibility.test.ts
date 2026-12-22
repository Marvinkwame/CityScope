import { describe, expect, it } from 'vitest';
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
    expect(reachPickLayers({ is3D: false, buildingsOn: true, zoom: 16 })).toEqual(['reach-fill']);
  });

  it('picks columns until the buildings rise, then a building before the ground behind it', () => {
    expect(reachPickLayers({ is3D: true, buildingsOn: true, zoom: 14.9 })).toEqual(['reach-extrusion']);
    expect(reachPickLayers({ is3D: true, buildingsOn: true, zoom: 15 })).toEqual(['reach-buildings', 'reach-fill']);
  });

  it('picks columns at every zoom with Buildings off', () => {
    expect(reachPickLayers({ is3D: true, buildingsOn: false, zoom: 16 })).toEqual(['reach-extrusion']);
  });
});
