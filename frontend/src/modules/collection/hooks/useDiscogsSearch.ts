import type { CommunityVinylResult } from '../api/communityVinylApi';
import { useState, useCallback } from 'react';
import apiClient from '@/shared/api/client';
import { catalogueApi, type CatalogueRelease } from '@/shared/api/catalogueApi';

export interface DiscogsSearchResult {
  id: number;
  title: string;
  thumb: string;
  year?: string;
  label?: string[];
  barcode?: string[];
  format?: string[];
  country?: string;
  community?: {
    have: number;
    want: number;
  };
}

export interface DiscogsVideo {
  uri: string;
  title: string;
  description?: string;
  duration?: number;
  embed?: boolean;
}

export interface DiscogsRelease {
  id: number;
  title: string;
  artists?: Array<{ name: string }>;
  year?: number;
  labels?: Array<{ name: string }>;
  genres?: string[];
  styles?: string[];
  images?: Array<{ uri: string }>;
  tracklist?: Array<{ position: string; title: string; duration: string }>;
  lowest_price?: number;
  identifiers?: Array<{ type: string; value: string }>;
  videos?: DiscogsVideo[];
  community?: {
    rating: { average: number; count: number };
    have: number;
    want: number;
  };
  num_for_sale?: number;
}

export type BarcodeIssue = 'invalid' | 'not-found' | 'unavailable';

const barcodeIssueMessages: Record<BarcodeIssue, string> = {
  invalid: 'Code invalide',
  'not-found': 'Code non trouvé',
  unavailable: 'Recherche indisponible',
};

interface UseDiscogsSearchReturn {
  searchResults: DiscogsSearchResult[];
  selectedRelease: DiscogsRelease | null;
  communityResult: CommunityVinylResult | null;
  catalogueMatches: CatalogueRelease[];
  selectCatalogueRelease: (release: CatalogueRelease) => void;
  isSearching: boolean;
  error: string | null;
  barcodeIssue: BarcodeIssue | null;
  searchByQuery: (query: string) => Promise<void>;
  searchByBarcode: (barcode: string) => Promise<void>;
  selectRelease: (result: DiscogsSearchResult) => Promise<void>;
  reset: () => void;
}

/**
 * Filter and deduplicate search results - keep most reliable ones
 */
function filterAndDeduplicateResults(results: DiscogsSearchResult[]): DiscogsSearchResult[] {
  if (results.length <= 1) return results;

  // Score each result for reliability
  const scoredResults = results.map(result => {
    let score = 0;
    if (result.thumb) score += 10;
    if (result.year) score += 5;
    if (result.label && result.label.length > 0) score += 5;
    if (result.community) {
      score += Math.min(result.community.have / 100, 20);
      score += Math.min(result.community.want / 50, 10);
    }
    if (result.format) {
      const formatStr = result.format.join(' ').toLowerCase();
      if (formatStr.includes('vinyl') || formatStr.includes('lp') || formatStr.includes('12"')) {
        score += 15;
      }
    }
    return { result, score };
  });

  scoredResults.sort((a, b) => b.score - a.score);

  // Deduplicate by normalized title
  const normalizeTitle = (title: string) =>
    title.toLowerCase()
      .replace(/\([^)]*\)/g, '')
      .replace(/\[[^\]]*\]/g, '')
      .replace(/[^a-z0-9]/g, '')
      .trim();

  const seen = new Set<string>();
  const deduplicated: DiscogsSearchResult[] = [];

  for (const { result } of scoredResults) {
    const normalizedTitle = normalizeTitle(result.title);
    let isDuplicate = false;

    for (const seenTitle of seen) {
      if (normalizedTitle.includes(seenTitle) || seenTitle.includes(normalizedTitle)) {
        isDuplicate = true;
        break;
      }
      if (normalizedTitle.length > 5 && seenTitle.length > 5) {
        const shorter = normalizedTitle.length < seenTitle.length ? normalizedTitle : seenTitle;
        const longer = normalizedTitle.length < seenTitle.length ? seenTitle : normalizedTitle;
        if (longer.startsWith(shorter.substring(0, Math.floor(shorter.length * 0.7)))) {
          isDuplicate = true;
          break;
        }
      }
    }

    if (!isDuplicate) {
      seen.add(normalizedTitle);
      deduplicated.push(result);
    }
  }

  return deduplicated.slice(0, 8);
}

/**
 * Hook for searching Discogs releases via backend proxy
 */
