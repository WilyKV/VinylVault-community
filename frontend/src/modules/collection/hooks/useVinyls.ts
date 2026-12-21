import { useState, useCallback, useRef, useEffect } from 'react';
import { wakePreviews } from './usePreviewQueue';
import { vinylApi } from '@/modules/collection/api/vinylApi';
import { getErrorMessage } from '@/shared/api/client';
import type {
  VinylRecord,
  CreateVinylRequest,
  UpdateVinylRequest,
  VinylFilters,
  PaginatedResponse,
} from '@/shared/types/vinyl';

interface UseVinylsReturn {
  vinyls: VinylRecord[];
  meta: PaginatedResponse<VinylRecord>['meta'] | null;
  isLoading: boolean;
  error: string | null;
  fetchVinyls: (filters?: VinylFilters) => Promise<void>;
  createVinyl: (data: CreateVinylRequest) => Promise<VinylRecord>;
  updateVinyl: (id: number, data: UpdateVinylRequest) => Promise<VinylRecord>;
  deleteVinyl: (id: number) => Promise<void>;
  toggleStatus: (id: number) => Promise<VinylRecord>;
}

export function useVinyls(): UseVinylsReturn {
  const [vinyls, setVinyls] = useState<VinylRecord[]>([]);
  const [meta, setMeta] = useState<PaginatedResponse<VinylRecord>['meta'] | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const revision = useRef(0);
  const pendingLoad = useRef<{ filters?: VinylFilters; edits: Map<number, VinylRecord> } | null>(null);
  useEffect(() => () => { revision.current++; }, []);
  const fetchVinyls = useCallback(async (filters?: VinylFilters) => {
    const request = ++revision.current;
    const edits = new Map<number, VinylRecord>();
    pendingLoad.current = { filters, edits };
    setIsLoading(true);
    setError(null);
    try {
      const response = await vinylApi.getAll(filters ?? {page: 1, limit: 100});
      if (request !== revision.current) return;
      const all = new Map(response.data.map(v => [v.id,v]));
      if (!filters && response.meta.totalPages > 1) {
        setVinyls(previous => previous.length === 0
          ? response.data.filter(vinyl => !edits.has(vinyl.id))
          : previous);
        for (let page=2; page <= response.meta.totalPages; page++) {
          const next = await vinylApi.getAll({page, limit:100});
          if (request !== revision.current) return;
          next.data.forEach(v => all.set(v.id,v));
        }
        if (all.size < response.meta.totalItems) throw new Error('Collection modifiée, recharge la liste.');
      }
      for (const [id, vinyl] of edits) {
        if (!filters || all.has(id)) all.set(id, vinyl);
      }
      setVinyls([...all.values()]);
      setMeta(response.meta);
    } catch (err) {
      if (request === revision.current) setError(getErrorMessage(err));
    } finally {
      if (request === revision.current) {
        pendingLoad.current = null;
        setIsLoading(false);
      }
    }
  }, []);

  const createVinyl = useCallback(async (data: CreateVinylRequest): Promise<VinylRecord> => {
    const vinyl = await vinylApi.create(data);
    if (data.tracks?.length) wakePreviews();
    setVinyls((prev) => [vinyl, ...prev.filter(record => record.id !== vinyl.id)]);
    if (pendingLoad.current) void fetchVinyls(pendingLoad.current.filters);
    return vinyl;
  }, [fetchVinyls]);

  const updateVinyl = useCallback(async (id: number, data: UpdateVinylRequest): Promise<VinylRecord> => {
    const vinyl = await vinylApi.update(id, data);
    if (data.tracks?.length) wakePreviews();
    pendingLoad.current?.edits.set(id, vinyl);
    setVinyls((prev) => prev.map((v) => (v.id === id ? vinyl : v)));
    return vinyl;
  }, []);

  const deleteVinyl = useCallback(async (id: number): Promise<void> => {
    await vinylApi.delete(id);
    setVinyls((prev) => prev.filter((v) => v.id !== id));
    // Removing a row can shift unseen records into pages already fetched.
    if (pendingLoad.current) void fetchVinyls(pendingLoad.current.filters);
  }, [fetchVinyls]);

  const toggleStatus = useCallback(async (id: number): Promise<VinylRecord> => {
    const vinyl = await vinylApi.toggleStatus(id);
    pendingLoad.current?.edits.set(id, vinyl);
    setVinyls((prev) => prev.map((v) => (v.id === id ? vinyl : v)));
    return vinyl;
  }, []);

  return {
    vinyls,
    meta,
    isLoading,
    error,
    fetchVinyls,
    createVinyl,
    updateVinyl,
    deleteVinyl,
    toggleStatus,
  };
}

export default useVinyls;
