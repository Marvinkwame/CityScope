import { describe, expect, it } from 'vitest';
import { joinBlocks, nearestByStreet } from './networkNearest';
import { NodeIndex } from './nodeIndex';
import { shopsNearBlocks } from './shopsNearBlocks';
import { buildStreetGraph } from './streetGraph';

// About 1 m of longitude at latitude 0.
const M = 1 / 111_195;

/** One straight street along the equator with a node every 100 m, from 0 to 2,000 m. */
function street() {
  const coords: number[] = [];
  for (let i = 0; i <= 20; i += 1) coords.push(i * 100 * M, 0);
  const ways = [Array.from({ length: 21 }, (_, i) => i)];
  const graph = buildStreetGraph({ version: 2, areas: [], nodeCount: 21, coords, ways });
  return { graph, index: new NodeIndex(graph) };
}

const at = (metres: number) => ({ lng: metres * M, lat: 0 });

describe('shopsNearBlocks', () => {
  const network = street();
  const { joins } = joinBlocks(network.index, [
    { h3: 'a', ...at(0) },
    { h3: 'b', ...at(1000) },
  ]);

  it('lists the shops within the limit of each block, nearest first', () => {
    const near = shopsNearBlocks(network, joins, [at(700), at(300), at(1900)], 750);
    expect(near).toEqual([
      [
        { shop: 1, metres: 300 },
        { shop: 0, metres: 700 },
      ],
      [
        { shop: 0, metres: 300 },
        { shop: 1, metres: 700 },
      ],
    ]);
  });

  it('keeps a shop exactly at the limit and leaves out one a metre past it', () => {
    expect(shopsNearBlocks(network, joins, [at(600)], 600)[0]).toHaveLength(1);
    expect(shopsNearBlocks(network, joins, [at(600)], 599)[0]).toHaveLength(0);
  });

  it('lists two shops at the same distance in the order given', () => {
    const near = shopsNearBlocks(network, joins, [at(1200), at(800)], 400);
    expect(near[1].map((n) => n.shop)).toEqual([0, 1]);
  });

  it("measures the nearest shop as Everyday reach does, joins off the street included", () => {
    const shops = [
      { lng: 730 * M, lat: 25 * M },
      { lng: 310 * M, lat: -40 * M },
      { lng: 1840 * M, lat: 12 * M },
    ];
    const blocks = Array.from({ length: 40 }, (_, i) => ({ h3: `b${i}`, lng: (i * 50 + 7) * M, lat: 33 * M }));
    const joined = joinBlocks(network.index, blocks).joins;
    const { rows } = nearestByStreet(
      network.graph,
      network.index,
      joined,
      shops.map((s, i) => ({ placeId: i + 1, ...s })),
      'poi',
    );
    const near = shopsNearBlocks(network, joined, shops, 5000);
    expect(near.map((list) => list[0].metres)).toEqual(rows.map((r) => r.metres));
  });
});
