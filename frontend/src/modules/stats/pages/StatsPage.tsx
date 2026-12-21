import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip, BarChart, Bar, XAxis, YAxis, CartesianGrid, AreaChart, Area } from 'recharts';
import { ArrowLeft, Disc3, Heart, Clock, Wallet, TrendingUp, Music, Palette, Calendar, Users, Star, BarChart3, Tag, Gem, Award, Target } from 'lucide-react';
import type { CollectionStats } from '@/shared/types/vinyl';

interface StatsPageProps {
  stats: CollectionStats | null;
  isLoading: boolean;
  onBack: () => void;
}

const COLOR_PALETTE = ['#f59e0b', '#10b981', '#3b82f6', '#8b5cf6', '#ec4899', '#ef4444', '#14b8a6', '#f97316'];

const VINYL_COLOR_MAP: Record<string, string> = {
  'Noir': '#1a1a1a', 'Blanc': '#f5f5f5', 'Rouge': '#dc2626', 'Bleu': '#2563eb',
  'Vert': '#16a34a', 'Jaune': '#eab308', 'Orange': '#ea580c', 'Violet': '#7c3aed',
  'Rose': '#ec4899', 'Gris': '#6b7280', 'Marron': '#92400e', 'Transparent': '#94a3b8',
  'Multicolore': '#8b5cf6', 'Splatter': '#8b5cf6', 'Picture Disc': '#06b6d4',
  'Or': '#fbbf24', 'Argent': '#9ca3af',
};

