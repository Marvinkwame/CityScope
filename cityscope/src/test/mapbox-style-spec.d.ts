/** Mapbox GL JS's own expression engine: just the parts the tests use. The package ships it without matching types. */
declare module 'mapbox-gl/dist/style-spec/index.es.js' {
  interface Zoomed {
    zoom: number;
  }
  interface EvaluatedFeature {
    type: number;
    properties: Record<string, unknown>;
  }
  type Parsed =
    | {
        result: 'success';
        value: { evaluate(globals: Zoomed, feature: EvaluatedFeature, state: Record<string, unknown>): unknown };
      }
    | { result: 'error'; value: Array<{ message: string }> };

  export const latest: Record<string, Record<string, unknown>>;
  export function featureFilter(filter: unknown): { filter(globals: Zoomed, feature: EvaluatedFeature): boolean };
  export const expression: { createPropertyExpression(value: unknown, property: unknown): Parsed };
}
