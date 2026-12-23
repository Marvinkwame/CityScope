/**
 * Every shop within walking distance of each block, along the streets.
 *
 * Everyday reach needs only the nearest place, so it searches from all of them
 * at once. Which shop is nearest changes with the hour, so here each shop gets
 * a search of its own, stopped at the limit.
 */

import { Heap } from './multiSourceSearch.js';
import type { BlockJoin } from './networkNearest.js';
import type { StreetNetwork } from './streetNetwork.js';

export interface NearShop {
  /** Its index in the list of shops given. */
  shop: number;
  metres: number;
}

/**
 * For each block, the shops at most `limitMetres` away, nearest first and then
 * in the order given. A walk is the block's join, the way along the streets and
 * the shop's join, rounded once, exactly as `nearestByStreet` adds it up.
 */
export function shopsNearBlocks(
  { graph, index }: StreetNetwork,
  joins: readonly BlockJoin[],
  shops: readonly { lng: number; lat: number }[],
  limitMetres: number,
): NearShop[][] {
  const { nodeCount, offsets, neighbours, lengths } = graph;
  const near: NearShop[][] = joins.map(() => []);

  const blocksAt = new Map<number, number[]>();
  joins.forEach((join, block) => {
    const there = blocksAt.get(join.node);
    if (there) there.push(block);
    else blocksAt.set(join.node, [block]);
  });

  // One distance array for every search; each clears only the nodes it touched.
  const dist = new Float64Array(nodeCount).fill(Infinity);
  const heap = new Heap(1024);
  // Half a metre more still rounds down to the limit.
  const furthest = limitMetres + 0.5;

  shops.forEach((place, shop) => {
    const start = index.nearest(place.lng, place.lat);
    const touched = [start.node];
    dist[start.node] = start.metres;
    heap.push(start.metres, 0, start.node);

    while (heap.size > 0) {
      const d = heap.topDist;
      const node = heap.topNode;
      heap.pop();
      // A stale entry: a shorter way to the node was found since.
      if (d !== dist[node]) continue;

      for (const block of blocksAt.get(node) ?? []) {
        const metres = Math.round(joins[block].metres + d);
        if (metres <= limitMetres) near[block].push({ shop, metres });
      }

      for (let j = offsets[node]; j < offsets[node + 1]; j += 1) {
        const next = neighbours[j];
        const nd = d + lengths[j];
        if (nd > furthest || nd >= dist[next]) continue;
        if (dist[next] === Infinity) touched.push(next);
        dist[next] = nd;
        heap.push(nd, 0, next);
      }
    }
    for (const node of touched) dist[node] = Infinity;
  });

  for (const list of near) list.sort((a, b) => a.metres - b.metres || a.shop - b.shop);
  return near;
}
