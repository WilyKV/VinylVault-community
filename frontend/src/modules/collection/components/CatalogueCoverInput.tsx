import { lazy, Suspense, useEffect, useState } from 'react';
import { Camera, Check } from 'lucide-react';

const ContributionCoverEditor = lazy(() => import('./ContributionCoverEditor'));

export function CatalogueCoverInput({ photo, onChange, onEditingChange, required = false }: {
  photo: File | null;
  onChange: (photo: File | null) => void;
  onEditingChange: (editing: boolean) => void;
  required?: boolean;
}) {
  const [draft, setDraft] = useState<{ file: File; id: number } | null>(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!photo) {
      setPreviewUrl('');
      return;
    }
    const url = URL.createObjectURL(photo);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [photo]);

  useEffect(() => () => onEditingChange(false), [onEditingChange]);

  function choosePhoto(file: File | undefined) {
    if (!file) return;
    if (file.size > 12_000_000) {
      setError('Choisis une photo de moins de 12 Mo.');
      return;
    }
    setError('');
    setDraft(previous => ({ file, id: (previous?.id ?? 0) + 1 }));
    onEditingChange(true);
  }

  function closeEditor() {
    setDraft(null);
    onEditingChange(false);
  }

  return (
    <div className="space-y-3">
      <label className="flex min-h-28 cursor-pointer flex-col items-center justify-center gap-2 overflow-hidden rounded-xl border border-dashed border-amber-400/45 bg-amber-500/10 px-3 py-3 text-center text-sm font-medium text-amber-100 focus-within:ring-2 focus-within:ring-amber-300">
        {previewUrl ? <img src={previewUrl} className="max-h-28 w-full rounded-lg object-contain" alt="Aperçu de la pochette retenue" /> : <Camera size={23} aria-hidden="true" />}
        <span className="flex items-center gap-1">{photo && <Check size={15} aria-hidden="true" />}{photo || draft ? 'Changer la photo' : 'Photographier la pochette'}</span>
        <input
          aria-label="Photographier la pochette"
          required={required && !photo && !draft}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          capture="environment"
          className="sr-only"
          onChange={event => {
            choosePhoto(event.currentTarget.files?.[0]);
            event.currentTarget.value = '';
          }}
        />
      </label>
      <p className="text-xs leading-relaxed text-slate-300">Cadre toute la pochette, bien éclairée et sans reflet. La photo est réservée à la modération.</p>
      {error && <p role="alert" className="text-xs text-red-300">{error}</p>}
      {draft && (
        <Suspense fallback={<p role="status" className="text-sm text-amber-200">Ouverture du cadrage…</p>}>
          <ContributionCoverEditor key={draft.id} photo={draft.file} onCancel={closeEditor} onAccept={(file) => {
            onChange(file);
            closeEditor();
          }} />
        </Suspense>
      )}
    </div>
  );
}
