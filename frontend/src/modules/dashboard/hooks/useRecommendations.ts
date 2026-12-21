import { useState, useCallback } from 'react';
import { recommendationApi } from '@/modules/dashboard/api/recommendationApi';
import { getErrorMessage } from '@/shared/api/client';
import { useSubscription } from '@/shared/subscription/SubscriptionContext';
import type { Recommendation } from '@/shared/types/recordShop';

interface UseRecommendationsReturn {
  recommendations: Recommendation[];
  isLoading: boolean;
  error: string | null;
  hasLoaded: boolean;
  load: () => Promise<void>;
  refresh: () => Promise<void>;
  dismiss: (discogsId: number) => Promise<void>;
}

export function useRecommendations(): UseRecommendationsReturn {
  const { canAccess } = useSubscription();
  const [recommendations, setRecommendations] = useState<Recommendation[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hasLoaded, setHasLoaded] = useState(false);

  const fetchRecommendations = useCallback(async () => {
    if (!canAccess('recommendations')) {
      return;
    }

    setIsLoading(true);
    setError(null);
    try {
      const data = await recommendationApi.getRecommendations();
      setRecommendations(data);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setHasLoaded(true);
      setIsLoading(false);
    }
  }, [canAccess]);

  // On-demand: only fetch when the user explicitly asks. Nothing runs on mount,
  // so the dashboard never fires a Discogs-backed request the user didn't want.
  const load = useCallback(async () => {
    await fetchRecommendations();
  }, [fetchRecommendations]);

  const refresh = useCallback(async () => {
    await fetchRecommendations();
  }, [fetchRecommendations]);

  const dismiss = useCallback(async (discogsId: number) => {
    try {
      await recommendationApi.dismiss(discogsId);
      setRecommendations((prev) => prev.filter((r) => r.discogsId !== discogsId));
    } catch (err) {
      setError(getErrorMessage(err));
    }
  }, []);

  return {
    recommendations,
    isLoading,
    error,
    hasLoaded,
    load,
    refresh,
    dismiss,
  };
}

export default useRecommendations;
