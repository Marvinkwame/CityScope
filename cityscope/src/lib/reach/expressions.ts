import type { ExpressionSpecification } from 'mapbox-gl';
import { REACH_CLASS, REACH_FILL_OPACITY, REACH_GROUND_TINT, REACH_SELECTION, SURFACE } from '../../theme';
import { BUILDINGS_FROM_ZOOM, betweenZooms } from '../buildings3d';
import { REACH_EXTRUSION_M_PER_RESIDENT } from './config';
import type { NeedId, ReachProperties } from './model';
import { isWithin } from './summary';

export type ReachClass = 'allMet' | 'oneMissing' | 'twoPlusMissing';

/** How many of the chosen needs are out of reach within the time limit. */
export function missingCount(props: ReachProperties, needs: readonly NeedId[], minutes: number, k: number): number {
  return needs.filter((id) => !isWithin(props[id], minutes, k)).length;
}

export function classOf(missing: number): ReachClass {
  if (missing <= 0) return 'allMet';
  return missing === 1 ? 'oneMissing' : 'twoPlusMissing';
}

/** The same count as `missingCount`, evaluated by Mapbox from each feature's properties. */
export function missingCountExpression(needs: readonly NeedId[], minutes: number, k: number): ExpressionSpecification {
  const terms = needs.map((id) => ['case', ['<=', ['get', id], minutes * k], 0, 1] as ExpressionSpecification);
  return terms.length === 1 ? terms[0] : (['+', ...terms] as ExpressionSpecification);
}

/**
 * The class read from feature state (the missing count capped at two, see
 * `missingClasses`), so a recolour never touches the paint property.
 */
export const MISSING_FROM_STATE: ExpressionSpecification = ['coalesce', ['feature-state', 'missing'], 0];

export function reachColourExpression(missing: ExpressionSpecification): ExpressionSpecification {
  return ['step', missing, REACH_CLASS.allMet, 1, REACH_CLASS.oneMissing, 2, REACH_CLASS.twoPlusMissing];
}

/** Like the flat colour, but a selected column is drawn in the you colour. */
export function reachExtrusionColourExpression(missing: ExpressionSpecification): ExpressionSpecification {
  return [
    'case',
    ['boolean', ['feature-state', 'selected'], false],
    REACH_SELECTION.line,
    reachColourExpression(missing),
  ];
}

/**
 * A real building in its block's class colour, gold while the block is
 * selected, and grey when its state holds no class: nobody is counted as living
 * where it stands, or it hasn't been coloured yet.
 */
export function paintedBuildingColourExpression(): ExpressionSpecification {
  return [
    'case',
    ['boolean', ['feature-state', 'selected'], false],
    REACH_SELECTION.line,
    [
      'step',
      ['coalesce', ['feature-state', 'missing'], -1],
      SURFACE.uncounted,
      0,
      REACH_CLASS.allMet,
      1,
      REACH_CLASS.oneMissing,
      2,
      REACH_CLASS.twoPlusMissing,
    ],
  ];
}

/** The columns' opacity while they stand. */
const COLUMN_OPACITY = 0.9;

/** The zoom at which the columns start to sink, on the way to the buildings. */
const COLUMNS_SINK_FROM_ZOOM = 14.4;

/** Mapbox's highest layer zoom, for columns that never give way. */
const NO_MAX_ZOOM = 24;

export interface ReachPaint {
  fillOpacity: number | ExpressionSpecification;
  columnScale: number | ExpressionSpecification;
  columnOpacity: number | ExpressionSpecification;
  columnMaxZoom: number;
}

/**
 * The paint that depends on the view. In 3D with Buildings on, the columns sink
 * and fade until, at the zoom where the real buildings start to rise, they are
 * the ground tint, which the flat fill then takes over. None of the paint is
 * data-driven, so changing it reworks no block; the zoom limit does reload the
 * blocks' tiles, but only when 3D or Buildings is switched.
 */
export function reachPaint({ is3D, buildingsOn }: { is3D: boolean; buildingsOn: boolean }): ReachPaint {
  if (!is3D || !buildingsOn) {
    return {
      fillOpacity: REACH_FILL_OPACITY,
      columnScale: 1,
      columnOpacity: COLUMN_OPACITY,
      columnMaxZoom: NO_MAX_ZOOM,
    };
  }
  const sinking = (from: number, to: number): ExpressionSpecification => [
    'interpolate',
    ['linear'],
    ['zoom'],
    COLUMNS_SINK_FROM_ZOOM,
    from,
    BUILDINGS_FROM_ZOOM,
    to,
  ];
  return {
    fillOpacity: ['step', ['zoom'], 0, BUILDINGS_FROM_ZOOM, REACH_GROUND_TINT],
    columnScale: sinking(1, 0),
    columnOpacity: sinking(COLUMN_OPACITY, REACH_GROUND_TINT),
    columnMaxZoom: BUILDINGS_FROM_ZOOM,
  };
}

/** How much of their height the columns still have at a zoom, with Buildings on: the value of `columnScale`. */
export function columnsLeft(zoom: number): number {
  return betweenZooms(zoom, [COLUMNS_SINK_FROM_ZOOM, 1], [BUILDINGS_FROM_ZOOM, 0]);
}

/** A column's full height in metres, as `reachHeightExpression` draws it. */
export function columnHeight(residents: number): number {
  return residents * REACH_EXTRUSION_M_PER_RESIDENT;
}

export function reachHeightExpression(): ExpressionSpecification {
  return ['*', ['get', 'r'], REACH_EXTRUSION_M_PER_RESIDENT];
}

/** With one need at most one can be missing, so only two classes can appear. */
export function reachLegend(needCount: number): ReadonlyArray<{ cls: ReachClass; label: string; colour: string }> {
  if (needCount <= 1) {
    return [
      { cls: 'allMet', label: 'Met', colour: REACH_CLASS.allMet },
      { cls: 'oneMissing', label: 'Not met', colour: REACH_CLASS.oneMissing },
    ];
  }
  return [
    { cls: 'allMet', label: 'All met', colour: REACH_CLASS.allMet },
    { cls: 'oneMissing', label: 'One missing', colour: REACH_CLASS.oneMissing },
    { cls: 'twoPlusMissing', label: 'Two or more missing', colour: REACH_CLASS.twoPlusMissing },
  ];
}
