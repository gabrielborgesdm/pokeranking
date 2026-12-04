import { act, renderHook } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { useCloseOnRouteChange } from "./use-close-on-route-change";

function setup(pathname = "/a") {
  return renderHook(({ path }) => useCloseOnRouteChange(path), {
    initialProps: { path: pathname },
  });
}

describe("useCloseOnRouteChange", () => {
  it("starts closed", () => {
    const { result } = setup();
    expect(result.current[0]).toBe(false);
  });

  it("can be opened and closed", () => {
    const { result } = setup();
    act(() => result.current[1](true));
    expect(result.current[0]).toBe(true);
    act(() => result.current[1](false));
    expect(result.current[0]).toBe(false);
  });

  it("closes when the path changes", () => {
    const { result, rerender } = setup("/a");
    act(() => result.current[1](true));

    rerender({ path: "/b" });

    expect(result.current[0]).toBe(false);
  });

  it("stays open across re-renders on the same path", () => {
    const { result, rerender } = setup("/a");
    act(() => result.current[1](true));

    rerender({ path: "/a" });

    expect(result.current[0]).toBe(true);
  });

  it("can be reopened after a route change", () => {
    const { result, rerender } = setup("/a");
    act(() => result.current[1](true));
    rerender({ path: "/b" });
    act(() => result.current[1](true));

    expect(result.current[0]).toBe(true);
  });
});
