import { useEffect } from 'react';
import { Link } from 'react-router';
import { Disc3, Music, Trophy, Users, Zap, Star } from 'lucide-react';

const DESCRIPTION = 'Testez vos connaissances musicales avec le Blind Test VinylVault : devinez les artistes et albums de votre collection à l\'écoute.';

export function FeatureBlindTestPage() {
  useEffect(() => {
    document.title = 'Blind Test Vinyle - VinylVault';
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
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-violet-900/20 to-slate-900 text-white">
      <div className="max-w-3xl mx-auto px-4 py-16">
        <div className="flex items-center gap-3 mb-6">
          <Disc3 className="w-12 h-12 text-violet-400" />
          <span className="text-sm font-semibold text-violet-400 uppercase tracking-widest">VinylVault</span>
        </div>

        <h1 className="text-4xl sm:text-5xl font-extrabold mb-4 leading-tight">
          Blind Test Vinyle
        </h1>
        <p className="text-lg text-slate-300 mb-10">
          {DESCRIPTION}
        </p>

        <ul className="space-y-4 mb-10">
          {[
            { icon: Music, text: 'Devinez les titres et artistes uniquement à l\'écoute d\'un extrait' },
            { icon: Trophy, text: 'Classements et scores enregistrés automatiquement' },
            { icon: Users, text: 'Mode multijoueur : défiez vos amis en équipe' },
            { icon: Zap, text: 'Generé depuis votre propre collection de vinyles' },
            { icon: Star, text: 'Disponible en accès Premium - jusqu\'à 10 parties par semaine' },
          ].map(({ icon: Icon, text }, i) => (
            <li key={i} className="flex items-start gap-3">
              <Icon className="w-5 h-5 text-violet-400 mt-0.5 shrink-0" />
              <span className="text-slate-200">{text}</span>
            </li>
          ))}
        </ul>

        <div className="bg-slate-800/60 rounded-xl p-6 mb-8 border border-slate-700">
          <p className="text-sm text-slate-400 italic">Aperçu de l'interface Blind Test - écran de sélection de difficulté et lecteur audio intégré.</p>
          <div className="mt-4 h-32 rounded-lg bg-slate-700/50 flex items-center justify-center">
            <Disc3 className="w-16 h-16 text-slate-600 animate-spin" style={{ animationDuration: '3s' }} />
          </div>
        </div>

        <Link
          to={isAuthenticated ? '/blind-test-app' : '/login'}
          className="inline-block px-8 py-4 bg-violet-600 hover:bg-violet-500 text-white font-bold rounded-xl transition-colors text-lg"
        >
          Essayer maintenant
        </Link>
      </div>
    </div>
  );
}
