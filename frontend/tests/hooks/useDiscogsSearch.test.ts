import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor, act } from '@testing-library/react';
import { useDiscogsSearch, type DiscogsSearchResult } from '@/hooks/useDiscogsSearch';
import apiClient from '@/shared/api/client';
import { communityVinylApi } from '@/modules/collection/api/communityVinylApi';

vi.mock('@/shared/api/client', () => ({
  default: {
    get: vi.fn(),
  },
}));

vi.mock('@/modules/collection/api/communityVinylApi', () => ({
  communityVinylApi: {
    findByBarcode: vi.fn(),
  },
}));

const mockSearchResult: DiscogsSearchResult = {
  id: 123,
  title: 'Pink Floyd - The Wall',
  thumb: 'https://example.com/thumb.jpg',
  year: '1979',
  label: ['Harvest'],
  format: ['Vinyl', 'LP'],
  community: { have: 50000, want: 10000 },
};

describe('useDiscogsSearch', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('initializes with empty state', () => {
    const { result } = renderHook(() => useDiscogsSearch());

    expect(result.current.searchResults).toEqual([]);
    expect(result.current.selectedRelease).toBeNull();
    expect(result.current.communityResult).toBeNull();
    expect(result.current.isSearching).toBe(false);
    expect(result.current.error).toBeNull();
  });

  it('looks up the barcode in the independent catalogue even without a Discogs connection', async () => {
    const barcode = '0123456789012';
    const release = {
      id: 17, artist: 'Artiste', title: 'Disque', barcode, year: null,
      label: 'Label', catalogueNumber: 'ABC-1', revision: 1, source: 'musicbrainz',
    };
    vi.mocked(apiClient.get).mockResolvedValue({ data: { releases: [release] } });

    const { result } = renderHook(() => useDiscogsSearch(true));
    await act(async () => result.current.searchByBarcode(barcode));

    expect(apiClient.get).toHaveBeenCalledTimes(1);
    expect(apiClient.get).toHaveBeenCalledWith('/api/catalogue/releases', { params: { barcode }, signal: undefined });
    expect(result.current.communityResult).toMatchObject({ title: 'Disque', catalogueNumber: 'ABC-1', source: 'musicbrainz' });
    expect(result.current.error).toBeNull();
  });

  it('searchByQuery returns results when found', async () => {
    vi.mocked(apiClient.get).mockResolvedValue({
      data: { results: [mockSearchResult] },
    });

    const { result } = renderHook(() => useDiscogsSearch());

    await act(async () => {
      await result.current.searchByQuery('Pink Floyd');
    });

    await waitFor(() => {
      expect(result.current.searchResults).toHaveLength(1);
      expect(result.current.searchResults[0].id).toBe(123);
      expect(result.current.isSearching).toBe(false);
      expect(result.current.error).toBeNull();
    });
  });

  it('searchByQuery does nothing if query is empty', async () => {
    const { result } = renderHook(() => useDiscogsSearch());

    await act(async () => {
      await result.current.searchByQuery('   ');
    });

    expect(apiClient.get).not.toHaveBeenCalled();
    expect(result.current.isSearching).toBe(false);
  });

  it('searchByQuery sets error when no results found', async () => {
    vi.mocked(apiClient.get).mockResolvedValue({
      data: { results: [] },
    });

    const { result } = renderHook(() => useDiscogsSearch());

    await act(async () => {
      await result.current.searchByQuery('Unknown Band XYZ');
    });

    await waitFor(() => {
      expect(result.current.error).toBeTruthy();
      expect(result.current.searchResults).toEqual([]);
    });
  });

  it('searchByQuery handles network error', async () => {
    vi.mocked(apiClient.get).mockRejectedValue(new Error('Network error'));

    const { result } = renderHook(() => useDiscogsSearch());

    await act(async () => {
      await result.current.searchByQuery('Test');
    });

    await waitFor(() => {
      expect(result.current.error).toBeTruthy();
      expect(result.current.isSearching).toBe(false);
    });
  });

  it('selectRelease fetches and sets release details', async () => {
    const mockRelease = {
      id: 123,
      title: 'Pink Floyd - The Wall',
      year: 1979,
      genres: ['Rock'],
    };

    vi.mocked(apiClient.get).mockResolvedValue({ data: mockRelease });

    const { result } = renderHook(() => useDiscogsSearch());

    await act(async () => {
      await result.current.selectRelease(mockSearchResult);
    });

    await waitFor(() => {
      expect(result.current.selectedRelease).toEqual(mockRelease);
      expect(result.current.isSearching).toBe(false);
    });
  });

  it('selectRelease sets error on failure', async () => {
    vi.mocked(apiClient.get).mockRejectedValue(new Error('Not found'));

    const { result } = renderHook(() => useDiscogsSearch());

    await act(async () => {
      await result.current.selectRelease(mockSearchResult);
    });

    await waitFor(() => {
      expect(result.current.error).toBeTruthy();
      expect(result.current.selectedRelease).toBeNull();
    });
  });

  it('reset clears all state', async () => {
    vi.mocked(apiClient.get).mockResolvedValue({
      data: { results: [mockSearchResult] },
    });

    const { result } = renderHook(() => useDiscogsSearch());

    await act(async () => {
      await result.current.searchByQuery('Pink Floyd');
    });

    expect(result.current.searchResults).toHaveLength(1);

    act(() => {
      result.current.reset();
    });

    expect(result.current.searchResults).toEqual([]);
    expect(result.current.selectedRelease).toBeNull();
    expect(result.current.communityResult).toBeNull();
    expect(result.current.error).toBeNull();
    expect(result.current.isSearching).toBe(false);
  });

  it('searchByBarcode sets error when Discogs returns nothing', async () => {
    vi.mocked(apiClient.get).mockResolvedValue({ data: { results: [] } });
    vi.mocked(communityVinylApi.findByBarcode).mockResolvedValue(null);

    const { result } = renderHook(() => useDiscogsSearch());

    await act(async () => {
      await result.current.searchByBarcode('9999999999');
    });

    await waitFor(() => {
      expect(result.current.error).toBe('Code non trouvé');
      expect(result.current.barcodeIssue).toBe('not-found');
      expect(communityVinylApi.findByBarcode).not.toHaveBeenCalled();
    });
  });

  it('rejects a QR code containing a link before contacting Discogs', async () => {
    const { result } = renderHook(() => useDiscogsSearch());

    await act(async () => result.current.searchByBarcode('https://example.com/record'));

    expect(apiClient.get).not.toHaveBeenCalled();
    expect(result.current.error).toBe('Code invalide');
    expect(result.current.barcodeIssue).toBe('invalid');
  });

  it('distinguishes a failed lookup from an unknown barcode', async () => {
    vi.mocked(apiClient.get).mockRejectedValue(new Error('Network error'));
    const { result } = renderHook(() => useDiscogsSearch());

    await act(async () => result.current.searchByBarcode('0123456789012'));

    expect(result.current.error).toBe('Recherche indisponible');
    expect(result.current.barcodeIssue).toBe('unavailable');
  });
});
