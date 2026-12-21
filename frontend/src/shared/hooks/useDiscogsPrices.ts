import { useState, useCallback } from 'react';
import apiClient from '@/shared/api/client';

export interface PriceStats {
  lowestPrice: number;
  currency: string;
}

interface UseDiscogsPricesReturn {
  priceStats: PriceStats | null;
  isLoading: boolean;
  error: string | null;
  fetchPrices: (releaseId: number, discogsToken?: string, signal?: AbortSignal) => Promise<void>;
  reset: () => void;
}

/**
 * Hook for fetching Discogs marketplace lowest price
 * Uses Discogs marketplace stats API
 */
export function useDiscogsPrices(): UseDiscogsPricesReturn {
  const [priceStats, setPriceStats] = useState<PriceStats | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const reset = useCallback(() => {
    setPriceStats(null);
    setError(null);
    setIsLoading(false);
  }, []);

  const fetchPrices = useCallback(async (releaseId: number, discogsToken?: string, signal?: AbortSignal) => {
    if (!discogsToken) {
      return;
    }

    setIsLoading(true);
    setError(null);

    try {
      const response = await apiClient.get(`/api/discogs-proxy/marketplace/stats/${releaseId}`, { signal });
      if (signal?.aborted) return;
      const data = response.data;

      if (data.lowest_price) {
        setPriceStats({
          lowestPrice: data.lowest_price.value,
          currency: data.lowest_price.currency || 'EUR',
        });
      }
    } catch {
      if (!signal?.aborted) setError('Erreur lors de la récupération des prix');
    } finally {
      if (!signal?.aborted) setIsLoading(false);
    }
  }, []);

  return {
    priceStats,
    isLoading,
    error,
    fetchPrices,
    reset,
  };
}
