"use client";

import { useEffect, useMemo } from "react";

// One URL per File, so a repeated render (or StrictMode's double render)
// never leaks a second blob URL.
const urlsByFile = new WeakMap<File, string>();
// Revocation is deferred one tick so a StrictMode unmount/remount of the same
// effect can cancel it instead of leaving the <img> pointing at a dead URL.
const pendingRevokes = new Map<string, ReturnType<typeof setTimeout>>();

function getObjectUrl(file: File): string {
  let url = urlsByFile.get(file);
  if (!url) {
    url = URL.createObjectURL(file);
    urlsByFile.set(file, url);
  }
  return url;
}

/**
 * Returns a blob URL for previewing `file` (or null when there is none) and
 * revokes it when the file changes or the component unmounts.
 */
export function useObjectUrl(file: File | null): string | null {
  const url = useMemo(() => (file ? getObjectUrl(file) : null), [file]);

  useEffect(() => {
    if (!file || !url) return;

    const pending = pendingRevokes.get(url);
    if (pending) {
      clearTimeout(pending);
      pendingRevokes.delete(url);
    }

    return () => {
      pendingRevokes.set(
        url,
        setTimeout(() => {
          URL.revokeObjectURL(url);
          urlsByFile.delete(file);
          pendingRevokes.delete(url);
        }, 0)
      );
    };
  }, [file, url]);

  return url;
}
