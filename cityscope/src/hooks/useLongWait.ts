import { useEffect, useState } from 'react';

/** Longer than a city takes to arrive from a server that is awake. */
const ASLEEP_AFTER_MS = 4000;

/** True once the component has been on screen long enough that the server must have been asleep. */
export function useLongWait(): boolean {
  const [long, setLong] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setLong(true), ASLEEP_AFTER_MS);
    return () => clearTimeout(timer);
  }, []);
  return long;
}
