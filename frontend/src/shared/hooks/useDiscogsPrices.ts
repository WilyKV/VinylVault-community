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
  fetchPrices: (releaseId: number, discogsToken?: string) => Promise<void>;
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

  const fetchPrices = useCallback(async (releaseId: number, discogsToken?: string) => {
    if (!discogsToken) {
      return;
    }

    setIsLoading(true);
    setError(null);

    try {
      const response = await apiClient.get(`/api/discogs-proxy/marketplace/stats/${releaseId}`);
      const data = response.data;

      if (data.lowest_price) {
        setPriceStats({
          lowestPrice: data.lowest_price.value,
          currency: data.lowest_price.currency || 'EUR',
        });
      }
    } catch (err) {
      console.error('Price fetch error:', err);
      setError('Erreur lors de la récupération des prix');
    } finally {
      setIsLoading(false);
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
