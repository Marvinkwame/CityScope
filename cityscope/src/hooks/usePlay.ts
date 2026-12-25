import { useCallback, useEffect, useRef, useState } from 'react';

/** Steps through the stops once, a second each unless told otherwise, from the first to the last. */
export function usePlay<T>(
  stops: readonly T[],
  show: (stop: T) => void,
  stepMs = 1000,
): { playing: boolean; toggle: () => void; stop: () => void } {
  const [playing, setPlaying] = useState(false);
  const timer = useRef<ReturnType<typeof setInterval>>(undefined);

  useEffect(() => () => clearInterval(timer.current), []);

  const stop = useCallback(() => {
    clearInterval(timer.current);
    setPlaying(false);
  }, []);

  const toggle = () => {
    if (playing) {
      stop();
      return;
    }
    let shown = 0;
    show(stops[shown]);
    setPlaying(true);
    timer.current = setInterval(() => {
      shown += 1;
      if (shown < stops.length) show(stops[shown]);
      if (shown >= stops.length - 1) stop();
    }, stepMs);
  };

  return { playing, toggle, stop };
}
