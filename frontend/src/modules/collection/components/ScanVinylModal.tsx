import { useState, useEffect, useCallback } from 'react';
import { X, Search, Loader2, Zap } from 'lucide-react';
import type { CreateVinylRequest, UpdateVinylRequest, Track, DuplicateCheckResponse, VinylRecord } from '@/shared/types/vinyl';
import { RecordStatus } from '@/shared/types/vinyl';
import { useDiscogsSearch } from '@/modules/collection/hooks/useDiscogsSearch';
import { useDiscogsPrices } from '@/modules/collection/hooks/useDiscogsPrices';
import { generateStoreLinks, extractArtistAndTitle, extractBarcode } from '@/shared/utils/storeUrls';
import { vinylApi } from '@/modules/collection/api/vinylApi';
import { TokenRequiredMessage, DestinationChooser, BatchSuccessBanner, BatchDuplicateBanner } from './ScanSetup';
import { UnifiedScanMode } from './UnifiedScanMode';
import { ReleaseResultMode } from './ReleaseResultMode';
import { QuickEditForm } from './QuickEditForm';
import { CommunityResultMode } from './ScanDetails';
import { CollectionSourceStatus, type CatalogueCheck } from './CollectionSourceStatus';

interface ScanVinylModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (vinyl: CreateVinylRequest) => Promise<VinylRecord>;
  onUpdate?: (id: number, data: UpdateVinylRequest) => Promise<void>;
  onOpenManualSearch?: () => void;
  discogsToken?: string;
  initialReleaseId?: number;
  catalogueBeta?: boolean;
  catalogueCheck?: CatalogueCheck;
  onRefreshCatalogue?: () => Promise<void>;
  onAddFromBarcode?: (barcode: string) => void;
}

type ModalMode = 'chooseDestination' | 'scan' | 'result' | 'quickEdit';

