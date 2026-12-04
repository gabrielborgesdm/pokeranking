"use client";

import { useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";

const STANDALONE_QUERY = "(display-mode: standalone)";

function subscribe(onChange: () => void) {
  const mql = window.matchMedia(STANDALONE_QUERY);
  mql.addEventListener("change", onChange);
  return () => mql.removeEventListener("change", onChange);
}

const getSnapshot = () => window.matchMedia(STANDALONE_QUERY).matches;
const getServerSnapshot = () => false;

export function useIsPwa() {
  const pathname = usePathname();
  const isPwa = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  return {
    isPwa,
    isPokedexPwa: isPwa && (pathname?.startsWith("/pokedex") ?? false),
  };
}
