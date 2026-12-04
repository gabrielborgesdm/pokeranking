import { useState, useCallback } from "react";
import { useSession } from "next-auth/react";
import {
  useRankingsControllerToggleLike,
  getAuthControllerGetProfileQueryKey,
  getRankingsControllerFindOneQueryKey,
} from "@pokeranking/api-client";
import { useQueryClient } from "@tanstack/react-query";
import { useAnalytics } from "@/hooks/use-analytics";

interface UseRankingLikeOptions {
  /** Ranking ID */
  rankingId: string;
  /** Initial like count */
  initialLikeCount?: number;
  /** Whether initially liked by current user */
  initialIsLiked?: boolean;
}

interface LikeState {
  isLiked: boolean;
  likeCount: number;
}

interface UseRankingLikeResult {
  /** Current like count */
  likeCount: number;
  /** Whether current user has liked */
  isLiked: boolean;
  /** Whether a like operation is in progress */
  isLoading: boolean;
  /** Toggle like status */
  toggleLike: () => void;
}

/**
 * useRankingLike - Hook for managing ranking like state
 *
 * Uses optimistic updates for a responsive UI and syncs with the backend.
 */
export function useRankingLike({
  rankingId,
  initialLikeCount = 0,
  initialIsLiked = false,
}: UseRankingLikeOptions): UseRankingLikeResult {
  const { data: session } = useSession();
  const queryClient = useQueryClient();
  const [isLoading, setIsLoading] = useState(false);
  const { trackRankingLike, trackRankingUnlike } = useAnalytics();

  // Optimistic / server-confirmed values. `null` means "use the props", so new
  // props (e.g. after a refetch) show up without any syncing effect.
  const [override, setOverride] = useState<LikeState | null>(null);
  const [lastProps, setLastProps] = useState({
    initialLikeCount,
    initialIsLiked,
  });
  if (
    lastProps.initialLikeCount !== initialLikeCount ||
    lastProps.initialIsLiked !== initialIsLiked
  ) {
    setLastProps({ initialLikeCount, initialIsLiked });
    setOverride(null);
  }

  const likeCount = override?.likeCount ?? initialLikeCount;
  const isLiked = override?.isLiked ?? initialIsLiked;

  const { mutateAsync: toggleLikeMutation } =
    useRankingsControllerToggleLike();

  const toggleLike = useCallback(async () => {
    if (!session?.accessToken || isLoading) return;

    // Optimistic update
    const previous: LikeState = { isLiked, likeCount };
    setOverride({
      isLiked: !previous.isLiked,
      likeCount: previous.isLiked ? previous.likeCount - 1 : previous.likeCount + 1,
    });
    setIsLoading(true);

    try {
      const response = await toggleLikeMutation({ id: rankingId });
      // Sync with server response
      if (response.status === 200) {
        setOverride({
          isLiked: response.data.isLiked,
          likeCount: response.data.likesCount,
        });
        // Track like/unlike based on final server state
        if (response.data.isLiked) {
          trackRankingLike(rankingId);
        } else {
          trackRankingUnlike(rankingId);
        }
      }
      // Invalidate rankings list, specific ranking, and profile caches
      void queryClient.invalidateQueries({ queryKey: ["/rankings"] });
      void queryClient.invalidateQueries({
        queryKey: getRankingsControllerFindOneQueryKey(rankingId),
      });
      void queryClient.invalidateQueries({
        queryKey: getAuthControllerGetProfileQueryKey(),
      });
    } catch (error) {
      // Revert on error
      setOverride(previous);
      console.error("Failed to toggle like:", error);
    } finally {
      setIsLoading(false);
    }
  }, [
    isLiked,
    likeCount,
    rankingId,
    session?.accessToken,
    isLoading,
    toggleLikeMutation,
    queryClient,
    trackRankingLike,
    trackRankingUnlike,
  ]);

  return {
    likeCount,
    isLiked,
    isLoading,
    toggleLike,
  };
}
