import { REACH_BUILDINGS_LAYER_ID, REACH_EXTRUSION_LAYER_ID, REACH_FILL_LAYER_ID } from '../../constants/layerConfig';
import { BUILDINGS_FROM_ZOOM, buildingRise } from '../buildings3d';
import { columnsLeft } from './expressions';

export interface ReachLayerVisibility {
  /** The flat blocks: the answer itself in 2D, a faint tint among the painted buildings in 3D. */
  fill: boolean;
  extrusion: boolean;
  /** The real buildings in their block's colour. */
  painted: boolean;
  selection: boolean;
  hideBuildingExtrusion: boolean;
}

/**
 * Which reach layers show once the switch is on and the payload has arrived:
 * the flat fill in 2D; the columns in 3D, giving way to the painted buildings
 * as you zoom in unless Buildings is off (see `reachPaint`); and the selected
 * block's outline in either. The plain 3D buildings hide as soon as the switch
 * is on, payload or not, because `applyLayerVisibility` reads the store and
 * cannot see the query.
 */
export function reachLayerVisibility(s: {
  enabled: boolean;
  ready: boolean;
  is3D: boolean;
  buildingsOn: boolean;
}): ReachLayerVisibility {
  const shown = s.enabled && s.ready;
  const painted = shown && s.is3D && s.buildingsOn;
  return {
    fill: (shown && !s.is3D) || painted,
    extrusion: shown && s.is3D,
    painted,
    selection: shown,
    hideBuildingExtrusion: s.enabled,
  };
}

export interface ReachPick {
  layer: string;
  /** How much of its height the layer is drawn at, from 0 to 1. Mapbox's own hit test ignores it. */
  scale: number;
}

/**
 * The layers a click or hover on the blocks tries, in order; the first one hit
 * decides. A building comes before the ground, which at a tilt is the ground
 * behind it and often another block's.
 */
export function reachPickLayers(s: { is3D: boolean; buildingsOn: boolean; zoom: number }): ReachPick[] {
  const ground = { layer: REACH_FILL_LAYER_ID, scale: 1 };
  if (!s.is3D) return [ground];
  if (!s.buildingsOn) return [{ layer: REACH_EXTRUSION_LAYER_ID, scale: 1 }];
  if (s.zoom < BUILDINGS_FROM_ZOOM) return [{ layer: REACH_EXTRUSION_LAYER_ID, scale: columnsLeft(s.zoom) }];
  return [{ layer: REACH_BUILDINGS_LAYER_ID, scale: buildingRise(s.zoom) }, ground];
}