export function ScanVinylModal({
  isOpen, onClose, onSave, onUpdate, onOpenManualSearch, discogsToken, initialReleaseId,
  catalogueBeta = false, catalogueCheck, onRefreshCatalogue, onAddFromBarcode,
}: ScanVinylModalProps) {
  // UI State
  const [mode, setMode] = useState<ModalMode>('scan');
  const [isSaving, setIsSaving] = useState(false);
  const [currentVideoIndex, setCurrentVideoIndex] = useState<number | null>(null);
  const [hasAutoStarted, setHasAutoStarted] = useState(false);
  const [scannedBarcode, setScannedBarcode] = useState<string | null>(null);
  const [duplicateStatus, setDuplicateStatus] = useState<DuplicateCheckResponse | null>(null);
  const [hasLoadedInitialRelease, setHasLoadedInitialRelease] = useState(false);
  const [savedVinyl, setSavedVinyl] = useState<VinylRecord | null>(null);
  const [isLoadingInitialRelease, setIsLoadingInitialRelease] = useState(false);

  // Batch mode states
  const [batchStatus, setBatchStatus] = useState<RecordStatus | null>(null);
  const [batchSuccessBanner, setBatchSuccessBanner] = useState<{
    title: string; artist: string; coverUrl?: string;
  } | null>(null);
  const [batchDuplicateBanner, setBatchDuplicateBanner] = useState<{
    title: string; artist: string;
  } | null>(null);
  const [batchCount, setBatchCount] = useState(0);
  const [scanKey, setScanKey] = useState(0);


  // Hooks
  const {
    searchResults,
    selectedRelease,
    communityResult,
    catalogueMatches,
    selectCatalogueRelease,
    isSearching,
    error: searchError,
    searchByBarcode,
    selectRelease,
    reset: resetSearch,
  } = useDiscogsSearch(catalogueBeta);

  const {
    priceStats,
    fetchPrices,
    reset: resetPrices,
  } = useDiscogsPrices();


  // Cleanup on close
  useEffect(() => {
    if (!isOpen) {
      setHasAutoStarted(false);
      setHasLoadedInitialRelease(false);
    }
  }, [isOpen]);

  // Reset state on every open to prevent stale data flash
  useEffect(() => {
    if (isOpen) {
      resetState();
    }
  }, [isOpen]); // eslint-disable-line react-hooks/exhaustive-deps

  // Auto-start is now the default behavior (modal opens directly in scan mode)
  useEffect(() => {
    if (isOpen && !hasAutoStarted && !initialReleaseId) {
      setHasAutoStarted(true);
    }
  }, [isOpen, hasAutoStarted, initialReleaseId]);

  // Auto-load release when initialReleaseId is provided
  useEffect(() => {
    if (isOpen && !catalogueBeta && initialReleaseId && discogsToken && !hasLoadedInitialRelease) {
      setHasLoadedInitialRelease(true);
      setIsLoadingInitialRelease(true);
      selectRelease({ id: initialReleaseId, title: '', thumb: '' })
        .finally(() => setIsLoadingInitialRelease(false));
    }
  }, [isOpen, catalogueBeta, initialReleaseId, discogsToken, hasLoadedInitialRelease, selectRelease]);

  // Auto-select single result
  useEffect(() => {
    if (searchResults.length === 1 && !selectedRelease) {
      handleSelectResult(searchResults[0]);
    }
  }, [searchResults]);

  // Handle community result selection
  useEffect(() => {
    if (communityResult) {
      setMode('result');
    }
  }, [communityResult]);

  // Fetch prices and check for duplicates when release is selected
  useEffect(() => {
    if (selectedRelease) {
      if (!batchStatus && !selectedRelease.lowest_price) void fetchPrices(selectedRelease.id, discogsToken);

      // In batch mode with single result, don't go to 'result' — auto-save handles it
      if (!(batchStatus && searchResults.length === 1)) {
        setMode('result');
      }

      // Check for duplicates - use scanned barcode first, then extracted from release, then discogsId
      const releaseBarcode = extractBarcode(selectedRelease.identifiers);
      const barcodeToCheck = scannedBarcode || releaseBarcode;

      vinylApi.checkDuplicate(barcodeToCheck, selectedRelease.id)
        .then(setDuplicateStatus)
        .catch(() => setDuplicateStatus(null));
    }
  }, [selectedRelease, discogsToken, fetchPrices, scannedBarcode, batchStatus, searchResults.length]);

  const resetState = useCallback(() => {
    setMode('scan');
    setCurrentVideoIndex(null);
    setScannedBarcode(null);
    setDuplicateStatus(null);
    setIsLoadingInitialRelease(false);
    setSavedVinyl(null);
    setBatchStatus(null);
    setBatchSuccessBanner(null);
    setBatchDuplicateBanner(null);
    setBatchCount(0);
    setScanKey(0);
    resetSearch();
    resetPrices();
  }, [resetSearch, resetPrices]);

  const handleBarcodeDetected = useCallback(async (barcode: string) => {
    setScannedBarcode(barcode);
    await searchByBarcode(barcode);
  }, [searchByBarcode]);

  const handleBarcodeSubmit = useCallback((barcode: string) => {
    if (barcode.trim()) {
      setScannedBarcode(barcode.trim());
      searchByBarcode(barcode.trim());
    }
  }, [searchByBarcode]);

  const handleSelectResult = useCallback(async (result: { id: number; title: string; thumb: string }) => {
    await selectRelease(result);
  }, [selectRelease]);

  // Batch: auto-save when single result is selected
  useEffect(() => {
    if (batchStatus && selectedRelease && searchResults.length === 1) {
      handleBatchAutoSave();
    }
  }, [batchStatus, selectedRelease, searchResults.length]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleBatchAutoSave = useCallback(async () => {
    if (!selectedRelease || !batchStatus) return;

    const { artist, title } = extractArtistAndTitle(selectedRelease);

    // Check duplicate before saving in batch mode
    if (duplicateStatus) {
      const isBlocked = (batchStatus === RecordStatus.OWNED && duplicateStatus.inCollection)
        || (batchStatus === RecordStatus.WISHLIST && duplicateStatus.inWishlist);
      if (isBlocked) {
        // Skip duplicate silently in batch, show warning toast
        setBatchDuplicateBanner({ title, artist });
        resetSearch();
        resetPrices();
        setScannedBarcode(null);
        setDuplicateStatus(null);
        setMode('scan');
        setScanKey(prev => prev + 1);
        return;
      }
    }

    setIsSaving(true);
    try {
      const tracks: Omit<Track, 'id'>[] = (selectedRelease.tracklist || []).map(t => ({
        position: t.position || '',
        title: t.title || '',
        duration: t.duration || '',
      }));
      const releaseBarcode = extractBarcode(selectedRelease.identifiers);
      const barcode = scannedBarcode || releaseBarcode;

      const vinylData: CreateVinylRequest = {
        title,
        artist,
        year: selectedRelease.year,
        label: selectedRelease.labels?.[0]?.name || '',
        genre: [...(selectedRelease.genres || []), ...(selectedRelease.styles || [])].slice(0, 3).join(', '),
        coverUrl: selectedRelease.images?.[0]?.uri || '',
        status: batchStatus,
        discogsId: selectedRelease.id,
        barcode,
        tracks,
        estimatedPrice: Math.round(priceStats?.lowestPrice ?? selectedRelease.lowest_price ?? 0) || undefined,
      };

      await onSave(vinylData);

      setBatchSuccessBanner({ title, artist, coverUrl: selectedRelease.images?.[0]?.uri });
      setBatchDuplicateBanner(null);
      setBatchCount(prev => prev + 1);


      // Reset for next scan
      resetSearch();
      resetPrices();
      setScannedBarcode(null);
      setDuplicateStatus(null);
      setMode('scan');
      setScanKey(prev => prev + 1);
    } catch (err: unknown) {
      // If 409 duplicate, show warning and skip
      if (err && typeof err === 'object' && 'response' in err) {
        const axiosErr = err as { response?: { status?: number } };
        if (axiosErr.response?.status === 409) {
          setBatchDuplicateBanner({ title, artist });
          resetSearch();
          resetPrices();
          setScannedBarcode(null);
          setDuplicateStatus(null);
          setMode('scan');
          setScanKey(prev => prev + 1);
          return;
        }
      }
      // On other errors, show result mode so user can retry
      setMode('result');
    } finally {
      setIsSaving(false);
    }
  }, [selectedRelease, batchStatus, priceStats, onSave, scannedBarcode, resetSearch, resetPrices, duplicateStatus]);

  const handleChooseDestination = useCallback((status: RecordStatus) => {
    setBatchStatus(status);
    setMode('scan');
  }, []);

  // Save handlers
  const handleSave = useCallback(async (status: RecordStatus) => {
    // Handle community result
    if (communityResult) {
      setIsSaving(true);
      try {
        const tracks: Omit<Track, 'id'>[] = (communityResult.tracks || []).map(t => ({
          position: t.position || '',
          title: t.title || '',
          duration: t.duration || '',
        }));

        const vinylData: CreateVinylRequest = {
          title: communityResult.title,
          artist: communityResult.artist,
          year: communityResult.year,
          label: communityResult.label || '',
          genre: communityResult.genre || '',
          coverUrl: communityResult.coverUrl || '',
          status,
          barcode: communityResult.barcode,
          catalogueReleaseId: catalogueBeta ? communityResult.id : undefined,
          discogsId: communityResult.source === 'discogs_cc0' && communityResult.sourceReference ? Number(communityResult.sourceReference) : undefined,
          tracks,
        };

        const createdVinyl = await onSave(vinylData);


        // Batch mode: return to scan
        if (batchStatus) {
          setBatchSuccessBanner({ title: communityResult.title, artist: communityResult.artist, coverUrl: communityResult.coverUrl });
          setBatchCount(prev => prev + 1);
          resetSearch();
          resetPrices();
          setScannedBarcode(null);
          setDuplicateStatus(null);
          setMode('scan');
          setScanKey(prev => prev + 1);
        } else if (status === RecordStatus.OWNED) {
          setSavedVinyl(createdVinyl);
          setMode('quickEdit');
        } else {
          onClose();
        }
      } catch {
        // Error handled by parent
      } finally {
        setIsSaving(false);
      }
      return;
    }

    // Handle Discogs result
    if (!selectedRelease) return;

    setIsSaving(true);
    try {
      const { artist, title } = extractArtistAndTitle(selectedRelease);
      const tracks: Omit<Track, 'id'>[] = (selectedRelease.tracklist || []).map(t => ({
        position: t.position || '',
        title: t.title || '',
        duration: t.duration || '',
      }));

      // Use scanned barcode first, then extracted from release identifiers
      const releaseBarcode = extractBarcode(selectedRelease.identifiers);
      const barcode = scannedBarcode || releaseBarcode;

      const vinylData: CreateVinylRequest = {
        title,
        artist,
        year: selectedRelease.year,
        label: selectedRelease.labels?.[0]?.name || '',
        genre: [...(selectedRelease.genres || []), ...(selectedRelease.styles || [])].slice(0, 3).join(', '),
        coverUrl: selectedRelease.images?.[0]?.uri || '',
        status,
        discogsId: selectedRelease.id,
        barcode,
        tracks,
        estimatedPrice: Math.round(priceStats?.lowestPrice ?? selectedRelease.lowest_price ?? 0) || undefined,
      };

      const createdVinyl = await onSave(vinylData);


      // Batch mode: return to scan
      if (batchStatus) {
        setBatchSuccessBanner({ title, artist, coverUrl: selectedRelease.images?.[0]?.uri });
        setBatchCount(prev => prev + 1);
        resetSearch();
        resetPrices();
        setScannedBarcode(null);
        setDuplicateStatus(null);
        setMode('scan');
        setScanKey(prev => prev + 1);
      } else if (status === RecordStatus.OWNED) {
        setSavedVinyl(createdVinyl);
        setMode('quickEdit');
      } else {
        onClose();
      }
    } catch {
      // Error handled by parent
    } finally {
      setIsSaving(false);
    }
  }, [selectedRelease, communityResult, catalogueBeta, priceStats, onSave, onClose, scannedBarcode, batchStatus, resetSearch, resetPrices]);

  // Video player controls
  const playVideo = (index: number) => setCurrentVideoIndex(index);
  const stopVideo = () => setCurrentVideoIndex(null);
  const nextVideo = () => {
    if (selectedRelease?.videos && currentVideoIndex !== null) {
      setCurrentVideoIndex((currentVideoIndex + 1) % selectedRelease.videos.length);
    }
  };
  const prevVideo = () => {
    if (selectedRelease?.videos && currentVideoIndex !== null) {
      setCurrentVideoIndex(currentVideoIndex === 0 ? selectedRelease.videos.length - 1 : currentVideoIndex - 1);
    }
  };

  if (!isOpen) return null;

  const storeLinks = selectedRelease
    ? generateStoreLinks(
        extractArtistAndTitle(selectedRelease).artist,
        extractArtistAndTitle(selectedRelease).title,
        selectedRelease.id
      )
    : [];

  return (
    <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4" onClick={onClose}>
      <div className="bg-slate-800 rounded-xl w-full max-w-lg md:max-w-xl lg:max-w-2xl max-h-[90vh] overflow-hidden flex flex-col" onClick={(e) => e.stopPropagation()}>
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-slate-700">
          <div className="flex items-center gap-2">
            <h2 className="text-xl font-semibold text-white">
              {mode === 'chooseDestination' ? 'Scan en série' : mode === 'result' ? 'Ajouter ce vinyle' : 'Scanner un vinyle'}
            </h2>
            {batchStatus && batchCount > 0 && (
              <span className="px-2 py-0.5 bg-emerald-600 text-white text-xs font-bold rounded-full">
                {batchCount} ajouté{batchCount > 1 ? 's' : ''}
              </span>
            )}
          </div>
          <div className="flex items-center gap-2">
            {mode === 'scan' && onOpenManualSearch && (
              <button
                onClick={onOpenManualSearch}
                className="p-2 hover:bg-slate-700 rounded-lg transition-colors flex items-center gap-1 text-slate-400 hover:text-white text-sm"
                title={catalogueBeta ? 'Ajouter à la main' : 'Recherche manuelle'}
              >
                <Search className="w-4 h-4" />
                <span className="hidden sm:inline">Manuelle</span>
              </button>
            )}
            <button onClick={onClose} className="p-1 hover:bg-slate-700 rounded-lg transition-colors" aria-label="Fermer">
              <X className="w-6 h-6 text-slate-400" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4">
          {catalogueCheck ? (
            <CollectionSourceStatus check={catalogueCheck} onRefresh={onRefreshCatalogue} />
          ) : !catalogueBeta && !discogsToken ? (
            <TokenRequiredMessage onCancel={onClose} onRefresh={onRefreshCatalogue} />
          ) : mode === 'chooseDestination' ? (
            <DestinationChooser
              onChoose={handleChooseDestination}
              onCancel={onClose}
            />
          ) : mode === 'quickEdit' && savedVinyl && onUpdate ? (
            <QuickEditForm
              vinyl={savedVinyl}
              onUpdate={onUpdate}
              onSkip={onClose}
              onClose={onClose}
            />
          ) : mode === 'result' && selectedRelease ? (
            <ReleaseResultMode
              release={selectedRelease}
              priceStats={priceStats}
              storeLinks={storeLinks}
              currentVideoIndex={currentVideoIndex}
              isSaving={isSaving}
              duplicateStatus={duplicateStatus}
              onSave={batchStatus ? (status) => handleSave(status) : handleSave}
              onBack={() => { resetSearch(); setDuplicateStatus(null); setMode('scan'); }}
              onPlayVideo={playVideo}
              onStopVideo={stopVideo}
              onNextVideo={nextVideo}
              onPrevVideo={prevVideo}
            />
          ) : mode === 'result' && communityResult ? (
            <CommunityResultMode
              result={communityResult}
              isSaving={isSaving}
              onSave={handleSave}
              onBack={() => { resetSearch(); setMode('scan'); }}
            />
          ) : catalogueMatches.length > 0 ? (
            <div className="space-y-3">
              <p className="text-sm text-slate-300">Plusieurs éditions portent ce code-barres. Choisis celle de ton exemplaire.</p>
              {catalogueMatches.map(release => (
                <button key={release.id} type="button" onClick={() => selectCatalogueRelease(release)} className="w-full rounded-lg bg-slate-700 p-3 text-left hover:bg-slate-600">
                  <span className="block font-medium text-white">{release.artist} - {release.title}</span>
                  <span className="text-sm text-slate-300">{[release.year, release.label, release.catalogueNumber].filter(Boolean).join(' · ')}</span>
                </button>
              ))}
              {scannedBarcode && onAddFromBarcode && (
                <button type="button" onClick={() => onAddFromBarcode(scannedBarcode)} className="text-amber-300 underline">Saisir une autre édition</button>
              )}
              <button type="button" onClick={resetSearch} className="block text-slate-300 underline">Revenir au scan</button>
            </div>
          ) : isLoadingInitialRelease ? (
            <div className="flex flex-col items-center justify-center py-12 gap-3">
              <Loader2 className="w-8 h-8 text-amber-500 animate-spin" />
              <p className="text-slate-400 text-sm">Chargement du vinyle...</p>
            </div>
          ) : (
            <div className="space-y-4">
              {/* Batch mode button - prominent, above scanner */}
              {!catalogueBeta && !batchStatus && (
                <button
                  onClick={() => setMode('chooseDestination')}
                  className="w-full flex items-center justify-center gap-2 py-3 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-white rounded-xl transition-all font-semibold text-base shadow-lg shadow-amber-900/30"
                >
                  <Zap className="w-5 h-5" />
                  Scan en série
                </button>
              )}
              {batchSuccessBanner && (
                <BatchSuccessBanner
                  title={batchSuccessBanner.title}
                  artist={batchSuccessBanner.artist}
                  coverUrl={batchSuccessBanner.coverUrl}
                  count={batchCount}
                />
              )}
              {batchDuplicateBanner && (
                <BatchDuplicateBanner
                  title={batchDuplicateBanner.title}
                  artist={batchDuplicateBanner.artist}
                />
              )}
              <UnifiedScanMode
                key={scanKey}
                onBarcodeSubmit={handleBarcodeSubmit}
                onBarcodeDetected={handleBarcodeDetected}
                onCancel={onClose}
                onOpenManualSearch={onOpenManualSearch}
                onRetry={resetSearch}
                isSearching={isSearching}
                searchResults={searchResults}
                onSelectResult={handleSelectResult}
                error={searchError}
              />
              {catalogueBeta && scannedBarcode && searchError && !isSearching && onAddFromBarcode && (
                <button type="button" onClick={() => onAddFromBarcode(scannedBarcode)} className="w-full rounded-xl bg-amber-700 py-3 font-medium text-white hover:bg-amber-600">
                  Saisir ce disque
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default ScanVinylModal;
