import { useState, useCallback } from 'react';
import { recordShopApi } from '@/modules/digger/api/recordShopApi';
import { getErrorMessage } from '@/shared/api/client';
import type {
  RecordShop,
  CreateRecordShopRequest,
  UpdateRecordShopRequest,
} from '@/shared/types/recordShop';

interface UseRecordShopsReturn {
  shops: RecordShop[];
  isLoading: boolean;
  error: string | null;
  fetchShops: () => Promise<void>;
  createShop: (data: CreateRecordShopRequest) => Promise<RecordShop>;
  updateShop: (id: number, data: UpdateRecordShopRequest) => Promise<RecordShop>;
  deleteShop: (id: number) => Promise<void>;
}

export function useRecordShops(): UseRecordShopsReturn {
  const [shops, setShops] = useState<RecordShop[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchShops = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await recordShopApi.getAll();
      setShops(data);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setIsLoading(false);
    }
  }, []);

  const createShop = useCallback(async (data: CreateRecordShopRequest): Promise<RecordShop> => {
    const shop = await recordShopApi.create(data);
    setShops((prev) => [shop, ...prev]);
    return shop;
  }, []);

  const updateShop = useCallback(async (id: number, data: UpdateRecordShopRequest): Promise<RecordShop> => {
    const shop = await recordShopApi.update(id, data);
    setShops((prev) => prev.map((s) => (s.id === id ? shop : s)));
    return shop;
  }, []);

  const deleteShop = useCallback(async (id: number): Promise<void> => {
    await recordShopApi.delete(id);
    setShops((prev) => prev.filter((s) => s.id !== id));
  }, []);

  return {
    shops,
    isLoading,
    error,
    fetchShops,
    createShop,
    updateShop,
    deleteShop,
  };
}

export default useRecordShops;
