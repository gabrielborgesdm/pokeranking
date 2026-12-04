"use client";

import { useState } from "react";

/**
 * Open/closed state (menus, drawers) that resets to closed whenever the
 * pathname changes. The reset happens while rendering, so there is no frame
 * with the old menu open on the new page.
 */
export function useCloseOnRouteChange(pathname: string | null) {
  const [open, setOpen] = useState(false);
  const [lastPathname, setLastPathname] = useState(pathname);

  if (lastPathname !== pathname) {
    setLastPathname(pathname);
    setOpen(false);
  }

  return [open, setOpen] as const;
}
