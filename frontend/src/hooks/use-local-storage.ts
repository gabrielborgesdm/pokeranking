"use client";

import {
  useCallback,
  useMemo,
  useState,
  useSyncExternalStore,
} from "react";
import { useMounted } from "./use-mounted";

interface UseLocalStorageOptions<T> {
  key: string;
  initialValue: T;
}

interface UseLocalStorageReturn<T> {
  value: T;
  setValue: (value: T | ((prev: T) => T)) => void;
  removeValue: () => void;
  isLoaded: boolean;
}

/** `storage` only fires in other tabs, so same-tab writes notify through this. */
const LOCAL_CHANGE_EVENT = "pokeranking:local-storage";

function subscribe(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(LOCAL_CHANGE_EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(LOCAL_CHANGE_EVENT, onChange);
  };
}

function readRaw(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch (error) {
    console.warn(`Failed to load localStorage key "${key}":`, error);
    return null;
  }
}

function parse<T>(key: string, raw: string | null, fallback: T): T {
  if (raw === null) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch (error) {
    console.warn(`Failed to load localStorage key "${key}":`, error);
    return fallback;
  }
}

export function useLocalStorage<T>({
  key,
  initialValue,
}: UseLocalStorageOptions<T>): UseLocalStorageReturn<T> {
  // Keep the fallback stable even if the caller passes a fresh object each render
  const [fallback] = useState(initialValue);
  const isLoaded = useMounted();

  // The snapshot is the raw string, so it is stable until the stored value
  // actually changes. The server (and hydration) render the fallback.
  const raw = useSyncExternalStore(
    subscribe,
    () => readRaw(key),
    () => null
  );
  const value = useMemo(() => parse(key, raw, fallback), [key, raw, fallback]);

  const setValue = useCallback(
    (newValue: T | ((prev: T) => T)) => {
      // Resolve against what is stored right now, so consecutive updates compose
      const prev = parse(key, readRaw(key), fallback);
      const resolvedValue =
        typeof newValue === "function"
          ? (newValue as (prev: T) => T)(prev)
          : newValue;

      try {
        localStorage.setItem(key, JSON.stringify(resolvedValue));
      } catch (error) {
        console.warn(`Failed to save localStorage key "${key}":`, error);
      }
      window.dispatchEvent(new Event(LOCAL_CHANGE_EVENT));
    },
    [key, fallback]
  );

  const removeValue = useCallback(() => {
    try {
      localStorage.removeItem(key);
    } catch (error) {
      console.warn(`Failed to remove localStorage key "${key}":`, error);
    }
    window.dispatchEvent(new Event(LOCAL_CHANGE_EVENT));
  }, [key]);

  return { value, setValue, removeValue, isLoaded };
}
