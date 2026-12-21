import { TrendingUp, RefreshCw, Users, Heart, ExternalLink } from 'lucide-react';
import type { DiscogsTrendingRelease } from '@/modules/dashboard/hooks/useDiscogsTrending';
import { DiscogsCredit } from '@/shared/ui/DiscogsCredit';

interface TrendingVinylsProps {
  releases: DiscogsTrendingRelease[];
  isLoading: boolean;
  error: string | null;
  onRefresh: () => void;
  onSelectRelease: (release: DiscogsTrendingRelease) => void;
}

export function TrendingVinyls({
  releases,
  isLoading,
  error,
  onRefresh,
  onSelectRelease,
}: TrendingVinylsProps) {
  if (error && releases.length === 0) {
    return (
      <div className="bg-slate-800/50 rounded-xl p-6 text-center">
        <TrendingUp className="w-10 h-10 text-slate-600 mx-auto mb-2" />
        <p className="text-slate-400 text-sm">{error}</p>
        <button
          onClick={onRefresh}
          className="mt-3 px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white text-sm rounded-lg transition-colors"
        >
          Réessayer
        </button>
      </div>
    );
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <TrendingUp className="w-5 h-5 text-amber-500" />
          <h3 className="text-lg font-semibold text-white">Tendances Discogs</h3>
        </div>
        <button
          onClick={onRefresh}
          disabled={isLoading}
          className="p-2 hover:bg-slate-700 rounded-lg transition-colors disabled:opacity-50"
          title="Actualiser les tendances"
        >
          <RefreshCw className={`w-4 h-4 text-slate-400 ${isLoading ? 'animate-spin' : ''}`} />
        </button>
      </div>

      {isLoading && releases.length === 0 ? (
        <div className="flex gap-4 overflow-x-auto pb-4 scrollbar-thin scrollbar-thumb-slate-700">
          {[...Array(6)].map((_, i) => (
            <div
              key={i}
              className="flex-shrink-0 w-40 bg-slate-800 rounded-xl animate-pulse"
            >
              <div className="aspect-square bg-slate-700 rounded-t-xl" />
              <div className="p-3 space-y-2">
                <div className="h-4 bg-slate-700 rounded w-3/4" />
                <div className="h-3 bg-slate-700 rounded w-1/2" />
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="flex gap-4 overflow-x-auto pb-4 scrollbar-thin scrollbar-thumb-slate-700 scrollbar-track-transparent">
          {releases.map((release) => (
            <TrendingCard
              key={release.id}
              release={release}
              onSelect={onSelectRelease}
            />
          ))}
        </div>
      )}
    </div>
  );
}

interface TrendingCardProps {
  release: DiscogsTrendingRelease;
  onSelect: (release: DiscogsTrendingRelease) => void;
}

function TrendingCard({ release, onSelect }: TrendingCardProps) {
  // Parse artist and title from the release title (format: "Artist - Title")
  const [artist, ...titleParts] = release.title.split(' - ');
  const title = titleParts.join(' - ') || artist;
  const displayArtist = titleParts.length > 0 ? artist : 'Artiste inconnu';

  const fallbackImage = `https://picsum.photos/seed/${release.id}/300/300`;

  return (
    <div
      onClick={() => onSelect(release)}
      className="flex-shrink-0 w-40 bg-slate-800 rounded-xl overflow-hidden group hover:ring-2 hover:ring-amber-500/50 transition-all cursor-pointer"
    >
      {/* Cover Image */}
      <div className="relative aspect-square">
        <img
          src={release.thumb || fallbackImage}
          alt={release.title}
          className="w-full h-full object-cover"
          onError={(e) => {
            (e.target as HTMLImageElement).src = fallbackImage;
          }}
        />

        {/* Hover Overlay */}
        <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
          <ExternalLink className="w-8 h-8 text-white" />
        </div>
      </div>

      {/* Info */}
      <div className="p-3">
        <h4 className="font-medium text-white text-sm truncate" title={title}>
          {title}
        </h4>
        <p className="text-slate-400 text-xs truncate" title={displayArtist}>
          {displayArtist}
        </p>
        <DiscogsCredit releaseId={release.id} />

        <div className="flex items-center justify-between mt-2">
          <span className="text-slate-500 text-xs">{release.year || 'N/A'}</span>
          {release.community && (
            <div className="flex items-center gap-2 text-xs">
              <span className="flex items-center gap-0.5 text-emerald-400" title="Possesseurs">
                <Users className="w-3 h-3" />
                {formatCount(release.community.have)}
              </span>
              <span className="flex items-center gap-0.5 text-pink-400" title="Souhaits">
                <Heart className="w-3 h-3" />
                {formatCount(release.community.want)}
              </span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function formatCount(count: number): string {
  if (count >= 1000) {
    return `${(count / 1000).toFixed(1)}k`;
  }
  return count.toString();
}

export default TrendingVinyls;
