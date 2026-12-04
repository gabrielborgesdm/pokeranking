import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useDebouncedSearchInput } from "./use-debounced-search-input";

function setup(search = "") {
  const onChange = vi.fn();
  const utils = renderHook(
    ({ s }) => useDebouncedSearchInput(s, onChange),
    { initialProps: { s: search } }
  );
  return { ...utils, onChange };
}

function advance(ms: number) {
  act(() => {
    vi.advanceTimersByTime(ms);
  });
}

describe("useDebouncedSearchInput", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  it("starts with the current search", () => {
    const { result } = setup("pika");
    expect(result.current[0]).toBe("pika");
  });

  it("does not call onChange for the initial value", () => {
    const { onChange } = setup("pika");
    advance(1000);
    expect(onChange).not.toHaveBeenCalled();
  });

  it("calls onChange once, 300ms after typing stops", () => {
    const { result, onChange } = setup();
    act(() => result.current[1]("p"));
    advance(200);
    act(() => result.current[1]("pi"));
    advance(299);
    expect(onChange).not.toHaveBeenCalled();

    advance(1);

    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith("pi");
  });

  it("updates the input when the external search changes", () => {
    const { result, rerender, onChange } = setup("");
    rerender({ s: "charizard" });

    expect(result.current[0]).toBe("charizard");
    advance(1000);
    expect(onChange).not.toHaveBeenCalled();
  });

  it("does not call onChange when typing back to the current search", () => {
    const { result, onChange } = setup("pika");
    act(() => result.current[1]("pik"));
    act(() => result.current[1]("pika"));
    advance(1000);

    expect(onChange).not.toHaveBeenCalled();
  });

  it("clears the pending call on unmount", () => {
    const { result, unmount } = setup();
    act(() => result.current[1]("x"));
    unmount();

    expect(vi.getTimerCount()).toBe(0);
  });
});
