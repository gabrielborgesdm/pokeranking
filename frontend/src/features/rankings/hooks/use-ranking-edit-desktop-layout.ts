"use client";

import { useMemo } from "react";
import { useScreenSize } from "@/providers/screen-size-provider";
import {
  DESKTOP_RESPONSIVE_BREAKPOINTS,
  DEFAULT_DESKTOP_SIZING,
  DESKTOP_MODE_MIN_WIDTH,
  type DesktopSizingConfig,
  type BreakpointConfig,
} from "../config/ranking-edit-desktop-layout-config";

interface UseRankingEditDesktopLayoutOptions {
  /** Custom breakpoints (optional - uses default if not provided) */
  breakpoints?: BreakpointConfig[];
}

interface UseRankingEditDesktopLayoutReturn {
  /** Current sizing configuration based on viewport */
  sizing: DesktopSizingConfig;
  /** Current breakpoint name (for debugging) */
  breakpointName: string;
  /** Current viewport width */
  viewportWidth: number;
  /** Whether the window is currently being resized */
  isResizing: boolean;
  /** Whether to use mobile layout (viewport < DESKTOP_MODE_MIN_WIDTH) */
  useMobileLayout: boolean;
}

/**
 * Finds the sizing for a viewport width. Breakpoints must be sorted from
 * largest to smallest minWidth; the first one where width >= minWidth wins.
 */
export function findBreakpoint(
  width: number,
  breakpoints: BreakpointConfig[]
): { name: string; sizing: DesktopSizingConfig } {
  for (const bp of breakpoints) {
    if (width >= bp.minWidth) {
      return { name: bp.name, sizing: bp.sizing };
    }
  }
  // Below all breakpoints
  return { name: "default", sizing: DEFAULT_DESKTOP_SIZING };
}

/**
 * Hook that returns responsive sizing values based on current viewport width.
 *
 * Width and the debounced `isResizing` flag come from the ScreenSizeProvider,
 * which owns the single window `resize` listener.
 *
 * This is a SEPARATE hook from use-responsive-grid.ts - it handles the
 * desktop-ranking-editing component's layout/styling configuration,
 * not the grid calculation logic.
 */
export function useRankingEditDesktopLayout(
  options: UseRankingEditDesktopLayoutOptions = {}
): UseRankingEditDesktopLayoutReturn {
  const { breakpoints = DESKTOP_RESPONSIVE_BREAKPOINTS } = options;
  const { width, isResizing } = useScreenSize();

  const { name, sizing } = useMemo(
    () => findBreakpoint(width, breakpoints),
    [width, breakpoints]
  );

  return {
    sizing,
    breakpointName: name,
    viewportWidth: width,
    isResizing,
    useMobileLayout: width < DESKTOP_MODE_MIN_WIDTH,
  };
}
