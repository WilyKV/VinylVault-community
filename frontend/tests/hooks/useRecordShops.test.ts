import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor, act } from '@testing-library/react';
import { useRecordShops } from '@/hooks/useRecordShops';
import { recordShopApi } from '@/modules/digger/api/recordShopApi';
import type { RecordShop } from '@/shared/types/recordShop';

vi.mock('@/modules/digger/api/recordShopApi');

const mockShop: RecordShop = {
  id: 1,
  name: 'Vinyl Paradise',
  address: '123 Music St',
  city: 'Paris',
  country: 'France',
  latitude: 48.8566,
  longitude: 2.3522,
  description: null,
  rating: null,
  specialties: null,
  website: null,
  phone: null,
  lastVisitedAt: null,
  isFavorite: false,
  visitsCount: 0,
  createdAt: '2024-01-15T10:30:00Z',
  updatedAt: '2024-01-15T10:30:00Z',
};

describe('useRecordShops', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('fetches record shops', async () => {
    vi.mocked(recordShopApi.getAll).mockResolvedValue([mockShop]);

    const { result } = renderHook(() => useRecordShops());

    await act(async () => {
      await result.current.fetchShops();
    });

    await waitFor(() => {
      expect(result.current.shops).toEqual([mockShop]);
      expect(result.current.isLoading).toBe(false);
    });
  });

  it('handles fetch error', async () => {
    vi.mocked(recordShopApi.getAll).mockRejectedValue(new Error('Network error'));

    const { result } = renderHook(() => useRecordShops());

    await act(async () => {
      await result.current.fetchShops();
    });

    await waitFor(() => {
      expect(result.current.error).toBeTruthy();
      expect(result.current.shops).toEqual([]);
    });
  });

  it('creates record shop and updates list', async () => {
    vi.mocked(recordShopApi.create).mockResolvedValue(mockShop);

    const { result } = renderHook(() => useRecordShops());

    await act(async () => {
      const created = await result.current.createShop({
        name: 'Vinyl Paradise',
        address: '123 Music St',
        city: 'Paris',
        country: 'France',
        latitude: 48.8566,
        longitude: 2.3522,
      });
      expect(created).toEqual(mockShop);
    });

    expect(result.current.shops).toContainEqual(mockShop);
  });

  it('deletes record shop and updates list', async () => {
    vi.mocked(recordShopApi.getAll).mockResolvedValue([mockShop]);
    vi.mocked(recordShopApi.delete).mockResolvedValue(undefined);

    const { result } = renderHook(() => useRecordShops());

    await act(async () => {
      await result.current.fetchShops();
    });

    await waitFor(() => {
      expect(result.current.shops).toHaveLength(1);
    });

    await act(async () => {
      await result.current.deleteShop(1);
    });

    expect(result.current.shops).toHaveLength(0);
  });

  it('updates record shop and updates list', async () => {
    const updatedShop = { ...mockShop, name: 'Updated Paradise' };
    vi.mocked(recordShopApi.getAll).mockResolvedValue([mockShop]);
    vi.mocked(recordShopApi.update).mockResolvedValue(updatedShop);

    const { result } = renderHook(() => useRecordShops());

    await act(async () => {
      await result.current.fetchShops();
    });

    await waitFor(() => {
      expect(result.current.shops).toHaveLength(1);
    });

    await act(async () => {
      const updated = await result.current.updateShop(1, { name: 'Updated Paradise' });
      expect(updated.name).toBe('Updated Paradise');
    });

    expect(result.current.shops[0].name).toBe('Updated Paradise');
  });
});
