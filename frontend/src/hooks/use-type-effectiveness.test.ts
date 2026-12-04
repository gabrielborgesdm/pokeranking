import { renderHook } from "@testing-library/react";
import type { PokemonType } from "@pokeranking/shared";
import { describe, expect, it } from "vitest";
import { useTypeEffectiveness } from "./use-type-effectiveness";

describe("useTypeEffectiveness", () => {
  it("returns the same result object while the types are unchanged", () => {
    const { result, rerender } = renderHook(
      ({ types }: { types: PokemonType[] }) => useTypeEffectiveness(types),
      { initialProps: { types: ["fire"] as PokemonType[] } }
    );
    const first = result.current;

    // A new array with the same contents must not recompute
    rerender({ types: ["fire"] as PokemonType[] });
    expect(result.current).toBe(first);
  });

  it("recomputes when the types change", () => {
    const { result, rerender } = renderHook(
      ({ types }: { types: PokemonType[] }) => useTypeEffectiveness(types),
      { initialProps: { types: ["fire"] as PokemonType[] } }
    );
    const first = result.current;

    rerender({ types: ["water"] as PokemonType[] });
    expect(result.current).not.toBe(first);
  });

  it("handles an empty types array", () => {
    const { result } = renderHook(() => useTypeEffectiveness([]));
    expect(result.current).toBeDefined();
  });
});
