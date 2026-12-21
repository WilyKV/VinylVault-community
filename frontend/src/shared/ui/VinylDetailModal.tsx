import { useState, useEffect, useMemo, useRef } from 'react';
import { useFocusTrap } from '@/shared/hooks/useFocusTrap';
import { X, Edit2, Save, Loader2, ExternalLink, Play, Pause, SkipForward, SkipBack, Star, Music, Archive, Heart, Trash2, ChevronDown, Wrench } from 'lucide-react';
import type { VinylRecord, UpdateVinylRequest } from '@/shared/types/vinyl';
import { RecordStatus, VinylCondition, ConditionLabels } from '@/shared/types/vinyl';
import { useDiscogsPrices } from '@/shared/hooks/useDiscogsPrices';
import { DiscogsCredit } from '@/shared/ui/DiscogsCredit';
import { DeezerLink } from '@/shared/ui/DeezerLink';
import { DeezerBetaPlayer } from '@/shared/ui/DeezerBetaPlayer';
import { generateStoreLinks, getYouTubeVideoId } from '@/shared/utils/storeUrls';
import type { DiscogsRelease, DiscogsVideo } from '@/shared/types/discogs';
import MaintenanceJournal from '@/shared/ui/MaintenanceJournal';
import { useSubscription } from '@/shared/subscription/SubscriptionContext';
import apiClient from '@/shared/api/client';
import { notify } from '@/shared/ui/globalToast';

interface VinylDetailModalProps {
  isOpen: boolean;
  onClose: () => void;
  vinyl: VinylRecord | null;
  onSave?: (id: number, data: UpdateVinylRequest) => Promise<void>;
  onDelete?: (id: number) => void;
  onToggleStatus?: (id: number) => void;
  discogsToken?: string;
  readOnly?: boolean;
  privateDeezerBetaEnabled?: boolean;
}

