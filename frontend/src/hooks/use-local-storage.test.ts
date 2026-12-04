import { act, renderHook } from "@testing-library/react";
import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useLocalStorage } from "./use-local-storage";

const KEY = "test:key";
const INITIAL = { count: 0 };

function setup(initialValue = INITIAL) {
  return renderHook(() => useLocalStorage({ key: KEY, initialValue }));
}

describe("useLocalStorage", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("returns the initial value when nothing is stored", () => {
    const { result } = setup();
    expect(result.current.value).toEqual(INITIAL);
    expect(result.current.isLoaded).toBe(true);
  });

  it("loads a stored value", () => {
    localStorage.setItem(KEY, JSON.stringify({ count: 5 }));
    const { result } = setup();
    expect(result.current.value).toEqual({ count: 5 });
  });

  it("is not loaded during server rendering and shows the initial value", () => {
    localStorage.setItem(KEY, JSON.stringify({ count: 5 }));
    let seen: { loaded: boolean; count: number } | undefined;
    function Probe() {
      const { value, isLoaded } = useLocalStorage({
        key: KEY,
        initialValue: INITIAL,
      });
      seen = { loaded: isLoaded, count: value.count };
      return null;
    }
    renderToString(createElement(Probe));
    expect(seen).toEqual({ loaded: false, count: 0 });
  });

  it("persists a value passed to setValue", () => {
    const { result } = setup();
    act(() => result.current.setValue({ count: 3 }));

    expect(result.current.value).toEqual({ count: 3 });
    expect(JSON.parse(localStorage.getItem(KEY)!)).toEqual({ count: 3 });
  });

  it("supports functional updates, including several in a row", () => {
    const { result } = setup();
    act(() => {
      result.current.setValue((prev) => ({ count: prev.count + 1 }));
      result.current.setValue((prev) => ({ count: prev.count + 1 }));
    });

    expect(result.current.value).toEqual({ count: 2 });
    expect(JSON.parse(localStorage.getItem(KEY)!)).toEqual({ count: 2 });
  });

  it("removeValue clears storage and resets to the initial value", () => {
    localStorage.setItem(KEY, JSON.stringify({ count: 9 }));
    const { result } = setup();
    act(() => result.current.removeValue());

    expect(result.current.value).toEqual(INITIAL);
    expect(localStorage.getItem(KEY)).toBeNull();
  });

  it("falls back to the initial value when the stored JSON is invalid", () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    localStorage.setItem(KEY, "{not json");
    const { result } = setup();

    expect(result.current.value).toEqual(INITIAL);
    expect(result.current.isLoaded).toBe(true);
  });

  it("keeps the value reference stable across re-renders", () => {
    localStorage.setItem(KEY, JSON.stringify({ count: 1 }));
    const { result, rerender } = setup();
    const first = result.current.value;
    rerender();
    expect(result.current.value).toBe(first);
  });

  it("follows changes made in another tab (storage event)", () => {
    const { result } = setup();

    act(() => {
      localStorage.setItem(KEY, JSON.stringify({ count: 7 }));
      window.dispatchEvent(new StorageEvent("storage", { key: KEY }));
    });

    expect(result.current.value).toEqual({ count: 7 });
  });

  it("keeps two hooks on the same key in sync within the tab", () => {
    const a = setup();
    const b = setup();

    act(() => a.result.current.setValue({ count: 4 }));

    expect(b.result.current.value).toEqual({ count: 4 });
  });
});
