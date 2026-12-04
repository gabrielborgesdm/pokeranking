"use client";

import { useState, useCallback, useRef, useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  useRankingsControllerUpdate,
  getRankingsControllerFindOneQueryKey,
  getAuthControllerGetProfileQueryKey,
  type PokemonResponseDto,
} from "@pokeranking/api-client";
import { useAnalytics } from "@/hooks/use-analytics";

const DRAFT_KEY_PREFIX = "ranking-draft:";
const DEBOUNCE_MS = 500;

interface DraftData {
  pokemonIds: string[];
  updatedAt: number;
}

interface UseRankingUpdateOptions {
  rankingId: string;
  initialPokemon: PokemonResponseDto[];
  allPokemon: PokemonResponseDto[];
}

interface UseRankingUpdateReturn {
  draftPokemon: PokemonResponseDto[];
  updateDraft: (pokemon: PokemonResponseDto[]) => void;
  saveDraft: () => Promise<boolean>;
  discardDraft: () => void;
  hasDraft: boolean;
  isDirty: boolean;
  isSaving: boolean;
}

function getDraftKey(rankingId: string): string {
  return `${DRAFT_KEY_PREFIX}${rankingId}`;
}

function loadDraft(rankingId: string): DraftData | null {
  if (typeof window === "undefined") return null;

  try {
    const key = getDraftKey(rankingId);
    const stored = localStorage.getItem(key);
    if (!stored) return null;

    const data = JSON.parse(stored) as DraftData;
    if (!Array.isArray(data.pokemonIds)) return null;

    return data;
  } catch {
    return null;
  }
}

function saveDraftToStorage(rankingId: string, pokemonIds: string[]): void {
  if (typeof window === "undefined") return;

  try {
    const key = getDraftKey(rankingId);
    const data: DraftData = {
      pokemonIds,
      updatedAt: Date.now(),
    };
    localStorage.setItem(key, JSON.stringify(data));
  } catch {
    console.warn("Failed to save draft to localStorage");
  }
}

function clearDraftFromStorage(rankingId: string): void {
  if (typeof window === "undefined") return;

  try {
    const key = getDraftKey(rankingId);
    localStorage.removeItem(key);
  } catch {
    console.warn("Failed to clear draft from localStorage");
  }
}

function resolvePokemonIds(
  pokemonIds: string[],
  allPokemon: PokemonResponseDto[]
): PokemonResponseDto[] | null {
  const pokemonMap = new Map(allPokemon.map((p) => [p._id, p]));
  const resolved: PokemonResponseDto[] = [];

  for (const id of pokemonIds) {
    const pokemon = pokemonMap.get(id);
    if (!pokemon) {
      // Draft contains invalid Pokemon ID, discard it
      return null;
    }
    resolved.push(pokemon);
  }

  return resolved;
}

export function useRankingUpdate({
  rankingId,
  initialPokemon,
  allPokemon,
}: UseRankingUpdateOptions): UseRankingUpdateReturn {
  const queryClient = useQueryClient();
  const debounceRef = useRef<NodeJS.Timeout | null>(null);
  const { trackRankingUpdate } = useAnalytics();

  const initialIds = initialPokemon.map((p) => p._id);
  const allPokemonReady = allPokemon.length > 0;
  // Changes whenever the inputs that decide the draft/baseline change
  const syncKey = `${rankingId}|${allPokemonReady}|${initialIds.join(",")}`;

  // The last saved pokemon IDs. Kept in state (not a ref) so isDirty reacts
  // as soon as a save succeeds, without waiting for a refetch.
  const [savedIds, setSavedIds] = useState<string[]>(initialIds);
  const [draftPokemon, setDraftPokemon] =
    useState<PokemonResponseDto[]>(initialPokemon);
  const [hasDraft, setHasDraft] = useState(false);
  const [syncedKey, setSyncedKey] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  // Restore a stored draft, or follow the server data, whenever the inputs
  // change. Done during render ("adjust state while rendering") instead of in
  // an effect, so there is no extra commit with stale state.
  if (syncedKey !== syncKey) {
    setSyncedKey(syncKey);

    // Wait for allPokemon before deciding anything: draft IDs can't be resolved yet
    if (allPokemonReady) {
      const storedDraft = loadDraft(rankingId);
      const resolved = storedDraft
        ? resolvePokemonIds(storedDraft.pokemonIds, allPokemon)
        : null;

      if (resolved) {
        setDraftPokemon(resolved);
        setHasDraft(true);
        setSavedIds(initialIds);
      } else {
        if (storedDraft) {
          // Draft references pokemon that no longer exist (idempotent)
          clearDraftFromStorage(rankingId);
        }
        if (initialPokemon.length > 0) {
          setDraftPokemon(initialPokemon);
          setHasDraft(false);
          setSavedIds(initialIds);
        }
      }
    }
  }

  const isDirty =
    draftPokemon.length !== savedIds.length ||
    draftPokemon.some((p, index) => p._id !== savedIds[index]);

  // Mutation for saving to server
  const { mutateAsync: updateRanking } = useRankingsControllerUpdate();

  // Cleanup debounce timer on unmount
  useEffect(() => {
    return () => {
      if (debounceRef.current) {
        clearTimeout(debounceRef.current);
      }
    };
  }, []);

  const updateDraft = useCallback(
    (pokemon: PokemonResponseDto[]) => {
      setDraftPokemon(pokemon);
      setHasDraft(true);

      // Debounced save to localStorage
      if (debounceRef.current) {
        clearTimeout(debounceRef.current);
      }

      debounceRef.current = setTimeout(() => {
        const pokemonIds = pokemon.map((p) => p._id);
        saveDraftToStorage(rankingId, pokemonIds);
      }, DEBOUNCE_MS);
    },
    [rankingId]
  );

  const saveDraft = useCallback(async (): Promise<boolean> => {
    setIsSaving(true);

    try {
      const pokemonIds = draftPokemon.map((p) => p._id);

      await updateRanking({
        id: rankingId,
        data: { pokemon: pokemonIds },
      });

      trackRankingUpdate(rankingId);

      // Clear draft from localStorage
      clearDraftFromStorage(rankingId);
      setHasDraft(false);

      // The saved state is now what we just sent
      setSavedIds(pokemonIds);

      // Invalidate queries to refetch fresh data
      queryClient.invalidateQueries({
        queryKey: getRankingsControllerFindOneQueryKey(rankingId),
      });
      queryClient.invalidateQueries({
        queryKey: getAuthControllerGetProfileQueryKey(),
      });

      return true;
    } catch (error) {
      console.error("Failed to save ranking:", error);
      return false;
    } finally {
      setIsSaving(false);
    }
  }, [draftPokemon, rankingId, updateRanking, queryClient, trackRankingUpdate]);

  const discardDraft = useCallback(() => {
    // Cancel any pending debounced save
    if (debounceRef.current) {
      clearTimeout(debounceRef.current);
    }

    // Clear from localStorage
    clearDraftFromStorage(rankingId);

    // Reset to initial pokemon
    const pokemonMap = new Map(allPokemon.map((p) => [p._id, p]));
    const restoredPokemon = savedIds
      .map((id) => pokemonMap.get(id))
      .filter((p): p is PokemonResponseDto => p !== undefined);

    setDraftPokemon(restoredPokemon.length > 0 ? restoredPokemon : initialPokemon);
    setHasDraft(false);
  }, [rankingId, allPokemon, initialPokemon, savedIds]);

  return {
    draftPokemon,
    updateDraft,
    saveDraft,
    discardDraft,
    hasDraft,
    isDirty,
    isSaving,
  };
}
