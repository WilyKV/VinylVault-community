import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor, act } from '@testing-library/react';
import { useRecommendations } from '@/hooks/useRecommendations';
import { recommendationApi } from '@/modules/dashboard/api/recommendationApi';
import type { Recommendation } from '@/shared/types/recordShop';

vi.mock('@/modules/dashboard/api/recommendationApi');

// canAccess must be a stable reference to avoid infinite re-renders via useCallback/useEffect
const stableCanAccess = vi.fn(() => true);

// Mock SubscriptionContext - useRecommendations uses useSubscription internally
vi.mock('@/shared/subscription/SubscriptionContext', () => ({
  useSubscription: () => ({
    tier: 'premium',
    isPremium: true,
    isLoading: false,
    canAccess: stableCanAccess,
    limits: { collectionLimit: 500, wishlistLimit: 500, shareLinkLimit: 20 },
    getTierLabel: () => 'Pass Passionné',
    getTierDescription: () => '500 vinyles',
  }),
}));

const mockRecommendation: Recommendation = {
  discogsId: 12345,
  score: 8.5,
  reason: 'Basé sur votre goût pour le Rock',
  data: {
    title: 'Abbey Road',
    artist: 'The Beatles',
    year: '1969',
    thumb: 'https://example.com/cover.jpg',
  },
};

describe('useRecommendations', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('does not fetch on mount (on-demand only)', async () => {
    vi.mocked(recommendationApi.getRecommendations).mockResolvedValue([mockRecommendation]);

    const { result } = renderHook(() => useRecommendations());

    // Give any stray effect a chance to run, then assert nothing was fetched.
    await Promise.resolve();
    expect(recommendationApi.getRecommendations).not.toHaveBeenCalled();
    expect(result.current.hasLoaded).toBe(false);
    expect(result.current.recommendations).toEqual([]);
  });

  it('fetches recommendations when load() is called', async () => {
    vi.mocked(recommendationApi.getRecommendations).mockResolvedValue([mockRecommendation]);

    const { result } = renderHook(() => useRecommendations());

    await act(async () => {
      await result.current.load();
    });

    expect(recommendationApi.getRecommendations).toHaveBeenCalledTimes(1);
    expect(result.current.recommendations).toEqual([mockRecommendation]);
    expect(result.current.hasLoaded).toBe(true);
    expect(result.current.isLoading).toBe(false);
  });

  it('handles fetch error gracefully', async () => {
    vi.mocked(recommendationApi.getRecommendations).mockRejectedValue(new Error('Network error'));

    const { result } = renderHook(() => useRecommendations());

    await act(async () => {
      await result.current.load();
    });

    await waitFor(() => {
      expect(result.current.error).toBeTruthy();
      expect(result.current.recommendations).toEqual([]);
      expect(result.current.hasLoaded).toBe(true);
    });
  });

  it('dismisses a recommendation', async () => {
    vi.mocked(recommendationApi.getRecommendations).mockResolvedValue([
      mockRecommendation,
      { ...mockRecommendation, discogsId: 67890 },
    ]);
    vi.mocked(recommendationApi.dismiss).mockResolvedValue(undefined);

    const { result } = renderHook(() => useRecommendations());

    await act(async () => {
      await result.current.load();
    });

    await waitFor(() => {
      expect(result.current.recommendations).toHaveLength(2);
    });

    await act(async () => {
      await result.current.dismiss(12345);
    });

    expect(result.current.recommendations).toHaveLength(1);
    expect(result.current.recommendations[0].discogsId).toBe(67890);
  });

  it('refreshes recommendations', async () => {
    const firstBatch = [mockRecommendation];
    const secondBatch = [{ ...mockRecommendation, discogsId: 99999 }];

    vi.mocked(recommendationApi.getRecommendations)
      .mockResolvedValueOnce(firstBatch)
      .mockResolvedValueOnce(secondBatch);

    const { result } = renderHook(() => useRecommendations());

    await act(async () => {
      await result.current.load();
    });

    await waitFor(() => {
      expect(result.current.recommendations[0].discogsId).toBe(12345);
    });

    await act(async () => {
      await result.current.refresh();
    });

    await waitFor(() => {
      expect(result.current.recommendations[0].discogsId).toBe(99999);
    });
  });

  it('handles empty recommendations', async () => {
    vi.mocked(recommendationApi.getRecommendations).mockResolvedValue([]);

    const { result } = renderHook(() => useRecommendations());

    await act(async () => {
      await result.current.load();
    });

    expect(result.current.recommendations).toEqual([]);
    expect(result.current.hasLoaded).toBe(true);
  });

  it('returns error as null initially', () => {
    vi.mocked(recommendationApi.getRecommendations).mockResolvedValue([mockRecommendation]);

    const { result } = renderHook(() => useRecommendations());

    // Error should initially be null and nothing loaded yet.
    expect(result.current.error).toBeNull();
    expect(result.current.hasLoaded).toBe(false);
  });
});
