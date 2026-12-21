import { Link } from 'react-router';
import { AppLauncher } from '../components/AppLauncher';

export default function MorePage() {
  return <section className="space-y-6">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h2 className="text-2xl font-bold">Plus</h2>
    </div>
    <AppLauncher/>
    <div className="flex flex-wrap gap-3">
      <Link to="/settings" className="bg-slate-800 rounded-xl px-4 py-3">Réglages</Link>
      <Link to="/contact" className="bg-slate-800 rounded-xl px-4 py-3">Aide</Link>
    </div>
  </section>;
}
