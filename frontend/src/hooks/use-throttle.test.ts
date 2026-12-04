import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useThrottle } from "./use-throttle";

function setup(initial: boolean, delay = 500) {
  return renderHook(({ value }) => useThrottle(value, delay), {
    initialProps: { value: initial },
  });
}

function advance(ms: number) {
  act(() => {
    vi.advanceTimersByTime(ms);
  });
}

describe("useThrottle", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  it("starts false when the value is false", () => {
    const { result } = setup(false);
    expect(result.current).toBe(false);
  });

  it("starts true when the value is true", () => {
    const { result } = setup(true);
    expect(result.current).toBe(true);
  });

  it("turns true immediately", () => {
    const { result, rerender } = setup(false);
    rerender({ value: true });
    expect(result.current).toBe(true);
  });

  it("stays true until the delay has passed since it became true", () => {
    const { result, rerender } = setup(false);
    rerender({ value: true });
    advance(200);
    rerender({ value: false });

    // 200ms of 500ms elapsed: still held
    expect(result.current).toBe(true);
    advance(299);
    expect(result.current).toBe(true);
    advance(1);
    expect(result.current).toBe(false);
  });

  it("turns false right away when the delay already elapsed", () => {
    const { result, rerender } = setup(false);
    rerender({ value: true });
    advance(800);
    rerender({ value: false });
    advance(0);

    expect(result.current).toBe(false);
  });

  it("does not flicker on a quick false/true toggle", () => {
    const { result, rerender } = setup(false);
    rerender({ value: true });
    advance(100);
    rerender({ value: false });
    advance(100);
    rerender({ value: true });
    expect(result.current).toBe(true);

    // The pending release from the first false must not fire anymore
    advance(1000);
    expect(result.current).toBe(true);
  });

  it("restarts the hold each time the value becomes true", () => {
    const { result, rerender } = setup(false);
    rerender({ value: true });
    advance(600);
    rerender({ value: false });
    advance(0);
    expect(result.current).toBe(false);

    rerender({ value: true });
    advance(100);
    rerender({ value: false });
    expect(result.current).toBe(true);
    advance(400);
    expect(result.current).toBe(false);
  });

  it("clears its timer on unmount", () => {
    const { rerender, unmount } = setup(true);
    rerender({ value: false });
    unmount();
    expect(vi.getTimerCount()).toBe(0);
  });
});
