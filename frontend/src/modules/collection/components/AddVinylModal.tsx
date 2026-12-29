import { CatalogueBarcodeField } from './CatalogueBarcodeField';
import React, { useState, useEffect, useRef } from 'react';
import { X, Search, Loader2, Plus, Disc3, Archive, Heart, CheckCircle2, Layers, ScanLine } from 'lucide-react';
import type { VinylRecord, CreateVinylRequest, Track, DuplicateCheckResponse } from '@/shared/types/vinyl';
import { RecordStatus, VinylCondition, ConditionLabels } from '@/shared/types/vinyl';
import { vinylApi } from '@/modules/collection/api/vinylApi';
import apiClient, { getErrorMessage } from '@/shared/api/client';
import { catalogueApi, type CatalogueRelease } from '@/shared/api/catalogueApi';
import { VinylTracklist } from './VinylDetailModal';
import { DeezerLink } from '@/shared/ui/DeezerLink';
import { DiscogsTransferNotice } from '@/shared/ui/DiscogsTransferNotice';
import { DiscogsCredit } from '@/shared/ui/DiscogsCredit';
import { isVinylQuotaError } from '@/shared/subscription/vinylQuota';
import { notify } from '@/shared/ui/globalToast';
import { useFocusTrap } from '@/shared/hooks/useFocusTrap';
import { CatalogueEvidenceFields, emptyCatalogueEvidence } from './CatalogueEvidenceFields';
import { CatalogueEditionFields, type CatalogueEditionValues } from './CatalogueEditionFields';
import { CollectionSourceStatus, ConnectDiscogsButton, type CatalogueCheck } from './CollectionSourceStatus';
import { CatalogueQuickSearch } from './CatalogueQuickSearch';

const emptyEdition: CatalogueEditionValues = { catalogueNumber: '', editionCountry: '', recordSize: '' };

interface AddVinylModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (vinyl: CreateVinylRequest) => Promise<void>;
  editingVinyl?: VinylRecord | null;
  discogsToken?: string;
  onOpenMassAdd?: () => void;
  onOpenScanner?: () => void;
  catalogueBeta?: boolean;
  catalogueCheck?: CatalogueCheck;
  onRefreshCatalogue?: () => Promise<void>;
  /** Provided after a scan. Null starts a manual entry without a code. */
  initialBarcode?: string | null;
  onContributed?: () => void;
}

interface DiscogsResult {
  id: number;
  title: string;
  thumb: string;
  year?: string;
  label?: string[];
}

