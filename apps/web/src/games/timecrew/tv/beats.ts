import { useReducedMotion } from 'motion/react';
import { useEffect, useState } from 'react';

/**
 * A reveal's beats: 0 at first, then 1, 2, ... at each time in `at` (ms from when `key` first
 * appears). Reduced motion skips straight to the last beat, so everything is on screen at once.
 */
export function useBeats(key: string | null, at: readonly number[]): number {
  const reduce = useReducedMotion();
  const [beat, setBeat] = useState(0);
  const times = at.join(',');
  useEffect(() => {
    setBeat(0);
    if (!key) return;
    const timers = times
      .split(',')
      .filter(Boolean)
      .map((t, i) => setTimeout(() => setBeat(i + 1), Number(t)));
    return () => timers.forEach(clearTimeout);
  }, [key, times]);
  return reduce ? at.length : beat;
}
