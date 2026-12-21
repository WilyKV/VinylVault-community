import { Link } from 'react-router';
import {
  Archive,
  Heart,
  BarChart3,
  Disc3,
  Users,
  MapPin,
  User,
  Wrench,
  Shield,
} from 'lucide-react';
import { useAuth } from '@/shared/auth/AuthContext';
import { useSubscription } from '@/shared/subscription/SubscriptionContext';
import { routePrefetchers } from '@/shared/utils/routePrefetchers';
import { blindTestEnabled } from '@/shared/config/musicFeatures';

interface AppEntry {
  key: string;
  route: string;
  icon: React.ComponentType<{ className?: string }>;
  colorClass: string;
  gradientClass: string;
  label: string;
  description: string;
  featureGate: string | null;
  prefetcher?: () => Promise<unknown>;
}

const APP_ENTRIES: AppEntry[] = [
  {
    key: 'collection',
    route: '/collection',
    icon: Archive,
    colorClass: 'text-amber-500',
    gradientClass: 'bg-gradient-to-br from-amber-50 to-amber-100 dark:from-amber-900/20 dark:to-amber-800/20',
    label: 'Collection',
    description: 'Mes vinyles',
    featureGate: null,
  },
  {
    key: 'wishlist',
    route: '/wishlist',
    icon: Heart,
    colorClass: 'text-rose-500',
    gradientClass: 'bg-gradient-to-br from-rose-50 to-rose-100 dark:from-rose-900/20 dark:to-rose-800/20',
    label: 'Wishlist',
    description: 'Ma wishlist',
    featureGate: null,
  },
  {
    key: 'stats',
    route: '/stats',
    icon: BarChart3,
    colorClass: 'text-emerald-500',
    gradientClass: 'bg-gradient-to-br from-emerald-50 to-emerald-100 dark:from-emerald-900/20 dark:to-emerald-800/20',
    label: 'Statistiques',
    description: 'Statistiques',
    featureGate: 'advanced_stats',
    prefetcher: routePrefetchers.stats,
  },
  {
    key: 'blind-test',
    route: '/blind-test-app',
    icon: Disc3,
    colorClass: 'text-violet-500',
    gradientClass: 'bg-gradient-to-br from-violet-50 to-violet-100 dark:from-violet-900/20 dark:to-violet-800/20',
    label: 'Blind Test',
    description: 'Blind Test',
    featureGate: 'blind_test',
    prefetcher: routePrefetchers.blindTest,
  },
  {
    key: 'community-vote',
    route: '/community-vote',
    icon: Users,
    colorClass: 'text-sky-500',
    gradientClass: 'bg-gradient-to-br from-sky-50 to-sky-100 dark:from-sky-900/20 dark:to-sky-800/20',
    label: 'Votes',
    description: 'Votes communauté',
    featureGate: null,
    prefetcher: routePrefetchers.votePoll,
  },
  {
    key: 'digger',
    route: '/digger',
    icon: MapPin,
    colorClass: 'text-orange-500',
    gradientClass: 'bg-gradient-to-br from-orange-50 to-orange-100 dark:from-orange-900/20 dark:to-orange-800/20',
    label: 'Digger',
    description: 'Carnet Digger',
    featureGate: 'digger_notebook',
    prefetcher: routePrefetchers.digger,
  },
  {
    key: 'my-page',
    route: '/my-page',
    icon: User,
    colorClass: 'text-teal-500',
    gradientClass: 'bg-gradient-to-br from-teal-50 to-teal-100 dark:from-teal-900/20 dark:to-teal-800/20',
    label: 'Ma page',
    description: 'Ma page perso',
    featureGate: 'personal_page',
    prefetcher: routePrefetchers.myPage,
  },
  {
    key: 'tools',
    route: '/tools',
    icon: Wrench,
    colorClass: 'text-slate-500',
    gradientClass: 'bg-gradient-to-br from-slate-50 to-slate-100 dark:from-slate-900/20 dark:to-slate-800/20',
    label: 'Outils',
    description: 'Outils',
    featureGate: null,
    prefetcher: routePrefetchers.tools,
  },
];

export function AppLauncher() {
  const { user } = useAuth();
  const { canAccess } = useSubscription();
  const handlePrefetch = (prefetcher?: () => Promise<unknown>) => () => {
    prefetcher?.().catch(() => {});
  };

  const entries = APP_ENTRIES.filter(entry =>
    (blindTestEnabled || entry.key !== 'blind-test') && (!entry.featureGate || canAccess(entry.featureGate)),
  );

  if (user?.isAdmin) {
    entries.push({
      key: 'admin',
      route: '/admin',
      icon: Shield,
      colorClass: 'text-red-500',
      gradientClass: 'bg-gradient-to-br from-red-50 to-red-100 dark:from-red-900/20 dark:to-red-800/20',
      label: 'Admin',
      description: 'Administration',
      featureGate: null,
      prefetcher: routePrefetchers.admin,
    });
  }

  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
      {entries.map(({ key, route, icon: Icon, colorClass, gradientClass, label, description, prefetcher }) => {
        return (
          <Link
            key={key}
            to={route}
            aria-label={`Ouvrir ${label} - ${description}`}
            onMouseEnter={handlePrefetch(prefetcher)}
            onFocus={handlePrefetch(prefetcher)}
            className={`relative flex flex-col items-center gap-3 p-4 rounded-xl border border-slate-700 ${gradientClass} bg-slate-800 transition-all duration-200 hover:scale-105 hover:shadow-lg hover:shadow-slate-900/50`}
          >
            <Icon className={`w-12 h-12 ${colorClass}`} />
            <div className="text-center">
              <p className="text-sm font-semibold text-white">{label}</p>
              <p className="text-xs text-slate-400 mt-0.5">{description}</p>
            </div>
          </Link>
        );
      })}
    </div>
  );
}
