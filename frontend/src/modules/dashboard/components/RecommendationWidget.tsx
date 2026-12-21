import { Loader2, RefreshCw, Sparkles, X, TrendingUp } from 'lucide-react';
import { useRecommendations } from '@/modules/dashboard/hooks/useRecommendations';
import { useSubscription } from '@/shared/subscription/SubscriptionContext';

interface RecommendationWidgetProps {
  onSelectRelease: (release: { id: number }) => void;
}

export function RecommendationWidget({ onSelectRelease }: RecommendationWidgetProps) {
  const { canAccess } = useSubscription();
  const { recommendations, isLoading, error, hasLoaded, load, refresh, dismiss } =
    useRecommendations();

  if (!canAccess('recommendations')) {
    return null;
  }

  // On-demand: nothing is fetched until the user asks, matching the Discogs
  // trends/reco widgets on the dashboard.
  if (!hasLoaded) {
    return (
      <div className="bg-slate-800 rounded-xl p-6 border border-slate-700 flex items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          <Sparkles className="w-5 h-5 text-purple-500" />
          <h2 className="text-lg font-semibold text-white">Recommandations personnalisées</h2>
        </div>
        <button
          onClick={load}
          disabled={isLoading}
          className="flex items-center gap-2 px-4 py-2 bg-purple-600 hover:bg-purple-500 disabled:opacity-50 text-white text-sm font-medium rounded-lg transition-colors"
        >
          {isLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
          {isLoading ? 'Chargement...' : 'Charger les recommandations'}
        </button>
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-slate-800 rounded-xl p-6 border border-slate-700">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-purple-500" />
            <h2 className="text-lg font-semibold text-white">Recommandations personnalisées</h2>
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
            <h2 className="text-lg font-semibold text-white">Recommandations personnalisées</h2>
          </div>
          <p className="text-slate-400 text-sm">Basé sur votre collection et vos goûts</p>
        </div>
        <button
          onClick={refresh}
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
            {recommendations.map((recommendation) => (
              <div
                key={recommendation.discogsId}
                className="flex-none w-40 bg-slate-700 rounded-xl overflow-hidden transition-all hover:scale-105 group relative"
              >
                <button
                  onClick={() => onSelectRelease({ id: recommendation.discogsId })}
                  className="w-full"
                >
                  <div className="relative aspect-square bg-slate-600">
                    {recommendation.data.thumb ? (
                      <img
                        src={recommendation.data.thumb}
                        alt={recommendation.data.title}
                        className="absolute inset-0 w-full h-full object-cover"
                      />
                    ) : (
                      <div className="absolute inset-0 flex items-center justify-center">
                        <TrendingUp className="w-12 h-12 text-slate-500" />
                      </div>
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />

                    {/* Score badge */}
                    <div className="absolute top-2 left-2 px-2 py-1 bg-purple-600/90 backdrop-blur-sm rounded text-xs font-semibold text-white">
                      {Math.round(recommendation.score * 100)}%
                    </div>
                  </div>

                  <div className="p-3">
                    <p className="text-white text-sm font-medium truncate mb-1">
                      {recommendation.data.title}
                    </p>
                    <p className="text-slate-400 text-xs truncate mb-2">
                      {recommendation.data.artist}
                    </p>
                    <p className="text-slate-500 text-xs truncate mb-2">
                      {recommendation.reason}
                    </p>
                    {recommendation.data.year && (
                      <p className="text-slate-500 text-xs">
                        {recommendation.data.year}
                      </p>
                    )}
                  </div>
                </button>

                {/* Dismiss button */}
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    dismiss(recommendation.discogsId);
                  }}
                  className="absolute top-2 right-2 p-1 bg-slate-900/80 hover:bg-slate-800 backdrop-blur-sm rounded-full transition-colors opacity-0 group-hover:opacity-100"
                  title="Ne plus recommander"
                >
                  <X className="w-3 h-3 text-white" />
                </button>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="text-center py-8">
          <Sparkles className="w-12 h-12 text-slate-600 mx-auto mb-3" />
          <p className="text-slate-400">Aucune recommandation disponible</p>
          <p className="text-slate-500 text-sm mt-1">
            Ajoutez plus de vinyles à votre collection pour obtenir des suggestions personnalisées
          </p>
        </div>
      )}
    </div>
  );
}

export default RecommendationWidget;
