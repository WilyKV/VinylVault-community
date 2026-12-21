import { Clock, Archive, Heart, Trash2 } from 'lucide-react';
import type { VinylRecord } from '@/shared/types/vinyl';
import { RecordStatus } from '@/shared/types/vinyl';
import { DiscogsCredit } from '@/shared/ui/DiscogsCredit';

interface RecentAdditionsProps {
  vinyls: VinylRecord[];
  onView: (vinyl: VinylRecord) => void;
  onDelete: (id: number) => void;
  onToggleStatus: (id: number) => void;
}

export function RecentAdditions({ vinyls, onView, onDelete, onToggleStatus }: RecentAdditionsProps) {
  if (vinyls.length === 0) {
    return (
      <div className="bg-slate-800/50 rounded-xl p-6 text-center">
        <Clock className="w-10 h-10 text-slate-600 mx-auto mb-2" />
        <p className="text-slate-400 text-sm">Aucun vinyle ajouté récemment</p>
      </div>
    );
  }

  return (
    <div>
      <div className="flex items-center gap-2 mb-4">
        <Clock className="w-5 h-5 text-emerald-500" />
        <h3 className="text-lg font-semibold text-white">Ajouts récents</h3>
      </div>

      <div className="flex gap-4 overflow-x-auto pb-4 scrollbar-thin scrollbar-thumb-slate-700 scrollbar-track-transparent">
        {vinyls.slice(0, 10).map((vinyl) => (
          <RecentCard
            key={vinyl.id}
            vinyl={vinyl}
            onView={onView}
            onDelete={onDelete}
            onToggleStatus={onToggleStatus}
          />
        ))}
      </div>
    </div>
  );
}

interface RecentCardProps {
  vinyl: VinylRecord;
  onView: (vinyl: VinylRecord) => void;
  onDelete: (id: number) => void;
  onToggleStatus: (id: number) => void;
}

function RecentCard({ vinyl, onView, onDelete, onToggleStatus }: RecentCardProps) {
  const fallbackImage = `https://picsum.photos/seed/${vinyl.id}/300/300`;

  const handleDelete = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (confirm('Êtes-vous sûr de vouloir supprimer ce vinyle ?')) {
      onDelete(vinyl.id);
    }
  };

  const handleToggleStatus = (e: React.MouseEvent) => {
    e.stopPropagation();
    onToggleStatus(vinyl.id);
  };

  return (
    <div
      onClick={() => onView(vinyl)}
      className="flex-shrink-0 w-40 bg-slate-800 rounded-xl overflow-hidden group hover:ring-2 hover:ring-amber-500/50 transition-all cursor-pointer relative"
    >
      {/* Delete Button */}
      <button
        onClick={handleDelete}
        className="absolute top-2 left-2 z-10 p-1.5 bg-red-600/80 hover:bg-red-600 rounded-full transition-all opacity-0 group-hover:opacity-100 shadow-lg"
        title="Supprimer"
      >
        <Trash2 className="w-3 h-3 text-white" />
      </button>

      {/* Cover Image */}
      <div className="relative aspect-square">
        <img
          src={vinyl.coverUrl || fallbackImage}
          alt={`${vinyl.title} by ${vinyl.artist}`}
          className="w-full h-full object-cover"
          onError={(e) => {
            (e.target as HTMLImageElement).src = fallbackImage;
          }}
        />

        {/* Status Badge */}
        <button
          onClick={handleToggleStatus}
          className={`absolute top-2 right-2 p-1.5 rounded-full transition-colors ${
            vinyl.status === RecordStatus.OWNED
              ? 'bg-emerald-600 hover:bg-emerald-500'
              : 'bg-pink-600 hover:bg-pink-500'
          }`}
          title={vinyl.status === RecordStatus.OWNED ? 'Déplacer vers souhaits' : 'Marquer comme possédé'}
        >
          {vinyl.status === RecordStatus.OWNED ? (
            <Archive className="w-3.5 h-3.5 text-white" />
          ) : (
            <Heart className="w-3.5 h-3.5 text-white" />
          )}
        </button>
      </div>

      {/* Info */}
      <div className="p-3">
        <h4 className="font-medium text-white text-sm truncate" title={vinyl.title}>
          {vinyl.title}
        </h4>
        <p className="text-slate-400 text-xs truncate" title={vinyl.artist}>
          {vinyl.artist}
        </p>
        <DiscogsCredit releaseId={vinyl.discogsId} />

        <div className="flex items-center justify-between mt-2">
          <span className="text-slate-500 text-xs">{vinyl.year || 'N/A'}</span>
          {vinyl.estimatedPrice && (
            <span className="text-emerald-400 text-xs font-medium">
              {vinyl.estimatedPrice.toFixed(0)} €
            </span>
          )}
        </div>
      </div>
    </div>
  );
}

export default RecentAdditions;
