import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor, act } from '@testing-library/react';
import { useVinyls } from '@/hooks/useVinyls';
import { vinylApi } from '@/modules/collection/api/vinylApi';
import { RecordStatus } from '@/shared/types/vinyl';
import type { VinylRecord, PaginatedResponse } from '@/shared/types/vinyl';

vi.mock('@/modules/collection/api/vinylApi');

const mockVinyl: VinylRecord = {
  id: 1,
  title: 'Test Album',
  artist: 'Test Artist',
  year: 2020,
  status: RecordStatus.OWNED,
  addedDate: '2024-01-15T10:30:00Z',
  tracks: [],
};

const mockPaginatedResponse: PaginatedResponse<VinylRecord> = {
  data: [mockVinyl],
  meta: {
    currentPage: 1,
    totalPages: 1,
    totalItems: 1,
    itemsPerPage: 20,
  },
};

describe('useVinyls', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('fetches vinyls on demand', async () => {
    vi.mocked(vinylApi.getAll).mockResolvedValue(mockPaginatedResponse);

    const { result } = renderHook(() => useVinyls());

    expect(result.current.vinyls).toEqual([]);
    expect(result.current.isLoading).toBe(false);

    await act(async () => {
      await result.current.fetchVinyls();
    });

    await waitFor(() => {
      expect(result.current.vinyls).toEqual([mockVinyl]);
      expect(result.current.meta).toEqual(mockPaginatedResponse.meta);
    });
  });

  it('handles fetch error', async () => {
    vi.mocked(vinylApi.getAll).mockRejectedValue(new Error('Network error'));

    const { result } = renderHook(() => useVinyls());

    await act(async () => {
      await result.current.fetchVinyls();
    });

    await waitFor(() => {
      expect(result.current.error).toBeTruthy();
      expect(result.current.vinyls).toEqual([]);
    });
  });

  it('creates vinyl and updates list', async () => {
    vi.mocked(vinylApi.getAll).mockResolvedValue(mockPaginatedResponse);
    vi.mocked(vinylApi.create).mockResolvedValue(mockVinyl);

    const { result } = renderHook(() => useVinyls());

    await act(async () => {
      const created = await result.current.createVinyl({
        title: 'Test Album',
        artist: 'Test Artist',
      });
      expect(created).toEqual(mockVinyl);
    });

    expect(result.current.vinyls).toContainEqual(mockVinyl);
  });

  it('deletes vinyl and updates list', async () => {
    vi.mocked(vinylApi.getAll).mockResolvedValue(mockPaginatedResponse);
    vi.mocked(vinylApi.delete).mockResolvedValue(undefined);

    const { result } = renderHook(() => useVinyls());

    await act(async () => {
      await result.current.fetchVinyls();
    });

    expect(result.current.vinyls).toHaveLength(1);

    await act(async () => {
      await result.current.deleteVinyl(1);
    });

    expect(result.current.vinyls).toHaveLength(0);
  });

  it('toggles vinyl status', async () => {
    const toggledVinyl = { ...mockVinyl, status: RecordStatus.WISHLIST };
    vi.mocked(vinylApi.getAll).mockResolvedValue(mockPaginatedResponse);
    vi.mocked(vinylApi.toggleStatus).mockResolvedValue(toggledVinyl);

    const { result } = renderHook(() => useVinyls());

    await act(async () => {
      await result.current.fetchVinyls();
    });

    await act(async () => {
      const updated = await result.current.toggleStatus(1);
      expect(updated.status).toBe(RecordStatus.WISHLIST);
    });

    expect(result.current.vinyls[0].status).toBe(RecordStatus.WISHLIST);
  });
});
