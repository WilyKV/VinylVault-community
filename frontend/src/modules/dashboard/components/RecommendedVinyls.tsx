import { RefreshCw, Sparkles, TrendingUp, Users } from 'lucide-react';
import { DiscogsCredit } from '@/shared/ui/DiscogsCredit';

interface RecommendedRelease {
  id: number;
  title: string;
  thumb: string;
  year?: string;
  label?: string[];
  genre?: string[];
  community?: {
    want: number;
    have: number;
  };
  score: number;
}

interface RecommendedVinylsProps {
  recommendations: RecommendedRelease[];
  isLoading: boolean;
  error: string | null;
  onRefresh: () => void;
  onSelectRelease: (release: { id: number }) => void;
}

export function RecommendedVinyls({
  recommendations,
  isLoading,
  error,
  onRefresh,
  onSelectRelease,
}: RecommendedVinylsProps) {
  if (error) {
    return (
      <div className="bg-slate-800 rounded-xl p-6 border border-slate-700">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-purple-500" />
            <h2 className="text-lg font-semibold text-white">Recommandé pour toi</h2>
          </div>
        </div>
        <p className="text-red-400 text-sm">{error}</p>
      </div>
    );
  }

  return (
    <div className="bg-slate-800 rounded-xl p-6 border border-slate-700">
      <div className="flex items-center justify-between mb-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <Sparkles className="w-5 h-5 text-purple-500" />
            <h2 className="text-lg font-semibold text-white">Recommandé pour toi</h2>
          </div>
          <p className="text-slate-400 text-sm">Basé sur tes genres et artistes favoris</p>
        </div>
        <button
          onClick={onRefresh}
          disabled={isLoading}
          className="p-2 hover:bg-slate-700 rounded-lg transition-colors disabled:opacity-50"
          title="Rafraîchir"
        >
          <RefreshCw className={`w-4 h-4 text-slate-400 ${isLoading ? 'animate-spin' : ''}`} />
        </button>
      </div>

      {isLoading && recommendations.length === 0 ? (
        <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-4">
          {[...Array(6)].map((_, i) => (
            <div key={i} className="bg-slate-700 rounded-xl animate-pulse">
              <div className="aspect-square bg-slate-600 rounded-t-xl" />
              <div className="p-3 space-y-2">
                <div className="h-3 bg-slate-600 rounded w-3/4" />
                <div className="h-2 bg-slate-600 rounded w-1/2" />
              </div>
            </div>
          ))}
        </div>
      ) : recommendations.length > 0 ? (
        <div className="overflow-x-auto -mx-6 px-6">
          <div className="flex gap-4 min-w-max pb-2">
            {recommendations.map((release) => (
              <div key={release.id} className="flex-none w-40 bg-slate-700 rounded-xl overflow-hidden transition-all hover:scale-105 group">
                <button
                  type="button"
                  onClick={() => onSelectRelease({ id: release.id })}
                  className="w-full hover:bg-slate-600"
                >
                  <div className="relative aspect-square bg-slate-600">
                    {release.thumb ? (
                      <img
                        src={release.thumb}
                        alt={release.title}
                        className="absolute inset-0 w-full h-full object-cover"
                      />
                    ) : (
                      <div className="absolute inset-0 flex items-center justify-center">
                        <TrendingUp className="w-12 h-12 text-slate-500" />
                      </div>
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
                  </div>
                  <div className="p-3">
                    <p className="text-white text-sm font-medium truncate mb-1">
                      {release.title}
                    </p>
                    <p className="text-slate-400 text-xs truncate mb-2">
                      {release.year || 'N/A'}
                    </p>
                    {release.community && (
                      <div className="flex items-center gap-2 text-xs text-slate-500">
                        <div className="flex items-center gap-1">
                          <Users className="w-3 h-3" />
                          <span>{release.community.want}</span>
                        </div>
                        <div className="flex items-center gap-1">
                          <TrendingUp className="w-3 h-3" />
                          <span>{release.community.have}</span>
                        </div>
                      </div>
                    )}
                  </div>
                </button>
                <div className="px-3 pb-3">
                  <DiscogsCredit releaseId={release.id} />
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="text-center py-8">
          <Sparkles className="w-12 h-12 text-slate-600 mx-auto mb-3" />
          <p className="text-slate-400">Aucune recommandation disponible</p>
          <p className="text-slate-500 text-sm mt-1">Ajoute plus de vinyles pour obtenir des suggestions</p>
        </div>
      )}
    </div>
  );
}

export default RecommendedVinyls;
