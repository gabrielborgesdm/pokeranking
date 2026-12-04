import { useMemo } from "react";
import type { PokemonType } from "@pokeranking/shared";
import {
  calculateTypeEffectiveness,
  type TypeEffectivenessResult,
} from "@/lib/type-effectiveness";

/**
 * Hook to calculate type effectiveness for a Pokemon with 1 or 2 types.
 * Results are memoized based on the types array contents (not its identity).
 */
export function useTypeEffectiveness(
  types: PokemonType[]
): TypeEffectivenessResult {
  const typesKey = types.join(",");

  return useMemo(
    () =>
      calculateTypeEffectiveness(
        typesKey ? (typesKey.split(",") as PokemonType[]) : []
      ),
    [typesKey]
  );
}
