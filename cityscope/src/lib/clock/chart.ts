/** The sums behind the week's chart. */

/**
 * The shares from one half hour up to another as a filled area, in a box one
 * unit wide per half hour and 100 high. Each half hour is level, because a shop
 * opens at a time rather than gradually.
 */
export function stepArea(shares: Float64Array, from: number, to: number): string {
  let path = 'M0 100';
  let level = 100;
  for (let slot = from; slot < to; slot++) {
    // A hundredth of a per cent is far finer than the chart is drawn.
    const next = Math.round((1 - shares[slot]) * 10000) / 100;
    if (next === level) continue;
    path += `H${slot - from}V${next}`;
    level = next;
  }
  return `${path}H${to - from}V100Z`;
}

/** The half hour under a pointer `x` from the chart's left edge, kept in the range shown. */
export function slotAt(x: number, width: number, from: number, to: number): number {
  if (width <= 0) return from;
  const slot = from + Math.floor((x / width) * (to - from));
  return Math.min(Math.max(slot, from), to - 1);
}

/** The runs of open half hours in a range, as [first, how many], counted from the range's start. */
export function openRuns(open: Uint8Array, from: number, to: number): [first: number, length: number][] {
  const runs: [number, number][] = [];
  for (let slot = from; slot < to; slot++) {
    if (open[slot] !== 1) continue;
    const last = runs.at(-1);
    if (last && last[0] + last[1] === slot - from) last[1] += 1;
    else runs.push([slot - from, 1]);
  }
  return runs;
}
