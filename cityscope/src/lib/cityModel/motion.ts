/** The model's two movements: columns rising as a city appears, and colours fading as the answer changes. */

export const RISE_MS = 1000;
export const FADE_MS = 500;

/** The edge starts this much of the way through, so the city grows from its middle. */
const EDGE_STARTS_AT = 0.5;

const clamp = (share: number) => Math.min(1, Math.max(0, share));

/** How much of its height a column has. `distanceShare` is 0 in the city's middle and 1 at its edge. */
export function riseShare(elapsedMs: number, distanceShare: number): number {
  const start = distanceShare * EDGE_STARTS_AT * RISE_MS;
  const share = clamp((elapsedMs - start) / (RISE_MS * (1 - EDGE_STARTS_AT)));
  return 1 - (1 - share) ** 3;
}

/** How much of the new colour shows, easing in and out. */
export function fadeShare(elapsedMs: number): number {
  const share = clamp(elapsedMs / FADE_MS);
  return share * share * (3 - 2 * share);
}
