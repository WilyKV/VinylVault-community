import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor, act } from '@testing-library/react';
import { useStats } from '@/hooks/useStats';
import { statsApi } from '@/modules/stats/api/statsApi';
import type { CollectionStats } from '@/shared/types/vinyl';

vi.mock('@/modules/stats/api/statsApi');

const mockStats: CollectionStats = {
  totalCount: 42,
  wishlistCount: 10,
  totalListeningMinutes: 3600,
  totalSpent: 850.00,
  totalValue: 1200.00,
  profit: 350.00,
  topGenres: [{ name: 'Rock', count: 20 }],
  conditionDistribution: {} as Record<string, number>,
  totalTracks: 320,
  colorDistribution: [],
  decadeDistribution: [],
  topArtists: [],
  avgPrice: 25.00,
  topLabels: [],
  acquisitionTimeline: null,
  mostValuableVinyls: null,
  rarityTiers: null,
  ratingDistribution: {},
  avgRating: 4.2,
  wishlistInsights: null,
  priceByGenre: null,
};

describe('useStats', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('initializes with null stats and not loading', () => {
    const { result } = renderHook(() => useStats());

    expect(result.current.stats).toBeNull();
    expect(result.current.isLoading).toBe(false);
    expect(result.current.error).toBeNull();
  });

  it('fetches and sets stats successfully', async () => {
    vi.mocked(statsApi.getStats).mockResolvedValue(mockStats);

    const { result } = renderHook(() => useStats());

    await act(async () => {
      await result.current.fetchStats();
    });

    await waitFor(() => {
      expect(result.current.stats).toEqual(mockStats);
      expect(result.current.isLoading).toBe(false);
      expect(result.current.error).toBeNull();
    });
  });

  it('sets isLoading to true while fetching', async () => {
    let resolvePromise: (value: CollectionStats) => void;
    const pendingPromise = new Promise<CollectionStats>((resolve) => {
      resolvePromise = resolve;
    });

    vi.mocked(statsApi.getStats).mockReturnValue(pendingPromise);

    const { result } = renderHook(() => useStats());

    // Start fetch without awaiting
    act(() => {
      result.current.fetchStats();
    });

    expect(result.current.isLoading).toBe(true);

    // Resolve the promise
    await act(async () => {
      resolvePromise!(mockStats);
    });

    expect(result.current.isLoading).toBe(false);
  });

  it('handles fetch error and sets error message', async () => {
    vi.mocked(statsApi.getStats).mockRejectedValue(new Error('Network failure'));

    const { result } = renderHook(() => useStats());

    await act(async () => {
      await result.current.fetchStats();
    });

    await waitFor(() => {
      expect(result.current.error).toBeTruthy();
      expect(result.current.stats).toBeNull();
      expect(result.current.isLoading).toBe(false);
    });
  });

  it('clears error on subsequent successful fetch', async () => {
    vi.mocked(statsApi.getStats)
      .mockRejectedValueOnce(new Error('Error'))
      .mockResolvedValueOnce(mockStats);

    const { result } = renderHook(() => useStats());

    await act(async () => {
      await result.current.fetchStats();
    });

    expect(result.current.error).toBeTruthy();

    await act(async () => {
      await result.current.fetchStats();
    });

    await waitFor(() => {
      expect(result.current.error).toBeNull();
      expect(result.current.stats).toEqual(mockStats);
    });
  });

  it('exposes stable fetchStats reference', () => {
    const { result, rerender } = renderHook(() => useStats());

    const firstRef = result.current.fetchStats;
    rerender();
    expect(result.current.fetchStats).toBe(firstRef);
  });
});
