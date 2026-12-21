import { useEffect, useId, useRef, useState } from 'react';
import { ScanBarcode } from 'lucide-react';
import type { IScannerControls } from '@zxing/browser';

interface Props {
  value: string;
  required: boolean;
  confirmed: boolean;
  onChange: (value: string, confirmed: boolean) => void;
}

export function CatalogueBarcodeField({ value, required, confirmed, onChange }: Props) {
  const id = useId();
  const video = useRef<HTMLVideoElement>(null);
  const [scanning, setScanning] = useState(false);
  const [error, setError] = useState('');
  const change = useRef(onChange);
  useEffect(() => { change.current = onChange; }, [onChange]);

  useEffect(() => {
    const preview = video.current;
    if (!scanning || !preview) return;
    let cancelled = false;
    let stream: MediaStream | undefined;
    let controls: IScannerControls | undefined;

    const start = async () => {
      try {
        const { BrowserMultiFormatOneDReader } = await import('@zxing/browser');
        if (cancelled) return;
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
        if (cancelled) {
          stream.getTracks().forEach(track => track.stop());
          return;
        }
        controls = await new BrowserMultiFormatOneDReader().decodeFromStream(stream, preview, result => {
          const code = result?.getText();
          if (!cancelled && code && /^[0-9]{8,14}$/.test(code)) {
            cancelled = true;
            change.current(code, false);
            setScanning(false);
          }
        });
        if (cancelled) controls.stop();
      } catch {
        if (!cancelled) {
          setScanning(false);
          setError('Caméra indisponible. Autorise son accès ou saisis le code à la main.');
        }
      }
    };
    void start();
    return () => {
      cancelled = true;
      controls?.stop();
      stream?.getTracks().forEach(track => track.stop());
    };
  }, [scanning]);

  return (
    <div className="min-w-0 text-sm text-slate-200">
      <label htmlFor={id}>Code-barres</label>
      <div className="mt-1 flex gap-2">
        <input id={id} inputMode="numeric" pattern="[0-9]{8,14}" maxLength={14}
          required={required && !confirmed} value={value}
          onChange={event => {
            setScanning(false);
            setError('');
            onChange(event.target.value, false);
          }}
          className="min-w-0 flex-1 rounded-lg border border-slate-600 bg-slate-800 px-3 py-2 text-white" />
        <button type="button" className="flex items-center gap-1 rounded-lg bg-slate-700 px-3 py-2 hover:bg-slate-600"
          onClick={() => { setError(''); setScanning(!scanning); }}>
          <ScanBarcode size={17} aria-hidden /> {scanning ? 'Annuler le scan' : 'Scanner'}
        </button>
      </div>
      {required && (
        <label className="flex cursor-pointer items-start gap-2 py-2 text-xs">
          <input type="checkbox" className="mt-0.5 accent-amber-500" checked={confirmed}
            onChange={event => {
              setScanning(false);
              setError('');
              onChange('', event.target.checked);
            }} />
          Je certifie qu’aucun code-barres n’est visible sur cet article.
        </label>
      )}
      {required && confirmed && (
        <p className="text-xs text-slate-300">Les champs facultatifs validés rapportent des points. Sans code-barres, pas de crédits de découverte.</p>
      )}
      {scanning && (
        <div className="mt-2">
          <video ref={video} muted playsInline autoPlay className="max-h-56 w-full rounded-lg bg-black" />
          <p role="status">Centre le code-barres dans le cadre.</p>
        </div>
      )}
      {error && <p role="alert" className="mt-1 text-red-300">{error}</p>}
    </div>
  );
}
