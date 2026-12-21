import { isAxiosError } from 'axios';
import apiClient from '@/shared/api/client';
import { useState, useEffect, useMemo } from 'react';
import { useParams } from 'react-router';
import {
  Disc3,
  Music,
  Heart,
  Archive,
  Loader2,
  Search,
  SlidersHorizontal,
  Calendar,
  Tag,
  LayoutGrid,
  List,
  X,
  ExternalLink,
  User,
  Star,
  TrendingUp,
  Clock,
} from 'lucide-react';
import type { VinylRecord } from '@/shared/types/vinyl';
import type { ShowcaseConfig } from '@/shared/types/share';
import { RecordStatus, VinylCondition, ConditionLabels } from '@/shared/types/vinyl';
import { VinylCard } from '@/shared/ui/VinylCard';
import { VinylDetailModal } from '@/shared/ui/VinylDetailModal';
import { DiscogsCredit, DiscogsNotice } from '@/shared/ui/DiscogsCredit';

interface ShareData {
  ownerName: string;
  scope: 'COLLECTION' | 'WISHLIST' | 'ALL';
  showcaseConfig: ShowcaseConfig | null;
  stats: {
    totalCount: number;
    totalValue: number | null;
    topGenres: Array<{ name: string; count: number }>;
  };
  showcase: {
    topArtists: Array<{ name: string; count: number }>;
    recentAdditions: VinylRecord[];
    avgRating: number;
    ratingDistribution: Record<string, number>;
    decadeDistribution: Array<{ name: string; count: number }>;
  };
  vinyls: VinylRecord[];
}

type SortOption = 'artist' | 'year' | 'addedDate' | 'estimatedPrice' | 'title';
type ViewMode = 'grid' | 'list';

