import { useEffect } from 'react';
import { Link } from 'react-router';
import { BarChart3, TrendingUp, PieChart, DollarSign, Calendar } from 'lucide-react';

const DESCRIPTION = 'Analysez votre collection de vinyles avec les statistiques avancées VinylVault : valeur, genres, évolution et bien plus.';

export function FeatureStatsPage() {
  useEffect(() => {
    document.title = 'Statistiques Vinyles - VinylVault';
    const meta = document.querySelector('meta[name="description"]');
    if (meta) {
      meta.setAttribute('content', DESCRIPTION);
    } else {
      const tag = document.createElement('meta');
      tag.name = 'description';
      tag.content = DESCRIPTION;
      document.head.appendChild(tag);
    }
  }, []);

  const isAuthenticated = Boolean(localStorage.getItem('access_token'));

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-emerald-900/20 to-slate-900 text-white">
      <div className="max-w-3xl mx-auto px-4 py-16">
        <div className="flex items-center gap-3 mb-6">
          <BarChart3 className="w-12 h-12 text-emerald-400" />
          <span className="text-sm font-semibold text-emerald-400 uppercase tracking-widest">VinylVault</span>
        </div>

        <h1 className="text-4xl sm:text-5xl font-extrabold mb-4 leading-tight">
          Statistiques Vinyles
        </h1>
        <p className="text-lg text-slate-300 mb-10">
          {DESCRIPTION}
        </p>

        <ul className="space-y-4 mb-10">
          {[
            { icon: PieChart, text: 'Répartition de votre collection par genre, décennie et format' },
            { icon: TrendingUp, text: 'Évolution de votre collection dans le temps avec courbes de tendance' },
            { icon: DollarSign, text: 'Analyse financière : valeur estimée et évolution de votre patrimoine vinyle' },
            { icon: Calendar, text: 'Historique des ajouts mois par mois pour suivre votre activité' },
            { icon: BarChart3, text: 'Top artistes, labels et pays d\'origine de votre collection' },
          ].map(({ icon: Icon, text }, i) => (
            <li key={i} className="flex items-start gap-3">
              <Icon className="w-5 h-5 text-emerald-400 mt-0.5 shrink-0" />
              <span className="text-slate-200">{text}</span>
            </li>
          ))}
        </ul>

        <div className="bg-slate-800/60 rounded-xl p-6 mb-8 border border-slate-700">
          <p className="text-sm text-slate-400 italic">Aperçu de l'interface Statistiques - graphiques de répartition et tableau de synthèse.</p>
          <div className="mt-4 h-32 rounded-lg bg-slate-700/50 flex items-center justify-center">
            <BarChart3 className="w-16 h-16 text-slate-600" />
          </div>
        </div>

        <Link
          to={isAuthenticated ? '/stats' : '/login'}
          className="inline-block px-8 py-4 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-xl transition-colors text-lg"
        >
          Essayer maintenant
        </Link>
      </div>
    </div>
  );
}