export function AddVinylModal({
  isOpen, onClose, onSave, editingVinyl, discogsToken, onOpenMassAdd, onOpenScanner,
  catalogueBeta = false, catalogueCheck, onRefreshCatalogue, initialBarcode, onContributed,
}: AddVinylModalProps) {
  const modalRef = useRef<HTMLDivElement>(null);
  const duplicateRequest = useRef(0);
  useFocusTrap(modalRef, isOpen, { onEscape: onClose });

  const [isSearching, setIsSearching] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<DiscogsResult[]>([]);
  const [hasSelectedResult, setHasSelectedResult] = useState(false);
  const [duplicateStatus, setDuplicateStatus] = useState<DuplicateCheckResponse | null>(null);
  const [confirmed, setConfirmed] = useState(false);
  const [contribute, setContribute] = useState(false);
  const [edition, setEdition] = useState(emptyEdition);
  const [contributionError, setContributionError] = useState('');
  const [evidence, setEvidence] = useState(emptyCatalogueEvidence);
  const [editingCover, setEditingCover] = useState(false);

  const [formData, setFormData] = useState<CreateVinylRequest>({
    title: '',
    artist: '',
    year: undefined,
    label: '',
    genre: '',
    coverUrl: '',
    status: RecordStatus.OWNED,
    condition: undefined,
    estimatedPrice: undefined,
    paidPrice: undefined,
    notes: '',
    discogsId: undefined,
    tracks: [],
  });

  // Auto-switch to the allowed status when duplicate is detected
  useEffect(() => {
    if (!duplicateStatus) return;
    if (duplicateStatus.inCollection && !duplicateStatus.inWishlist && formData.status === RecordStatus.OWNED) {
      setFormData(prev => ({ ...prev, status: RecordStatus.WISHLIST, condition: undefined }));
    } else if (duplicateStatus.inWishlist && !duplicateStatus.inCollection && formData.status === RecordStatus.WISHLIST) {
      setFormData(prev => ({ ...prev, status: RecordStatus.OWNED }));
    }
  }, [duplicateStatus]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (editingVinyl) {
      setFormData({
        title: editingVinyl.title,
        artist: editingVinyl.artist,
        year: editingVinyl.year,
        label: editingVinyl.label || '',
        genre: editingVinyl.genre || '',
        coverUrl: editingVinyl.coverUrl || '',
        status: editingVinyl.status,
        condition: editingVinyl.condition,
        estimatedPrice: editingVinyl.estimatedPrice,
        paidPrice: editingVinyl.paidPrice,
        notes: editingVinyl.notes || '',
        discogsId: editingVinyl.discogsId,
        tracks: editingVinyl.tracks || [],
      });
      setHasSelectedResult(true);
    } else {
      resetForm();
    }
  }, [editingVinyl, isOpen, initialBarcode]);

  const resetForm = () => {
    ++duplicateRequest.current;
    setFormData({
      title: '',
      artist: '',
      year: undefined,
      label: '',
      genre: '',
      coverUrl: '',
      status: RecordStatus.OWNED,
      condition: undefined,
      estimatedPrice: undefined,
      paidPrice: undefined,
      notes: '',
      discogsId: undefined,
      barcode: initialBarcode ?? undefined,
      tracks: [],
    });
    setSearchQuery('');
    setSearchResults([]);
    setHasSelectedResult(false);
    setDuplicateStatus(null);
    setConfirmed(false);
    setContribute(false);
    setEdition(emptyEdition);
    setContributionError('');
    setEvidence(emptyCatalogueEvidence);
  };

  const openCatalogueRelease = (release: CatalogueRelease) => {
    const request = ++duplicateRequest.current;
    setFormData(previous => ({
      ...previous,
      artist: release.artist, title: release.title, label: release.label ?? '',
      genre: release.genre ?? '', year: release.year ?? undefined, barcode: release.barcode ?? undefined,
      catalogueReleaseId: release.id,
    }));
    setContribute(false);
    setDuplicateStatus(null);
    setHasSelectedResult(true);
    if (release.barcode) void vinylApi.checkDuplicate(release.barcode).then(duplicate => {
      if (request === duplicateRequest.current) setDuplicateStatus(duplicate);
    }).catch(() => undefined);
  };

  const searchDiscogs = async () => {
    if (!searchQuery.trim()) return;

    setIsSearching(true);
    try {
      const response = await apiClient.get('/api/discogs-proxy/search', {
        params: {
          q: searchQuery,
          type: 'release',
          per_page: 10,
        },
      });

      setSearchResults(response.data.results || []);
    } catch (error) {
      console.error('Erreur recherche Discogs:', error);
    } finally {
      setIsSearching(false);
    }
  };

  const selectDiscogsResult = async (result: DiscogsResult) => {
    try {
      // Récupérer les détails du release via le proxy backend
      const response = await apiClient.get(`/api/discogs-proxy/releases/${result.id}`);
      const data = response.data;

      const titleParts = result.title.split(' - ');
      const artist = titleParts[0] || '';
      const title = titleParts.slice(1).join(' - ') || result.title;

      const tracks: Omit<Track, 'id'>[] = (data.tracklist || []).map((t: { position: string; title: string; duration: string }) => ({
        position: t.position || '',
        title: t.title || '',
        duration: t.duration || '',
      }));

      // Récupérer le prix du marché (lowest_price est en USD)
      let marketPrice: number | undefined = undefined;
      if (data.lowest_price) {
        // Convertir USD en EUR (taux approximatif)
        marketPrice = Math.round(data.lowest_price * 0.92);
      }

      setFormData({
        ...formData,
        title,
        artist,
        year: parseInt(data.year) || undefined,
        label: data.labels?.[0]?.name || '',
        genre: data.genres?.join(', ') || '',
        coverUrl: data.images?.[0]?.uri || result.thumb,
        discogsId: result.id,
        tracks,
        estimatedPrice: marketPrice,
      });

      setSearchResults([]);
      setSearchQuery('');
      setHasSelectedResult(true);

      // Check for duplicates
      vinylApi.checkDuplicate(undefined, result.id)
        .then(setDuplicateStatus)
        .catch(() => setDuplicateStatus(null));
    } catch (error) {
      console.error('Erreur récupération détails:', error);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.title || !formData.artist || editingCover) return;

    setIsSaving(true);
    try {
      if (catalogueBeta && !editingVinyl && contribute) {
        setContributionError('');
        try {
          await catalogueApi.contribute({
            title: formData.title, artist: formData.artist, year: formData.year ?? null,
            barcode: formData.barcode?.trim() || null, noVisibleBarcode: confirmed, label: formData.label?.trim() || null,
            catalogueNumber: edition.catalogueNumber.trim() || null, editionCountry: edition.editionCountry.trim() || null,
            genre: formData.genre?.trim() || null,
            recordSize: edition.recordSize ? Number(edition.recordSize) : null,
          }, true, evidence);
          setContribute(false);
          setEvidence(emptyCatalogueEvidence);
          onContributed?.();
          notify('Fiche proposée au catalogue VinylVault.', 'success');
        } catch (error) {
          setContributionError(getErrorMessage(error));
          return;
        }
      }

      await onSave(formData);
      onClose();
      resetForm();
    } catch (error) {
      if (!isVinylQuotaError(error)) console.error('Erreur sauvegarde:', error);
    } finally {
      setIsSaving(false);
    }
  };

  if (!isOpen) return null;

  const fromScan = initialBarcode !== undefined;
  const choosingBetaAction = catalogueBeta && !editingVinyl && !hasSelectedResult && !fromScan;
  const showSearch = !catalogueBeta && !editingVinyl && !hasSelectedResult && !fromScan;
  const closeFromForm = Boolean(editingVinyl) || fromScan;

  return (
    <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-50 p-4" onClick={onClose}>
      <div
        ref={modalRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="add-vinyl-heading"
        className="bg-slate-800 rounded-2xl w-full max-w-2xl lg:max-w-3xl max-h-[90vh] overflow-hidden flex flex-col shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-slate-700 bg-slate-800/95 backdrop-blur sticky top-0 z-10">
          <h2 id="add-vinyl-heading" className="text-lg font-semibold text-white">
            {editingVinyl ? 'Modifier le vinyle' : 'Ajout d\'un vinyle'}
          </h2>
          <button onClick={onClose} className="p-2 hover:bg-slate-700 rounded-lg transition-colors" aria-label="Fermer">
            <X className="w-5 h-5 text-slate-400" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4">
          {choosingBetaAction && <CatalogueQuickSearch onSelect={openCatalogueRelease} />}
          {!editingVinyl && !hasSelectedResult && (onOpenScanner || choosingBetaAction) && (
            <div className="my-4 flex flex-wrap gap-2">
              {onOpenScanner && (
                <button type="button" onClick={onOpenScanner} className="inline-flex items-center gap-2 rounded-lg bg-emerald-400 px-4 py-2 font-semibold text-slate-950">
                  <ScanLine className="h-5 w-5" aria-hidden="true" /> {choosingBetaAction ? 'Scanner ou saisir un code-barres' : 'Scanner un code-barres'}
                </button>
              )}
              {choosingBetaAction && (
                <button type="button" onClick={() => { resetForm(); setHasSelectedResult(true); }} className="inline-flex items-center gap-2 rounded-lg bg-slate-700 px-4 py-2 text-white">
                  <Plus className="h-5 w-5" aria-hidden="true" /> Saisir manuellement
                </button>
              )}
            </div>
          )}
          {/* Search Only Mode - Show only search bar initially */}
          {choosingBetaAction ? null : showSearch && discogsToken ? (
            <div className="space-y-4">
              <div className="text-center py-4">
                <Disc3 className="w-16 h-16 text-amber-500 mx-auto mb-4" />
                <p className="text-slate-300 mb-2">Recherchez un vinyle sur Discogs</p>
                <p className="text-slate-500 text-sm">Les informations seront pré-remplies automatiquement</p>
              </div>

              <div className="flex gap-2">
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), searchDiscogs())}
                  placeholder="Artiste, album..."
                  className="flex-1 px-4 py-3 bg-slate-700 border border-slate-600 rounded-lg text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-amber-500"
                  autoFocus
                />
                <button
                  type="button"
                  onClick={searchDiscogs}
                  disabled={isSearching}
                  className="px-5 py-3 bg-amber-600 hover:bg-amber-700 rounded-lg transition-colors flex items-center gap-2"
                >
                  {isSearching ? <Loader2 className="w-5 h-5 animate-spin" /> : <Search className="w-5 h-5" />}
                </button>
              </div>

              {/* Search Results */}
              {searchResults.length > 0 && (
                <div className="bg-slate-700 rounded-lg max-h-64 overflow-y-auto">
                  {searchResults.map((result) => (
                    <div key={result.id} className="border-b border-slate-600 last:border-b-0">
                      <button
                        type="button"
                        onClick={() => selectDiscogsResult(result)}
                        className="w-full flex items-center gap-3 px-3 pt-3 pb-1 hover:bg-slate-600 transition-colors text-left"
                      >
                        <img
                          src={result.thumb || 'https://via.placeholder.com/50'}
                          alt=""
                          className="w-14 h-14 object-cover rounded"
                        />
                        <div className="flex-1 min-w-0">
                          <p className="text-white font-medium truncate">{result.title}</p>
                          <p className="text-slate-400 text-sm">{result.year || 'N/A'} {result.label?.[0] && `• ${result.label[0]}`}</p>
                        </div>
                      </button>
                      <div className="pl-20 pr-3 pb-2">
                        <DiscogsCredit releaseId={result.id} />
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setHasSelectedResult(true)}
                  className="flex-1 py-2 bg-amber-600 hover:bg-amber-700 text-white rounded-lg transition-colors flex items-center justify-center gap-2"
                >
                  <Plus className="w-5 h-5" />
                  Saisir manuellement
                </button>
                {onOpenMassAdd && (
                  <button
                    type="button"
                    onClick={onOpenMassAdd}
                    className="py-2 px-4 bg-amber-700 hover:bg-amber-800 text-white rounded-lg transition-colors flex items-center justify-center gap-2"
                  >
                    <Layers className="w-5 h-5" />
                    Masse
                  </button>
                )}
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 bg-slate-700 hover:bg-slate-600 text-white rounded-lg transition-colors"
                >
                  Annuler
                </button>
              </div>
            </div>
          ) : showSearch ? (
            /* Connect to Discogs Mode - When user is not connected */
            <div className="space-y-4 py-8 text-center">
              {catalogueCheck ? <CollectionSourceStatus check={catalogueCheck} onRefresh={onRefreshCatalogue} /> : (
                <>
                  <Disc3 className="w-20 h-20 text-amber-500 mx-auto mb-4" />
                  <h3 className="text-xl font-semibold text-white mb-2">Connectez votre compte Discogs</h3>
                  <p className="text-slate-300">Recherchez et ajoutez vos vinyles en un clic.</p>
                  <DiscogsTransferNotice />
                  <ConnectDiscogsButton onRefresh={onRefreshCatalogue} />
                </>
              )}

              <button
                type="button"
                onClick={() => setHasSelectedResult(true)}
                className="block w-full mt-4 py-2 bg-amber-700 hover:bg-amber-600 text-white rounded-lg"
              >
                Saisir manuellement
              </button>

              <button
                type="button"
                onClick={onClose}
                className="block w-full mt-4 py-2 bg-slate-700 hover:bg-slate-600 text-white rounded-lg transition-colors"
              >
                Annuler
              </button>
            </div>
          ) : (
            /* Full Form Mode - After selecting a result or editing */
            <form onSubmit={handleSubmit} className="space-y-4">
              {!editingVinyl && (catalogueBeta || fromScan) && (
                <div className="rounded-xl border border-slate-600 p-3 space-y-3">
                  <CatalogueBarcodeField
                    value={formData.barcode ?? ''}
                    required={contribute}
                    confirmed={confirmed}
                    onChange={(barcode, absent) => {
                      setConfirmed(absent);
                      setFormData(prev => ({ ...prev, barcode: barcode || undefined }));
                    }}
                  />
                  {catalogueBeta && !formData.catalogueReleaseId && <label className="flex items-start gap-2 text-sm text-slate-200">
                    <input type="checkbox" className="mt-1" checked={contribute} onChange={(event) => { setConfirmed(false); setContribute(event.target.checked); }} />
                    <span>Proposer aussi cette fiche au catalogue partagé. Je saisis des informations relevées sur le disque ou son emballage.</span>
                  </label>}
                  {contribute && (
                    <>
                      <CatalogueEvidenceFields value={evidence} onChange={setEvidence} required onEditingPhotoChange={setEditingCover} />
                      <details>
                        <summary className="cursor-pointer text-sm font-medium text-slate-100">Champs facultatifs · 1 point par champ complété et validé</summary>
                        <div className="mt-3 grid gap-3 sm:grid-cols-2">
                          <CatalogueEditionFields value={edition} onChange={setEdition} />
                        </div>
                      </details>
                    </>
                  )}
                  {contributionError && contribute && <p role="alert" className="text-sm text-red-300">{contributionError}</p>}
                </div>
              )}
              {/* Duplicate Warning */}
              {duplicateStatus && (duplicateStatus.inCollection || duplicateStatus.inWishlist) && (
                <div className={`rounded-xl p-3 flex items-center gap-3 ${
                  duplicateStatus.inCollection
                    ? 'bg-emerald-900/40 border border-emerald-600/40'
                    : 'bg-pink-900/40 border border-pink-600/40'
                }`}>
                  <CheckCircle2 className={`w-5 h-5 flex-shrink-0 ${
                    duplicateStatus.inCollection ? 'text-emerald-400' : 'text-pink-400'
                  }`} />
                  <div className="flex-1">
                    <p className={`font-medium text-sm ${
                      duplicateStatus.inCollection ? 'text-emerald-200' : 'text-pink-200'
                    }`}>
                      {duplicateStatus.inCollection ? 'Déjà dans ta collection' : 'Déjà dans tes souhaits'}
                    </p>
                    <p className={`text-xs ${
                      duplicateStatus.inCollection ? 'text-emerald-300/70' : 'text-pink-300/70'
                    }`}>
                      {duplicateStatus.inCollection && duplicateStatus.inWishlist
                        ? 'Ce vinyle est dans ta collection et tes souhaits.'
                        : duplicateStatus.inCollection
                        ? 'Tu peux l\'ajouter à ta liste de souhaits.'
                        : 'Tu peux l\'ajouter à ta collection.'}
                    </p>
                  </div>
                </div>
              )}
              {/* Album Info Section - Cover + Title/Artist */}
              <div className="flex gap-4">
                {formData.coverUrl ? (
                  <img
                    src={formData.coverUrl}
                    alt="Pochette"
                    className="w-32 h-32 md:w-40 md:h-40 object-cover rounded-xl shadow-lg flex-shrink-0"
                    onError={(e) => {
                      e.currentTarget.src = '';
                      e.currentTarget.className = 'hidden';
                    }}
                  />
                ) : (
                  <div className="w-32 h-32 md:w-40 md:h-40 bg-slate-700 rounded-xl shadow-lg flex-shrink-0 flex items-center justify-center">
                    <Disc3 className="w-12 h-12 md:w-16 md:h-16 text-slate-500" />
                  </div>
                )}

                <div className="flex-1 min-w-0 space-y-2">
                  <input
                    type="text"
                    value={formData.title}
                    onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                    placeholder="Titre *"
                    className="w-full text-xl font-bold text-white bg-slate-700 rounded-lg px-3 py-2 focus:ring-2 focus:ring-amber-500 outline-none"
                    required
                  />
                  <input
                    type="text"
                    value={formData.artist}
                    onChange={(e) => setFormData({ ...formData, artist: e.target.value })}
                    placeholder="Artiste *"
                    className="w-full text-slate-300 bg-slate-700 rounded-lg px-3 py-1.5 focus:ring-2 focus:ring-amber-500 outline-none"
                    required
                  />
                  <DiscogsCredit releaseId={formData.discogsId} />
                  <div className="flex flex-wrap items-center gap-2 text-sm">
                    <input
                      type="number"
                      value={formData.year || ''}
                      onChange={(e) => setFormData({ ...formData, year: parseInt(e.target.value) || undefined })}
                      placeholder="Année"
                      className="w-20 text-slate-400 bg-slate-700 rounded px-2 py-1 focus:ring-2 focus:ring-amber-500 outline-none"
                      min="1900"
                      max="2100"
                    />
                    <span className="text-slate-600">•</span>
                    <input
                      type="text"
                      value={formData.label || ''}
                      onChange={(e) => setFormData({ ...formData, label: e.target.value })}
                      placeholder="Label"
                      className="flex-1 min-w-[80px] text-slate-400 bg-slate-700 rounded px-2 py-1 focus:ring-2 focus:ring-amber-500 outline-none"
                    />
                  </div>
                  <input
                    type="text"
                    value={formData.genre || ''}
                    onChange={(e) => setFormData({ ...formData, genre: e.target.value })}
                    placeholder="Genre"
                    className="inline-block px-2 py-1 bg-slate-700 rounded text-xs text-slate-300 focus:ring-2 focus:ring-amber-500 outline-none"
                  />
                </div>
              </div>

              {/* Status Toggle - Same as VinylDetailModal */}
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => !duplicateStatus?.inCollection && setFormData({ ...formData, status: RecordStatus.OWNED })}
                  disabled={!!duplicateStatus?.inCollection}
                  className={`flex items-center justify-center gap-2 py-3 rounded-xl border-2 transition-all font-medium ${
                    duplicateStatus?.inCollection
                      ? 'bg-slate-700/30 border-slate-700 text-slate-500 cursor-not-allowed'
                      : formData.status === RecordStatus.OWNED
                      ? 'bg-emerald-600 border-emerald-500 text-white'
                      : 'bg-slate-700/50 border-slate-600 text-slate-400 hover:border-emerald-500'
                  }`}
                >
                  <Archive className="w-5 h-5" />
                  Collection
                </button>
                <button
                  type="button"
                  onClick={() => !duplicateStatus?.inWishlist && setFormData({ ...formData, status: RecordStatus.WISHLIST, condition: undefined })}
                  disabled={!!duplicateStatus?.inWishlist}
                  className={`flex items-center justify-center gap-2 py-3 rounded-xl border-2 transition-all font-medium ${
                    duplicateStatus?.inWishlist
                      ? 'bg-slate-700/30 border-slate-700 text-slate-500 cursor-not-allowed'
                      : formData.status === RecordStatus.WISHLIST
                      ? 'bg-pink-600 border-pink-500 text-white'
                      : 'bg-slate-700/50 border-slate-600 text-slate-400 hover:border-pink-500'
                  }`}
                >
                  <Heart className="w-5 h-5" />
                  Souhaits
                </button>
              </div>

              {/* Condition - Only for Collection */}
              {formData.status === RecordStatus.OWNED && (
                <div>
                  <label className="block text-sm font-medium text-slate-300 mb-1">État du vinyle</label>
                  <select
                    value={formData.condition || ''}
                    onChange={(e) => setFormData({ ...formData, condition: e.target.value as VinylCondition || undefined })}
                    className="w-full px-3 py-2 bg-slate-700 border border-slate-600 rounded-lg text-white focus:ring-2 focus:ring-amber-500 outline-none"
                  >
                    <option value="">Non spécifié</option>
                    {Object.entries(ConditionLabels).map(([key, label]) => (
                      <option key={key} value={key}>{label}</option>
                    ))}
                  </select>
                </div>
              )}

              {/* Pricing */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium text-slate-300 mb-1">
                    Prix estimé (€)
                    {formData.estimatedPrice && <span className="text-amber-500 ml-1">*</span>}
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    value={formData.estimatedPrice || ''}
                    onChange={(e) => setFormData({ ...formData, estimatedPrice: parseFloat(e.target.value) || undefined })}
                    className="w-full px-3 py-2 bg-slate-700 border border-slate-600 rounded-lg text-white focus:ring-2 focus:ring-amber-500 outline-none"
                    min="0"
                    placeholder="EUR"
                  />
                </div>
                {formData.status !== RecordStatus.WISHLIST && (
                  <div>
                    <label className="block text-sm font-medium text-slate-300 mb-1">Prix payé (€)</label>
                    <input
                      type="number"
                      step="0.01"
                      value={formData.paidPrice || ''}
                      onChange={(e) => setFormData({ ...formData, paidPrice: parseFloat(e.target.value) || undefined })}
                      className="w-full px-3 py-2 bg-slate-700 border border-slate-600 rounded-lg text-white focus:ring-2 focus:ring-amber-500 outline-none"
                      min="0"
                      placeholder="EUR"
                    />
                  </div>
                )}
              </div>
              {formData.estimatedPrice && (
                <p className="text-xs text-amber-500">* Prix Discogs</p>
              )}

              {/* Deezer Preview Player */}
              {formData.discogsId && (
                <DeezerLink />
              )}

              {/* Tracklist - Same component as VinylDetailModal */}
              {formData.tracks && formData.tracks.length > 0 && (
                <VinylTracklist tracklist={formData.tracks.map(t => ({ position: t.position || '', title: t.title, duration: t.duration || '' }))} />
              )}

              {/* Notes */}
              <div>
                <label className="block text-sm font-medium text-slate-300 mb-1">Notes</label>
                <textarea
                  value={formData.notes || ''}
                  onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-700 border border-slate-600 rounded-lg text-white focus:ring-2 focus:ring-amber-500 outline-none resize-none"
                  rows={2}
                />
              </div>

              {/* Actions */}
              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={closeFromForm ? onClose : () => setHasSelectedResult(false)}
                  className="flex-1 py-2.5 bg-slate-700 hover:bg-slate-600 text-white rounded-xl transition-colors font-medium"
                >
                  {closeFromForm ? 'Annuler' : 'Retour'}
                </button>
                <button
                  type="submit"
                  disabled={
                    isSaving || editingCover || !formData.title || !formData.artist
                    || (formData.status === RecordStatus.OWNED && !!duplicateStatus?.inCollection)
                    || (formData.status === RecordStatus.WISHLIST && !!duplicateStatus?.inWishlist)
                  }
                  className="flex-1 py-2.5 bg-amber-600 hover:bg-amber-700 disabled:bg-amber-800 disabled:cursor-not-allowed text-white rounded-xl transition-colors flex items-center justify-center gap-2 font-medium"
                >
                  {isSaving ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Enregistrement...
                    </>
                  ) : (
                    <>
                      <Plus className="w-4 h-4" />
                      {editingVinyl ? 'Enregistrer' : 'Ajouter'}
                    </>
                  )}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}

export default AddVinylModal;
