import { useState, useCallback, useRef, useEffect } from 'react';
import { X, Search, Loader2, Plus, Check, AlertCircle, Layers, Archive, Heart } from 'lucide-react';
import apiClient from '@/shared/api/client';
import { notify } from '@/shared/ui/globalToast';
import { DiscogsCredit } from '@/shared/ui/DiscogsCredit';
import { isVinylQuotaError } from '@/shared/subscription/vinylQuota';
import type { CreateVinylRequest, VinylRecord } from '@/shared/types/vinyl';
import { RecordStatus } from '@/shared/types/vinyl';
import type { DiscogsSearchResult, DiscogsRelease } from '@/modules/collection/hooks/useDiscogsSearch';

interface MassAddVinylModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSaved: () => void;
  onSave: (vinyl: CreateVinylRequest) => Promise<VinylRecord>;
}

type ResultStatus = 'idle' | 'adding' | 'added' | 'duplicate' | 'error';

interface EnrichedResult extends DiscogsSearchResult {
  status: ResultStatus;
  duplicateIn?: 'collection' | 'wishlist' | 'both';
}

function buildVinylRequest(release: DiscogsRelease, destination: RecordStatus): CreateVinylRequest {
  const artistName = release.artists?.map(a => a.name.replace(/ \(\d+\)$/, '')).join(', ') || 'Artiste inconnu';
  const barcode = release.identifiers?.find(i => i.type === 'Barcode')?.value;

  return {
    title: release.title || 'Sans titre',
    artist: artistName,
    year: release.year,
    label: release.labels?.[0]?.name,
    genre: [...(release.genres || []), ...(release.styles || [])].slice(0, 3).join(', ') || undefined,
    coverUrl: release.images?.[0]?.uri,
    estimatedPrice: release.lowest_price,
    discogsId: release.id,
    barcode,
    status: destination,
    tracks: release.tracklist
      ?.filter(t => t.title && t.position)
      .map(t => ({ position: t.position, title: t.title, duration: t.duration || undefined })),
  };
}

