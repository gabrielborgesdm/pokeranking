import { act, render } from "@testing-library/react";
import { useEffect, type ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { installControllableResizeObserver } from "@/test/browser";
import { ScreenSizeProvider } from "@/providers/screen-size-provider";
import { POKEMON_PICKER_COMPACT, POKEMON_PICKER_DEFAULTS } from "../constants";
import { useResponsiveGrid } from "./use-responsive-grid";

type Options = Parameters<typeof useResponsiveGrid>[0];
type GridResult = ReturnType<typeof useResponsiveGrid>;

let latest: GridResult;

function Probe(options: Options) {
  const grid = useResponsiveGrid(options);
  const { containerRef } = grid;
  useEffect(() => {
    latest = grid;
  });
  return <div ref={containerRef} />;
}

function renderGrid(options: Options, screenWidth = 1200) {
  window.innerWidth = screenWidth;
  const wrap = (children: ReactNode) => (
    <ScreenSizeProvider>{children}</ScreenSizeProvider>
  );
  const utils = render(wrap(<Probe {...options} />));
  return {
    ...utils,
    rerenderWith: (next: Options) => utils.rerender(wrap(<Probe {...next} />)),
  };
}

const BASE: Options = {
  itemCount: 20,
  minCardWidth: 100,
  gap: 10,
  rowHeight: 150,
  maxColumns: 5,
};

describe("useResponsiveGrid", () => {
  let observer: ReturnType<typeof installControllableResizeObserver>;

  beforeEach(() => {
    observer = installControllableResizeObserver(0);
  });

  afterEach(() => {
    observer.restore();
    window.innerWidth = 1024;
  });

  it("starts with a single column before the container is measured", () => {
    renderGrid(BASE);
    expect(latest.config.columnCount).toBe(1);
    expect(latest.config.containerWidth).toBe(0);
  });

  it.each([
    [50, 1], // never below one column
    [230, 2],
    [450, 4],
    [1000, 5], // capped by maxColumns
  ])("fits columns for a %ipx container: %i", async (width, columns) => {
    observer.setWidth(width);
    renderGrid(BASE);
    await act(async () => {});

    expect(latest.config.containerWidth).toBe(width);
    expect(latest.config.columnCount).toBe(columns);
    expect(latest.config.columnWidth).toBe(100);
    expect(latest.rowCount).toBe(Math.ceil(20 / columns));
  });

  it("subtracts horizontal padding from the available width", async () => {
    observer.setWidth(450);
    renderGrid({ ...BASE, paddingX: 50 });
    await act(async () => {});

    // (450 - 100 + 10) / 110 = 3
    expect(latest.config.columnCount).toBe(3);
  });

  it("recomputes when the container is resized", async () => {
    observer.setWidth(450);
    renderGrid(BASE);
    await act(async () => {});
    expect(latest.config.columnCount).toBe(4);

    act(() => observer.setWidth(230));

    expect(latest.config.columnCount).toBe(2);
  });

  it("recomputes when the options change", async () => {
    observer.setWidth(450);
    const { rerenderWith } = renderGrid(BASE);
    await act(async () => {});
    expect(latest.config.columnCount).toBe(4);

    rerenderWith({ ...BASE, minCardWidth: 200 });

    expect(latest.config.columnCount).toBe(2);
  });

  it("uses compact sizing on small screens and desktop sizing otherwise", async () => {
    const small = renderGrid({ itemCount: 5 }, 500);
    await act(async () => {});
    expect(latest.isSmall).toBe(true);
    expect(latest.config.columnWidth).toBe(
      POKEMON_PICKER_COMPACT.MIN_CARD_WIDTH,
    );
    expect(latest.config.gap).toBe(POKEMON_PICKER_COMPACT.GAP);
    small.unmount();

    renderGrid({ itemCount: 5 }, 1400);
    await act(async () => {});
    expect(latest.isSmall).toBe(false);
    expect(latest.config.columnWidth).toBe(
      POKEMON_PICKER_DEFAULTS.MIN_CARD_WIDTH,
    );
  });

  it("computes the grid content width from columns and gaps", async () => {
    observer.setWidth(450);
    renderGrid(BASE);
    await act(async () => {});

    // 4 columns * 100 + 3 gaps * 10
    expect(latest.gridContentWidth).toBe(430);
  });

  it("stops observing on unmount", async () => {
    observer.setWidth(450);
    const { unmount } = renderGrid(BASE);
    await act(async () => {});
    expect(observer.liveObservers()).toBe(1);

    unmount();

    expect(observer.liveObservers()).toBe(0);
  });
});
