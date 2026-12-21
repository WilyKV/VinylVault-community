import { useEffect, useRef, useState } from 'react';
import { Barcode, Camera, ImagePlus } from 'lucide-react';
import { CatalogueCoverInput } from './CatalogueCoverInput';

interface Props {
  barcode: string;
  noBarcode: boolean;
  cover: File | null;
  onBarcode: (code: string) => void;
  onNoBarcode: (absent: boolean) => void;
  onCover: (photo: File | null) => void;
  onEditingCoverChange: (editing: boolean) => void;
}

function readPhotoUrl(photo: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(photo);
  });
}

export function ContributionPhotosStep({ barcode, noBarcode, cover, onBarcode, onNoBarcode, onCover, onEditingCoverChange }: Props) {
  const [reading, setReading] = useState(false);
  const [barcodeError, setBarcodeError] = useState('');
  const readAttempt = useRef(0);

  useEffect(() => () => { ++readAttempt.current; }, []);

  const readBarcode = async (photo: File) => {
    if (photo.size > 12_000_000) {
      setBarcodeError('Choisis une photo de moins de 12 Mo ou saisis le code.');
      return;
    }
    const attempt = ++readAttempt.current;
    setReading(true);
    setBarcodeError('');
    try {
      const [{ BrowserMultiFormatOneDReader }, url] = await Promise.all([import('@zxing/browser'), readPhotoUrl(photo)]);
      const result = await new BrowserMultiFormatOneDReader().decodeFromImageUrl(url);
      if (attempt !== readAttempt.current) return;
      const code = result.getText();
      if (!/^[0-9]{8,14}$/.test(code)) throw new Error('Unsupported barcode');
      onBarcode(code);
    } catch {
      if (attempt === readAttempt.current) setBarcodeError('Code illisible. Reprends la photo ou saisis les chiffres.');
    } finally {
      if (attempt === readAttempt.current) setReading(false);
    }
  };

  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <fieldset className="min-w-0 space-y-3 rounded-2xl border border-slate-700 bg-slate-800/60 p-4">
        <legend className="flex items-center gap-2 px-2 font-semibold text-slate-100"><Barcode size={17} aria-hidden="true" /> Code-barres</legend>
        {!noBarcode && (
          <>
            <label className="flex min-h-12 cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-amber-400/45 bg-amber-500/10 px-2 py-2 text-center text-sm font-medium text-amber-100 focus-within:ring-2 focus-within:ring-amber-300">
              <Camera size={17} aria-hidden="true" /> Photographier le code-barres
              <input aria-label="Photographier le code-barres" className="sr-only" type="file" accept="image/*" capture="environment"
                disabled={reading} onChange={event => {
                  const photo = event.currentTarget.files?.[0];
                  if (photo) void readBarcode(photo);
                  event.currentTarget.value = '';
                }} />
            </label>
            <label className="block text-xs font-medium text-slate-300">Chiffres du code-barres
              <input value={barcode} onChange={event => {
                ++readAttempt.current;
                setReading(false);
                setBarcodeError('');
                onBarcode(event.target.value.replace(/\D/g, ''));
              }}
                required pattern="[0-9]{8,14}" maxLength={14} inputMode="numeric" placeholder="Saisie manuelle possible"
                className="mt-1.5 w-full rounded-lg border border-slate-600 bg-slate-950/60 px-3 py-2.5 text-sm text-white" />
            </label>
            {reading && <p role="status" className="text-xs text-amber-200">Lecture de la photo…</p>}
            {barcodeError && <p role="alert" className="text-xs text-red-300">{barcodeError}</p>}
          </>
        )}
        <label className="flex cursor-pointer items-start gap-2 text-sm text-slate-200">
          <input type="checkbox" className="mt-1 accent-amber-400" checked={noBarcode} onChange={event => {
            ++readAttempt.current;
            setReading(false);
            setBarcodeError('');
            onNoBarcode(event.target.checked);
          }} />
          Aucun code-barres visible
        </label>
      </fieldset>
      <fieldset className="min-w-0 space-y-3 rounded-2xl border border-slate-700 bg-slate-800/60 p-4">
        <legend className="flex items-center gap-2 px-2 font-semibold text-slate-100"><ImagePlus size={17} aria-hidden="true" /> Pochette</legend>
        <CatalogueCoverInput photo={cover} onChange={onCover} onEditingChange={onEditingCoverChange} />
      </fieldset>
    </div>
  );
}
