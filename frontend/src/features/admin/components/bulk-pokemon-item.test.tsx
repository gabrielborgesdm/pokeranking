import { act, fireEvent, render, screen } from "@testing-library/react";
import { StrictMode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { BulkPokemonItem as BulkItem } from "../types/bulk-pokemon";
import { BulkPokemonItem } from "./bulk-pokemon-item";

let counter = 0;
const createObjectURL = vi.fn(() => `blob:preview-${++counter}`);
const revokeObjectURL = vi.fn();

function makeItem(overrides: Partial<BulkItem> = {}): BulkItem {
  return {
    id: "1",
    file: new File(["x"], "pikachu.png", { type: "image/png" }),
    name: "Pikachu",
    types: [],
    ...overrides,
  } as BulkItem;
}

function renderItem(item: BulkItem, strict = false) {
  const el = (it: BulkItem) => (
    <BulkPokemonItem
      item={it}
      onNameChange={vi.fn()}
      onTypesChange={vi.fn()}
      onUpdate={vi.fn()}
      onRemove={vi.fn()}
      onRetry={vi.fn()}
    />
  );
  const wrap = (it: BulkItem) =>
    strict ? <StrictMode>{el(it)}</StrictMode> : el(it);
  const utils = render(wrap(item));
  return { ...utils, rerenderItem: (it: BulkItem) => utils.rerender(wrap(it)) };
}

async function flush() {
  // Deferred revocation runs on a timer
  await act(async () => {
    await new Promise((r) => setTimeout(r, 10));
  });
}

describe("BulkPokemonItem preview", () => {
  beforeEach(() => {
    counter = 0;
    createObjectURL.mockClear();
    revokeObjectURL.mockClear();
    Object.assign(URL, { createObjectURL, revokeObjectURL });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("shows a blob preview of the file", () => {
    renderItem(makeItem());
    expect(screen.getByAltText("Pikachu")).toHaveAttribute("src", "blob:preview-1");
    expect(createObjectURL).toHaveBeenCalledTimes(1);
  });

  it("creates one URL per file, even across re-renders", () => {
    const item = makeItem();
    const { rerenderItem } = renderItem(item);
    rerenderItem({ ...item, name: "Pikachu 2" });
    rerenderItem({ ...item, name: "Pikachu 3" });

    expect(createObjectURL).toHaveBeenCalledTimes(1);
  });

  it("revokes the URL when unmounted", async () => {
    const { unmount } = renderItem(makeItem());
    unmount();
    await flush();

    expect(revokeObjectURL).toHaveBeenCalledWith("blob:preview-1");
  });

  it("revokes the old URL and creates a new one when the file changes", async () => {
    const item = makeItem();
    const { rerenderItem } = renderItem(item);
    rerenderItem({
      ...item,
      file: new File(["y"], "raichu.png", { type: "image/png" }),
    });
    await flush();

    expect(createObjectURL).toHaveBeenCalledTimes(2);
    expect(revokeObjectURL).toHaveBeenCalledWith("blob:preview-1");
    expect(screen.getByAltText("Pikachu")).toHaveAttribute("src", "blob:preview-2");
  });

  it("does not make a preview once the image is uploaded", () => {
    renderItem(makeItem({ imageUrl: "https://cdn/p.png" } as Partial<BulkItem>));
    expect(createObjectURL).not.toHaveBeenCalled();
    expect(screen.getByAltText("Pikachu")).toHaveAttribute("src", "https://cdn/p.png");
  });

  it("falls back to the placeholder when the preview fails to load", () => {
    renderItem(makeItem());
    fireEvent.error(screen.getByAltText("Pikachu"));
    expect(screen.queryByAltText("Pikachu")).not.toBeInTheDocument();
  });

  it("tries again with a new file after a failed preview", () => {
    const item = makeItem();
    const { rerenderItem } = renderItem(item);
    fireEvent.error(screen.getByAltText("Pikachu"));
    expect(screen.queryByAltText("Pikachu")).not.toBeInTheDocument();

    rerenderItem({
      ...item,
      file: new File(["y"], "raichu.png", { type: "image/png" }),
    });

    expect(screen.getByAltText("Pikachu")).toBeInTheDocument();
  });

  it("keeps the preview working under StrictMode's simulated remount", async () => {
    renderItem(makeItem(), true);
    await flush();

    const img = screen.getByAltText("Pikachu");
    const src = img.getAttribute("src")!;
    expect(revokeObjectURL).not.toHaveBeenCalledWith(src);
  });
});
