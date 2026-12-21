import { memo } from 'react';
import { Trash2, Heart, Archive, Star } from 'lucide-react';
import type { VinylRecord } from '@/shared/types/vinyl';
import { RecordStatus, VinylCondition, ConditionLabels } from '@/shared/types/vinyl';
import { DiscogsCredit } from '@/shared/ui/DiscogsCredit';

interface VinylCardProps {
  record: VinylRecord;
  onView: (record: VinylRecord) => void;
  onDelete?: (id: number) => void;
  onToggleStatus?: (id: number) => void;
  onRatingChange?: (id: number, rating: number | undefined) => void;
  readOnly?: boolean;
}

export function VinylCard({ record, onView, onDelete, onToggleStatus, onRatingChange, readOnly = false }: VinylCardProps) {
  const conditionColors: Record<VinylCondition, string> = {
    [VinylCondition.MINT]: 'text-emerald-400',
    [VinylCondition.NEAR_MINT]: 'text-green-400',
    [VinylCondition.VERY_GOOD_PLUS]: 'text-lime-400',
    [VinylCondition.VERY_GOOD]: 'text-yellow-400',
    [VinylCondition.GOOD]: 'text-orange-400',
    [VinylCondition.POOR]: 'text-red-400',
  };

  const fallbackImage = `https://picsum.photos/seed/${record.id}/300/300`;

  const handleDelete = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (onDelete && confirm('Êtes-vous sûr de vouloir supprimer ce vinyle ?')) {
      onDelete(record.id);
    }
  };

  const handleToggleStatus = (e: React.MouseEvent) => {
    e.stopPropagation();
    onToggleStatus?.(record.id);
  };

  const handleRatingChange = (e: React.MouseEvent, rating: number) => {
    e.stopPropagation();
    if (onRatingChange) {
      const newRating = record.rating === rating ? undefined : rating;
      onRatingChange(record.id, newRating);
    }
  };

  return (
    <div
      onClick={() => onView(record)}
      onKeyDown={event => {
        if (event.target === event.currentTarget && (event.key === 'Enter' || event.key === ' ')) {
          event.preventDefault();
          onView(record);
        }
      }}
      tabIndex={0}
      aria-label={'Ouvrir ' + record.title}
      className="bg-slate-800 rounded-xl overflow-hidden group hover:ring-2 hover:ring-amber-500/50 transition-all cursor-pointer relative"
    >
      {/* Delete Button - Top Left */}
      {!readOnly && onDelete && (
        <button
          onClick={handleDelete}
          className="absolute top-2 left-2 z-10 p-1.5 bg-red-600/80 hover:bg-red-600 rounded-full transition-all shadow-lg"
          title="Supprimer"
          aria-label="Supprimer ce vinyle"
        >
          <Trash2 className="w-3.5 h-3.5 text-white" />
        </button>
      )}

      {/* Cover Image */}
      <div className="relative aspect-square">
        <img loading="lazy" decoding="async"
          src={record.coverUrl || fallbackImage}
          alt={`${record.title} by ${record.artist}`}
          className="w-full h-full object-cover"
          onError={(e) => {
            if (e.currentTarget.src !== fallbackImage) e.currentTarget.src = fallbackImage;
          }}
        />

        {/* Status Badge - Top Right */}
        {readOnly ? (
          <div
            className={`absolute top-2 right-2 p-2 rounded-full ${
              record.status === RecordStatus.OWNED
                ? 'bg-emerald-600'
                : 'bg-pink-600'
            }`}
          >
            {record.status === RecordStatus.OWNED ? (
              <Archive className="w-4 h-4 text-white" />
            ) : (
              <Heart className="w-4 h-4 text-white" />
            )}
          </div>
        ) : onToggleStatus && (
          <button
            onClick={handleToggleStatus}
            className={`absolute top-2 right-2 p-2 rounded-full transition-colors ${
              record.status === RecordStatus.OWNED
                ? 'bg-emerald-600 hover:bg-emerald-500'
                : 'bg-pink-600 hover:bg-pink-500'
            }`}
            title={record.status === RecordStatus.OWNED ? 'Déplacer vers souhaits' : 'Marquer comme possédé'}
            aria-label={record.status === RecordStatus.OWNED ? 'Déplacer vers souhaits' : 'Marquer comme possédé'}
          >
            {record.status === RecordStatus.OWNED ? (
              <Archive className="w-4 h-4 text-white" />
            ) : (
              <Heart className="w-4 h-4 text-white" />
            )}
          </button>
        )}
      </div>

      {/* Info */}
      <div className="p-3 sm:p-4 min-w-0">
        <h3 className="font-semibold text-white truncate" title={record.title}>
          {record.title}
        </h3>
        <p className="text-slate-400 text-sm truncate" title={record.artist}>
          {record.artist}
        </p>
        <DiscogsCredit releaseId={record.discogsId} />

        <div className="flex items-center justify-between mt-2">
          <span className="text-slate-500 text-xs">{record.year || 'N/A'}</span>
          {record.condition && (
            <span className={`text-xs font-medium ${conditionColors[record.condition]}`}>
              {ConditionLabels[record.condition]}
            </span>
          )}
        </div>

        {/* Price info */}
        {record.status === RecordStatus.WISHLIST && record.estimatedPrice ? (
          <div className="mt-2 pt-2 border-t border-slate-700">
            <div className="flex items-center justify-between">
              <span className="text-slate-500 text-xs">Prix min. constaté</span>
              <span className="text-emerald-400 text-sm font-bold">
                {record.estimatedPrice.toFixed(0)} €
              </span>
            </div>
          </div>
        ) : (record.estimatedPrice || record.paidPrice) && record.status === RecordStatus.OWNED ? (
          <div className="mt-2 pt-2 border-t border-slate-700 space-y-1">
            {record.estimatedPrice && (
              <div className="flex items-center justify-between">
                <span className="text-slate-500 text-xs">Prix min. constaté</span>
                <span className="text-emerald-400 text-sm font-bold">
                  {record.estimatedPrice.toFixed(0)} €
                </span>
              </div>
            )}
            {record.paidPrice && (
              <div className="flex items-center justify-between">
                <span className="text-slate-500 text-xs">Prix payé</span>
                <span className="text-amber-400 text-sm font-medium">
                  {record.paidPrice.toFixed(0)} €
                </span>
              </div>
            )}
          </div>
        ) : null}

        {record.genre && (
          <div className="mt-2">
            <span className="inline-block px-2 py-1 bg-slate-700 rounded text-xs text-slate-300">
              {record.genre.split(',')[0].trim()}
            </span>
          </div>
        )}

        {/* Rating - inline stars */}
        {record.rating !== undefined && (
          <div className="flex items-center gap-0.5 mt-2" onClick={(e) => e.stopPropagation()}>
            {[1, 2, 3, 4, 5].map((star) => (
              readOnly ? (
                <Star
                  key={star}
                  className={`w-3.5 h-3.5 ${
                    star <= record.rating!
                      ? 'text-amber-400 fill-amber-400'
                      : 'text-slate-600'
                  }`}
                />
              ) : (
                <button
                  key={star}
                  type="button"
                  onClick={(e) => handleRatingChange(e, star)}
                  className="transition-transform hover:scale-110"
                  disabled={!onRatingChange}
                  aria-label={`Noter ${star} étoile${star > 1 ? 's' : ''}`}
                >
                  <Star
                    className={`w-3.5 h-3.5 transition-colors ${
                      star <= record.rating!
                        ? 'text-amber-400 fill-amber-400'
                        : 'text-slate-600 hover:text-slate-500'
                    }`}
                  />
                </button>
              )
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export default memo(VinylCard);
