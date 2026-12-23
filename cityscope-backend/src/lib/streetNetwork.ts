/**
 * One city's street network, ready to measure walks on: the street file with
 * its crossings over walkable areas, as a graph, and the index that joins a
 * point to it. reach:build and hours:build both load it here, so the two
 * measure on the same streets.
 */

import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { NodeIndex } from './nodeIndex.js';
import { buildStreetGraph } from './streetGraph.js';
import type { StreetGraph } from './streetGraph.js';
import { parseStreetsFile } from './streets.js';
import { MAX_AREA_OUTLINE_NODES, areaCrossings, withCrossings } from './walkableAreas.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export interface StreetNetwork {
  graph: StreetGraph;
  index: NodeIndex;
}

const count = (n: number): string => n.toLocaleString('en-GB');

function seconds(since: number): string {
  return `${((performance.now() - since) / 1000).toFixed(1)} s`;
}

/** Reads data/streets-<city>.json and builds the graph and index, printing what they hold. */
export async function loadStreetNetwork(cityId: string): Promise<StreetNetwork> {
  const startedAt = performance.now();
  const file = path.resolve(__dirname, `../../data/streets-${cityId}.json`);
  let text: string;
  try {
    text = await readFile(file, 'utf8');
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === 'ENOENT') {
      throw new Error(`No street network for ${cityId}. Run npm run fetch:streets -- ${cityId} first`);
    }
    throw err;
  }
  const streets = parseStreetsFile(text);
  const crossingsStartedAt = performance.now();
  const { pairs, areas, skipped } = areaCrossings(streets);
  console.log(
    `Walkable areas: ${count(areas)} (${count(pairs.length)} crossings added, ` +
      `${count(skipped)} skipped as over ${count(MAX_AREA_OUTLINE_NODES)} outline nodes) (${seconds(crossingsStartedAt)})`,
  );
  const graph = buildStreetGraph(withCrossings(streets, pairs));
  const index = new NodeIndex(graph);
  const share = ((graph.nodeCount / graph.fileNodeCount) * 100).toFixed(1);
  console.log(
    `Street graph: ${count(graph.nodeCount)} of ${count(graph.fileNodeCount)} nodes kept ` +
      `(${share}%, largest connected part) (${seconds(startedAt)})`,
  );
  return { graph, index };
}
