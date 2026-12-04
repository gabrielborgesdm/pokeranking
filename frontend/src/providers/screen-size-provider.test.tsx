import { act, renderHook } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { resizeWindowTo } from "@/test/browser";
import { ScreenSizeProvider, useScreenSize } from "./screen-size-provider";

const wrapper = ({ children }: { children: ReactNode }) => (
  <ScreenSizeProvider>{children}</ScreenSizeProvider>
);

function renderAt(width: number) {
  window.innerWidth = width;
  return renderHook(() => useScreenSize(), { wrapper });
}

describe("ScreenSizeProvider", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    window.innerWidth = 1024;
  });

  it.each([
    [500, { isMobile: true, isSmall: true, isMedium: true }],
    [800, { isMobile: false, isSmall: true, isMedium: true }],
    [1200, { isMobile: false, isSmall: false, isMedium: true }],
    [1600, { isMobile: false, isSmall: false, isMedium: false }],
  ])("derives the flags at %ipx", (width, flags) => {
    const { result } = renderAt(width);
    expect(result.current).toMatchObject(flags);
    expect(result.current.width).toBe(width);
  });

  it("updates when the window is resized", () => {
    const { result } = renderAt(1200);
    expect(result.current.isMobile).toBe(false);

    act(() => resizeWindowTo(500));

    expect(result.current.isMobile).toBe(true);
    expect(result.current.width).toBe(500);
  });

  it("flags isResizing during a resize and clears it after the debounce", () => {
    const { result } = renderAt(1200);
    expect(result.current.isResizing).toBe(false);

    act(() => resizeWindowTo(1100));
    expect(result.current.isResizing).toBe(true);

    act(() => {
      vi.advanceTimersByTime(99);
    });
    expect(result.current.isResizing).toBe(true);

    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(result.current.isResizing).toBe(false);
  });

  it("restarts the debounce on every resize event", () => {
    const { result } = renderAt(1200);

    act(() => resizeWindowTo(1100));
    act(() => {
      vi.advanceTimersByTime(80);
    });
    act(() => resizeWindowTo(1000));
    act(() => {
      vi.advanceTimersByTime(80);
    });

    expect(result.current.isResizing).toBe(true);
  });

  it("removes its listeners and timers on unmount", () => {
    const { unmount } = renderAt(1200);
    act(() => resizeWindowTo(1100));
    const remove = vi.spyOn(window, "removeEventListener");

    unmount();

    expect(remove).toHaveBeenCalledWith("resize", expect.any(Function));
    expect(vi.getTimerCount()).toBe(0);
  });
});
