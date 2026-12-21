import { useState, useEffect, useCallback, useRef } from 'react';
import type { CollectionStats } from '@/shared/types/vinyl';
import apiClient from '@/shared/api/client';

interface DiscogsSearchResult {
  id: number;
  title: string;
  thumb: string;
  year?: string;
  label?: string[];
  genre?: string[];
  format?: string[];
  community?: {
    want: number;
    have: number;
  };
}

interface RecommendedRelease extends DiscogsSearchResult {
  score: number;
}

interface UseDiscogsRecommendationsReturn {
  recommendations: RecommendedRelease[];
  isLoading: boolean;
  error: string | null;
  hasLoaded: boolean;
  loadRecommendations: () => void;
  refresh: () => void;
}

const CACHE_KEY = 'vinylvault_recommendations';
const CACHE_DURATION = 30 * 60 * 1000; // 30 minutes

interface CachedData {
  recommendations: RecommendedRelease[];
  timestamp: number;
}

function getCachedRecommendations(cacheKey: string): RecommendedRelease[] | null {
  try {
    const cached = sessionStorage.getItem(cacheKey);
    if (!cached) return null;

    const { recommendations: cachedRecs, timestamp }: CachedData = JSON.parse(cached);
    if (Date.now() - timestamp > CACHE_DURATION) return null;

    return cachedRecs;
  } catch {
    return null;
  }
}

export function useDiscogsRecommendations(
  discogsToken?: string,
  stats?: CollectionStats,
  userVinylIds?: number[]
): UseDiscogsRecommendationsReturn {
  const account = discogsToken?.match(/^connected-([0-9]+)$/)?.[1];
  const cacheKey = `${CACHE_KEY}_${account || 'none'}`;
  const [recommendations, setRecommendations] = useState<RecommendedRelease[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hasLoaded, setHasLoaded] = useState(false);
  const userVinylIdsRef = useRef(userVinylIds);

  // Update ref when userVinylIds changes
  useEffect(() => {
    userVinylIdsRef.current = userVinylIds;
  }, [userVinylIds]);

  const fetchRecommendations = useCallback(async () => {
    if (!discogsToken || !stats) return;

    // Check cache first
    try {
      const cached = sessionStorage.getItem(cacheKey);
      if (cached) {
        const { recommendations: cachedRecs, timestamp }: CachedData = JSON.parse(cached);
        if (Date.now() - timestamp < CACHE_DURATION) {
          setRecommendations(cachedRecs);
          setIsLoading(false);
          return;
        }
      }
    } catch (err) {
      console.warn('Cache read failed:', err);
    }

    setIsLoading(true);
    setError(null);

    try {
      const results: DiscogsSearchResult[] = [];
      const seenIds = new Set<number>(userVinylIdsRef.current || []);

      // Extract one genre and one artist
      const topGenres = stats.topGenres.slice(0, 1).map(g => g.name);
      const topArtists = stats.topArtists.slice(0, 1).map(a => a.name);

      // Search by genres
      for (const genre of topGenres) {
        try {
          const response = await apiClient.get('/api/discogs-proxy/search', {
            params: {
              style: genre,
              type: 'release',
              format: 'Vinyl',
              per_page: 10,
              sort: 'want',
              sort_order: 'desc',
            },
          });
          results.push(...(response.data.results || []));
        } catch (err) {
          if ((err as { response?: { status?: number } }).response?.status === 429) throw err;
        }
      }

      // Search by artists
      for (const artist of topArtists) {
        try {
          const response = await apiClient.get('/api/discogs-proxy/search', {
            params: {
              artist,
              type: 'release',
              format: 'Vinyl',
              per_page: 10,
              sort: 'want',
              sort_order: 'desc',
            },
          });
          results.push(...(response.data.results || []));
        } catch (err) {
          if ((err as { response?: { status?: number } }).response?.status === 429) throw err;
        }
      }

      // Deduplicate and filter out vinyls already in collection
      const uniqueResults = new Map<number, DiscogsSearchResult>();
      results.forEach((result) => {
        if (!seenIds.has(result.id) && !uniqueResults.has(result.id)) {
          uniqueResults.set(result.id, result);
        }
      });

      // Score and sort by engagement
      const scored: RecommendedRelease[] = Array.from(uniqueResults.values())
        .map((result) => ({
          ...result,
          score: (result.community?.want || 0) * 2 + (result.community?.have || 0),
        }))
        .sort((a, b) => b.score - a.score)
        .slice(0, 12);

      setRecommendations(scored);

      // Cache the results
      try {
        const cacheData: CachedData = {
          recommendations: scored,
          timestamp: Date.now(),
        };
        sessionStorage.setItem(cacheKey, JSON.stringify(cacheData));
      } catch (err) {
        console.warn('Cache write failed:', err);
      }
    } catch (err) {
      console.error('Error fetching recommendations:', err);
      setError('Impossible de charger les recommandations');
    } finally {
      setIsLoading(false);
    }
  }, [discogsToken, stats, cacheKey]);

  // On mount, only read from a warm cache — never trigger a network call
  useEffect(() => {
    const cached = getCachedRecommendations(cacheKey);
    setRecommendations([]);
    setHasLoaded(false);
    if (cached && cached.length > 0) {
      setRecommendations(cached);
      setHasLoaded(true);
    }
  }, [cacheKey]);

  const loadRecommendations = useCallback(() => {
    fetchRecommendations();
    setHasLoaded(true);
  }, [fetchRecommendations]);

  const refresh = useCallback(() => {
    sessionStorage.removeItem(cacheKey);
    fetchRecommendations();
    setHasLoaded(true);
  }, [fetchRecommendations, cacheKey]);

  return {
    recommendations,
    isLoading,
    error,
    hasLoaded,
    loadRecommendations,
    refresh,
  };
}
