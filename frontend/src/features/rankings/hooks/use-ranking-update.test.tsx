import { act, renderHook } from "@testing-library/react";
import type { PokemonResponseDto } from "@pokeranking/api-client";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createQueryWrapper } from "@/test/render";
import { useRankingUpdate } from "./use-ranking-update";

const mutateAsync = vi.fn();

vi.mock("@pokeranking/api-client", () => ({
  useRankingsControllerUpdate: () => ({ mutateAsync }),
  getRankingsControllerFindOneQueryKey: (id: string) => ["ranking", id],
  getAuthControllerGetProfileQueryKey: () => ["profile"],
}));

vi.mock("@/hooks/use-analytics", () => ({
  useAnalytics: () => ({ trackRankingUpdate: vi.fn() }),
}));

const mon = (id: string) => ({ _id: id, name: id }) as PokemonResponseDto;
const A = mon("a");
const B = mon("b");
const C = mon("c");
const ALL = [A, B, C];
const DRAFT_KEY = "ranking-draft:r1";

function setup(props?: {
  initialPokemon?: PokemonResponseDto[];
  allPokemon?: PokemonResponseDto[];
}) {
  return renderHook(
    (p: { initialPokemon: PokemonResponseDto[]; allPokemon: PokemonResponseDto[] }) =>
      useRankingUpdate({ rankingId: "r1", ...p }),
    {
      wrapper: createQueryWrapper(),
      initialProps: {
        initialPokemon: props?.initialPokemon ?? [A, B],
        allPokemon: props?.allPokemon ?? ALL,
      },
    }
  );
}

const ids = (list: PokemonResponseDto[]) => list.map((p) => p._id);

describe("useRankingUpdate", () => {
  beforeEach(() => {
    mutateAsync.mockReset();
    mutateAsync.mockResolvedValue({});
  });

  it("starts clean with the saved pokemon", () => {
    const { result } = setup();
    expect(ids(result.current.draftPokemon)).toEqual(["a", "b"]);
    expect(result.current.isDirty).toBe(false);
    expect(result.current.hasDraft).toBe(false);
  });

  it("becomes dirty after updateDraft", () => {
    const { result } = setup();
    act(() => result.current.updateDraft([A, B, C]));
    expect(result.current.isDirty).toBe(true);
    expect(result.current.hasDraft).toBe(true);
  });

  it("is no longer dirty right after a successful save, before any refetch", async () => {
    const { result } = setup();
    act(() => result.current.updateDraft([A, B, C]));
    expect(result.current.isDirty).toBe(true);

    let saved = false;
    await act(async () => {
      saved = await result.current.saveDraft();
    });

    expect(saved).toBe(true);
    expect(mutateAsync).toHaveBeenCalledWith({
      id: "r1",
      data: { pokemon: ["a", "b", "c"] },
    });
    expect(result.current.isDirty).toBe(false);
    expect(result.current.hasDraft).toBe(false);
    expect(localStorage.getItem(DRAFT_KEY)).toBeNull();
  });

  it("stays dirty when saving fails", async () => {
    mutateAsync.mockRejectedValue(new Error("boom"));
    vi.spyOn(console, "error").mockImplementation(() => {});
    const { result } = setup();
    act(() => result.current.updateDraft([A, B, C]));

    let saved = true;
    await act(async () => {
      saved = await result.current.saveDraft();
    });

    expect(saved).toBe(false);
    expect(result.current.isDirty).toBe(true);
  });

  it("restores a stored draft once allPokemon has loaded", () => {
    localStorage.setItem(
      DRAFT_KEY,
      JSON.stringify({ pokemonIds: ["a", "b", "c"], updatedAt: 1 })
    );
    const { result, rerender } = setup({ allPokemon: [] });
    // Nothing to resolve against yet
    expect(ids(result.current.draftPokemon)).toEqual(["a", "b"]);

    rerender({ initialPokemon: [A, B], allPokemon: ALL });

    expect(ids(result.current.draftPokemon)).toEqual(["a", "b", "c"]);
    expect(result.current.hasDraft).toBe(true);
    expect(result.current.isDirty).toBe(true);
  });

  it("clears a draft that references unknown pokemon", () => {
    localStorage.setItem(
      DRAFT_KEY,
      JSON.stringify({ pokemonIds: ["a", "zzz"], updatedAt: 1 })
    );
    const { result } = setup();

    expect(ids(result.current.draftPokemon)).toEqual(["a", "b"]);
    expect(result.current.hasDraft).toBe(false);
    expect(localStorage.getItem(DRAFT_KEY)).toBeNull();
  });

  it("discardDraft restores the saved baseline and clears storage", () => {
    const { result } = setup();
    act(() => result.current.updateDraft([C]));
    act(() => result.current.discardDraft());

    expect(ids(result.current.draftPokemon)).toEqual(["a", "b"]);
    expect(result.current.isDirty).toBe(false);
    expect(result.current.hasDraft).toBe(false);
    expect(localStorage.getItem(DRAFT_KEY)).toBeNull();
  });

  it("discardDraft after a save restores the newly saved baseline", async () => {
    const { result } = setup();
    act(() => result.current.updateDraft([A, B, C]));
    await act(async () => {
      await result.current.saveDraft();
    });
    act(() => result.current.updateDraft([C]));
    act(() => result.current.discardDraft());

    expect(ids(result.current.draftPokemon)).toEqual(["a", "b", "c"]);
  });

  it("follows new server data after a refetch when there is no draft", () => {
    const { result, rerender } = setup();
    rerender({ initialPokemon: [A, B, C], allPokemon: ALL });

    expect(ids(result.current.draftPokemon)).toEqual(["a", "b", "c"]);
    expect(result.current.isDirty).toBe(false);
  });

  it("persists the draft to localStorage after the debounce", () => {
    vi.useFakeTimers();
    const { result } = setup();
    act(() => result.current.updateDraft([A, C]));
    expect(localStorage.getItem(DRAFT_KEY)).toBeNull();

    act(() => {
      vi.advanceTimersByTime(500);
    });
    expect(JSON.parse(localStorage.getItem(DRAFT_KEY)!).pokemonIds).toEqual([
      "a",
      "c",
    ]);
  });
});
