import { useCallback, useSyncExternalStore } from 'react';
import { useMapStore } from '../store/mapStore';

/**
 * Whether the map is at this zoom or closer. True until there is a map, so
 * nothing asks for a closer look at a map that isn't there yet. The component
 * renders again only when the zoom crosses `from`, not on every zoom step.
 */
export function useZoomedIn(from: number): boolean {
  const map = useMapStore((s) => s.map);
  const subscribe = useCallback(
    (onChange: () => void) => {
      map?.on('zoom', onChange);
      return () => {
        map?.off('zoom', onChange);
      };
    },
    [map],
  );
  return useSyncExternalStore(subscribe, () => map === null || map.getZoom() >= from);
}
