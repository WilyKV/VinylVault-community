import { useState, useTransition, lazy, Suspense } from 'react';
import { Search, LayoutGrid, FolderOpen, Sparkles, Disc3, AlertTriangle } from 'lucide-react';
import { useVinylData } from '@/contexts/VinylDataContext';
import { useModal } from '@/contexts/ModalContext';
import { VinylCard } from '@/modules/collection/components/VinylCard';
import type { VinylRecord } from '@/shared/types/vinyl';

import { useAuth } from '@/shared/auth/AuthContext';
const VinylDial = lazy(() => import('../components/VinylDial'));
const CollectionSpaceManager = lazy(() =>
  import('@/modules/collection/components/CollectionSpaceManager').then(m => ({ default: m.CollectionSpaceManager }))
);

interface VinylListViewProps {
  vinyls: VinylRecord[];
  emptyMessage: string;
  showViewToggle?: boolean;
  showAiChatButton?: boolean;
  collectionViewMode?: 'grid' | 'spaces';
  onViewModeChange?: (mode: 'grid' | 'spaces') => void;
}

export function VinylListView({
  vinyls,
  emptyMessage,
  showViewToggle = false,
  showAiChatButton = false,
  collectionViewMode = 'grid',
  onViewModeChange,
}: VinylListViewProps) {
  const {
    searchQuery,
    setSearchQuery,
    sortBy,
    setSortBy,
    isLoading,
    error,
    fetchVinyls,
    handleDelete,
    handleToggleStatus,
    handleUpdate,
  } = useVinylData();

  const { user } = useAuth();
  const storageKey = 'vinylvault:view:' + user?.id;
  const [preferences, setPreferences] = useState<Record<string, boolean>>({});
  let dial = preferences[storageKey];
  if (dial === undefined) {
    try { dial = localStorage.getItem(storageKey) !== 'grid'; } catch { dial = true; }
  }
  const spaces = showViewToggle && collectionViewMode === 'spaces';
  const selectView = (value: boolean) => {
    onViewModeChange?.('grid');
    setPreferences(prev => ({...prev, [storageKey]: value}));
    try { localStorage.setItem(storageKey, value ? 'dial' : 'grid'); } catch { /* session only */ }
  };
  const { openModal, setSelectedVinyl, showToast } = useModal();

  const [, startFilterTransition] = useTransition();

  const handleSearchChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const v = e.target.value;
    startFilterTransition(() => setSearchQuery(v));
  };

  const handleSortChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const v = e.target.value as typeof sortBy;
    startFilterTransition(() => setSortBy(v));
  };

  const handleView = (vinyl: VinylRecord) => {
    setSelectedVinyl(vinyl);
    openModal('detail');
  };

  const handleRatingChange = async (id: number, rating: number | undefined) => {
    try {
      await handleUpdate(id, { rating });
    } catch {
      showToast('Erreur lors de la mise à jour de la note', 'error');
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row gap-4 items-stretch sm:items-center">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-slate-400" />
          <input
            type="text" aria-label="Rechercher un vinyle"
            value={searchQuery}
            onChange={handleSearchChange}
            placeholder="Rechercher par titre, artiste, genre..."
            className="w-full pl-10 pr-4 py-2 bg-slate-800 border border-slate-700 rounded-lg text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-amber-500"
          />
        </div>
        <div className="flex flex-wrap gap-2 items-center">
          <div className="flex rounded-lg bg-slate-800 p-1 gap-1" role="group" aria-label="Affichage">
            {[{name:'Molette', icon:Disc3}, {name:'Grille', icon:LayoutGrid}, ...(showViewToggle ? [{name:'Espaces',icon:FolderOpen}] : [])].map(({name,icon:Icon},i) =>
              <button key={name} type="button" aria-pressed={spaces ? i===2 : i===(dial ? 0 : 1)}
                className="flex items-center gap-1 px-2 py-2 text-sm rounded-md text-slate-300 aria-pressed:bg-amber-400 aria-pressed:text-slate-950"
                onClick={()=>i===2 ? onViewModeChange?.('spaces') : selectView(i===0)}>
                <Icon size={16}/>{name}
              </button>)}
          </div>
          {showAiChatButton && (
            <button
              onClick={() => openModal('aiChat')}
              className="flex items-center gap-2 px-4 py-2 bg-purple-600 hover:bg-purple-700 text-white rounded-lg transition-colors"
              title="Assistant IA musical"
            >
              <Sparkles className="w-4 h-4" />
              <span className="hidden sm:inline">Assistant IA</span>
            </button>
          )}
          <select aria-label="Trier par"
            value={sortBy}
            onChange={handleSortChange}
            className="px-4 py-2 bg-slate-800 border border-slate-700 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-amber-500"
          >
            <option value="title">Titre A-Z</option>
            <option value="addedDate">Date d'ajout</option>
            <option value="artist">Artiste</option>
            <option value="genre">Genre</option>
            <option value="estimatedPrice">Valeur</option>
          </select>
        </div>
      </div>

      {isLoading && vinyls.length > 0 && (
        <p role="status" className="text-sm text-slate-400">Chargement des autres vinyles…</p>
      )}
      {!isLoading && error && (
        <div className="flex flex-wrap items-center gap-3 rounded-lg bg-amber-900/30 p-3" role="alert">
          <AlertTriangle className="h-5 w-5 shrink-0 text-amber-500" aria-hidden="true" />
          <p>Le chargement des vinyles a été interrompu.</p>
          <button
            type="button"
            onClick={() => fetchVinyls()}
            className="rounded-lg bg-amber-600 px-4 py-2 text-white hover:bg-amber-700"
          >
            Réessayer
          </button>
        </div>
      )}
      {isLoading && vinyls.length === 0 ? (
        <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-4">
          {[...Array(12)].map((_, i) => (
            <div key={i} className="bg-slate-800 rounded-xl animate-pulse">
              <div className="aspect-square bg-slate-700 rounded-t-xl" />
              <div className="p-4 space-y-2">
                <div className="h-4 bg-slate-700 rounded w-3/4" />
                <div className="h-3 bg-slate-700 rounded w-1/2" />
              </div>
            </div>
          ))}
        </div>
      ) : vinyls.length === 0 && error ? null : vinyls.length === 0 ? (
        <div className="text-center py-12">
          <Disc3 className="w-16 h-16 text-slate-600 mx-auto mb-4" />
          <p className="text-slate-400">
            {searchQuery ? 'Aucun vinyle ne correspond à votre recherche' : emptyMessage}
          </p>
          <button
            onClick={() => openModal('scan')}
            className="mt-4 px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white rounded-lg transition-colors"
          >
            Ajouter votre premier vinyle
          </button>
        </div>
      ) : spaces ? (
        <Suspense fallback={<div className="flex justify-center py-20"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-amber-500" /></div>}>
          <CollectionSpaceManager
            vinyls={vinyls}
            onViewVinyl={handleView}
            onDeleteVinyl={handleDelete}
            onToggleStatus={handleToggleStatus}
            onVinylMoved={fetchVinyls}
            onRatingChange={handleRatingChange}
          />
        </Suspense>
      ) : dial ? (
        <Suspense fallback={<p role="status">Chargement de la molette…</p>}>
          <VinylDial key={sortBy + searchQuery} records={vinyls} sort={sortBy} onView={handleView}/>
        </Suspense>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-4">
          {vinyls.map((vinyl) => (
            <VinylCard
              key={vinyl.id}
              record={vinyl}
              onView={handleView}
              onDelete={handleDelete}
              onToggleStatus={handleToggleStatus}
              onRatingChange={handleRatingChange}
            />
          ))}
        </div>
      )}
    </div>
  );
}
