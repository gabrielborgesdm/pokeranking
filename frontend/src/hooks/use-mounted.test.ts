import { renderHook } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { createElement } from "react";
import { describe, expect, it } from "vitest";
import { useMounted } from "./use-mounted";

describe("useMounted", () => {
  it("is true once rendered on the client", () => {
    const { result } = renderHook(() => useMounted());
    expect(result.current).toBe(true);
  });

  it("is false during server rendering", () => {
    function Probe() {
      return createElement("span", null, String(useMounted()));
    }
    expect(renderToString(createElement(Probe))).toContain("false");
  });
});
