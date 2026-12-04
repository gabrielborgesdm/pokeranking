import { useState, useEffect, useRef } from "react";

/**
 * Throttles a boolean value to prevent rapid flickering.
 * When the value becomes true, it immediately returns true.
 * When the value becomes false, it waits for the minimum delay before returning false.
 *
 * @param value - The boolean value to throttle
 * @param delay - Minimum time (in ms) to keep the value true
 * @returns The throttled boolean value
 */
export function useThrottle(value: boolean, delay: number): boolean {
  // True once the hold after the last `true` is over. Only the timer sets it
  // to true; it is reset below, while rendering, when the value turns true again.
  const [released, setReleased] = useState(!value);
  const lastTrueTime = useRef<number | null>(null);

  if (value && released) {
    setReleased(false);
  }

  useEffect(() => {
    if (value) {
      lastTrueTime.current = Date.now();
      return;
    }

    const elapsed = lastTrueTime.current
      ? Date.now() - lastTrueTime.current
      : delay;
    const remaining = Math.max(0, delay - elapsed);

    const timer = setTimeout(() => {
      setReleased(true);
    }, remaining);

    return () => clearTimeout(timer);
  }, [value, delay]);

  return value || !released;
}