export function VinylDetailModal({ isOpen, onClose, vinyl, onSave, onDelete, onToggleStatus, discogsToken, readOnly = false, privateDeezerBetaEnabled = false }: VinylDetailModalProps) {
  const modalRef = useRef<HTMLDivElement>(null);
  useFocusTrap(modalRef, isOpen, { onEscape: onClose });

  const [isEditing, setIsEditing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isLoadingDiscogs, setIsLoadingDiscogs] = useState(false);
  const [discogsData, setDiscogsData] = useState<DiscogsRelease | null>(null);
  const [currentVideoIndex, setCurrentVideoIndex] = useState<number | null>(null);
  const [activeTab, setActiveTab] = useState<'details' | 'maintenance'>('details');

  const { canAccess } = useSubscription();
  const { priceStats, fetchPrices, reset: resetPrices } = useDiscogsPrices();

  const [formData, setFormData] = useState({
    title: '',
    artist: '',
    year: undefined as number | undefined,
    label: '',
    genre: '',
    condition: undefined as VinylCondition | undefined,
    estimatedPrice: undefined as number | undefined,
    paidPrice: undefined as number | undefined,
    notes: '',
    rating: undefined as number | undefined,
  });

  useEffect(() => {
    if (!isOpen || !vinyl) return;

    setFormData({
      title: vinyl.title,
      artist: vinyl.artist,
      year: vinyl.year,
      label: vinyl.label || '',
      genre: vinyl.genre || '',
      condition: vinyl.condition,
      estimatedPrice: vinyl.estimatedPrice,
      paidPrice: vinyl.paidPrice,
      notes: vinyl.notes || '',
      rating: vinyl.rating,
    });
    setIsEditing(false);
    setActiveTab('details');
    setCurrentVideoIndex(null);
    setDiscogsData(null);
    resetPrices();

    const releaseId = vinyl.discogsId;
    if (!releaseId || !discogsToken) {
      setIsLoadingDiscogs(false);
      return;
    }

    const request = new AbortController();
    setIsLoadingDiscogs(true);
    void apiClient.get<DiscogsRelease>(`/api/discogs-proxy/releases/${releaseId}`, { signal: request.signal })
      .then(({ data }) => {
        if (request.signal.aborted) return;
        setDiscogsData(data);
        return fetchPrices(releaseId, discogsToken, request.signal);
      })
      .catch(() => {
        if (!request.signal.aborted) setDiscogsData(null);
      })
      .finally(() => {
        if (!request.signal.aborted) setIsLoadingDiscogs(false);
      });

    return () => request.abort();
  }, [isOpen, vinyl, discogsToken, fetchPrices, resetPrices]);

  const playVideo = (index: number) => setCurrentVideoIndex(index);
  const stopVideo = () => setCurrentVideoIndex(null);

  const nextVideo = () => {
    if (discogsData?.videos && currentVideoIndex !== null) {
      setCurrentVideoIndex((currentVideoIndex + 1) % discogsData.videos.length);
    }
  };

  const prevVideo = () => {
    if (discogsData?.videos && currentVideoIndex !== null) {
      setCurrentVideoIndex(currentVideoIndex === 0 ? discogsData.videos.length - 1 : currentVideoIndex - 1);
    }
  };

  const handleSave = async () => {
    if (!vinyl || !onSave) return;

    setIsSaving(true);
    try {
      await onSave(vinyl.id, {
        ...formData,
        status: vinyl.status,
        coverUrl: vinyl.coverUrl,
        discogsId: vinyl.discogsId,
        tracks: vinyl.tracks,
      });
      setIsEditing(false);
    } catch {
      notify('Impossible d’enregistrer le vinyle.', 'error');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async () => {
    if (vinyl && onDelete && confirm('Êtes-vous sûr de vouloir supprimer ce vinyle ?')) {
      await onDelete(vinyl.id);
      onClose();
    }
  };

  const handleToggleStatus = () => {
    if (vinyl && onToggleStatus) {
      onToggleStatus(vinyl.id);
    }
  };

  const conditionColors: Record<VinylCondition, string> = {
    [VinylCondition.MINT]: 'text-emerald-400 bg-emerald-400/20',
    [VinylCondition.NEAR_MINT]: 'text-green-400 bg-green-400/20',
    [VinylCondition.VERY_GOOD_PLUS]: 'text-lime-400 bg-lime-400/20',
    [VinylCondition.VERY_GOOD]: 'text-yellow-400 bg-yellow-400/20',
    [VinylCondition.GOOD]: 'text-orange-400 bg-orange-400/20',
    [VinylCondition.POOR]: 'text-red-400 bg-red-400/20',
  };

  if (!isOpen || !vinyl) return null;

  const fallbackImage = `https://picsum.photos/seed/${vinyl.id}/400/400`;
  const lowestPrice = priceStats?.lowestPrice ?? discogsData?.lowest_price;
  const tracks = vinyl.tracks?.length > 0 ? vinyl.tracks : discogsData?.tracklist?.map(t => ({ position: t.position, title: t.title, duration: t.duration })) || [];
  const videos = discogsData?.videos || [];
  const storeLinks = generateStoreLinks(vinyl.artist, vinyl.title, vinyl.discogsId);

  return (
    <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-50 p-4" onClick={onClose}>
      <div
        ref={modalRef}
        role="dialog"
        aria-modal="true"
        className="bg-slate-800 rounded-2xl w-full max-w-2xl lg:max-w-3xl max-h-[90vh] overflow-hidden flex flex-col shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-2 p-4 border-b border-slate-700 bg-slate-800/95 backdrop-blur sticky top-0 z-10">
          <div className="flex items-center gap-2 min-w-0 flex-1">
            {!readOnly && onDelete && (
              <button
                onClick={handleDelete}
                className="p-2 bg-red-600/20 hover:bg-red-600 text-red-400 hover:text-white rounded-lg transition-all flex-shrink-0"
                title="Supprimer"
                aria-label="Supprimer ce vinyle"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}
            <h2 className="text-lg font-semibold text-white truncate">{vinyl.title}</h2>
          </div>
          <div className="flex items-center gap-2 flex-shrink-0">
            {!readOnly && onSave && (
              isEditing ? (
                <button
                  onClick={handleSave}
                  disabled={isSaving}
                  className="flex items-center gap-1 px-2 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg transition-colors text-sm font-medium"
                >
                  {isSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                  <span className="hidden sm:inline">Enregistrer</span>
                </button>
              ) : (
                <button
                  onClick={() => setIsEditing(true)}
                  className="flex items-center gap-1 px-2 py-1.5 bg-slate-700 hover:bg-slate-600 text-white rounded-lg transition-colors text-sm"
                >
                  <Edit2 className="w-4 h-4" />
                  <span className="hidden sm:inline">Modifier</span>
                </button>
              )
            )}
            <button onClick={onClose} className="p-2 hover:bg-slate-700 rounded-lg transition-colors flex-shrink-0" aria-label="Fermer">
              <X className="w-5 h-5 text-slate-400" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto">
          <div className="p-4 space-y-4">
            {/* Album Info Section */}
            <div className="flex gap-4">
              <img
                src={vinyl.coverUrl || fallbackImage}
                alt={vinyl.title}
                className="w-32 h-32 md:w-40 md:h-40 object-cover rounded-xl shadow-lg flex-shrink-0"
                onError={(e) => { (e.target as HTMLImageElement).src = fallbackImage; }}
              />
              <div className="flex-1 min-w-0 space-y-2">
                {isEditing ? (
                  <>
                    <input
                      value={formData.title}
                      onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                      className="w-full text-xl font-bold text-white bg-slate-700 rounded-lg px-3 py-2 focus:ring-2 focus:ring-amber-500 outline-none"
                    />
                    <input
                      value={formData.artist}
                      onChange={(e) => setFormData({ ...formData, artist: e.target.value })}
                      className="w-full text-slate-300 bg-slate-700 rounded-lg px-3 py-1.5 focus:ring-2 focus:ring-amber-500 outline-none"
                    />
                  </>
                ) : (
                  <>
                    <h3 className="text-xl font-bold text-white">{vinyl.title}</h3>
                    <p className="text-slate-300 text-lg">{vinyl.artist}</p>
                  </>
                )}
                <DiscogsCredit releaseId={vinyl.discogsId} />

                <div className="flex flex-wrap items-center gap-2 text-sm">
                  {isEditing ? (
                    <input
                      type="number"
                      value={formData.year || ''}
                      onChange={(e) => setFormData({ ...formData, year: parseInt(e.target.value) || undefined })}
                      placeholder="Année"
                      className="w-20 text-slate-400 bg-slate-700 rounded px-2 py-1 focus:ring-2 focus:ring-amber-500 outline-none"
                    />
                  ) : (
                    <span className="text-slate-400">{vinyl.year || 'N/A'}</span>
                  )}
                  {vinyl.label && <span className="text-slate-500">• {vinyl.label}</span>}
                </div>

                {vinyl.genre && (
                  <span className="inline-block px-2 py-1 bg-slate-700 rounded text-xs text-slate-300">
                    {vinyl.genre.split(',')[0].trim()}
                  </span>
                )}

                {vinyl.condition && (
                  <span className={`inline-block px-2 py-1 rounded text-xs font-medium ${conditionColors[vinyl.condition]}`}>
                    {ConditionLabels[vinyl.condition]}
                  </span>
                )}

                {/* Personal Rating - Read mode */}
                {!isEditing && (
                  <div className="flex items-center gap-1 mt-1">
                    {vinyl.rating ? (
                      <>
                        {[...Array(5)].map((_, i) => (
                          <Star
                            key={i}
                            className={`w-4 h-4 ${
                              i < vinyl.rating! ? 'text-amber-400 fill-amber-400' : 'text-slate-600'
                            }`}
                          />
                        ))}
                        <span className="text-slate-400 text-xs ml-1">Ma note</span>
                      </>
                    ) : !readOnly && (
                      <button
                        onClick={() => setIsEditing(true)}
                        className="text-slate-500 text-xs hover:text-slate-400 transition-colors flex items-center gap-1"
                      >
                        <Star className="w-3 h-3" />
                        Noter ce vinyle
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* Price Banner */}
            {lowestPrice && vinyl.discogsId && (
              <a
                href={`https://www.discogs.com/release/${vinyl.discogsId}`}
                target="_blank"
                rel="noopener noreferrer"
                className="block bg-gradient-to-r from-emerald-600 to-emerald-700 hover:from-emerald-500 hover:to-emerald-600 rounded-xl p-4 flex items-center justify-between transition-colors cursor-pointer group"
              >
                <div>
                  <p className="text-emerald-100 text-xs font-medium uppercase tracking-wide">
                    Prix minimum déjà constaté
                  </p>
                  <p className="text-white text-3xl font-bold">{lowestPrice.toFixed(0)}€</p>
                </div>
                <div className="text-right flex flex-col items-end gap-1">
                  {discogsData?.community?.rating && (
                    <div className="flex items-center gap-1">
                      <Star className="w-5 h-5 text-yellow-400 fill-yellow-400" />
                      <span className="text-white font-bold text-xl">
                        {discogsData.community.rating.average.toFixed(1)}
                      </span>
                    </div>
                  )}
                  <ExternalLink className="w-4 h-4 text-emerald-200 opacity-0 group-hover:opacity-100 transition-opacity" />
                </div>
              </a>
            )}
            {lowestPrice && !vinyl.discogsId && (
              <div className="bg-gradient-to-r from-emerald-600 to-emerald-700 rounded-xl p-4 flex items-center justify-between">
                <div>
                  <p className="text-emerald-100 text-xs font-medium uppercase tracking-wide">
                    Prix minimum déjà constaté
                  </p>
                  <p className="text-white text-3xl font-bold">{lowestPrice.toFixed(0)}€</p>
                </div>
                <div className="text-right">
                  {discogsData?.community?.rating && (
                    <div className="flex items-center gap-1 justify-end">
                      <Star className="w-5 h-5 text-yellow-400 fill-yellow-400" />
                      <span className="text-white font-bold text-xl">
                        {discogsData.community.rating.average.toFixed(1)}
                      </span>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Status Toggle/Badge */}
            {readOnly ? (
              <div className="flex justify-center">
                <div
                  className={`flex items-center justify-center gap-2 px-6 py-3 rounded-xl border-2 font-medium ${
                    vinyl.status === RecordStatus.OWNED
                      ? 'bg-emerald-600 border-emerald-500 text-white'
                      : 'bg-pink-600 border-pink-500 text-white'
                  }`}
                >
                  {vinyl.status === RecordStatus.OWNED ? (
                    <>
                      <Archive className="w-5 h-5" />
                      Dans la collection
                    </>
                  ) : (
                    <>
                      <Heart className="w-5 h-5" />
                      Liste de souhaits
                    </>
                  )}
                </div>
              </div>
            ) : onToggleStatus && (
              <div className="grid grid-cols-2 gap-3">
                <button
                  onClick={handleToggleStatus}
                  className={`flex items-center justify-center gap-2 py-3 rounded-xl border-2 transition-all font-medium ${
                    vinyl.status === RecordStatus.OWNED
                      ? 'bg-emerald-600 border-emerald-500 text-white'
                      : 'bg-slate-700/50 border-slate-600 text-slate-400 hover:border-emerald-500'
                  }`}
                >
                  <Archive className="w-5 h-5" />
                  Collection
                </button>
                <button
                  onClick={handleToggleStatus}
                  className={`flex items-center justify-center gap-2 py-3 rounded-xl border-2 transition-all font-medium ${
                    vinyl.status === RecordStatus.WISHLIST
                      ? 'bg-pink-600 border-pink-500 text-white'
                      : 'bg-slate-700/50 border-slate-600 text-slate-400 hover:border-pink-500'
                  }`}
                >
                  <Heart className="w-5 h-5" />
                  Souhaits
                </button>
              </div>
            )}

            {/* Tabs */}
            {!readOnly && (
              <div className="flex gap-2 border-b border-slate-700">
                <button
                  onClick={() => setActiveTab('details')}
                  className={`flex items-center gap-2 px-4 py-2 font-medium transition-colors ${
                    activeTab === 'details'
                      ? 'text-white border-b-2 border-purple-500'
                      : 'text-slate-400 hover:text-slate-300'
                  }`}
                >
                  <Music className="w-4 h-4" />
                  Détails
                </button>
                {canAccess('maintenance_journal') && (
                  <button
                    onClick={() => setActiveTab('maintenance')}
                    className={`flex items-center gap-2 px-4 py-2 font-medium transition-colors ${
                      activeTab === 'maintenance'
                        ? 'text-white border-b-2 border-purple-500'
                        : 'text-slate-400 hover:text-slate-300'
                    }`}
                  >
                    <Wrench className="w-4 h-4" />
                    Entretien
                  </button>
                )}
              </div>
            )}

            {/* Tab Content: Details */}
            {activeTab === 'details' && (<>
            {tracks.length > 0 && (
              <VinylTracklist
                key={vinyl.id}
                tracklist={tracks.map(t => ({ position: t.position || '', title: t.title, duration: t.duration || '' }))}
                previewArtist={readOnly ? undefined : vinyl.artist}
              />
            )}
            {!readOnly && privateDeezerBetaEnabled && (
              <DeezerBetaPlayer key={vinyl.id} suggestedLink={vinyl.listenUrl} />
            )}
            <DeezerLink artist={vinyl.artist} title={vinyl.title} />
            {isLoadingDiscogs ? (
              <div className="bg-slate-700/50 rounded-xl p-4 flex items-center justify-center">
                <Loader2 className="w-5 h-5 animate-spin text-amber-500 mr-2" />
                <span className="text-slate-400">Chargement des données Discogs...</span>
              </div>
            ) : videos.length > 0 ? (
              <AudioPlayerSection
                videos={videos}
                coverUrl={vinyl.coverUrl || fallbackImage}
                currentVideoIndex={currentVideoIndex}
                onPlay={playVideo}
                onStop={stopVideo}
                onNext={nextVideo}
                onPrev={prevVideo}
              />
            ) : (
              <a
                href={`https://open.spotify.com/search/${encodeURIComponent(`${vinyl.artist} ${vinyl.title}`)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-center gap-2 py-3 bg-[#1DB954] hover:bg-[#1ed760] text-white rounded-xl transition-colors font-medium"
              >
                <Music className="w-5 h-5" />
                Rechercher sur Spotify
                <ExternalLink className="w-4 h-4" />
              </a>
            )}

            {/* Condition & Notes (Editing) */}
            {!readOnly && isEditing && (
              <div className="space-y-3">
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
                <div>
                  <label className="block text-sm font-medium text-slate-300 mb-1">Ma note</label>
                  <StarRating
                    value={formData.rating}
                    onChange={(rating) => setFormData({ ...formData, rating })}
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-sm font-medium text-slate-300 mb-1">Prix estimé (€)</label>
                    <input
                      type="number"
                      value={formData.estimatedPrice || ''}
                      onChange={(e) => setFormData({ ...formData, estimatedPrice: parseFloat(e.target.value) || undefined })}
                      className="w-full px-3 py-2 bg-slate-700 border border-slate-600 rounded-lg text-white focus:ring-2 focus:ring-amber-500 outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-300 mb-1">Prix payé (€)</label>
                    <input
                      type="number"
                      value={formData.paidPrice || ''}
                      onChange={(e) => setFormData({ ...formData, paidPrice: parseFloat(e.target.value) || undefined })}
                      className="w-full px-3 py-2 bg-slate-700 border border-slate-600 rounded-lg text-white focus:ring-2 focus:ring-amber-500 outline-none"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-300 mb-1">Notes</label>
                  <textarea
                    value={formData.notes}
                    onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                    rows={2}
                    className="w-full px-3 py-2 bg-slate-700 border border-slate-600 rounded-lg text-white focus:ring-2 focus:ring-amber-500 outline-none resize-none"
                  />
                </div>
              </div>
            )}

            {/* Notes (View mode) */}
            {!isEditing && vinyl.notes && (
              <div className="bg-slate-700/50 rounded-xl p-4">
                <h4 className="text-white font-semibold mb-2">Notes</h4>
                <p className="text-slate-300 text-sm">{vinyl.notes}</p>
              </div>
            )}

            {/* Store Buttons - Discreet */}
            <div className="flex gap-2 opacity-70 hover:opacity-100 transition-opacity">
              {storeLinks.filter(s => s.name !== 'Discogs').map((store) => (
                <a
                  key={store.name}
                  href={store.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex-1 flex items-center justify-center gap-1 py-1.5 bg-slate-700/50 hover:bg-slate-700 text-slate-400 hover:text-slate-300 rounded-lg transition-colors text-xs"
                >
                  {store.name}
                  <ExternalLink className="w-3 h-3" />
                </a>
              ))}
            </div>
            </>)}

            {/* Tab Content: Maintenance */}
            {!readOnly && activeTab === 'maintenance' && (
              <MaintenanceJournal vinylId={vinyl.id} />
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

// Sub-components for Single Responsibility

interface AudioPlayerSectionProps {
  videos: DiscogsVideo[];
  coverUrl: string;
  currentVideoIndex: number | null;
  onPlay: (index: number) => void;
  onStop: () => void;
  onNext: () => void;
  onPrev: () => void;
}

function AudioPlayerSection({ videos, coverUrl, currentVideoIndex, onPlay, onStop, onNext, onPrev }: AudioPlayerSectionProps) {
  const currentVideo = currentVideoIndex !== null ? videos[currentVideoIndex] : videos[0] || null;
  const videoId = currentVideo ? getYouTubeVideoId(currentVideo.uri) : null;
  const isPlaying = currentVideoIndex !== null;
  const displayIndex = currentVideoIndex ?? 0;

  if (!currentVideo) return null;

  return (
    <div className="bg-gradient-to-r from-slate-800 to-slate-700 rounded-xl overflow-hidden">
      {/* Hidden iframe for audio playback when playing */}
      {isPlaying && videoId && (
        <iframe
          src={`https://www.youtube.com/embed/${videoId}?autoplay=1&rel=0`}
          title={currentVideo.title}
          className="hidden"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
        />
      )}

      {/* Compact player bar */}
      <div className="flex items-center gap-3 p-3">
        {/* Album cover with play indicator */}
        <div className="relative flex-shrink-0">
          <img
            src={coverUrl}
            alt=""
            className="w-12 h-12 object-cover rounded-lg"
          />
          {isPlaying && (
            <div className="absolute inset-0 flex items-center justify-center bg-black/40 rounded-lg">
              <div className="flex gap-0.5">
                <div className="w-1 h-3 bg-emerald-400 rounded-full animate-pulse" style={{ animationDelay: '0ms' }} />
                <div className="w-1 h-4 bg-emerald-400 rounded-full animate-pulse" style={{ animationDelay: '150ms' }} />
                <div className="w-1 h-2 bg-emerald-400 rounded-full animate-pulse" style={{ animationDelay: '300ms' }} />
              </div>
            </div>
          )}
        </div>

        {/* Track info */}
        <div className="flex-1 min-w-0">
          <p className={`text-sm font-medium truncate ${isPlaying ? 'text-emerald-300' : 'text-white'}`}>
            {currentVideo.title}
          </p>
          <p className="text-xs text-red-400">
            YouTube via Discogs • {displayIndex + 1}/{videos.length}
          </p>
        </div>

        {/* Controls */}
        <div className="flex items-center gap-1 flex-shrink-0">
          <button
            onClick={onPrev}
            disabled={videos.length <= 1}
            className="p-2 hover:bg-slate-600 disabled:opacity-30 rounded-full transition-colors"
            aria-label="Vidéo précédente"
          >
            <SkipBack className="w-4 h-4 text-slate-300" />
          </button>

          {isPlaying ? (
            <button
              onClick={onStop}
              className="p-2.5 bg-emerald-600 hover:bg-emerald-500 rounded-full transition-colors"
              aria-label="Arrêter la lecture"
            >
              <Pause className="w-5 h-5 text-white" />
            </button>
          ) : (
            <button
              onClick={() => onPlay(displayIndex)}
              className="p-2.5 bg-emerald-600 hover:bg-emerald-500 rounded-full transition-colors"
              aria-label="Lire la vidéo"
            >
              <Play className="w-5 h-5 text-white ml-0.5" />
            </button>
          )}

          <button
            onClick={onNext}
            disabled={videos.length <= 1}
            className="p-2 hover:bg-slate-600 disabled:opacity-30 rounded-full transition-colors"
            aria-label="Vidéo suivante"
          >
            <SkipForward className="w-4 h-4 text-slate-300" />
          </button>
        </div>
      </div>
    </div>
  );
}

interface VinylTracklistProps {
  tracklist: Array<{ position: string; title: string; duration: string }>;
  previewArtist?: string;
}

export function VinylTracklist({ tracklist, previewArtist }: VinylTracklistProps) {
  const [isOpen, setIsOpen] = useState(Boolean(previewArtist));
  const [preview, setPreview] = useState<{ title: string; trackId?: number; loading: boolean }>();
  const previewRequest = useRef<AbortController | null>(null);

  useEffect(() => () => previewRequest.current?.abort(), []);

  const closePreview = () => {
    previewRequest.current?.abort();
    setPreview(undefined);
  };

  const loadPreview = async (title: string) => {
    if (!previewArtist) return;
    previewRequest.current?.abort();
    const request = new AbortController();
    previewRequest.current = request;
    setPreview({ title, loading: true });

    try {
      const { data } = await apiClient.get<{ trackId: number | null }>('/api/vinyls/deezer-track', {
        signal: request.signal,
        params: { artist: previewArtist, title },
      });
      if (request.signal.aborted) return;
      const { trackId } = data;
      setPreview({
        title,
        trackId: trackId && Number.isSafeInteger(trackId) && trackId > 0 ? trackId : undefined,
        loading: false,
      });
    } catch {
      if (!request.signal.aborted) setPreview({ title, loading: false });
    }
  };

  const previewButton = (title: string) => previewArtist && (
    <button
      type="button"
      onClick={() => void loadPreview(title)}
      aria-label={`Écouter 30 secondes de ${title} sur Deezer`}
      className="inline-flex min-h-8 shrink-0 items-center gap-1 rounded-md bg-purple-900/30 px-2 text-xs font-medium text-purple-200 hover:bg-purple-900/60 focus-visible:outline focus-visible:outline-purple-300"
    >
      <Play className="size-3.5" aria-hidden="true" />
      30 s
    </button>
  );

  const groupedTracks = useMemo(() => {
    const groups: Record<string, Array<{ position: string; title: string; duration: string }>> = {};

    tracklist.forEach(track => {
      const match = track.position.match(/^([A-Za-z]+)/);
      const side = match ? match[1].toUpperCase() : 'A';

      if (!groups[side]) {
        groups[side] = [];
      }
      groups[side].push(track);
    });

    const sortedSides = Object.keys(groups).sort();
    return sortedSides.map(side => ({
      side,
      tracks: groups[side],
    }));
  }, [tracklist]);

  const getSideLabel = (side: string): string => {
    if (side.length === 1 && /[A-Z]/.test(side)) {
      return `Face ${side}`;
    }
    return `Side ${side}`;
  };

  return (
    <div className="bg-gradient-to-br from-slate-800 to-slate-900 rounded-xl border border-slate-700/50 overflow-hidden">
      {/* Collapsible Header */}
      <button
        type="button"
        aria-expanded={isOpen}
        onClick={() => {
          if (isOpen) closePreview();
          setIsOpen(!isOpen);
        }}
        className="w-full flex items-center justify-between p-3 hover:bg-slate-700/30 transition-colors"
      >
        <div className="flex items-center gap-2">
          <div className="w-5 h-5 rounded-full bg-gradient-to-br from-slate-600 to-slate-800 border-2 border-slate-500 flex items-center justify-center">
            <div className="w-1.5 h-1.5 rounded-full bg-amber-500" />
          </div>
          <span className="text-white font-medium text-sm">{previewArtist ? 'Extraits Deezer' : `${tracklist.length} pistes`}</span>
        </div>
        <ChevronDown className={`w-4 h-4 text-slate-400 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
      </button>

      {/* Collapsible Content */}
      {isOpen && (
        <div className="px-3 pb-3">
          {groupedTracks.length === 1 || groupedTracks.length > 4 ? (
            <div className="space-y-1 max-h-40 overflow-y-auto">
              {tracklist.map((track, i) => (
                <div key={i} className="flex items-center gap-2 text-sm py-1 px-2 rounded hover:bg-slate-700/50 transition-colors">
                  <span className="text-amber-500 font-mono text-xs w-6">{track.position}</span>
                  <span className="text-slate-300 flex-1 truncate">{track.title}</span>
                  {track.duration && <span className="text-slate-500 text-xs">{track.duration}</span>}
                  {previewButton(track.title)}
                </div>
              ))}
            </div>
          ) : (
            <div className={`grid gap-2 ${previewArtist ? 'sm:grid-cols-2' : groupedTracks.length === 3 ? 'grid-cols-3' : 'grid-cols-2'}`}>
              {groupedTracks.map(({ side, tracks }) => (
                <div key={side} className="bg-slate-900/60 rounded-lg p-2 border border-slate-700/30">
                  <div className="flex items-center gap-1.5 mb-1.5 pb-1.5 border-b border-slate-700/50">
                    <div className="w-4 h-4 rounded-full bg-gradient-to-br from-amber-600 to-amber-800 border border-amber-500/50 flex items-center justify-center">
                      <div className="w-1 h-1 rounded-full bg-slate-900" />
                    </div>
                    <span className="text-amber-400 font-bold text-xs">{getSideLabel(side)}</span>
                  </div>
                  <div className="space-y-0.5">
                    {tracks.map((track, i) => (
                      <div key={i} className="flex items-center gap-1 text-xs py-0.5">
                        <span className="text-amber-500/70 font-mono shrink-0 w-4">{track.position.replace(/^[A-Za-z]+/, '')}</span>
                        <span className="flex-1 truncate leading-tight text-slate-400">{track.title}</span>
                        {previewButton(track.title)}
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
          {preview && (
            <div className="mt-3 space-y-2 rounded-lg border border-purple-500/30 p-3">
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-medium text-purple-200">{preview.title}</p>
                <button type="button" onClick={closePreview} className="text-sm text-slate-300 underline">Fermer</button>
              </div>
              {preview.loading ? (
                <p role="status" className="text-sm text-slate-300">Recherche sur Deezer…</p>
              ) : preview.trackId ? (
                <iframe
                  src={`https://widget.deezer.com/widget/dark/track/${preview.trackId}`}
                  title={`Lecteur officiel Deezer - ${preview.title}`}
                  height={150}
                  allow="encrypted-media"
                  referrerPolicy="no-referrer"
                  className="w-full rounded-lg border-0"
                />
              ) : (
                <a
                  href={`https://www.deezer.com/search/${encodeURIComponent(`${previewArtist} ${preview.title}`)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-sm text-purple-200 underline"
                >
                  Rechercher ce titre sur Deezer
                </a>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// Star Rating Component
interface StarRatingProps {
  value?: number;
  onChange: (rating: number | undefined) => void;
}

function StarRating({ value, onChange }: StarRatingProps) {
  const [hoverRating, setHoverRating] = useState<number | null>(null);

  const handleClick = (rating: number) => {
    // If clicking on the current rating, remove it
    if (value === rating) {
      onChange(undefined);
    } else {
      onChange(rating);
    }
  };

  return (
    <div className="flex items-center gap-1">
      {[1, 2, 3, 4, 5].map((star) => {
        const isActive = hoverRating !== null ? star <= hoverRating : value !== undefined && star <= value;

        return (
          <button
            key={star}
            type="button"
            onClick={() => handleClick(star)}
            onMouseEnter={() => setHoverRating(star)}
            onMouseLeave={() => setHoverRating(null)}
            className="transition-transform hover:scale-110"
            aria-label={`Noter ${star} étoile${star > 1 ? 's' : ''}`}
          >
            <Star
              className={`w-6 h-6 transition-colors ${
                isActive ? 'text-amber-400 fill-amber-400' : 'text-slate-600 hover:text-slate-500'
              }`}
            />
          </button>
        );
      })}
      {value !== undefined && (
        <span className="text-slate-400 text-sm ml-2">{value}/5</span>
      )}
    </div>
  );
}

export default VinylDetailModal;
