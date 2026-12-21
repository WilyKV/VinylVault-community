import { memo } from 'react';
import { Disc3, Heart, Clock, Wallet } from 'lucide-react';
import type { CollectionStats } from '@/shared/types/vinyl';

interface StatsBoardProps {
  stats: CollectionStats | null;
  isLoading: boolean;
}

export function StatsBoard({ stats, isLoading }: StatsBoardProps) {
  // Format listening time
  const formatListeningTime = (minutes: number): string => {
    if (minutes < 60) {
      return `${minutes} min`;
    }
    const hours = Math.floor(minutes / 60);
    const remainingMinutes = minutes % 60;
    if (hours < 24) {
      return remainingMinutes > 0 ? `${hours}h ${remainingMinutes}min` : `${hours}h`;
    }
    const days = Math.floor(hours / 24);
    const remainingHours = hours % 24;
    return remainingHours > 0 ? `${days}j ${remainingHours}h` : `${days} jours`;
  };

  if (isLoading) {
    return (
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[...Array(4)].map((_, i) => (
          <div key={i} className="bg-slate-800 rounded-xl p-3 sm:p-4 animate-pulse">
            <div className="h-4 bg-slate-700 rounded w-1/3 mb-2"></div>
            <div className="h-8 bg-slate-700 rounded w-1/2"></div>
          </div>
        ))}
      </div>
    );
  }

  if (!stats) {
    return (
      <div className="bg-slate-800 rounded-xl p-6 text-center">
        <p className="text-slate-400">Aucune statistique disponible</p>
      </div>
    );
  }

  const statCards = [
    {
      icon: Disc3,
      label: 'Vinyles',
      value: stats.totalCount.toString(),
      color: 'text-amber-500',
      bgColor: 'bg-amber-500/10',
    },
    {
      icon: Heart,
      label: 'Souhaits',
      value: stats.wishlistCount.toString(),
      color: 'text-pink-500',
      bgColor: 'bg-pink-500/10',
    },
    {
      icon: Clock,
      label: "Temps d'écoute",
      value: formatListeningTime(stats.totalListeningMinutes),
      color: 'text-emerald-500',
      bgColor: 'bg-emerald-500/10',
    },
    {
      icon: Wallet,
      label: 'Total investi',
      value: `${(stats.totalSpent ?? 0).toFixed(0)} €`,
      color: 'text-blue-500',
      bgColor: 'bg-blue-500/10',
    },
  ];

  return (
    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
      {statCards.map((stat, index) => (
        <div key={index} className={`${stat.bgColor} rounded-xl p-4`}>
          <div className="flex items-center gap-2 mb-2">
            <stat.icon className={`shrink-0 w-5 h-5 ${stat.color}`} />
            <span className="text-slate-400 text-sm">{stat.label}</span>
          </div>
          <p className={`text-lg sm:text-2xl font-bold ${stat.color}`}>{stat.value}</p>
        </div>
      ))}
    </div>
  );
}

export default memo(StatsBoard);