export function PublicSharePage() {
  const { token } = useParams<{ token: string }>();
  const [data, setData] = useState<ShareData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filters and sorting
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'OWNED' | 'WISHLIST'>('ALL');
  const [genreFilter, setGenreFilter] = useState<string>('ALL');
  const [sortBy, setSortBy] = useState<SortOption>('addedDate');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
  const [viewMode, setViewMode] = useState<ViewMode>('grid');

  // Selected vinyl for detail modal
  const [selectedVinyl, setSelectedVinyl] = useState<VinylRecord | null>(null);

  useEffect(() => {
    const fetchShareData = async () => {
      try {
        const { data: shareData } = await apiClient.get(`/api/share/${token}`);
        setData(shareData);
      } catch (error) {
        setError(isAxiosError(error) && error.response?.status === 404
          ? 'Ce lien de partage est invalide ou a expiré'
          : 'Impossible de charger la collection partagée');
      } finally {
        setIsLoading(false);
      }
    };

    if (token) {
      fetchShareData();
    }
  }, [token]);

  // Showcase config with defaults
  const sc: ShowcaseConfig = useMemo(() => {
    if (!data?.showcaseConfig) {
      return {
        showStats: true,
        showTopGenres: true,
        showTopArtists: true,
        showRecentAdditions: true,
        showRatings: true,
        showBio: false,
        bio: '',
        headerColor: '#d97706',
        displayMode: 'grid',
      };
    }
    return data.showcaseConfig;
  }, [data]);

  // Get unique genres from vinyls
  const availableGenres = useMemo(() => {
    if (!data) return [];
    const genres = new Set<string>();
    data.vinyls.forEach(v => {
      if (v.genre) genres.add(v.genre);
    });
    return Array.from(genres).sort();
  }, [data]);

  // Filter and sort vinyls
  const filteredAndSortedVinyls = useMemo(() => {
    if (!data) return [];

    let result = [...data.vinyls];

    // Status filter
    if (statusFilter !== 'ALL') {
      result = result.filter(v => v.status === statusFilter);
    }

    // Genre filter
    if (genreFilter !== 'ALL') {
      result = result.filter(v => v.genre === genreFilter);
    }

    // Search filter
    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase();
      result = result.filter(v =>
        v.title.toLowerCase().includes(query) ||
        v.artist.toLowerCase().includes(query) ||
        v.genre?.toLowerCase().includes(query) ||
        v.label?.toLowerCase().includes(query) ||
        v.year?.toString().includes(query)
      );
    }

    // Sort
    result.sort((a, b) => {
      let comparison = 0;

      switch (sortBy) {
        case 'artist':
          comparison = a.artist.localeCompare(b.artist);
          break;
        case 'title':
          comparison = a.title.localeCompare(b.title);
          break;
        case 'year':
          comparison = (a.year || 0) - (b.year || 0);
          break;
        case 'estimatedPrice':
          comparison = (a.estimatedPrice || 0) - (b.estimatedPrice || 0);
          break;
        case 'addedDate':
        default:
          comparison = new Date(a.addedDate).getTime() - new Date(b.addedDate).getTime();
          break;
      }

      return sortOrder === 'asc' ? comparison : -comparison;
    });

    return result;
  }, [data, searchQuery, statusFilter, genreFilter, sortBy, sortOrder]);

  // Calculate additional stats
  const additionalStats = useMemo(() => {
    if (!data) return null;

    const vinyls = filteredAndSortedVinyls;
    const collectionCount = vinyls.filter(v => v.status === RecordStatus.OWNED).length;
    const wishlistCount = vinyls.filter(v => v.status === RecordStatus.WISHLIST).length;
    const avgPrice = vinyls.filter(v => v.estimatedPrice).reduce((sum, v) => sum + (v.estimatedPrice || 0), 0) /
                     (vinyls.filter(v => v.estimatedPrice).length || 1);
    const years = vinyls.filter(v => v.year).map(v => v.year!);
    const oldestYear = years.length > 0 ? Math.min(...years) : null;
    const newestYear = years.length > 0 ? Math.max(...years) : null;

    return {
      collectionCount,
      wishlistCount,
      avgPrice: avgPrice > 0 ? Math.round(avgPrice) : null,
      oldestYear,
      newestYear,
    };
  }, [data, filteredAndSortedVinyls]);

  // Clear all filters
  const clearFilters = () => {
    setSearchQuery('');
    setStatusFilter('ALL');
    setGenreFilter('ALL');
  };

  const hasActiveFilters = searchQuery || statusFilter !== 'ALL' || genreFilter !== 'ALL';

  if (isLoading) {
    return (
      <div className="min-h-screen bg-slate-900 flex items-center justify-center">
        <div className="text-center">
          <Loader2 className="w-12 h-12 text-amber-500 animate-spin mx-auto mb-4" />
          <p className="text-slate-400">Chargement de la collection...</p>
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="min-h-screen bg-slate-900 flex items-center justify-center">
        <div className="text-center max-w-md px-4">
          <Disc3 className="w-20 h-20 text-slate-600 mx-auto mb-6" />
          <h1 className="text-2xl font-bold text-white mb-3">Lien introuvable</h1>
          <p className="text-slate-400 mb-6">{error || 'Ce lien de partage est invalide ou a expiré'}</p>
          <a
            href="/"
            className="inline-flex items-center gap-2 px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white rounded-lg transition-colors"
          >
            <Disc3 className="w-4 h-4" />
            Découvrir VinylVault
          </a>
        </div>
      </div>
    );
  }

  const scopeLabel = {
    COLLECTION: 'Collection',
    WISHLIST: 'Liste de souhaits',
    ALL: 'Collection complète',
  }[data.scope];

  const scopeIcon = {
    COLLECTION: Archive,
    WISHLIST: Heart,
    ALL: Disc3,
  }[data.scope];

  const ScopeIcon = scopeIcon;

  const topGenres = data.stats.topGenres
    .filter(g => g.name && g.name.trim() !== '')
    .slice(0, 5);

  const headerColor = sc.headerColor || '#d97706';

  return (
    <div className="min-h-screen bg-slate-900">
      {/* Hero Header */}
      <header
        className="border-b border-slate-700"
        style={{ background: `linear-gradient(to bottom, ${headerColor}15, transparent)` }}
      >
        <div className="max-w-7xl mx-auto px-4 py-8">
          {/* Owner Info */}
          <div className="flex items-center gap-4 mb-4">
            <div
              className="w-16 h-16 rounded-full flex items-center justify-center"
              style={{ backgroundColor: `${headerColor}30` }}
            >
              <User className="w-8 h-8" style={{ color: headerColor }} />
            </div>
            <div>
              <h1 className="text-2xl md:text-3xl font-bold text-white">{data.ownerName}</h1>
              <div className="flex items-center gap-2 text-slate-400">
                <ScopeIcon className="w-4 h-4" />
                <span>{scopeLabel}</span>
                <span className="text-slate-600">|</span>
                <span>Partagé via VinylVault</span>
              </div>
            </div>
          </div>

          {/* Bio */}
          {sc.showBio !== false && sc.bio && (
            <p className="text-slate-300 text-sm mb-6 max-w-2xl leading-relaxed">
              {sc.bio}
            </p>
          )}

          {/* Stats Grid */}
          {sc.showStats !== false && (
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 md:gap-4">
              {/* Total Count */}
              <div className="bg-slate-800/80 backdrop-blur rounded-xl p-4 border border-slate-700/50">
                <div className="flex items-center gap-2 text-slate-400 text-xs mb-1">
                  <Disc3 className="w-4 h-4" />
                  <span>Total vinyles</span>
                </div>
                <p className="text-2xl font-bold text-white">{data.stats.totalCount}</p>
              </div>

              {/* Collection/Wishlist Split */}
              {data.scope === 'ALL' && additionalStats && (
                <>
                  <div className="bg-slate-800/80 backdrop-blur rounded-xl p-4 border border-slate-700/50">
                    <div className="flex items-center gap-2 text-slate-400 text-xs mb-1">
                      <Archive className="w-4 h-4 text-emerald-400" />
                      <span>Collection</span>
                    </div>
                    <p className="text-2xl font-bold text-emerald-400">{additionalStats.collectionCount}</p>
                  </div>
                  <div className="bg-slate-800/80 backdrop-blur rounded-xl p-4 border border-slate-700/50">
                    <div className="flex items-center gap-2 text-slate-400 text-xs mb-1">
                      <Heart className="w-4 h-4 text-pink-400" />
                      <span>Souhaits</span>
                    </div>
                    <p className="text-2xl font-bold text-pink-400">{additionalStats.wishlistCount}</p>
                  </div>
                </>
              )}

              {/* Year Range */}
              {additionalStats?.oldestYear && additionalStats?.newestYear && (
                <div className="bg-slate-800/80 backdrop-blur rounded-xl p-4 border border-slate-700/50">
                  <div className="flex items-center gap-2 text-slate-400 text-xs mb-1">
                    <Calendar className="w-4 h-4" />
                    <span>Période</span>
                  </div>
                  <p className="text-lg font-bold text-white">
                    {additionalStats.oldestYear} - {additionalStats.newestYear}
                  </p>
                </div>
              )}
            </div>
          )}

          {/* Top Genres */}
          {sc.showTopGenres !== false && topGenres.length > 0 && (
            <div className="mt-4">
              <div className="flex items-center gap-2 text-slate-400 text-sm mb-2">
                <Music className="w-4 h-4" />
                <span>Genres principaux</span>
              </div>
              <div className="flex flex-wrap gap-2">
                {topGenres.map((g) => (
                  <button
                    key={g.name}
                    onClick={() => setGenreFilter(genreFilter === g.name ? 'ALL' : g.name)}
                    className={`px-3 py-1.5 rounded-full text-sm font-medium transition-colors ${
                      genreFilter === g.name
                        ? 'bg-amber-500 text-white'
                        : 'bg-amber-600/20 text-amber-400 hover:bg-amber-600/30'
                    }`}
                  >
                    {g.name}
                    <span className="ml-1 opacity-60">({g.count})</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </header>

      {/* Showcase Sections */}
      <div className="max-w-7xl mx-auto px-4">
        {/* Top Artists */}
        {sc.showTopArtists !== false && data.showcase?.topArtists?.length > 0 && (
          <section className="py-6 border-b border-slate-800">
            <div className="flex items-center gap-2 text-slate-400 text-sm mb-3">
              <TrendingUp className="w-4 h-4" />
              <span>Top artistes</span>
            </div>
            <div className="flex gap-3 overflow-x-auto pb-2">
              {data.showcase.topArtists.map((artist, i) => (
                <div
                  key={artist.name}
                  className="flex-shrink-0 bg-slate-800 rounded-xl p-4 border border-slate-700/50 min-w-[140px] text-center"
                >
                  <div
                    className="w-12 h-12 rounded-full mx-auto mb-2 flex items-center justify-center text-lg font-bold"
                    style={{ backgroundColor: `${headerColor}30`, color: headerColor }}
                  >
                    {i + 1}
                  </div>
                  <p className="text-white font-medium text-sm truncate">{artist.name}</p>
                  <p className="text-slate-400 text-xs">{artist.count} vinyle{artist.count > 1 ? 's' : ''}</p>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Recent Additions */}
        {sc.showRecentAdditions !== false && data.showcase?.recentAdditions?.length > 0 && (
          <section className="py-6 border-b border-slate-800">
            <div className="flex items-center gap-2 text-slate-400 text-sm mb-3">
              <Clock className="w-4 h-4" />
              <span>Derniers ajouts</span>
            </div>
            <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-3">
              {data.showcase.recentAdditions.map((vinyl) => (
                <VinylCard
                  key={vinyl.id}
                  record={vinyl}
                  onView={() => setSelectedVinyl(vinyl)}
                  readOnly
                />
              ))}
            </div>
          </section>
        )}

        {/* Average Rating */}
        {sc.showRatings !== false && data.showcase?.avgRating > 0 && (
          <section className="py-6 border-b border-slate-800">
            <div className="flex items-center gap-2 text-slate-400 text-sm mb-3">
              <Star className="w-4 h-4" />
              <span>Notes</span>
            </div>
            <div className="flex items-center gap-6 flex-wrap">
              <div className="text-center">
                <div className="flex items-center gap-1 mb-1">
                  {[1, 2, 3, 4, 5].map(s => (
                    <Star
                      key={s}
                      className={`w-5 h-5 ${s <= Math.round(data.showcase.avgRating) ? 'text-amber-400 fill-amber-400' : 'text-slate-600'}`}
                    />
                  ))}
                </div>
                <p className="text-white font-bold text-lg">{data.showcase.avgRating}/5</p>
                <p className="text-slate-400 text-xs">Note moyenne</p>
              </div>
              {data.showcase.ratingDistribution && (
                <div className="flex-1 space-y-1 min-w-[200px]">
                  {[5, 4, 3, 2, 1].map(rating => {
                    const count = data.showcase.ratingDistribution[rating.toString()] || 0;
                    const total = Object.values(data.showcase.ratingDistribution).reduce((s, c) => s + c, 0);
                    const pct = total > 0 ? (count / total) * 100 : 0;
                    return (
                      <div key={rating} className="flex items-center gap-2 text-xs">
                        <span className="text-slate-400 w-3">{rating}</span>
                        <Star className="w-3 h-3 text-amber-400 fill-amber-400" />
                        <div className="flex-1 bg-slate-700 rounded-full h-2">
                          <div
                            className="bg-amber-500 h-2 rounded-full transition-all"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <span className="text-slate-500 w-6 text-right">{count}</span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </section>
        )}
      </div>

      {/* Filters Bar */}
      <div className="sticky top-0 z-40 bg-slate-900/95 backdrop-blur border-b border-slate-800">
        <div className="max-w-7xl mx-auto px-4 py-3">
          <div className="flex flex-col md:flex-row gap-3 items-stretch md:items-center">
            {/* Search */}
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Rechercher par titre, artiste, genre, label..."
                className="w-full pl-10 pr-4 py-2.5 bg-slate-800 border border-slate-700 rounded-lg text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-amber-500 focus:border-transparent"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery('')}
                  className="absolute right-3 top-1/2 transform -translate-y-1/2 text-slate-400 hover:text-white"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              {/* Status Filter */}
              {data.scope === 'ALL' && (
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)}
                  className="px-3 py-2.5 bg-slate-800 border border-slate-700 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-amber-500 text-sm"
                >
                  <option value="ALL">Tous les statuts</option>
                  <option value="OWNED">Collection</option>
                  <option value="WISHLIST">Souhaits</option>
                </select>
              )}

              {/* Genre Filter */}
              {availableGenres.length > 0 && (
                <select
                  value={genreFilter}
                  onChange={(e) => setGenreFilter(e.target.value)}
                  className="px-3 py-2.5 bg-slate-800 border border-slate-700 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-amber-500 text-sm max-w-[150px]"
                >
                  <option value="ALL">Tous les genres</option>
                  {availableGenres.map(genre => (
                    <option key={genre} value={genre}>{genre}</option>
                  ))}
                </select>
              )}

              {/* Sort */}
              <div className="flex items-center gap-1">
                <SlidersHorizontal className="w-4 h-4 text-slate-400" />
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as SortOption)}
                  className="px-3 py-2.5 bg-slate-800 border border-slate-700 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-amber-500 text-sm"
                >
                  <option value="addedDate">Date d'ajout</option>
                  <option value="artist">Artiste</option>
                  <option value="title">Titre</option>
                  <option value="year">Année</option>
                  <option value="estimatedPrice">Valeur</option>
                </select>
                <button
                  onClick={() => setSortOrder(prev => prev === 'asc' ? 'desc' : 'asc')}
                  className="px-3 py-2.5 bg-slate-800 border border-slate-700 rounded-lg text-white hover:bg-slate-700 transition-colors text-sm"
                  title={sortOrder === 'asc' ? 'Croissant' : 'Décroissant'}
                >
                  {sortOrder === 'asc' ? '↑' : '↓'}
                </button>
              </div>

              {/* View Mode Toggle */}
              <div className="flex items-center bg-slate-800 border border-slate-700 rounded-lg overflow-hidden">
                <button
                  onClick={() => setViewMode('grid')}
                  className={`p-2.5 ${viewMode === 'grid' ? 'bg-amber-600 text-white' : 'text-slate-400 hover:text-white'}`}
                  title="Vue grille"
                >
                  <LayoutGrid className="w-4 h-4" />
                </button>
                <button
                  onClick={() => setViewMode('list')}
                  className={`p-2.5 ${viewMode === 'list' ? 'bg-amber-600 text-white' : 'text-slate-400 hover:text-white'}`}
                  title="Vue liste"
                >
                  <List className="w-4 h-4" />
                </button>
              </div>

              {/* Clear Filters */}
              {hasActiveFilters && (
                <button
                  onClick={clearFilters}
                  className="px-3 py-2.5 bg-red-600/20 border border-red-600/50 text-red-400 rounded-lg hover:bg-red-600/30 transition-colors text-sm flex items-center gap-1"
                >
                  <X className="w-4 h-4" />
                  Effacer
                </button>
              )}
            </div>
          </div>

          {/* Results Count */}
          <p className="text-slate-400 text-sm mt-2">
            {filteredAndSortedVinyls.length} vinyle{filteredAndSortedVinyls.length > 1 ? 's' : ''}
            {hasActiveFilters && (
              <span className="text-amber-400"> (filtré{filteredAndSortedVinyls.length > 1 ? 's' : ''})</span>
            )}
          </p>
        </div>
      </div>

      {/* Vinyl Grid/List */}
      <main className="max-w-7xl mx-auto px-4 py-6">
        {filteredAndSortedVinyls.length === 0 ? (
          <div className="text-center py-16">
            <Disc3 className="w-20 h-20 text-slate-700 mx-auto mb-4" />
            <h3 className="text-xl font-medium text-white mb-2">Aucun vinyle trouvé</h3>
            <p className="text-slate-400 mb-4">
              {hasActiveFilters
                ? 'Aucun vinyle ne correspond à vos critères de recherche'
                : 'Cette collection ne contient pas encore de vinyles'}
            </p>
            {hasActiveFilters && (
              <button
                onClick={clearFilters}
                className="px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white rounded-lg transition-colors"
              >
                Effacer les filtres
              </button>
            )}
          </div>
        ) : viewMode === 'grid' ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3 md:gap-4">
            {filteredAndSortedVinyls.map((vinyl) => (
              <VinylCard
                key={vinyl.id}
                record={vinyl}
                onView={() => setSelectedVinyl(vinyl)}
                readOnly
              />
            ))}
          </div>
        ) : (
          <VinylListView
            vinyls={filteredAndSortedVinyls}
            onSelect={setSelectedVinyl}
            showSections={data.scope === 'ALL' && statusFilter === 'ALL'}
          />
        )}
      </main>

      {/* Footer */}
      <footer className="bg-slate-800 border-t border-slate-700 mt-12">
        <div className="max-w-7xl mx-auto px-4 py-8">
          <div className="flex flex-col md:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <Disc3 className="w-8 h-8 text-amber-500" />
              <div>
                <p className="font-semibold text-white">VinylVault</p>
                <p className="text-sm text-slate-400">Gérez votre collection de vinyles</p>
              </div>
            </div>
            <a
              href="/"
              className="flex items-center gap-2 px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white rounded-lg transition-colors"
            >
              Découvrir VinylVault
              <ExternalLink className="w-4 h-4" />
            </a>
          </div>
        </div>
        <div className="max-w-7xl mx-auto px-4 pb-6">
          <DiscogsNotice />
        </div>
      </footer>

      {/* Detail Modal */}
      <VinylDetailModal
        isOpen={!!selectedVinyl}
        vinyl={selectedVinyl}
        onClose={() => setSelectedVinyl(null)}
        readOnly
      />
    </div>
  );
}

// List View Component with section separation
interface VinylListViewProps {
  vinyls: VinylRecord[];
  onSelect: (vinyl: VinylRecord) => void;
  showSections: boolean;
}

function VinylListView({ vinyls, onSelect, showSections }: VinylListViewProps) {
  const conditionColors: Record<VinylCondition, string> = {
    [VinylCondition.MINT]: 'text-emerald-400',
    [VinylCondition.NEAR_MINT]: 'text-green-400',
    [VinylCondition.VERY_GOOD_PLUS]: 'text-lime-400',
    [VinylCondition.VERY_GOOD]: 'text-yellow-400',
    [VinylCondition.GOOD]: 'text-orange-400',
    [VinylCondition.POOR]: 'text-red-400',
  };

  const collectionVinyls = vinyls.filter(v => v.status === RecordStatus.OWNED);
  const wishlistVinyls = vinyls.filter(v => v.status === RecordStatus.WISHLIST);

  const renderVinylItem = (vinyl: VinylRecord) => {
    const fallbackImage = `https://picsum.photos/seed/${vinyl.id}/300/300`;

    return (
      <div
        key={vinyl.id}
        onClick={() => onSelect(vinyl)}
        className="bg-slate-800 rounded-xl p-3 hover:ring-2 hover:ring-amber-500/50 transition-all cursor-pointer group flex items-center gap-4"
      >
        {/* Cover */}
        <div className="w-16 h-16 flex-shrink-0 rounded-lg overflow-hidden bg-slate-700">
          <img
            src={vinyl.coverUrl || fallbackImage}
            alt={`${vinyl.title} cover`}
            className="w-full h-full object-cover"
            onError={(e) => {
              (e.target as HTMLImageElement).src = fallbackImage;
            }}
            loading="lazy"
          />
        </div>

        {/* Info */}
        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <h3 className="font-semibold text-white truncate group-hover:text-amber-400 transition-colors">
                {vinyl.title}
              </h3>
              <p className="text-slate-400 text-sm truncate">{vinyl.artist}</p>
              <DiscogsCredit releaseId={vinyl.discogsId} />
            </div>
            {vinyl.condition && (
              <span className={`text-xs font-medium flex-shrink-0 ${conditionColors[vinyl.condition]}`}>
                {ConditionLabels[vinyl.condition]}
              </span>
            )}
          </div>
          <div className="flex items-center gap-4 mt-1 text-xs text-slate-500">
            {vinyl.year && <span>{vinyl.year}</span>}
            {vinyl.genre && (
              <span className="flex items-center gap-1">
                <Tag className="w-3 h-3" />
                {vinyl.genre.split(',')[0].trim()}
              </span>
            )}
            {vinyl.rating !== undefined && (
              <span className="flex items-center gap-0.5">
                {[...Array(5)].map((_, i) => (
                  <Star
                    key={i}
                    className={`w-3 h-3 ${
                      i < vinyl.rating! ? 'text-amber-400 fill-amber-400' : 'text-slate-600'
                    }`}
                  />
                ))}
              </span>
            )}
          </div>
        </div>
      </div>
    );
  };

  if (!showSections) {
    return (
      <div className="space-y-2">
        {vinyls.map(renderVinylItem)}
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Collection Section */}
      {collectionVinyls.length > 0 && (
        <div>
          <div className="flex items-center gap-3 mb-4 pb-2 border-b border-emerald-500/30">
            <div className="flex items-center gap-2 px-3 py-1.5 bg-emerald-600/20 rounded-lg">
              <Archive className="w-5 h-5 text-emerald-400" />
              <span className="text-emerald-400 font-semibold">Collection</span>
            </div>
            <span className="text-slate-400 text-sm">{collectionVinyls.length} vinyle{collectionVinyls.length > 1 ? 's' : ''}</span>
          </div>
          <div className="space-y-2">
            {collectionVinyls.map(renderVinylItem)}
          </div>
        </div>
      )}

      {/* Wishlist Section */}
      {wishlistVinyls.length > 0 && (
        <div>
          <div className="flex items-center gap-3 mb-4 pb-2 border-b border-pink-500/30">
            <div className="flex items-center gap-2 px-3 py-1.5 bg-pink-600/20 rounded-lg">
              <Heart className="w-5 h-5 text-pink-400" />
              <span className="text-pink-400 font-semibold">Liste de souhaits</span>
            </div>
            <span className="text-slate-400 text-sm">{wishlistVinyls.length} vinyle{wishlistVinyls.length > 1 ? 's' : ''}</span>
          </div>
          <div className="space-y-2">
            {wishlistVinyls.map(renderVinylItem)}
          </div>
        </div>
      )}
    </div>
  );
}

export default PublicSharePage;
