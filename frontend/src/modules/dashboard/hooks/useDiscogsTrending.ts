import { useState, useCallback, useEffect } from 'react';
import apiClient from '@/shared/api/client';

export interface DiscogsTrendingRelease {
  id: number;
  title: string;
  thumb: string;
  year?: string;
  label?: string[];
  format?: string[];
  country?: string;
  community?: {
    have: number;
    want: number;
  };
}

interface UseDiscogsTrendingReturn {
  trendingReleases: DiscogsTrendingRelease[];
  isLoading: boolean;
  error: string | null;
  hasLoaded: boolean;
  loadTrending: () => Promise<void>;
  refresh: () => Promise<void>;
}

const TRENDING_GENRES = ['Electronic', 'Rock', 'Hip Hop', 'Jazz', 'Soul', 'Funk'];
const CACHE_KEY = 'discogs_trending_cache';
const CACHE_DURATION = 30 * 60 * 1000; // 30 minutes

interface CachedData {
  releases: DiscogsTrendingRelease[];
  timestamp: number;
}

function getCachedData(): DiscogsTrendingRelease[] | null {
  try {
    const cached = localStorage.getItem(CACHE_KEY);
    if (!cached) return null;

    const data: CachedData = JSON.parse(cached);
    if (Date.now() - data.timestamp > CACHE_DURATION) {
      localStorage.removeItem(CACHE_KEY);
      return null;
    }
    return data.releases;
  } catch {
    return null;
  }
}

function setCachedData(releases: DiscogsTrendingRelease[]): void {
  try {
    const data: CachedData = {
      releases,
      timestamp: Date.now(),
    };
    localStorage.setItem(CACHE_KEY, JSON.stringify(data));
  } catch {
    // Ignore localStorage errors
  }
}

/**
 * Hook for fetching trending vinyl releases from Discogs
 * Uses multiple genre searches and sorts by community engagement (want/have ratio)
 */
export function useDiscogsTrending(discogsToken?: string): UseDiscogsTrendingReturn {
  const [trendingReleases, setTrendingReleases] = useState<DiscogsTrendingRelease[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hasLoaded, setHasLoaded] = useState(false);

  const fetchTrending = useCallback(async (useCache = true) => {
    if (!discogsToken) {
      setError('Token Discogs requis pour voir les tendances');
      return;
    }

    // Check cache first
    if (useCache) {
      const cached = getCachedData();
      if (cached && cached.length > 0) {
        setTrendingReleases(cached);
        return;
      }
    }

    setIsLoading(true);
    setError(null);

    try {
      // Fetch releases from multiple genres
      const allReleases: DiscogsTrendingRelease[] = [];

      const start = 2 * (Math.floor(Date.now()/86400000) % 3);
      for (const style of TRENDING_GENRES.slice(start,start+2)) {
        const response = await apiClient.get('/api/discogs-proxy/search', {
          params: { style, type: 'release', format: 'Vinyl', per_page: 10, sort: 'want', sort_order: 'desc' },
        });
        allReleases.push(...(response.data.results || []));
      }

      if (allReleases.length === 0) {
        setError('Aucune tendance disponible');
        return;
      }

      // Score and sort by engagement (want count weighted more)
      const scoredReleases = allReleases
        .filter((release) => release.thumb && release.community)
        .map((release) => ({
          release,
          score: (release.community?.want || 0) * 2 + (release.community?.have || 0),
        }));

      scoredReleases.sort((a, b) => b.score - a.score);

      // Deduplicate by ID and limit to top 12
      const seen = new Set<number>();
      const uniqueReleases: DiscogsTrendingRelease[] = [];

      for (const { release } of scoredReleases) {
        if (!seen.has(release.id)) {
          seen.add(release.id);
          uniqueReleases.push(release);
          if (uniqueReleases.length >= 12) break;
        }
      }

      setTrendingReleases(uniqueReleases);
      setCachedData(uniqueReleases);
    } catch {
      setError('Erreur lors du chargement des tendances');
    } finally {
      setIsLoading(false);
    }
  }, [discogsToken]);

  const loadTrending = useCallback(async () => {
    await fetchTrending(true);
    setHasLoaded(true);
  }, [fetchTrending]);

  const refresh = useCallback(async () => {
    await fetchTrending(false);
    setHasLoaded(true);
  }, [fetchTrending]);

  // On mount, only read from a warm cache — never trigger a network call
  useEffect(() => {
    const cached = getCachedData();
    if (cached && cached.length > 0) {
      setTrendingReleases(cached);
      setHasLoaded(true);
    }
  }, []);

  return {
    trendingReleases,
    isLoading,
    error,
    hasLoaded,
    loadTrending,
    refresh,
  };
}