export function useDiscogsSearch(catalogueBeta = false): UseDiscogsSearchReturn {
  const [searchResults, setSearchResults] = useState<DiscogsSearchResult[]>([]);
  const [selectedRelease, setSelectedRelease] = useState<DiscogsRelease | null>(null);
  const [communityResult, setCommunityResult] = useState<CommunityVinylResult | null>(null);
  const [catalogueMatches, setCatalogueMatches] = useState<CatalogueRelease[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [error, setError] = useState<{ message: string; barcodeIssue?: BarcodeIssue } | null>(null);

  const reset = useCallback(() => {
    setSearchResults([]);
    setSelectedRelease(null);
    setCommunityResult(null);
    setCatalogueMatches([]);
    setError(null);
    setIsSearching(false);
  }, []);

  const searchByQuery = useCallback(async (query: string) => {
    if (!query.trim()) return;

    setIsSearching(true);
    setError(null);
    setSearchResults([]);

    try {
      const response = await apiClient.get('/api/discogs-proxy/search', {
        params: {
          q: query,
          type: 'release',
          format: 'Vinyl',
          country: 'Europe',
          per_page: 20,
        },
      });

      const data = response.data;
      if (data.results?.length > 0) {
        setSearchResults(filterAndDeduplicateResults(data.results));
      } else {
        setError({ message: 'Aucun résultat trouvé' });
      }
    } catch {
      setError({ message: 'Erreur lors de la recherche' });
    } finally {
      setIsSearching(false);
    }
  }, []);

  const selectCatalogueRelease = useCallback((release: CatalogueRelease) => {
    setCatalogueMatches([]);
    setCommunityResult({
      id: release.id,
      title: release.title,
      artist: release.artist,
      barcode: release.barcode ?? '',
      year: release.year ?? undefined,
      label: release.label ?? undefined,
      genre: release.genre ?? undefined,
      catalogueNumber: release.catalogueNumber,
      editionCountry: release.editionCountry,
      recordSize: release.recordSize,
      source: release.source,
      sourceReference: release.sourceReference,
      shopPriceCents: release.shopPriceCents,
      shopName: release.shopName,
      createdAt: '',
    });
  }, []);

  const searchByBarcode = useCallback(async (barcode: string) => {
    reset();
    if (!/^[0-9]{8,14}$/.test(barcode)) {
      setError({ message: barcodeIssueMessages.invalid, barcodeIssue: 'invalid' });
      return;
    }
    setIsSearching(true);

    try {
      if (catalogueBeta) {
        const releases = await catalogueApi.search({ barcode });
        if (releases.length === 1) {
          selectCatalogueRelease(releases[0]);
        } else if (releases.length > 1) {
          setCatalogueMatches(releases);
        } else {
          setError({ message: barcodeIssueMessages['not-found'], barcodeIssue: 'not-found' });
        }
        return;
      }

      // Progressive search: Europe → Worldwide → No format filter
      const searchParams = [
        { barcode, type: 'release', format: 'Vinyl', country: 'Europe', per_page: 15 },
        { barcode, type: 'release', format: 'Vinyl', per_page: 20 },
        { barcode, type: 'release', per_page: 20 },
      ];

      for (const params of searchParams) {
        const response = await apiClient.get('/api/discogs-proxy/search', { params });

        const data = response.data;
        if (data.results?.length > 0) {
          const filtered = filterAndDeduplicateResults(data.results);
          setSearchResults(filtered);
          return;
        }
      }

      setError({ message: barcodeIssueMessages['not-found'], barcodeIssue: 'not-found' });
    } catch {
      setError({ message: barcodeIssueMessages.unavailable, barcodeIssue: 'unavailable' });
    } finally {
      setIsSearching(false);
    }
  }, [catalogueBeta, reset, selectCatalogueRelease]);

  const selectRelease = useCallback(async (result: DiscogsSearchResult) => {
    setIsSearching(true);
    setError(null);

    try {
      const response = await apiClient.get(`/api/discogs-proxy/releases/${result.id}`);
      const data: DiscogsRelease = response.data;
      setSelectedRelease(data);
    } catch {
      setError({ message: 'Impossible de récupérer les détails' });
    } finally {
      setIsSearching(false);
    }
  }, []);

  return {
    searchResults,
    selectedRelease,
    communityResult,
    catalogueMatches,
    selectCatalogueRelease,
    isSearching,
    error: error?.message ?? null,
    barcodeIssue: error?.barcodeIssue ?? null,
    searchByQuery,
    searchByBarcode,
    selectRelease,
    reset,
  };
}