export function MassAddVinylModal({ isOpen, onClose, onSave, onSaved }: MassAddVinylModalProps) {
  const [destination, setDestination] = useState<RecordStatus>(RecordStatus.OWNED);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<EnrichedResult[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [addedCount, setAddedCount] = useState(0);
  const [isBatchAdding, setIsBatchAdding] = useState(false);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout>>(undefined);

  const search = useRef<AbortController | null>(null);
  useEffect(() => () => {
    search.current?.abort();
    if (debounceRef.current) clearTimeout(debounceRef.current);
  }, [isOpen]);

  // Reset on close
  useEffect(() => {
    if (!isOpen) {
      setQuery('');
      setResults([]);
      setSelected(new Set());
      setAddedCount(0);
      setSearchError(null);
      setIsBatchAdding(false);
    }
  }, [isOpen]);

  // Focus search input on open
  useEffect(() => {
    if (isOpen) {
      setTimeout(() => searchInputRef.current?.focus(), 100);
    }
  }, [isOpen]);

  // Routes mass-add feedback through the single global toast host, which is
  // mounted above this modal in the tree so its toasts stack over the overlay.
  const showBanner = useCallback((message: string, type: 'success' | 'duplicate' | 'error') => {
    notify(message, type === 'duplicate' ? 'warning' : type);
  }, []);

  const doSearch = useCallback(async (q: string) => {
    if (q.trim().length < 3) return;
    search.current?.abort();
    const controller = new AbortController();
    search.current = controller;
    const { signal } = controller;
    setIsSearching(true);
    setSearchError(null);
    setSelected(new Set());

    try {
      const response = await apiClient.get('/api/discogs-proxy/search', {
        signal,
        params: { q: q.trim(), type: 'release', format: 'Vinyl', per_page: 20 },
      });

      if (signal.aborted) return;
      const rawResults: DiscogsSearchResult[] = response.data.results || [];
      if (rawResults.length === 0) {
        setSearchError('Aucun résultat trouvé');
        setResults([]);
        return;
      }

      const ids = [...new Set(rawResults.map(r => r.id))].join(',');
      const { data } = await apiClient.get<Record<number, Partial<Record<RecordStatus, boolean>>>>(
        '/api/vinyls/duplicates', { params: { ids }, signal }
      );
      if (signal.aborted) return;
      setResults(rawResults.map((r): EnrichedResult => {
        const owned = data[r.id]?.[RecordStatus.OWNED];
        const wished = data[r.id]?.[RecordStatus.WISHLIST];
        if (!owned && !wished) return { ...r, status: 'idle' };
        return { ...r, status: 'duplicate', duplicateIn: owned ? (wished ? 'both' : 'collection') : 'wishlist' };
      }));
    } catch {
      if (signal.aborted) return;
      setSearchError('Recherche ou vérification des doublons indisponible. Réessaie dans un instant.');
      setResults([]);
    } finally {
      if (!signal.aborted) setIsSearching(false);
    }
  }, []);

  const handleSearchInput = useCallback((value: string) => {
    search.current?.abort();
    setIsSearching(false);
    setResults([]);
    setQuery(value);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    if (value.trim().length >= 3) {
      debounceRef.current = setTimeout(() => doSearch(value), 500);
    }
  }, [doSearch]);

  const handleSearchSubmit = useCallback((e: React.FormEvent) => {
    e.preventDefault();
    if (debounceRef.current) clearTimeout(debounceRef.current);
    doSearch(query);
  }, [doSearch, query]);

  const isDuplicateForDestination = useCallback((r: EnrichedResult): boolean => {
    if (r.status !== 'duplicate') return false;
    if (r.duplicateIn === 'both') return true;
    if (destination === RecordStatus.OWNED && r.duplicateIn === 'collection') return true;
    if (destination === RecordStatus.WISHLIST && r.duplicateIn === 'wishlist') return true;
    return false;
  }, [destination]);

  const addSingleVinyl = useCallback(async (result: EnrichedResult): Promise<boolean | 'limited' | 'quota'> => {
    // Fetch full release details
    try {
      const response = await apiClient.get(`/api/discogs-proxy/releases/${result.id}`);
      const release: DiscogsRelease = response.data;
      const vinylData = buildVinylRequest(release, destination);
      await onSave(vinylData);
      return true;
    } catch (error) {
      if (isVinylQuotaError(error)) return 'quota';
      return (error as { response?: { status?: number } }).response?.status === 429 ? 'limited' : false;
    }
  }, [destination, onSave]);

  const handleQuickAdd = useCallback(async (index: number) => {
    const result = results[index];
    if (!result || isDuplicateForDestination(result) || ['added', 'adding'].includes(result.status)) return;

    setResults(prev => prev.map((r, i) => i === index ? { ...r, status: 'adding' } : r));

    const success = await addSingleVinyl(result);
    if (success === true) {
      setResults(prev => prev.map((r, i) => i === index ? { ...r, status: 'added' } : r));
      onSaved();
      setAddedCount(c => c + 1);
      setSelected(prev => { const next = new Set(prev); next.delete(result.id); return next; });
      const [artist] = result.title.split(' - ');
      showBanner(`${artist || result.title} ajouté !`, 'success');
    } else if (success === 'quota') {
      setResults(prev => prev.map((r, i) => i === index ? result : r));
    } else {
      setResults(prev => prev.map((r, i) => i === index ? { ...r, status: 'error' } : r));
      showBanner('Erreur lors de l\'ajout', 'error');
    }
  }, [results, addSingleVinyl, showBanner, isDuplicateForDestination, onSaved]);

  const handleBatchAdd = useCallback(async () => {
    const selectedResults = results
      .map((r, i) => ({ r, i }))
      .filter(({ r }) => selected.has(r.id) && !isDuplicateForDestination(r) && !['adding', 'added'].includes(r.status));

    if (selectedResults.length === 0) return;
    setIsBatchAdding(true);

    let successCount = 0;
    const remaining = new Set(selectedResults.map(({ r }) => r.id));
    for (const { r, i } of selectedResults) {
      setResults(prev => prev.map((res, idx) => idx === i ? { ...res, status: 'adding' } : res));

      const success = await addSingleVinyl(r);
      if (success === true) {
        setResults(prev => prev.map((res, idx) => idx === i ? { ...res, status: 'added' } : res));
        remaining.delete(r.id);
        successCount++;
      } else {
        if (success === 'limited' || success === 'quota') {
          setResults(prev => prev.map((res, idx) => idx === i ? r : res));
          break;
        }
        setResults(prev => prev.map((res, idx) => idx === i ? { ...res, status: 'error' } : res));
      }
    }

    if (successCount) onSaved();
    setAddedCount(c => c + successCount);
    setSelected(remaining);
    setIsBatchAdding(false);
    if (remaining.size) {
      showBanner(`${successCount} ajout(s), ${remaining.size} à reprendre. La sélection est conservée.`, 'error');
      return;
    }
    showBanner(`${successCount} vinyle${successCount > 1 ? 's' : ''} ajouté${successCount > 1 ? 's' : ''} !`, 'success');
  }, [results, selected, addSingleVinyl, showBanner, isDuplicateForDestination, onSaved]);

  const toggleSelect = useCallback((id: number) => {
    setSelected(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const selectableCount = results.filter(r => selected.has(r.id) && !isDuplicateForDestination(r) && !['adding', 'added'].includes(r.status)).length;

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/70 z-50 flex items-end sm:items-center justify-center">
      <div className="bg-slate-800 w-full sm:max-w-2xl sm:rounded-xl max-h-[90vh] flex flex-col rounded-t-xl">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-slate-700">
          <div className="flex items-center gap-2">
            <Layers className="w-5 h-5 text-amber-500" />
            <h2 className="text-lg font-semibold text-white">Ajout en masse</h2>
            {addedCount > 0 && (
              <span className="text-xs bg-emerald-600/20 text-emerald-400 px-2 py-0.5 rounded-full">
                {addedCount} ajouté{addedCount > 1 ? 's' : ''}
              </span>
            )}
          </div>
          <button onClick={onClose} className="p-1.5 hover:bg-slate-700 rounded-lg transition-colors" aria-label="Fermer">
            <X className="w-5 h-5 text-slate-400" />
          </button>
        </div>

        {/* Destination toggle */}
        <div className="flex gap-2 px-4 pt-3">
          <button
            disabled={isBatchAdding}
            onClick={() => setDestination(RecordStatus.OWNED)}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
              destination === RecordStatus.OWNED
                ? 'bg-amber-600 text-white'
                : 'bg-slate-700 text-slate-300 hover:bg-slate-600'
            }`}
          >
            <Archive className="w-4 h-4" />
            Collection
          </button>
          <button
            disabled={isBatchAdding}
            onClick={() => setDestination(RecordStatus.WISHLIST)}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
              destination === RecordStatus.WISHLIST
                ? 'bg-pink-600 text-white'
                : 'bg-slate-700 text-slate-300 hover:bg-slate-600'
            }`}
          >
            <Heart className="w-4 h-4" />
            Souhaits
          </button>
        </div>

        {/* Search */}
        <form onSubmit={handleSearchSubmit} className="flex gap-2 px-4 py-3">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              disabled={isBatchAdding}
              ref={searchInputRef}
              type="text"
              value={query}
              onChange={(e) => handleSearchInput(e.target.value)}
              placeholder="Rechercher un artiste, album..."
              className="w-full pl-9 pr-4 py-2 bg-slate-700 border border-slate-600 rounded-lg text-white placeholder-slate-400 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
            />
          </div>
          <button
            type="submit"
            disabled={isBatchAdding || isSearching || query.trim().length < 3}
            className="px-4 py-2 bg-amber-600 hover:bg-amber-700 disabled:opacity-50 disabled:cursor-not-allowed text-white rounded-lg text-sm font-medium transition-colors"
          >
            {isSearching ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Chercher'}
          </button>
        </form>

        {/* Results */}
        <div className="flex-1 overflow-y-auto px-4 pb-4 space-y-1.5 min-h-0">
          {isSearching && results.length === 0 && (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="w-6 h-6 text-amber-500 animate-spin" />
            </div>
          )}

          {searchError && (
            <div className="flex items-center gap-2 py-8 justify-center text-slate-400">
              <AlertCircle className="w-5 h-5" />
              <span className="text-sm">{searchError}</span>
            </div>
          )}

          {results.map((result, index) => {
            const isDisabledDuplicate = isDuplicateForDestination(result);
            const isAdded = result.status === 'added';
            const isAdding = result.status === 'adding';
            const isError = result.status === 'error';
            const canSelect = !isBatchAdding && !isDisabledDuplicate && !isAdded && !isAdding;
            const [artist, ...titleParts] = result.title.split(' - ');
            const title = titleParts.join(' - ') || artist;
            const displayArtist = titleParts.length > 0 ? artist : '';

            return (
              <div
                key={result.id}
                className={`flex items-center gap-3 p-2.5 rounded-lg transition-colors ${
                  isAdded ? 'bg-emerald-900/20 border border-emerald-700/30'
                  : isDisabledDuplicate ? 'bg-slate-800/50 opacity-60'
                  : isError ? 'bg-red-900/20 border border-red-700/30'
                  : 'bg-slate-700/50 hover:bg-slate-700'
                }`}
              >
                {/* Checkbox */}
                <button
                  onClick={() => canSelect && toggleSelect(result.id)}
                  disabled={!canSelect}
                  className={`w-5 h-5 rounded border flex-shrink-0 flex items-center justify-center transition-colors ${
                    isAdded ? 'bg-emerald-600 border-emerald-600'
                    : !canSelect ? 'border-slate-600 bg-slate-800 cursor-not-allowed'
                    : selected.has(result.id) ? 'bg-amber-600 border-amber-600'
                    : 'border-slate-500 hover:border-amber-500'
                  }`}
                >
                  {(isAdded || selected.has(result.id)) && <Check className="w-3 h-3 text-white" />}
                </button>

                {/* Thumbnail */}
                <div className="w-10 h-10 rounded bg-slate-600 flex-shrink-0 overflow-hidden">
                  {result.thumb ? (
                    <img src={result.thumb} alt="" className="w-full h-full object-cover" />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-slate-500">
                      <Layers className="w-4 h-4" />
                    </div>
                  )}
                </div>

                {/* Info */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-1.5">
                    {displayArtist && (
                      <span className="text-sm font-medium text-white truncate">{displayArtist}</span>
                    )}
                    {displayArtist && <span className="text-slate-500">-</span>}
                    <span className="text-sm text-slate-300 truncate">{title}</span>
                  </div>
                  <div className="flex items-center gap-2 text-xs text-slate-400 mt-0.5">
                    {result.year && <span>{result.year}</span>}
                    {result.label?.[0] && <span className="truncate max-w-[120px]">{result.label[0]}</span>}
                    {isDisabledDuplicate && (
                      <span className="text-amber-400">
                        {result.duplicateIn === 'both' ? 'Déjà partout'
                          : result.duplicateIn === 'collection' ? 'En collection'
                          : 'En souhaits'}
                      </span>
                    )}
                    {isAdded && <span className="text-emerald-400">Ajouté !</span>}
                    {isError && <span className="text-red-400">Erreur</span>}
                  </div>
                  <DiscogsCredit releaseId={result.id} />
                </div>

                {/* Quick add button */}
                <button
                  onClick={() => handleQuickAdd(index)}
                  disabled={!canSelect || isAdding}
                  className={`p-2 rounded-lg flex-shrink-0 transition-colors ${
                    isAdded ? 'text-emerald-400 cursor-default'
                    : !canSelect ? 'text-slate-600 cursor-not-allowed'
                    : 'text-amber-400 hover:bg-amber-600/20 hover:text-amber-300'
                  }`}
                  title={isAdded ? 'Déjà ajouté' : isDisabledDuplicate ? 'Doublon' : 'Ajout rapide'}
                >
                  {isAdding ? <Loader2 className="w-5 h-5 animate-spin" />
                    : isAdded ? <Check className="w-5 h-5" />
                    : <Plus className="w-5 h-5" />}
                </button>
              </div>
            );
          })}
        </div>

        {/* Batch add footer */}
        {selectableCount > 0 && (
          <div className="border-t border-slate-700 p-4">
            <button
              onClick={handleBatchAdd}
              disabled={isBatchAdding}
              className="w-full py-2.5 bg-amber-600 hover:bg-amber-700 disabled:opacity-50 text-white rounded-lg font-medium transition-colors flex items-center justify-center gap-2"
            >
              {isBatchAdding ? (
                <><Loader2 className="w-4 h-4 animate-spin" /> Ajout en cours...</>
              ) : (
                <>
                  <Plus className="w-4 h-4" />
                  Ajouter {selectableCount} vinyle{selectableCount > 1 ? 's' : ''}
                </>
              )}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