export function StatsPage({ stats, isLoading, onBack }: StatsPageProps) {
  const formatListeningTime = (minutes: number): string => {
    if (minutes < 60) return `${minutes} min`;
    const hours = Math.floor(minutes / 60);
    const remainingMinutes = minutes % 60;
    if (hours < 24) return remainingMinutes > 0 ? `${hours}h ${remainingMinutes}min` : `${hours}h`;
    const days = Math.floor(hours / 24);
    const remainingHours = hours % 24;
    return remainingHours > 0 ? `${days}j ${remainingHours}h` : `${days} jours`;
  };

  const formatMonth = (month: string): string => {
    const [y, m] = month.split('-');
    const months = ['Jan', 'Fev', 'Mar', 'Avr', 'Mai', 'Jun', 'Jul', 'Aou', 'Sep', 'Oct', 'Nov', 'Dec'];
    return `${months[parseInt(m, 10) - 1]} ${y.slice(2)}`;
  };

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="flex items-center gap-4">
          <button onClick={onBack} className="p-2 hover:bg-slate-700 rounded-lg transition-colors">
            <ArrowLeft className="w-5 h-5 text-slate-400" />
          </button>
          <h2 className="text-2xl font-bold text-white">Analytics & Statistiques</h2>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[...Array(8)].map((_, i) => (
            <div key={i} className="bg-slate-800 rounded-xl p-4 animate-pulse">
              <div className="h-4 bg-slate-700 rounded w-1/3 mb-2"></div>
              <div className="h-8 bg-slate-700 rounded w-1/2"></div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (!stats) {
    return (
      <div className="space-y-6">
        <div className="flex items-center gap-4">
          <button onClick={onBack} className="p-2 hover:bg-slate-700 rounded-lg transition-colors">
            <ArrowLeft className="w-5 h-5 text-slate-400" />
          </button>
          <h2 className="text-2xl font-bold text-white">Analytics & Statistiques</h2>
        </div>
        <div className="bg-slate-800 rounded-xl p-6 text-center">
          <BarChart3 className="w-12 h-12 text-slate-600 mx-auto mb-3" />
          <p className="text-slate-400">Aucune statistique disponible</p>
        </div>
      </div>
    );
  }

  // Prepare chart data
  const colorChartData = stats.colorDistribution.map((item) => ({
    name: item.name, value: item.count, fill: VINYL_COLOR_MAP[item.name] || '#6b7280',
  }));
  const decadeChartData = stats.decadeDistribution.map((item, index) => ({
    name: item.name, value: item.count, fill: COLOR_PALETTE[index % COLOR_PALETTE.length],
  }));
  const genreChartData = stats.topGenres.map((item, index) => ({
    name: item.name, value: item.count, fill: COLOR_PALETTE[index % COLOR_PALETTE.length],
  }));
  const timelineData = (stats.acquisitionTimeline || []).map(item => ({
    name: formatMonth(item.month), count: item.count, spent: item.spent, value: item.value,
  }));
  const ratingData = [1, 2, 3, 4, 5].map(r => ({
    name: `${r}`, value: (stats.ratingDistribution || {})[r] || 0,
    fill: r >= 4 ? '#f59e0b' : r === 3 ? '#6b7280' : '#ef4444',
  }));
  const priceByGenreData = (stats.priceByGenre || []).map((item, index) => ({
    name: item.genre.length > 12 ? item.genre.slice(0, 12) + '...' : item.genre,
    fullName: item.genre, value: item.avgPrice, count: item.count,
    fill: COLOR_PALETTE[index % COLOR_PALETTE.length],
  }));

  const financialLevel = stats.financialLevel || 'advanced';
  const hasBasicFinancial = financialLevel === 'basic' || financialLevel === 'advanced';
  const hasAdvancedFinancial = financialLevel === 'advanced';

  const mainStats = [
    { icon: Disc3, label: 'Vinyles', value: stats.totalCount.toString(), color: 'text-amber-500', bgColor: 'bg-amber-500/10' },
    { icon: Heart, label: 'Souhaits', value: stats.wishlistCount.toString(), color: 'text-pink-500', bgColor: 'bg-pink-500/10' },
    { icon: Music, label: 'Pistes', value: stats.totalTracks.toString(), color: 'text-blue-500', bgColor: 'bg-blue-500/10' },
    { icon: Clock, label: "Temps d'ecoute", value: formatListeningTime(stats.totalListeningMinutes), color: 'text-emerald-500', bgColor: 'bg-emerald-500/10' },
  ];
  const financialStats = hasBasicFinancial ? [
    { icon: Wallet, label: 'Total investi', value: `${(stats.totalSpent ?? 0).toFixed(0)} \u20AC`, color: 'text-blue-500', bgColor: 'bg-blue-500/10' },
    { icon: TrendingUp, label: 'Valeur estimee', value: `${(stats.totalValue ?? 0).toFixed(0)} \u20AC`, color: 'text-violet-500', bgColor: 'bg-violet-500/10' },
    { icon: TrendingUp, label: 'Plus/moins-value', value: `${(stats.profit ?? 0) >= 0 ? '+' : ''}${(stats.profit ?? 0).toFixed(0)} \u20AC`, color: (stats.profit ?? 0) >= 0 ? 'text-emerald-500' : 'text-red-500', bgColor: (stats.profit ?? 0) >= 0 ? 'bg-emerald-500/10' : 'bg-red-500/10' },
    { icon: Star, label: 'Prix moyen', value: `${(stats.avgPrice ?? 0).toFixed(0)} \u20AC`, color: 'text-amber-500', bgColor: 'bg-amber-500/10' },
  ] : [];

  const hasRatings = ratingData.some(r => r.value > 0);
  const rarityTiers = stats.rarityTiers || { over50: 0, over100: 0, over200: 0 };
  const mostValuable = stats.mostValuableVinyls || [];
  const topLabels = stats.topLabels || [];
  const wishlistInsights = stats.wishlistInsights || { totalValue: 0, count: 0, topGenres: [] };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center gap-4">
        <button onClick={onBack} className="p-2 hover:bg-slate-700 rounded-lg transition-colors" title="Retour">
          <ArrowLeft className="w-5 h-5 text-slate-400" />
        </button>
        <div>
          <h2 className="text-2xl font-bold text-white">Analytics & Statistiques</h2>
          <p className="text-slate-400 text-sm">Vue detaillee de votre collection</p>
        </div>
      </div>

      {/* Main Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {mainStats.map((stat, index) => (
          <div key={index} className={`${stat.bgColor} rounded-xl p-4`}>
            <div className="flex items-center gap-2 mb-2">
              <stat.icon className={`w-5 h-5 ${stat.color}`} />
              <span className="text-slate-400 text-sm">{stat.label}</span>
            </div>
            <p className={`text-2xl font-bold ${stat.color}`}>{stat.value}</p>
          </div>
        ))}
      </div>

      {/* Financial Stats */}
      {hasBasicFinancial ? (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {financialStats.map((stat, index) => (
            <div key={index} className={`${stat.bgColor} rounded-xl p-4`}>
              <div className="flex items-center gap-2 mb-2">
                <stat.icon className={`w-5 h-5 ${stat.color}`} />
                <span className="text-slate-400 text-sm">{stat.label}</span>
              </div>
              <p className={`text-2xl font-bold ${stat.color}`}>{stat.value}</p>
            </div>
          ))}
        </div>
      ) : (
        <div className="relative rounded-xl overflow-hidden">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 blur-sm pointer-events-none select-none">
            {[
              { label: 'Total investi', value: '---', bgColor: 'bg-blue-500/10' },
              { label: 'Valeur estimee', value: '---', bgColor: 'bg-violet-500/10' },
              { label: 'Plus/moins-value', value: '---', bgColor: 'bg-emerald-500/10' },
              { label: 'Prix moyen', value: '---', bgColor: 'bg-amber-500/10' },
            ].map((stat, index) => (
              <div key={index} className={`${stat.bgColor} rounded-xl p-4`}>
                <span className="text-slate-400 text-sm">{stat.label}</span>
                <p className="text-2xl font-bold text-slate-500">{stat.value}</p>
              </div>
            ))}
          </div>
          <div className="absolute inset-0 flex items-center justify-center bg-slate-900/50 rounded-xl">
            <div className="text-center px-4">
              <Wallet className="w-8 h-8 text-slate-500 mx-auto mb-2" />
              <p className="text-white font-medium">Analyse financiere</p>
              <p className="text-slate-400 text-sm">Statistiques avancées indisponibles</p>
            </div>
          </div>
        </div>
      )}

      {/* Value Over Time (Advanced) */}
      {hasAdvancedFinancial && timelineData.length > 1 && (
        <div className="bg-slate-800 rounded-xl p-5">
          <div className="flex items-center gap-2 mb-4">
            <TrendingUp className="w-5 h-5 text-emerald-400" />
            <h3 className="text-white font-semibold">Valeur vs Investissement</h3>
          </div>
          <div className="flex items-center gap-4 mb-3">
            <div className="flex items-center gap-1.5">
              <div className="w-3 h-3 rounded-full bg-emerald-500" />
              <span className="text-slate-400 text-xs">Valeur estimee</span>
            </div>
            <div className="flex items-center gap-1.5">
              <div className="w-3 h-3 rounded-full bg-blue-500" />
              <span className="text-slate-400 text-xs">Total investi</span>
            </div>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={timelineData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
                <XAxis dataKey="name" tick={{ fill: '#94a3b8', fontSize: 11 }} axisLine={{ stroke: '#475569' }} />
                <YAxis tick={{ fill: '#94a3b8', fontSize: 11 }} axisLine={{ stroke: '#475569' }} />
                <Tooltip contentStyle={{ backgroundColor: '#1e293b', border: '1px solid #334155', borderRadius: '8px', color: 'white' }}
                  formatter={(value?: number, name?: string) => [`${(value ?? 0).toFixed(0)} \u20AC`, name === 'value' ? 'Valeur' : 'Investi']} />
                <Area type="monotone" dataKey="value" stroke="#10b981" fill="#10b981" fillOpacity={0.1} strokeWidth={2} />
                <Area type="monotone" dataKey="spent" stroke="#3b82f6" fill="#3b82f6" fillOpacity={0.1} strokeWidth={2} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {/* Acquisition Timeline */}
      {timelineData.length > 1 && (
        <div className="bg-slate-800 rounded-xl p-5">
          <div className="flex items-center gap-2 mb-4">
            <Calendar className="w-5 h-5 text-purple-400" />
            <h3 className="text-white font-semibold">Timeline d'acquisition</h3>
          </div>
          <div className="h-48">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={timelineData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
                <XAxis dataKey="name" tick={{ fill: '#94a3b8', fontSize: 11 }} axisLine={{ stroke: '#475569' }} />
                <YAxis tick={{ fill: '#94a3b8', fontSize: 11 }} axisLine={{ stroke: '#475569' }} allowDecimals={false} />
                <Tooltip contentStyle={{ backgroundColor: '#1e293b', border: '1px solid #334155', borderRadius: '8px', color: 'white' }}
                  formatter={(value?: number) => [`${value ?? 0} vinyles`, 'Ajouts']} />
                <Bar dataKey="count" fill="#a855f7" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {/* Rarity & Most Valuable (Advanced) */}
      {hasAdvancedFinancial && <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {(rarityTiers && (rarityTiers.over50 > 0 || rarityTiers.over100 > 0 || rarityTiers.over200 > 0)) && (
          <div className="bg-slate-800 rounded-xl p-5">
            <div className="flex items-center gap-2 mb-4">
              <Gem className="w-5 h-5 text-cyan-400" />
              <h3 className="text-white font-semibold">Rarete de la collection</h3>
            </div>
            <div className="space-y-3">
              {[
                { label: 'Plus de 200\u20AC', count: rarityTiers.over200, color: 'from-amber-500 to-amber-600', textColor: 'text-amber-400' },
                { label: 'Plus de 100\u20AC', count: rarityTiers.over100, color: 'from-purple-500 to-purple-600', textColor: 'text-purple-400' },
                { label: 'Plus de 50\u20AC', count: rarityTiers.over50, color: 'from-blue-500 to-blue-600', textColor: 'text-blue-400' },
              ].map(tier => (
                <div key={tier.label} className="flex items-center gap-3">
                  <div className={`w-10 h-10 rounded-lg bg-gradient-to-br ${tier.color} flex items-center justify-center`}>
                    <span className="text-white font-bold text-sm">{tier.count}</span>
                  </div>
                  <div className="flex-1">
                    <p className={`font-medium ${tier.textColor}`}>{tier.label}</p>
                    <div className="h-1.5 bg-slate-700 rounded-full mt-1 overflow-hidden">
                      <div className={`h-full bg-gradient-to-r ${tier.color} rounded-full`}
                        style={{ width: `${stats.totalCount > 0 ? (tier.count / stats.totalCount) * 100 : 0}%` }} />
                    </div>
                  </div>
                  <span className="text-slate-500 text-sm">{stats.totalCount > 0 ? ((tier.count / stats.totalCount) * 100).toFixed(0) : 0}%</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {mostValuable && mostValuable.length > 0 && (
          <div className="bg-slate-800 rounded-xl p-5">
            <div className="flex items-center gap-2 mb-4">
              <Award className="w-5 h-5 text-amber-400" />
              <h3 className="text-white font-semibold">Vinyles les plus precieux</h3>
            </div>
            <div className="space-y-2.5">
              {mostValuable.map((vinyl, index) => (
                <div key={index} className="flex items-center gap-3 p-2 rounded-lg hover:bg-slate-700/30 transition-colors">
                  <span className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold ${
                    index === 0 ? 'bg-amber-500 text-white' : index === 1 ? 'bg-slate-500 text-white' : 'bg-slate-700 text-slate-300'
                  }`}>{index + 1}</span>
                  {vinyl.coverUrl ? (
                    <img src={vinyl.coverUrl} alt="" className="w-10 h-10 rounded object-cover" />
                  ) : (
                    <div className="w-10 h-10 bg-slate-700 rounded flex items-center justify-center">
                      <Disc3 className="w-5 h-5 text-slate-500" />
                    </div>
                  )}
                  <div className="flex-1 min-w-0">
                    <p className="text-white text-sm font-medium truncate">{vinyl.title}</p>
                    <p className="text-slate-400 text-xs truncate">{vinyl.artist}</p>
                  </div>
                  <span className="text-amber-400 font-bold text-sm whitespace-nowrap">{vinyl.price.toFixed(0)}\u20AC</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>}

      {/* Colors & Genres */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {colorChartData.length > 0 && (
          <div className="bg-slate-800 rounded-xl p-5">
            <div className="flex items-center gap-2 mb-4">
              <Palette className="w-5 h-5 text-violet-400" />
              <h3 className="text-white font-semibold">Couleurs des vinyles</h3>
            </div>
            <div className="flex items-center gap-6">
              <div className="w-40 h-40">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={colorChartData} cx="50%" cy="50%" innerRadius={35} outerRadius={70} paddingAngle={2} dataKey="value">
                      {colorChartData.map((entry, index) => (<Cell key={`cell-${index}`} fill={entry.fill} stroke="#1e293b" strokeWidth={2} />))}
                    </Pie>
                    <Tooltip contentStyle={{ backgroundColor: '#1e293b', border: 'none', borderRadius: '8px', color: 'white' }}
                      formatter={(value, name) => [`${value} vinyles`, name]} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="flex-1 space-y-2">
                {colorChartData.map((item) => (
                  <div key={item.name} className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div className="w-4 h-4 rounded-full border border-slate-600" style={{ backgroundColor: item.fill }} />
                      <span className="text-slate-300 text-sm">{item.name}</span>
                    </div>
                    <span className="text-slate-400 text-sm font-medium">{item.value}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
        {genreChartData.length > 0 && (
          <div className="bg-slate-800 rounded-xl p-5">
            <div className="flex items-center gap-2 mb-4">
              <Music className="w-5 h-5 text-emerald-400" />
              <h3 className="text-white font-semibold">Top genres</h3>
            </div>
            <div className="flex items-center gap-6">
              <div className="w-40 h-40">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={genreChartData} cx="50%" cy="50%" innerRadius={35} outerRadius={70} paddingAngle={2} dataKey="value">
                      {genreChartData.map((entry, index) => (<Cell key={`cell-${index}`} fill={entry.fill} stroke="#1e293b" strokeWidth={2} />))}
                    </Pie>
                    <Tooltip contentStyle={{ backgroundColor: '#1e293b', border: 'none', borderRadius: '8px', color: 'white' }}
                      formatter={(value, name) => [`${value} vinyles`, name]} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="flex-1 space-y-2">
                {genreChartData.map((item, index) => (
                  <div key={item.name} className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div className="w-4 h-4 rounded-full" style={{ backgroundColor: COLOR_PALETTE[index % COLOR_PALETTE.length] }} />
                      <span className="text-slate-300 text-sm">{item.name}</span>
                    </div>
                    <span className="text-slate-400 text-sm font-medium">{item.value}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Decade Distribution */}
      {decadeChartData.length > 0 && (
        <div className="bg-slate-800 rounded-xl p-5">
          <div className="flex items-center gap-2 mb-4">
            <Calendar className="w-5 h-5 text-blue-400" />
            <h3 className="text-white font-semibold">Distribution par decennie</h3>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={decadeChartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
                <XAxis dataKey="name" tick={{ fill: '#94a3b8', fontSize: 12 }} axisLine={{ stroke: '#475569' }} />
                <YAxis tick={{ fill: '#94a3b8', fontSize: 12 }} axisLine={{ stroke: '#475569' }} />
                <Tooltip contentStyle={{ backgroundColor: '#1e293b', border: 'none', borderRadius: '8px', color: 'white' }}
                  formatter={(value) => [`${value} vinyles`, 'Nombre']} />
                <Bar dataKey="value" radius={[4, 4, 0, 0]}>
                  {decadeChartData.map((entry, index) => (<Cell key={`cell-${index}`} fill={entry.fill} />))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {/* Price by Genre (Advanced) */}
      {hasAdvancedFinancial && priceByGenreData.length > 0 && (
        <div className="bg-slate-800 rounded-xl p-5">
          <div className="flex items-center gap-2 mb-4">
            <Target className="w-5 h-5 text-orange-400" />
            <h3 className="text-white font-semibold">Prix moyen par genre</h3>
          </div>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={priceByGenreData} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" stroke="#334155" horizontal={false} />
                <XAxis type="number" tick={{ fill: '#94a3b8', fontSize: 11 }} axisLine={{ stroke: '#475569' }} />
                <YAxis type="category" dataKey="name" width={100} tick={{ fill: '#94a3b8', fontSize: 11 }} axisLine={{ stroke: '#475569' }} />
                <Tooltip contentStyle={{ backgroundColor: '#1e293b', border: '1px solid #334155', borderRadius: '8px', color: 'white' }}
                  formatter={(value?: number) => [`${(value ?? 0).toFixed(0)} \u20AC`, 'Prix moyen']} />
                <Bar dataKey="value" radius={[0, 4, 4, 0]}>
                  {priceByGenreData.map((entry, index) => (<Cell key={`cell-${index}`} fill={entry.fill} />))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {/* Top Artists & Top Labels */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {stats.topArtists.length > 0 && (
          <div className="bg-slate-800 rounded-xl p-5">
            <div className="flex items-center gap-2 mb-4">
              <Users className="w-5 h-5 text-pink-400" />
              <h3 className="text-white font-semibold">Top artistes</h3>
            </div>
            <div className="space-y-2">
              {stats.topArtists.map((artist, index) => (
                <div key={artist.name} className="flex items-center gap-3 p-2.5 bg-slate-700/30 rounded-xl border border-slate-600/30">
                  <div className="w-9 h-9 rounded-full bg-gradient-to-br from-amber-500 to-pink-500 flex items-center justify-center text-white font-bold text-sm">{index + 1}</div>
                  <div className="flex-1 min-w-0">
                    <p className="text-white font-medium truncate">{artist.name}</p>
                    <p className="text-slate-400 text-sm">{artist.count} vinyle{artist.count > 1 ? 's' : ''}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
        {topLabels.length > 0 && (
          <div className="bg-slate-800 rounded-xl p-5">
            <div className="flex items-center gap-2 mb-4">
              <Tag className="w-5 h-5 text-cyan-400" />
              <h3 className="text-white font-semibold">Top labels</h3>
            </div>
            <div className="space-y-2">
              {topLabels.map((label, index) => (
                <div key={label.name} className="flex items-center gap-3 p-2.5 bg-slate-700/30 rounded-xl border border-slate-600/30">
                  <div className="w-9 h-9 rounded-full bg-gradient-to-br from-cyan-500 to-blue-500 flex items-center justify-center text-white font-bold text-sm">{index + 1}</div>
                  <div className="flex-1 min-w-0">
                    <p className="text-white font-medium truncate">{label.name}</p>
                    <p className="text-slate-400 text-sm">{label.count} vinyle{label.count > 1 ? 's' : ''}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Rating Distribution & Wishlist Insights */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {hasRatings && (
          <div className="bg-slate-800 rounded-xl p-5">
            <div className="flex items-center gap-2 mb-4">
              <Star className="w-5 h-5 text-amber-400" />
              <h3 className="text-white font-semibold">Distribution des notes</h3>
              {(stats.avgRating || 0) > 0 && (
                <span className="ml-auto text-amber-400 font-bold">{stats.avgRating}/5</span>
              )}
            </div>
            <div className="h-40">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={ratingData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
                  <XAxis dataKey="name" tick={{ fill: '#94a3b8', fontSize: 14 }} axisLine={{ stroke: '#475569' }}
                    tickFormatter={(v) => '\u2605'.repeat(parseInt(v))} />
                  <YAxis tick={{ fill: '#94a3b8', fontSize: 12 }} axisLine={{ stroke: '#475569' }} allowDecimals={false} />
                  <Tooltip contentStyle={{ backgroundColor: '#1e293b', border: 'none', borderRadius: '8px', color: 'white' }}
                    formatter={(value) => [`${value} vinyles`, 'Note']}
                    labelFormatter={(label) => `${label} etoile${parseInt(label as string) > 1 ? 's' : ''}`} />
                  <Bar dataKey="value" radius={[4, 4, 0, 0]}>
                    {ratingData.map((entry, index) => (<Cell key={`cell-${index}`} fill={entry.fill} />))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}

        {hasAdvancedFinancial && wishlistInsights && wishlistInsights.count > 0 && (
          <div className="bg-slate-800 rounded-xl p-5">
            <div className="flex items-center gap-2 mb-4">
              <Heart className="w-5 h-5 text-pink-400" />
              <h3 className="text-white font-semibold">Analyse de la wishlist</h3>
            </div>
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div className="bg-pink-500/10 rounded-lg p-3 text-center">
                  <p className="text-2xl font-bold text-pink-400 mb-1">{wishlistInsights.count}</p>
                  <p className="text-slate-400 text-xs">Vinyles souhaités</p>
                </div>
                <div className="bg-pink-500/10 rounded-lg p-3 text-center">
                  <p className="text-2xl font-bold text-pink-400 mb-1">{wishlistInsights.totalValue.toFixed(0)}\u20AC</p>
                  <p className="text-slate-400 text-xs">Valeur totale</p>
                </div>
              </div>
              {wishlistInsights.topGenres.length > 0 && (
                <div>
                  <p className="text-slate-400 text-xs uppercase tracking-wider mb-2">Genres les plus souhaités</p>
                  <div className="flex flex-wrap gap-2">
                    {wishlistInsights.topGenres.map((genre) => (
                      <span key={genre.name} className="px-3 py-1 bg-pink-500/10 border border-pink-500/20 text-pink-300 rounded-full text-sm">
                        {genre.name} ({genre.count})
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Condition Distribution */}
      {Object.keys(stats.conditionDistribution).some(key => stats.conditionDistribution[key as keyof typeof stats.conditionDistribution] > 0) && (
        <div className="bg-slate-800 rounded-xl p-5">
          <div className="flex items-center gap-2 mb-4">
            <Star className="w-5 h-5 text-amber-400" />
            <h3 className="text-white font-semibold">Etat des vinyles</h3>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
            {Object.entries(stats.conditionDistribution).map(([condition, count]) => {
              const labels: Record<string, string> = {
                MINT: 'Neuf (M)', NEAR_MINT: 'Quasi Neuf (NM)', VERY_GOOD_PLUS: 'Tres Bon+ (VG+)',
                VERY_GOOD: 'Tres Bon (VG)', GOOD: 'Bon (G)', POOR: 'Mauvais (P)',
              };
              if (count === 0) return null;
              return (
                <div key={condition} className="bg-slate-700/30 rounded-xl p-3 text-center border border-slate-600/30">
                  <p className="text-2xl font-bold text-amber-500">{count}</p>
                  <p className="text-slate-400 text-xs">{labels[condition] || condition}</p>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

export default StatsPage;
