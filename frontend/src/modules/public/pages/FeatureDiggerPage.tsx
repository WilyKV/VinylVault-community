import { useEffect } from 'react';
import { Link } from 'react-router';
import { MapPin, BookOpen, Star, Navigation, Heart } from 'lucide-react';

const DESCRIPTION = 'Le Carnet Digger VinylVault : notez vos disquaires favoris, géolocalisez vos coups de cœur et ne ratez plus aucune bonne adresse.';

export function FeatureDiggerPage() {
  useEffect(() => {
    document.title = 'Carnet Digger - VinylVault';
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
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-orange-900/20 to-slate-900 text-white">
      <div className="max-w-3xl mx-auto px-4 py-16">
        <div className="flex items-center gap-3 mb-6">
          <MapPin className="w-12 h-12 text-orange-400" />
          <span className="text-sm font-semibold text-orange-400 uppercase tracking-widest">VinylVault</span>
        </div>

        <h1 className="text-4xl sm:text-5xl font-extrabold mb-4 leading-tight">
          Carnet Digger
        </h1>
        <p className="text-lg text-slate-300 mb-10">
          {DESCRIPTION}
        </p>

        <ul className="space-y-4 mb-10">
          {[
            { icon: MapPin, text: 'Géolocalisez et notez tous vos disquaires favoris sur une carte interactive' },
            { icon: BookOpen, text: 'Ajoutez des notes privées, horaires et adresses pour chaque shop' },
            { icon: Star, text: 'Notez chaque enseigne et retrouvez vos meilleures adresses en un clic' },
            { icon: Navigation, text: 'Itinéraire direct vers le disquaire le plus proche' },
            { icon: Heart, text: 'Jusqu\'à 50 disquaires enregistrés en version Premium' },
          ].map(({ icon: Icon, text }, i) => (
            <li key={i} className="flex items-start gap-3">
              <Icon className="w-5 h-5 text-orange-400 mt-0.5 shrink-0" />
              <span className="text-slate-200">{text}</span>
            </li>
          ))}
        </ul>

        <div className="bg-slate-800/60 rounded-xl p-6 mb-8 border border-slate-700">
          <p className="text-sm text-slate-400 italic">Aperçu de l'interface Carnet Digger - carte interactive avec épingles de disquaires.</p>
          <div className="mt-4 h-32 rounded-lg bg-slate-700/50 flex items-center justify-center">
            <MapPin className="w-16 h-16 text-slate-600" />
          </div>
        </div>

        <Link
          to={isAuthenticated ? '/digger' : '/login'}
          className="inline-block px-8 py-4 bg-orange-600 hover:bg-orange-500 text-white font-bold rounded-xl transition-colors text-lg"
        >
          Essayer maintenant
        </Link>
      </div>
    </div>
  );
}
