export interface CatalogueEditionValues {
  catalogueNumber: string;
  editionCountry: string;
  recordSize: string;
}

export function CatalogueEditionFields({ value, onChange }: {
  value: CatalogueEditionValues;
  onChange: (value: CatalogueEditionValues) => void;
}) {
  const field = 'mt-1 w-full rounded-lg border border-slate-600 bg-slate-800 px-3 py-2 text-white';

  return (
    <>
      <label className="text-sm text-slate-200">Référence catalogue
        <input maxLength={100} value={value.catalogueNumber} onChange={event => onChange({ ...value, catalogueNumber: event.target.value })} className={field} />
      </label>
      <label className="text-sm text-slate-200">Pays de l’édition
        <input maxLength={100} value={value.editionCountry} onChange={event => onChange({ ...value, editionCountry: event.target.value })} className={field} />
      </label>
      <label className="text-sm text-slate-200">Diamètre du disque
        <select value={value.recordSize} onChange={event => onChange({ ...value, recordSize: event.target.value })} className={field}>
          <option value="">Non renseigné</option>
          <option value="7">7 pouces</option>
          <option value="10">10 pouces</option>
          <option value="12">12 pouces</option>
        </select>
      </label>
    </>
  );
}
