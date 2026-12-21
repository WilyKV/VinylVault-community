import { Award } from 'lucide-react';

const thresholds = [1, 10, 50, 100, 500, 1000];

export function CatalogueBadges({ points }: { points: number }) {
  const next = thresholds.find(threshold => threshold > points);

  return (
    <div className="space-y-2">
      <p className="font-medium text-white">{points} {points === 1 ? 'point' : 'points'} de contribution</p>
      <div className="flex flex-wrap gap-2">
        {thresholds.filter(threshold => threshold <= points).map(threshold => (
          <span key={threshold} className="inline-flex items-center gap-1.5 rounded-full bg-amber-900/40 px-2.5 py-1 text-xs text-amber-200">
            <Award size={14} /> {threshold === 1 ? 'Première contribution' : `Badge ${threshold} points`}
          </span>
        ))}
      </div>
      {next && <p className="text-xs text-slate-400">Prochain badge à {next} {next === 1 ? 'point' : 'points'}.</p>}
    </div>
  );
}
