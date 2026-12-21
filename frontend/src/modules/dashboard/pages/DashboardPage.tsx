import { useCallback } from 'react';
import { useNavigate } from 'react-router';
import { Loader2, Sparkles } from 'lucide-react';
import { useVinylData } from '@/contexts/VinylDataContext';
import { useModal } from '@/contexts/ModalContext';
import { useDiscogsTrending } from '@/modules/dashboard/hooks/useDiscogsTrending';
import { useDiscogsRecommendations } from '@/modules/dashboard/hooks/useDiscogsRecommendations';
import { StatsBoard } from '@/modules/dashboard/components/StatsBoard';
import { StatsPreview } from '@/modules/dashboard/components/StatsPreview';
import { RecommendedVinyls } from '@/modules/dashboard/components/RecommendedVinyls';
import { RecommendationWidget } from '@/modules/dashboard/components/RecommendationWidget';
import { TrendingVinyls } from '@/modules/dashboard/components/TrendingVinyls';
import { RecentAdditions } from '@/modules/dashboard/components/RecentAdditions';
import { RecordStatus } from '@/shared/types/vinyl';

interface DiscogsLoadPromptProps {
  label: string;
  isLoading: boolean;
  onLoad: () => void;
}

function DiscogsLoadPrompt({ label, isLoading, onLoad }: DiscogsLoadPromptProps) {
  return (
    <div className="bg-slate-800 rounded-xl p-6 border border-slate-700 flex flex-wrap items-center justify-between gap-4">
      <div className="flex items-center gap-2">
        <Sparkles className="w-5 h-5 text-purple-500" />
        <h2 className="text-lg font-semibold text-white">{label}</h2>
      </div>
      <button
        onClick={onLoad}
        disabled={isLoading}
        className="flex items-center gap-2 px-4 py-2 bg-purple-600 hover:bg-purple-500 disabled:opacity-50 text-white text-sm font-medium rounded-lg transition-colors"
      >
        {isLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
        {isLoading ? 'Chargement...' : `Charger ${label.toLowerCase()}`}
      </button>
    </div>
  );
}

export default function DashboardPage() {
  const navigate = useNavigate();
  const { vinyls, stats, statsLoading, discogsToken, handleDelete, handleToggleStatus } =
    useVinylData();
  const { openModal, setSelectedVinyl, setSelectedTrendingReleaseId } = useModal();

  const vinylDiscogsIds = vinyls
    .map((v) => v.discogsId)
    .filter((id): id is number => id !== undefined);

  const {
    trendingReleases,
    isLoading: trendingLoading,
    error: trendingError,
    hasLoaded: trendingHasLoaded,
    loadTrending,
    refresh: refreshTrending,
  } = useDiscogsTrending(discogsToken);

  const {
    recommendations,
    isLoading: recommendationsLoading,
    error: recommendationsError,
    hasLoaded: recommendationsHasLoaded,
    loadRecommendations,
    refresh: refreshRecommendations,
  } = useDiscogsRecommendations(discogsToken, stats || undefined, vinylDiscogsIds);

  const handleViewVinyl = useCallback(
    (vinyl: (typeof vinyls)[number]) => {
      setSelectedVinyl(vinyl);
      openModal('detail');
    },
    [setSelectedVinyl, openModal],
  );

  const handleSelectTrendingRelease = useCallback(
    (release: { id: number }) => {
      setSelectedTrendingReleaseId(release.id);
      openModal('scan');
    },
    [setSelectedTrendingReleaseId, openModal],
  );

  const showRecommendations =
    discogsToken !== '' &&
    stats !== null &&
    (stats.topGenres.length > 0 || stats.topArtists.length > 0);

  return (
    <div className="space-y-6">
      <section className="space-y-5">
        <h2 className="text-xl font-bold">Ma collection</h2>
        <div className="flex flex-wrap gap-3">
          <button className="bg-amber-400 text-slate-950 font-semibold rounded-xl px-4 py-3" onClick={()=>openModal('scan')}>Scanner un vinyle</button>
          <button className="bg-slate-800 border border-slate-600 rounded-xl px-4 py-3" onClick={()=>navigate('/collection')}>Parcourir</button>
          {vinyls.some(v=>v.status===RecordStatus.OWNED) && <button className="bg-slate-800 border border-slate-600 rounded-xl px-4 py-3" onClick={()=>{
            const owned=vinyls.filter(v=>v.status===RecordStatus.OWNED);
            handleViewVinyl(owned[Math.floor(Math.random()*owned.length)]);
          }}>Un disque au hasard</button>}
        </div>
      <StatsBoard stats={stats} isLoading={statsLoading} />

      <StatsPreview stats={stats} onClick={() => navigate('/stats')} />

      <RecentAdditions vinyls={vinyls} onView={handleViewVinyl} onDelete={handleDelete} onToggleStatus={handleToggleStatus}/>
      <details className="space-y-5">
      <summary className="text-xl font-bold cursor-pointer py-3">Découvrir des disques</summary>
      {showRecommendations && (
        recommendationsHasLoaded ? (
          <RecommendedVinyls
            recommendations={recommendations}
            isLoading={recommendationsLoading}
            error={recommendationsError}
            onRefresh={refreshRecommendations}
            onSelectRelease={handleSelectTrendingRelease}
          />
        ) : (
          <DiscogsLoadPrompt
            label="Recommandé pour toi"
            isLoading={recommendationsLoading}
            onLoad={loadRecommendations}
          />
        )
      )}

      <RecommendationWidget onSelectRelease={handleSelectTrendingRelease} />

      {discogsToken !== '' && (
        trendingHasLoaded ? (
          <TrendingVinyls
            releases={trendingReleases}
            isLoading={trendingLoading}
            error={trendingError}
            onRefresh={refreshTrending}
            onSelectRelease={handleSelectTrendingRelease}
          />
        ) : (
          <DiscogsLoadPrompt
            label="Tendances Discogs"
            isLoading={trendingLoading}
            onLoad={loadTrending}
          />
        )
      )}

      </details>
      </section>
    </div>
  );
}
