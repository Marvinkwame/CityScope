import { expression, featureFilter, latest } from 'mapbox-gl/dist/style-spec/index.es.js';

/**
 * Mapbox's own filter and expression engine, so a test checks what the map will
 * do with a value rather than how the value is written.
 */

/** The engine's number for a polygon. */
const POLYGON = 3;

/** Whether a polygon feature with these properties passes the filter. */
export function matches(filter: unknown, properties: Record<string, unknown>): boolean {
  return featureFilter(filter).filter({ zoom: 15 }, { type: POLYGON, properties });
}

/** A paint property's value at a zoom, for a feature in this state. A colour comes back as its text. */
export function paintAt(
  layer: 'fill' | 'fill-extrusion',
  property: string,
  value: unknown,
  { zoom, state = {} }: { zoom: number; state?: Record<string, unknown> },
): unknown {
  if (typeof value === 'number') return value;
  const parsed = expression.createPropertyExpression(value, latest[`paint_${layer}`][property]);
  if (parsed.result === 'error') throw new Error(parsed.value.map((e) => e.message).join('; '));
  const result = parsed.value.evaluate({ zoom }, { type: POLYGON, properties: {} }, state);
  return typeof result === 'object' ? String(result) : result;
}
