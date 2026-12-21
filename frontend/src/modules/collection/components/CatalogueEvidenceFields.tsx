import type { CatalogueEvidence } from '@/shared/api/catalogueApi';
import { CatalogueCoverInput } from './CatalogueCoverInput';

export const emptyCatalogueEvidence: CatalogueEvidence = { photo: null, price: '', shop: '' };

export function CatalogueEvidenceFields({
  value, onChange, required, onEditingPhotoChange,
}: {
  value: CatalogueEvidence;
  onChange: (value: CatalogueEvidence) => void;
  required: boolean;
  onEditingPhotoChange: (editing: boolean) => void;
}) {
  const field = 'mt-1 block w-full rounded-lg border border-slate-600 bg-slate-800 px-3 py-2 text-white';
  return (
    <fieldset className="space-y-3 rounded-xl border border-slate-700 p-3">
      <legend className="px-1 text-sm font-medium text-slate-100">Vérification en magasin</legend>
      <CatalogueCoverInput photo={value.photo} required={required} onChange={photo => onChange({ ...value, photo })} onEditingChange={onEditingPhotoChange} />
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="text-sm text-slate-200">
          Prix affiché (€)
          <input required={required || !!value.shop.trim()} type="number" min="0.01" max="21474836.47" step="0.01" inputMode="decimal" value={value.price} onChange={event => onChange({ ...value, price: event.target.value })} className={field} />
        </label>
        <label className="text-sm text-slate-200">
          Nom du magasin
          <input required={required || !!value.price} maxLength={120} value={value.shop} onChange={event => onChange({ ...value, shop: event.target.value })} className={field} />
        </label>
      </div>
    </fieldset>
  );
}
