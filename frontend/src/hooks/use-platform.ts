"use client";

import { useSyncExternalStore } from "react";

const subscribe = () => () => {};
const getSnapshot = () => navigator.userAgent;
const getServerSnapshot = () => "";

export function usePlatform() {
  const ua = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  return {
    isAndroid: /Android/i.test(ua),
    isIOS: /iPad|iPhone|iPod/.test(ua),
  };
}
