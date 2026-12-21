import { createContext, useContext, useState, useEffect, useMemo, useCallback, useTransition } from 'react';
import type { ReactNode } from 'react';
import { useAuth } from '@/shared/auth/AuthContext';
import { useModal } from '@/contexts/ModalContext';
import { usePreviewQueue, wakePreviews } from '@/modules/collection/hooks/usePreviewQueue';
import { useVinyls } from '@/modules/collection/hooks/useVinyls';
import { useStats } from '@/modules/stats/hooks/useStats';
import { vinylApi } from '@/modules/collection/api/vinylApi';
import { RecordStatus, type VinylRecord, type CreateVinylRequest, type UpdateVinylRequest } from '@/shared/types/vinyl';
import type { CollectionStats } from '@/shared/types/vinyl';
import { getVinylSubscriptionError } from '@/shared/subscription/vinylQuota';

type SortBy = 'title' | 'addedDate' | 'artist' | 'estimatedPrice' | 'genre';

export interface VinylDataContextValue {
  // Raw data
  vinyls: VinylRecord[];
  isLoading: boolean;
  error: string | null;

  // Filtered views
  searchQuery: string;
  setSearchQuery: (q: string) => void;
  sortBy: SortBy;
  setSortBy: (s: SortBy) => void;
  filteredVinyls: VinylRecord[];
  ownedVinyls: VinylRecord[];
  wishlistVinyls: VinylRecord[];
  isPending: boolean;

  // CRUD operations
  fetchVinyls: () => Promise<void>;
  createVinyl: (data: CreateVinylRequest) => Promise<VinylRecord>;
  updateVinyl: (id: number, data: UpdateVinylRequest) => Promise<VinylRecord>;
  deleteVinyl: (id: number) => Promise<void>;
  toggleStatus: (id: number) => Promise<VinylRecord>;
  handleSave: (data: CreateVinylRequest) => Promise<VinylRecord>;
  handleUpdate: (id: number, data: UpdateVinylRequest) => Promise<VinylRecord>;
  handleDelete: (id: number) => Promise<void>;
  handleToggleStatus: (id: number) => Promise<void>;
  handleEnrichDeezer: (id: number) => Promise<void>;
  handleEnrichAll: () => Promise<void>;

  // Stats
  stats: CollectionStats | null;
  statsLoading: boolean;
  fetchStats: () => Promise<void>;

  // Discogs
  discogsToken: string;
}

const VinylDataContext = createContext<VinylDataContextValue | undefined>(undefined);

export function VinylDataProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const { setSubscriptionError } = useModal();
  usePreviewQueue(user?.id);
  const { vinyls, isLoading, error, fetchVinyls, createVinyl, updateVinyl, deleteVinyl, toggleStatus } = useVinyls();
  const { stats, isLoading: statsLoading, fetchStats } = useStats();

  const [searchQuery, setSearchQueryState] = useState('');
  const [sortBy, setSortByState] = useState<SortBy>('title');
  const [isPending, startFilterTransition] = useTransition();
  // Filtered search query driven by transition
  const [deferredSearch, setDeferredSearch] = useState('');
  const [deferredSort, setDeferredSort] = useState<SortBy>('title');

  const setSearchQuery = useCallback((q: string) => {
    setSearchQueryState(q);
    startFilterTransition(() => setDeferredSearch(q));
  }, [startFilterTransition]);

  const setSortBy = useCallback((s: SortBy) => {
    setSortByState(s);
    startFilterTransition(() => setDeferredSort(s));
  }, [startFilterTransition]);

  // Fetch data on mount
  useEffect(() => {
    fetchVinyls();
    fetchStats();
  }, [fetchVinyls, fetchStats]);

  const filteredVinyls = useMemo(() => {
    let filtered = [...vinyls];

    if (deferredSearch) {
      const query = deferredSearch.toLowerCase();
      filtered = filtered.filter(
        (v) =>
          v.title.toLowerCase().includes(query) ||
          v.artist.toLowerCase().includes(query) ||
          v.genre?.toLowerCase().includes(query)
      );
    }

    filtered.sort((a, b) => {
      switch (deferredSort) {
        case 'title':
          return a.title.localeCompare(b.title, 'fr', {numeric:true, sensitivity:'base'}) || a.id-b.id;
        case 'artist':
          return a.artist.localeCompare(b.artist);
        case 'estimatedPrice':
          return (b.estimatedPrice || 0) - (a.estimatedPrice || 0);
        case 'genre':
          return (a.genre || 'ZZZ').localeCompare(b.genre || 'ZZZ');
        case 'addedDate':
        default:
          return new Date(b.addedDate).getTime() - new Date(a.addedDate).getTime();
      }
    });

    return filtered;
  }, [vinyls, deferredSearch, deferredSort]);

  const ownedVinyls = useMemo(
    () => filteredVinyls.filter((v) => v.status === RecordStatus.OWNED),
    [filteredVinyls]
  );

  const wishlistVinyls = useMemo(
    () => filteredVinyls.filter((v) => v.status === RecordStatus.WISHLIST),
    [filteredVinyls]
  );

  const handleSave = useCallback(async (data: CreateVinylRequest): Promise<VinylRecord> => {
    const created = await createVinyl(data);
    await fetchStats();
    return created;
  }, [createVinyl, fetchStats]);

  const handleUpdate = useCallback(async (id: number, data: UpdateVinylRequest): Promise<VinylRecord> => {
    const updated = await updateVinyl(id, data);
    await fetchStats();
    return updated;
  }, [updateVinyl, fetchStats]);

  const handleDelete = useCallback(async (id: number): Promise<void> => {
    await deleteVinyl(id);
    await fetchStats();
  }, [deleteVinyl, fetchStats]);

  const handleToggleStatus = useCallback(async (id: number): Promise<void> => {
    try {
      await toggleStatus(id);
      await fetchStats();
    } catch (error) {
      const quota = getVinylSubscriptionError(error, vinyls.find(vinyl => vinyl.id === id)?.discogsId);
      if (!quota) throw error;
      setSubscriptionError(quota);
    }
  }, [toggleStatus, fetchStats, setSubscriptionError, vinyls]);

  const handleEnrichDeezer = useCallback(async (id: number): Promise<void> => {
    await vinylApi.enrichDeezerSingle(id);
    wakePreviews();
  }, []);

  const handleEnrichAll = useCallback(async (): Promise<void> => {
    await vinylApi.enrichDeezer(true);
    wakePreviews();
  }, []);

  const value: VinylDataContextValue = {
    vinyls,
    isLoading,
    error,
    searchQuery,
    setSearchQuery,
    sortBy,
    setSortBy,
    filteredVinyls,
    ownedVinyls,
    wishlistVinyls,
    isPending,
    fetchVinyls,
    createVinyl,
    updateVinyl,
    deleteVinyl,
    toggleStatus,
    handleSave,
    handleUpdate,
    handleDelete,
    handleToggleStatus,
    handleEnrichDeezer,
    handleEnrichAll,
    stats,
    statsLoading,
    fetchStats,
    discogsToken: user?.isConnectedToDiscogs ? 'connected-' + user.id : '',
  };

  return (
    <VinylDataContext.Provider value={value}>
      {children}
    </VinylDataContext.Provider>
  );
}

export function useVinylData(): VinylDataContextValue {
  const context = useContext(VinylDataContext);
  if (context === undefined) {
    throw new Error('useVinylData must be used within a VinylDataProvider');
  }
  return context;
}
