import type { Map as MapboxMap, MapSourceDataEvent } from 'mapbox-gl';

/** The pause before each piece of work, so tiles arriving together are handled together and the map draws in between. */
const PAUSE_MS = 100;

/**
 * Runs `work` as a source's tiles arrive, but never while the map is being
 * moved. It doesn't wait for Mapbox's `idle`, which comes only when every tile
 * of every source has loaded: many seconds on a slow connection. `work` is told
 * whether tiles arrived since it last ran, and returns whether more is left to
 * do. It runs once at the start, for the tiles already there. Returns a function
 * that stops it.
 */
export function workAsTilesArrive(
  map: Pick<MapboxMap, 'on' | 'off' | 'isMoving'>,
  source: string,
  work: (tilesArrived: boolean) => boolean,
): () => void {
  let tilesArrived = true;
  let timer: ReturnType<typeof setTimeout> | null = null;

  const soon = () => {
    timer ??= setTimeout(run, PAUSE_MS);
  };
  function run() {
    timer = null;
    // `moveend` starts it again.
    if (map.isMoving()) return;
    const arrived = tilesArrived;
    tilesArrived = false;
    if (work(arrived)) soon();
  }
  const noteTile = (event: MapSourceDataEvent) => {
    if (event.sourceId !== source || !event.tile) return;
    tilesArrived = true;
    soon();
  };

  map.on('sourcedata', noteTile);
  map.on('moveend', soon);
  soon();
  return () => {
    map.off('sourcedata', noteTile);
    map.off('moveend', soon);
    if (timer !== null) clearTimeout(timer);
  };
}
