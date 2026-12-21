import { BarChart3, PieChart, TrendingUp, Users, Palette, Calendar, ChevronRight, Sparkles } from 'lucide-react';
import type { CollectionStats } from '@/shared/types/vinyl';

interface StatsPreviewProps {
  stats: CollectionStats | null;
  onClick: () => void;
}

export function StatsPreview({ stats, onClick }: StatsPreviewProps) {
  if (!stats) return null;

  // Mini data for preview charts
  const hasColorData = stats.colorDistribution.length > 0;
  const hasDecadeData = stats.decadeDistribution.length > 0;
  const hasArtistData = stats.topArtists.length > 0;

  return (
    <button
      onClick={onClick}
      className="w-full group relative overflow-hidden rounded-2xl bg-gradient-to-br from-slate-800 via-slate-800 to-slate-900 border border-slate-700/50 hover:border-amber-500/50 transition-all duration-300 text-left"
    >
      {/* Animated gradient overlay */}
      <div className="absolute inset-0 bg-gradient-to-r from-amber-500/0 via-amber-500/5 to-purple-500/0 opacity-0 group-hover:opacity-100 transition-opacity duration-500" />

      {/* Sparkle effects */}
      <div className="absolute top-4 right-4 opacity-0 group-hover:opacity-100 transition-all duration-300 transform group-hover:rotate-12">
        <Sparkles className="w-6 h-6 text-amber-400" />
      </div>

      <div className="relative p-5">
        {/* Header */}
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-gradient-to-br from-amber-500/20 to-purple-500/20 border border-amber-500/20">
              <BarChart3 className="w-5 h-5 text-amber-400" />
            </div>
            <div>
              <h3 className="text-lg font-semibold text-white group-hover:text-amber-400 transition-colors">
                Analytics & Statistiques
              </h3>
              <p className="text-sm text-slate-400">Explorez votre collection en détail</p>
            </div>
          </div>
          <div className="flex items-center gap-1 text-slate-400 group-hover:text-amber-400 transition-colors">
            <span className="text-sm font-medium">Voir tout</span>
            <ChevronRight className="w-4 h-4 transform group-hover:translate-x-1 transition-transform" />
          </div>
        </div>

        {/* Preview Stats Grid */}
        <div className="grid grid-cols-3 gap-3">
          {/* Color Distribution Preview */}
          <div className="bg-slate-700/30 rounded-xl p-3 border border-slate-600/30 group-hover:border-slate-600/50 transition-colors">
            <div className="flex items-center gap-2 mb-2">
              <Palette className="w-4 h-4 text-violet-400" />
              <span className="text-xs font-medium text-slate-300">Couleurs</span>
            </div>
            {hasColorData ? (
              <div className="flex gap-1">
                {stats.colorDistribution.slice(0, 4).map((color, i) => (
                  <div
                    key={i}
                    className="w-4 h-4 rounded-full border border-slate-500/50"
                    style={{ backgroundColor: getColorHex(color.name) }}
                    title={color.name}
                  />
                ))}
                {stats.colorDistribution.length > 4 && (
                  <div className="w-4 h-4 rounded-full bg-slate-600 flex items-center justify-center text-[8px] text-slate-300">
                    +{stats.colorDistribution.length - 4}
                  </div>
                )}
              </div>
            ) : (
              <div className="text-xs text-slate-500">Aucune donnée</div>
            )}
          </div>

          {/* Decade Distribution Preview */}
          <div className="bg-slate-700/30 rounded-xl p-3 border border-slate-600/30 group-hover:border-slate-600/50 transition-colors">
            <div className="flex items-center gap-2 mb-2">
              <Calendar className="w-4 h-4 text-blue-400" />
              <span className="text-xs font-medium text-slate-300">Décennies</span>
            </div>
            {hasDecadeData ? (
              <div className="flex items-end gap-0.5 h-4">
                {stats.decadeDistribution.slice(0, 5).map((decade, i) => {
                  const maxCount = Math.max(...stats.decadeDistribution.map(d => d.count));
                  const height = (decade.count / maxCount) * 100;
                  return (
                    <div
                      key={i}
                      className="flex-1 bg-gradient-to-t from-blue-500 to-blue-400 rounded-t-sm"
                      style={{ height: `${Math.max(height, 15)}%` }}
                      title={`${decade.name}: ${decade.count}`}
                    />
                  );
                })}
              </div>
            ) : (
              <div className="text-xs text-slate-500">Aucune donnée</div>
            )}
          </div>

          {/* Top Artist Preview */}
          <div className="bg-slate-700/30 rounded-xl p-3 border border-slate-600/30 group-hover:border-slate-600/50 transition-colors">
            <div className="flex items-center gap-2 mb-2">
              <Users className="w-4 h-4 text-pink-400" />
              <span className="text-xs font-medium text-slate-300">Top artiste</span>
            </div>
            {hasArtistData ? (
              <div className="truncate text-xs text-white font-medium">
                {stats.topArtists[0].name}
                <span className="text-slate-400 ml-1">({stats.topArtists[0].count})</span>
              </div>
            ) : (
              <div className="text-xs text-slate-500">Aucune donnée</div>
            )}
          </div>
        </div>

        {/* Bottom Stats Row */}
        <div className="mt-4 pt-4 border-t border-slate-700/50 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-1.5">
              <PieChart className="w-4 h-4 text-emerald-400" />
              <span className="text-xs text-slate-400">
                <span className="text-emerald-400 font-semibold">{stats.topGenres.length}</span> genres
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <TrendingUp className="w-4 h-4 text-amber-400" />
              <span className="text-xs text-slate-400">
                <span className={`font-semibold ${(stats.profit ?? 0) >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>
                  {(stats.profit ?? 0) >= 0 ? '+' : ''}{(stats.profit ?? 0).toFixed(0)}€
                </span> plus-value
              </span>
            </div>
          </div>
          <div className="text-xs text-slate-500">
            {stats.totalTracks} pistes • Ø {(stats.avgPrice ?? 0).toFixed(0)}€/vinyle
          </div>
        </div>
      </div>
    </button>
  );
}

// Helper function to get hex color from French color name
function getColorHex(colorName: string): string {
  const colorMap: Record<string, string> = {
    'Noir': '#1a1a1a',
    'Blanc': '#f5f5f5',
    'Rouge': '#dc2626',
    'Bleu': '#2563eb',
    'Vert': '#16a34a',
    'Jaune': '#eab308',
    'Orange': '#ea580c',
    'Violet': '#7c3aed',
    'Rose': '#ec4899',
    'Gris': '#6b7280',
    'Marron': '#92400e',
    'Transparent': '#94a3b8',
    'Multicolore': '#8b5cf6',
    'Splatter': '#8b5cf6',
    'Picture Disc': '#06b6d4',
    'Or': '#fbbf24',
    'Argent': '#9ca3af',
  };
  return colorMap[colorName] || '#6b7280';
}

export default StatsPreview;
