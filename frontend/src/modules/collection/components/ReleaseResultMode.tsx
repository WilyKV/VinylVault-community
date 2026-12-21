import { Camera, Loader2, Archive, Heart, ExternalLink, Star, CheckCircle2, Music } from 'lucide-react';
import type { DuplicateCheckResponse } from '@/shared/types/vinyl';
import { RecordStatus } from '@/shared/types/vinyl';
import { type DiscogsRelease } from '@/modules/collection/hooks/useDiscogsSearch';
import { extractArtistAndTitle } from '@/shared/utils/storeUrls';
import { AudioPlayer } from './ScanAudio';
import { VinylTracklist } from './ScanDetails';
import { DiscogsCredit } from '@/shared/ui/DiscogsCredit';
import { DeezerLink } from '@/shared/ui/DeezerLink';

interface ReleaseResultModeProps {
  release: DiscogsRelease;
  priceStats: { lowestPrice: number; currency: string } | null;
  storeLinks: Array<{ name: string; url: string; bgColor: string; textColor: string }>;
  currentVideoIndex: number | null;
  isSaving: boolean;
  duplicateStatus: DuplicateCheckResponse | null;
  onSave: (status: RecordStatus) => void;
  onBack: () => void;
  onPlayVideo: (index: number) => void;
  onStopVideo: () => void;
  onNextVideo: () => void;
  onPrevVideo: () => void;
}

