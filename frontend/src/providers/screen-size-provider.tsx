"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";

/** Breakpoint for small screen detection */
const SMALL_SCREEN_BREAKPOINT = 872;

/** Breakpoint for mobile detection (matches Tailwind md: 768px) */
const MOBILE_BREAKPOINT = 768;

const MEDIUM_SCREEN_BREAKPOINT = 1536;

/** Debounce delay for resize detection (ms) */
const RESIZE_DEBOUNCE_DELAY = 100;

interface ScreenSizeContextValue {
  /** Current viewport width in px */
  width: number;
  /** True when viewport width < 872px */
  isSmall: boolean;

  isMedium: boolean;
  /** True when viewport width < 768px */
  isMobile: boolean;
  /** True when the window is being resized (debounced) */
  isResizing: boolean;
}

const ScreenSizeContext = createContext<ScreenSizeContextValue | undefined>(
  undefined
);

const getWidth = (): number | undefined => window.innerWidth;
const getServerWidth = (): number | undefined => undefined;

export function ScreenSizeProvider({ children }: { children: ReactNode }) {
  const [isResizing, setIsResizing] = useState(false);

  // One `resize` listener drives both the width store and the debounced
  // isResizing flag; state is only set from the listener/timer callbacks.
  const subscribe = useCallback((onWidthChange: () => void) => {
    let resizeTimeout: ReturnType<typeof setTimeout> | undefined;

    const handleResize = () => {
      onWidthChange();
      setIsResizing(true);

      clearTimeout(resizeTimeout);
      resizeTimeout = setTimeout(() => {
        setIsResizing(false);
      }, RESIZE_DEBOUNCE_DELAY);
    };

    window.addEventListener("resize", handleResize);
    return () => {
      window.removeEventListener("resize", handleResize);
      clearTimeout(resizeTimeout);
    };
  }, []);

  const width = useSyncExternalStore(subscribe, getWidth, getServerWidth);

  const value = useMemo(() => {
    if (width === undefined) return undefined;
    return {
      width,
      isSmall: width < SMALL_SCREEN_BREAKPOINT,
      isMobile: width < MOBILE_BREAKPOINT,
      isMedium: width < MEDIUM_SCREEN_BREAKPOINT,
      isResizing,
    };
  }, [width, isResizing]);

  // Don't render children until screen size is determined (server/hydration)
  if (value === undefined) {
    return null;
  }

  return (
    <ScreenSizeContext.Provider value={value}>
      {children}
    </ScreenSizeContext.Provider>
  );
}

export function useScreenSize(): ScreenSizeContextValue {
  const context = useContext(ScreenSizeContext);
  if (!context) {
    throw new Error("useScreenSize must be used within a ScreenSizeProvider");
  }
  return context;
}
