import { useState } from 'react';
import { Loader2, Star, CheckCircle2 } from 'lucide-react';
import type { UpdateVinylRequest, VinylRecord, VinylCondition } from '@/shared/types/vinyl';
import { ConditionLabels } from '@/shared/types/vinyl';
import { DiscogsCredit } from '@/shared/ui/DiscogsCredit';

// Quick Edit Form Component
interface QuickEditFormProps {
  vinyl: VinylRecord;
  onUpdate: (id: number, data: UpdateVinylRequest) => Promise<void>;
  onSkip: () => void;
  onClose: () => void;
}

export function QuickEditForm({ vinyl, onUpdate, onSkip, onClose }: QuickEditFormProps) {
  const [isSaving, setIsSaving] = useState(false);
  const [formData, setFormData] = useState({
    condition: vinyl.condition,
    paidPrice: vinyl.paidPrice,
    notes: vinyl.notes || '',
    rating: vinyl.rating,
  });

  const handleSave = async () => {
    setIsSaving(true);
    try {
      await onUpdate(vinyl.id, formData);
      onClose();
    } catch (error) {
      console.error('Error updating vinyl:', error);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="bg-emerald-900/30 border border-emerald-700/50 rounded-lg p-4 text-center">
        <CheckCircle2 className="w-8 h-8 text-emerald-400 mx-auto mb-2" />
        <p className="text-emerald-200 font-medium mb-1">Vinyle ajouté à la collection !</p>
        <p className="text-emerald-300/80 text-sm">Complète les informations ci-dessous</p>
      </div>

      {/* Vinyl info */}
      <div className="flex gap-3 bg-slate-700/30 rounded-lg p-3">
        {vinyl.coverUrl && (
          <img src={vinyl.coverUrl} alt={vinyl.title} className="w-16 h-16 object-cover rounded" />
        )}
        <div className="flex-1 min-w-0">
          <p className="text-white font-medium truncate">{vinyl.title}</p>
          <p className="text-slate-400 text-sm truncate">{vinyl.artist}</p>
          <DiscogsCredit releaseId={vinyl.discogsId} />
        </div>
      </div>

      {/* Condition */}
      <div>
        <label className="block text-sm font-medium text-slate-300 mb-1">État du vinyle</label>
        <select
          value={formData.condition || ''}
          onChange={(e) => setFormData({ ...formData, condition: e.target.value as VinylCondition || undefined })}
          className="w-full px-3 py-2 bg-slate-700 border border-slate-600 rounded-lg text-white focus:ring-2 focus:ring-emerald-500 outline-none"
        >
          <option value="">Non spécifié</option>
          {Object.entries(ConditionLabels).map(([key, label]) => (
            <option key={key} value={key}>{label}</option>
          ))}
        </select>
      </div>

      {/* Paid Price */}
      <div>
        <label className="block text-sm font-medium text-slate-300 mb-1">Prix payé (€)</label>
        <input
          type="number"
          step="0.01"
          value={formData.paidPrice || ''}
          onChange={(e) => setFormData({ ...formData, paidPrice: parseFloat(e.target.value) || undefined })}
          className="w-full px-3 py-2 bg-slate-700 border border-slate-600 rounded-lg text-white focus:ring-2 focus:ring-emerald-500 outline-none"
          placeholder="0.00"
          min="0"
        />
      </div>

      {/* Rating */}
      <div>
        <label className="block text-sm font-medium text-slate-300 mb-1">Ma note</label>
        <StarRating
          value={formData.rating}
          onChange={(rating) => setFormData({ ...formData, rating })}
        />
      </div>

      {/* Notes */}
      <div>
        <label className="block text-sm font-medium text-slate-300 mb-1">Notes</label>
        <textarea
          value={formData.notes}
          onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
          rows={2}
          className="w-full px-3 py-2 bg-slate-700 border border-slate-600 rounded-lg text-white focus:ring-2 focus:ring-emerald-500 outline-none resize-none"
          placeholder="Observations, état de la pochette..."
        />
      </div>

      {/* Actions */}
      <div className="flex gap-2">
        <button
          onClick={onSkip}
          className="flex-1 py-2 bg-slate-700 hover:bg-slate-600 text-white rounded-lg transition-colors"
        >
          Passer
        </button>
        <button
          onClick={handleSave}
          disabled={isSaving}
          className="flex-1 py-2 bg-emerald-600 hover:bg-emerald-500 disabled:bg-emerald-800 text-white rounded-lg transition-colors flex items-center justify-center gap-2"
        >
          {isSaving ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              Enregistrement...
            </>
          ) : (
            'Enregistrer'
          )}
        </button>
      </div>
    </div>
  );
}

// Star Rating Component
interface StarRatingProps {
  value?: number;
  onChange: (rating: number | undefined) => void;
}

export function StarRating({ value, onChange }: StarRatingProps) {
  const [hoverRating, setHoverRating] = useState<number | null>(null);

  const handleClick = (rating: number) => {
    if (value === rating) {
      onChange(undefined);
    } else {
      onChange(rating);
    }
  };

  return (
    <div className="flex items-center gap-1">
      {[1, 2, 3, 4, 5].map((star) => {
        const isActive = hoverRating !== null ? star <= hoverRating : value !== undefined && star <= value;

        return (
          <button
            key={star}
            type="button"
            onClick={() => handleClick(star)}
            onMouseEnter={() => setHoverRating(star)}
            onMouseLeave={() => setHoverRating(null)}
            className="transition-transform hover:scale-110"
          >
            <Star
              className={`w-6 h-6 transition-colors ${
                isActive ? 'text-amber-400 fill-amber-400' : 'text-slate-600 hover:text-slate-500'
              }`}
            />
          </button>
        );
      })}
      {value !== undefined && (
        <span className="text-slate-400 text-sm ml-2">{value}/5</span>
      )}
    </div>
  );
}
