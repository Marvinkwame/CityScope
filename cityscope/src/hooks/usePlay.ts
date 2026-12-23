import { useEffect, useRef, useState } from 'react';
import type { ReachMinutes } from '../lib/reach/model';

const STEP_MS = 1000;

/** Steps through the times once, a second each, from the first to the last. */
export function usePlay(
  stops: readonly ReachMinutes[],
  setMinutes: (minutes: ReachMinutes) => void,
): { playing: boolean; toggle: () => void; stop: () => void } {
  const [playing, setPlaying] = useState(false);
  const timer = useRef<ReturnType<typeof setInterval>>(undefined);

  useEffect(() => () => clearInterval(timer.current), []);

  const stop = () => {
    clearInterval(timer.current);
    setPlaying(false);
  };

  const toggle = () => {
    if (playing) {
      stop();
      return;
    }
    const [first, ...rest] = stops;
    setMinutes(first);
    setPlaying(true);
    timer.current = setInterval(() => {
      const next = rest.shift();
      if (next !== undefined) setMinutes(next);
      if (rest.length === 0) stop();
    }, STEP_MS);
  };

  return { playing, toggle, stop };
}
