"use client";

import { useSyncExternalStore } from "react";

const subscribe = () => () => {};

/**
 * Returns true only after the component has hydrated on the client.
 * Use this to prevent hydration mismatches when accessing browser-only APIs.
 *
 * Built on useSyncExternalStore: the server (and the hydration pass) render
 * `false`, then React re-renders with `true` on the client, without a
 * setState-in-effect.
 *
 * @example
 * ```tsx
 * const mounted = useMounted();
 * const isPwa = mounted ? window.matchMedia("(display-mode: standalone)").matches : false;
 * ```
 */
export function useMounted() {
  return useSyncExternalStore(
    subscribe,
    () => true,
    () => false
  );
}
