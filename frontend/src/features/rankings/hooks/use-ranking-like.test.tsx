import { act, renderHook } from "@testing-library/react";
import type { Session } from "next-auth";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { sessionMock } from "@/test/session";
import { createQueryWrapper } from "@/test/render";
import { useRankingLike } from "./use-ranking-like";

const mutateAsync = vi.fn();
const trackLike = vi.fn();
const trackUnlike = vi.fn();

vi.mock("@pokeranking/api-client", () => ({
  useRankingsControllerToggleLike: () => ({ mutateAsync }),
  getRankingsControllerFindOneQueryKey: (id: string) => ["ranking", id],
  getAuthControllerGetProfileQueryKey: () => ["profile"],
}));

vi.mock("@/hooks/use-analytics", () => ({
  useAnalytics: () => ({
    trackRankingLike: trackLike,
    trackRankingUnlike: trackUnlike,
  }),
}));

type Props = { count: number; liked: boolean };

function setup(props: Props = { count: 5, liked: false }) {
  return renderHook(
    (p: Props) =>
      useRankingLike({
        rankingId: "r1",
        initialLikeCount: p.count,
        initialIsLiked: p.liked,
      }),
    { wrapper: createQueryWrapper(), initialProps: props }
  );
}

function deferred<T>() {
  let resolve!: (v: T) => void;
  let reject!: (e: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

describe("useRankingLike", () => {
  beforeEach(() => {
    mutateAsync.mockReset();
    trackLike.mockReset();
    trackUnlike.mockReset();
    sessionMock.data = { accessToken: "token" } as Session;
    sessionMock.status = "authenticated";
  });

  it("shows the values it was given", () => {
    const { result } = setup({ count: 5, liked: true });
    expect(result.current).toMatchObject({ likeCount: 5, isLiked: true, isLoading: false });
  });

  it("updates optimistically, then applies the server response", async () => {
    const request = deferred<{ status: number; data: { isLiked: boolean; likesCount: number } }>();
    mutateAsync.mockReturnValue(request.promise);
    const { result } = setup();

    let pending!: Promise<void>;
    act(() => {
      pending = result.current.toggleLike() as unknown as Promise<void>;
    });

    // Before the server answers
    expect(result.current).toMatchObject({ isLiked: true, likeCount: 6, isLoading: true });

    await act(async () => {
      request.resolve({ status: 200, data: { isLiked: true, likesCount: 9 } });
      await pending;
    });

    expect(result.current).toMatchObject({ isLiked: true, likeCount: 9, isLoading: false });
    expect(trackLike).toHaveBeenCalledWith("r1");
  });

  it("tracks an unlike", async () => {
    mutateAsync.mockResolvedValue({ status: 200, data: { isLiked: false, likesCount: 4 } });
    const { result } = setup({ count: 5, liked: true });

    await act(async () => {
      await result.current.toggleLike();
    });

    expect(result.current).toMatchObject({ isLiked: false, likeCount: 4 });
    expect(trackUnlike).toHaveBeenCalledWith("r1");
  });

  it("reverts when the request fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    mutateAsync.mockRejectedValue(new Error("boom"));
    const { result } = setup({ count: 5, liked: false });

    await act(async () => {
      await result.current.toggleLike();
    });

    expect(result.current).toMatchObject({ isLiked: false, likeCount: 5, isLoading: false });
  });

  it("follows new props after a refetch", async () => {
    mutateAsync.mockResolvedValue({ status: 200, data: { isLiked: true, likesCount: 6 } });
    const { result, rerender } = setup({ count: 5, liked: false });
    await act(async () => {
      await result.current.toggleLike();
    });
    expect(result.current).toMatchObject({ isLiked: true, likeCount: 6 });

    // Someone else liked it too; the refetch brings fresh numbers
    rerender({ count: 12, liked: true });

    expect(result.current).toMatchObject({ isLiked: true, likeCount: 12 });
  });

  it("follows props before any interaction", () => {
    const { result, rerender } = setup({ count: 0, liked: false });
    rerender({ count: 3, liked: true });
    expect(result.current).toMatchObject({ likeCount: 3, isLiked: true });
  });

  it("does nothing when signed out", async () => {
    sessionMock.data = null;
    const { result } = setup();

    await act(async () => {
      await result.current.toggleLike();
    });

    expect(mutateAsync).not.toHaveBeenCalled();
    expect(result.current).toMatchObject({ isLiked: false, likeCount: 5 });
  });

  it("ignores a second toggle while one is in flight", async () => {
    const request = deferred<{ status: number; data: { isLiked: boolean; likesCount: number } }>();
    mutateAsync.mockReturnValue(request.promise);
    const { result } = setup();

    act(() => {
      void result.current.toggleLike();
    });
    act(() => {
      void result.current.toggleLike();
    });

    expect(mutateAsync).toHaveBeenCalledTimes(1);
    await act(async () => {
      request.resolve({ status: 200, data: { isLiked: true, likesCount: 6 } });
    });
  });
});
