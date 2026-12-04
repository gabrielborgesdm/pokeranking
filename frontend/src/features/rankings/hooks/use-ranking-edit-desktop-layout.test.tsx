import { act, renderHook } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { resizeWindowTo } from "@/test/browser";
import { ScreenSizeProvider } from "@/providers/screen-size-provider";
import {
  DESKTOP_RESPONSIVE_BREAKPOINTS,
  DEFAULT_DESKTOP_SIZING,
} from "../config/ranking-edit-desktop-layout-config";
import {
  findBreakpoint,
  useRankingEditDesktopLayout,
} from "./use-ranking-edit-desktop-layout";

const wrapper = ({ children }: { children: ReactNode }) => (
  <ScreenSizeProvider>{children}</ScreenSizeProvider>
);

function renderAt(width: number) {
  window.innerWidth = width;
  return renderHook(() => useRankingEditDesktopLayout(), { wrapper });
}

describe("useRankingEditDesktopLayout", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    window.innerWidth = 1024;
  });

  it.each([
    [1920, "xl"],
    [1536, "xl"],
    [1400, "lg"],
    [1280, "lg"],
    [1150, "md"],
    [1000, "sm"],
    [900, "default"],
  ])("uses the %ipx breakpoint: %s", (width, name) => {
    const { result } = renderAt(width);
    expect(result.current.breakpointName).toBe(name);
    expect(result.current.viewportWidth).toBe(width);
  });

  it("falls back to the default sizing below all breakpoints", () => {
    const { result } = renderAt(900);
    expect(result.current.sizing).toBe(DEFAULT_DESKTOP_SIZING);
  });

  it("switches to the mobile layout below 768px", () => {
    expect(renderAt(767).result.current.useMobileLayout).toBe(true);
    expect(renderAt(768).result.current.useMobileLayout).toBe(false);
  });

  it("follows resizes and reports isResizing", () => {
    const { result } = renderAt(1920);
    act(() => resizeWindowTo(1000));

    expect(result.current.breakpointName).toBe("sm");
    expect(result.current.isResizing).toBe(true);

    act(() => {
      vi.advanceTimersByTime(100);
    });
    expect(result.current.isResizing).toBe(false);
  });

  it("does not add a resize listener of its own (the provider owns it)", () => {
    window.innerWidth = 1200;
    const add = vi.spyOn(window, "addEventListener");
    renderHook(() => useRankingEditDesktopLayout(), { wrapper });

    const resizeListeners = add.mock.calls.filter(([type]) => type === "resize");
    expect(resizeListeners).toHaveLength(1);
  });
});

describe("findBreakpoint", () => {
  it("returns the first breakpoint whose minWidth fits", () => {
    expect(findBreakpoint(1300, DESKTOP_RESPONSIVE_BREAKPOINTS).name).toBe("lg");
  });

  it("returns the default sizing when nothing fits", () => {
    expect(findBreakpoint(10, DESKTOP_RESPONSIVE_BREAKPOINTS)).toEqual({
      name: "default",
      sizing: DEFAULT_DESKTOP_SIZING,
    });
  });
});