export function ReleaseResultMode({
  release, priceStats, storeLinks, currentVideoIndex, isSaving, duplicateStatus,
  onSave, onBack, onPlayVideo, onStopVideo, onNextVideo, onPrevVideo
}: ReleaseResultModeProps) {
  const { artist, title } = extractArtistAndTitle(release);
  const isDuplicate = duplicateStatus?.inCollection || duplicateStatus?.inWishlist;
  return (
    <div className="space-y-4">
      {/* Duplicate Warning Banner */}
      {isDuplicate && (
        <div className={`rounded-xl p-4 flex items-center gap-3 ${
          duplicateStatus?.inCollection
            ? 'bg-gradient-to-r from-emerald-900/80 to-emerald-800/80 border border-emerald-600/50'
            : 'bg-gradient-to-r from-pink-900/80 to-pink-800/80 border border-pink-600/50'
        }`}>
          <div className={`p-2 rounded-full ${
            duplicateStatus?.inCollection ? 'bg-emerald-600' : 'bg-pink-600'
          }`}>
            <CheckCircle2 className="w-6 h-6 text-white" />
          </div>
          <div className="flex-1">
            <p className={`font-semibold ${
              duplicateStatus?.inCollection ? 'text-emerald-200' : 'text-pink-200'
            }`}>
              {duplicateStatus?.inCollection ? 'Déjà dans ta collection !' : 'Déjà dans tes souhaits !'}
            </p>
            <p className={`text-sm ${
              duplicateStatus?.inCollection ? 'text-emerald-300/80' : 'text-pink-300/80'
            }`}>
              {duplicateStatus?.inCollection && duplicateStatus?.inWishlist
                ? 'Ce vinyle est déjà dans ta collection et tes souhaits.'
                : duplicateStatus?.inCollection
                ? 'Tu peux l\'ajouter à ta liste de souhaits.'
                : 'Tu peux l\'ajouter à ta collection.'}
            </p>
          </div>
          {duplicateStatus?.inCollection ? (
            <Archive className="w-8 h-8 text-emerald-400" />
          ) : (
            <Heart className="w-8 h-8 text-pink-400" />
          )}
        </div>
      )}

      {/* Release preview */}
      <div className="flex gap-4">
        <div className="relative">
          {release.images?.[0]?.uri ? (
            <img src={release.images[0].uri} alt={release.title} className="w-28 h-28 object-cover rounded-lg" />
          ) : (
            <div className="w-28 h-28 bg-slate-700 rounded-lg flex items-center justify-center">
              <Camera className="w-8 h-8 text-slate-500" />
            </div>
          )}
          {/* Small duplicate badge on cover */}
          {isDuplicate && (
            <div className={`absolute -top-2 -right-2 p-1.5 rounded-full ${
              duplicateStatus?.inCollection ? 'bg-emerald-500' : 'bg-pink-500'
            }`}>
              <CheckCircle2 className="w-4 h-4 text-white" />
            </div>
          )}
        </div>
        <div className="flex-1 min-w-0">
          <h3 className="text-lg font-semibold text-white truncate">{title}</h3>
          <p className="text-slate-400">{artist}</p>
          <p className="text-slate-500 text-sm mt-1">{release.year} • {release.labels?.[0]?.name}</p>
          {release.genres && <p className="text-slate-500 text-sm">{release.genres.slice(0, 2).join(', ')}</p>}
          <DiscogsCredit releaseId={release.id} />
        </div>
      </div>

      {/* Price Banner */}
      {(priceStats || release.lowest_price) && (
        <a
          href={`https://www.discogs.com/release/${release.id}`}
          target="_blank"
          rel="noopener noreferrer"
          className="block bg-gradient-to-r from-emerald-600 to-emerald-700 hover:from-emerald-500 hover:to-emerald-600 rounded-xl p-4 flex items-center justify-between transition-colors cursor-pointer group"
        >
          <div>
            <p className="text-emerald-100 text-xs font-medium uppercase tracking-wide">
              Prix minimum déjà constaté
            </p>
            <p className="text-white text-3xl font-bold">
              {`${(priceStats?.lowestPrice ?? release.lowest_price)?.toFixed(0)}€`}
            </p>
          </div>
          <div className="text-right flex flex-col items-end gap-1">
            {release.community?.rating && (
              <div className="flex items-center gap-1">
                <Star className="w-5 h-5 text-yellow-400 fill-yellow-400" />
                <span className="text-white font-bold text-xl">{release.community.rating.average.toFixed(1)}</span>
              </div>
            )}
            {release.num_for_sale !== undefined && release.num_for_sale > 0 && (
              <p className="text-emerald-200 text-xs">{release.num_for_sale} en vente</p>
            )}
            <ExternalLink className="w-4 h-4 text-emerald-200 opacity-0 group-hover:opacity-100 transition-opacity" />
          </div>
        </a>
      )}

      <DeezerLink />
      {release.videos && release.videos.length > 0 ? (
        <AudioPlayer
          videos={release.videos}
          coverUrl={release.images?.[0]?.uri}
          currentVideoIndex={currentVideoIndex}
          artist={artist}
          title={title}
          onPlay={onPlayVideo}
          onStop={onStopVideo}
          onNext={onNextVideo}
          onPrev={onPrevVideo}
        />
      ) : (
        <a
          href={`https://open.spotify.com/search/${encodeURIComponent(`${artist} ${title}`)}`}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center justify-center gap-2 py-3 bg-[#1DB954] hover:bg-[#1ed760] text-white rounded-xl transition-colors font-medium"
        >
          <Music className="w-5 h-5" />
          Rechercher sur Spotify
          <ExternalLink className="w-4 h-4" />
        </a>
      )}

      {/* Tracklist - Vinyl Style */}
      {release.tracklist && release.tracklist.length > 0 && (
        <VinylTracklist tracklist={release.tracklist} />
      )}

      {/* Save buttons */}
      <div className="grid grid-cols-2 gap-3 pt-2">
        <button
          onClick={() => onSave(RecordStatus.OWNED)}
          disabled={isSaving || !!duplicateStatus?.inCollection}
          className={`flex items-center justify-center gap-2 py-3 rounded-lg transition-colors font-medium ${
            duplicateStatus?.inCollection
              ? 'bg-slate-700 text-slate-500 cursor-not-allowed'
              : 'bg-emerald-600 hover:bg-emerald-500 disabled:bg-emerald-800 text-white'
          }`}
        >
          {isSaving ? <Loader2 className="w-5 h-5 animate-spin" /> : <><Archive className="w-5 h-5" />Collection</>}
        </button>
        <button
          onClick={() => onSave(RecordStatus.WISHLIST)}
          disabled={isSaving || !!duplicateStatus?.inWishlist}
          className={`flex items-center justify-center gap-2 py-3 rounded-lg transition-colors font-medium ${
            duplicateStatus?.inWishlist
              ? 'bg-slate-700 text-slate-500 cursor-not-allowed'
              : 'bg-pink-600 hover:bg-pink-500 disabled:bg-pink-800 text-white'
          }`}
        >
          {isSaving ? <Loader2 className="w-5 h-5 animate-spin" /> : <><Heart className="w-5 h-5" />Souhaits</>}
        </button>
      </div>

      <button onClick={onBack} className="w-full py-2 bg-slate-700 hover:bg-slate-600 text-white rounded-lg transition-colors">
        Retour aux résultats
      </button>

      {/* Store Links - Discreet */}
      <div className="flex gap-2 opacity-70 hover:opacity-100 transition-opacity">
        {storeLinks.filter(s => s.name !== 'Discogs').map(store => (
          <a key={store.name} href={store.url} target="_blank" rel="noopener noreferrer" className="flex-1 flex items-center justify-center gap-1 py-1.5 bg-slate-700/50 hover:bg-slate-700 text-slate-400 hover:text-slate-300 rounded-lg transition-colors text-xs">
            {store.name}
            <ExternalLink className="w-3 h-3" />
          </a>
        ))}
      </div>
    </div>
  );
}
