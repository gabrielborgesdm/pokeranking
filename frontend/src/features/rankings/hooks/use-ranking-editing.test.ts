import { renderHook } from "@testing-library/react";
import type { PokemonResponseDto } from "@pokeranking/api-client";
import { describe, expect, it } from "vitest";
import { useRankingEditing } from "./use-ranking-editing";

const mon = (id: string) => ({ _id: id, name: id }) as PokemonResponseDto;

function setup(initial: PokemonResponseDto[]) {
  return renderHook(({ pokemon }) => useRankingEditing(pokemon), {
    initialProps: { pokemon: initial },
  });
}

describe("useRankingEditing", () => {
  it("has nothing filtered or disabled with an empty ranking", () => {
    const { result } = setup([]);
    expect(result.current.filteredOutIds).toEqual([]);
    expect(result.current.disabledIds).toEqual([]);
  });

  it("treats the pokemon present at load as saved (filtered out)", () => {
    const { result } = setup([mon("a"), mon("b")]);
    expect(result.current.filteredOutIds).toEqual(["a", "b"]);
    expect(result.current.disabledIds).toEqual([]);
  });

  it("captures the saved ids when the data arrives after the first render", () => {
    const { result, rerender } = setup([]);
    rerender({ pokemon: [mon("a")] });

    expect(result.current.filteredOutIds).toEqual(["a"]);
    expect(result.current.disabledIds).toEqual([]);
  });

  it("treats pokemon added later as drafts (disabled)", () => {
    const { result, rerender } = setup([mon("a")]);
    rerender({ pokemon: [mon("a"), mon("c")] });

    expect(result.current.filteredOutIds).toEqual(["a"]);
    expect(result.current.disabledIds).toEqual(["c"]);
  });

  it("does not change the saved ids once captured", () => {
    const { result, rerender } = setup([mon("a")]);
    rerender({ pokemon: [mon("x"), mon("y")] });

    expect(result.current.filteredOutIds).toEqual([]);
    expect(result.current.disabledIds).toEqual(["x", "y"]);
  });

  it("exposes drag sensors", () => {
    const { result } = setup([]);
    expect(result.current.sensors).toBeDefined();
  });
});
