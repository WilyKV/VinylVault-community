import { useEffect, useRef, useState } from 'react';
import { Check, Crop, LoaderCircle } from 'lucide-react';
import { validCoverCorners, type CoverCorners, type CoverPoint } from '../utils/coverGeometry';
import { findPhotoCorners, makeCoverSquare, openCoverPhoto } from '../utils/coverPhoto';

const initialCorners: CoverCorners = [{ x: 0.1, y: 0.1 }, { x: 0.9, y: 0.1 }, { x: 0.9, y: 0.9 }, { x: 0.1, y: 0.9 }];
const cornerLabels = ['Coin haut gauche', 'Coin haut droit', 'Coin bas droit', 'Coin bas gauche'];
const secondary = 'min-h-10 rounded-xl border border-slate-600 px-3 py-2 text-sm text-slate-100 hover:border-amber-300';
const primary = 'inline-flex min-h-10 items-center justify-center gap-2 rounded-xl bg-amber-300 px-3 py-2 text-sm font-bold text-slate-950 hover:bg-amber-200 disabled:opacity-50';

function usePhotoUrl(photo: File | null) {
  const [url, setUrl] = useState('');
  useEffect(() => {
    if (!photo) {
      setUrl('');
      return;
    }
    const objectUrl = URL.createObjectURL(photo);
    setUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [photo]);
  return url;
}

function CoverCornerControls({ url, aspect, corners, onChange }: {
  url: string;
  aspect: number;
  corners: CoverCorners;
  onChange: (corners: CoverCorners) => void;
}) {
  const viewport = useRef<HTMLDivElement>(null);
  const overlay = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = overlay.current;
    const context = canvas?.getContext('2d');
    if (!canvas || !context) return;
    const { width, height } = canvas;
    const drawOutline = () => {
      context.moveTo(corners[0].x * width, corners[0].y * height);
      corners.slice(1).forEach(({ x, y }) => context.lineTo(x * width, y * height));
      context.closePath();
    };
    context.clearRect(0, 0, width, height);
    context.beginPath();
    context.rect(0, 0, width, height);
    drawOutline();
    context.fillStyle = 'rgba(2, 6, 23, 0.56)';
    context.fill('evenodd');
    context.beginPath();
    drawOutline();
    context.lineWidth = 2;
    context.strokeStyle = '#fcd34d';
    context.stroke();
  }, [corners]);

  function setCorner(index: number, x: number, y: number) {
    const next = [...corners] as CoverCorners;
    next[index] = { x: Math.max(0, Math.min(1, x)), y: Math.max(0, Math.min(1, y)) };
    if (validCoverCorners(next)) onChange(next);
  }

  return (
    <div
      ref={viewport}
      className="relative mx-auto"
      style={{ width: `min(100%, ${330 * aspect}px)`, aspectRatio: aspect }}
    >
      <img src={url} alt="Photo à recadrer" draggable={false} className="absolute inset-0 h-full w-full select-none rounded-lg object-cover" />
      <canvas ref={overlay} width={330} height={330} className="pointer-events-none absolute inset-0 h-full w-full rounded-lg" aria-hidden="true" />
      {corners.map((point: CoverPoint, index) => (
        <button
          key={cornerLabels[index]}
          type="button"
          aria-label={cornerLabels[index]}
          title={cornerLabels[index]}
          className="absolute z-10 grid size-11 -translate-x-1/2 -translate-y-1/2 touch-none cursor-grab place-items-center rounded-full focus-visible:outline focus-visible:outline-2 focus-visible:outline-white active:cursor-grabbing"
          style={{ left: `${point.x * 100}%`, top: `${point.y * 100}%` }}
          onPointerDown={(event) => {
            if (event.button !== 0) return;
            event.currentTarget.setPointerCapture(event.pointerId);
          }}
          onPointerMove={(event) => {
            if (!event.currentTarget.hasPointerCapture(event.pointerId)) return;
            const rect = viewport.current?.getBoundingClientRect();
            if (rect?.width && rect.height) setCorner(index, (event.clientX - rect.left) / rect.width, (event.clientY - rect.top) / rect.height);
          }}
          onKeyDown={(event) => {
            const step = event.shiftKey ? 0.03 : 0.01;
            const dx = event.key === 'ArrowLeft' ? -step : event.key === 'ArrowRight' ? step : 0;
            const dy = event.key === 'ArrowUp' ? -step : event.key === 'ArrowDown' ? step : 0;
            if (!dx && !dy) return;
            event.preventDefault();
            setCorner(index, point.x + dx, point.y + dy);
          }}
        >
          <span className="size-4 rounded-full border-2 border-slate-950 bg-amber-300 shadow-[0_0_0_2px_white]" />
        </button>
      ))}
    </div>
  );
}

export default function ContributionCoverEditor({ photo, onAccept, onCancel }: {
  photo: File;
  onAccept: (photo: File) => void;
  onCancel: () => void;
}) {
  const [source, setSource] = useState<HTMLCanvasElement | null>(null);
  const [corners, setCorners] = useState(initialCorners);
  const [result, setResult] = useState<File | null>(null);
  const [adjusting, setAdjusting] = useState(false);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState('');
  const currentJob = useRef<AbortController | null>(null);
  const originalUrl = usePhotoUrl(photo);
  const resultUrl = usePhotoUrl(result);

  useEffect(() => {
    const job = new AbortController();
    currentJob.current = job;
    async function prepare() {
      try {
        const canvas = await openCoverPhoto(photo);
        if (job.signal.aborted) return;
        setSource(canvas);
        const detected = await findPhotoCorners(canvas, job.signal);
        if (job.signal.aborted) return;
        if (!detected) {
          setAdjusting(true);
          return;
        }
        setCorners(detected);
        setResult(await makeCoverSquare(canvas, detected, job.signal));
      } catch {
        if (job.signal.aborted) return;
        setAdjusting(true);
        setError('Le cadrage automatique n’a pas abouti. Ajuste les coins ou reprends la photo.');
      } finally {
        if (!job.signal.aborted) setBusy(false);
      }
    }
    void prepare();
    return () => { currentJob.current?.abort(); };
  }, [photo]);

  async function applyCorners() {
    if (!source || busy) return;
    const job = new AbortController();
    currentJob.current = job;
    setBusy(true);
    setError('');
    try {
      setResult(await makeCoverSquare(source, corners, job.signal));
      setAdjusting(false);
    } catch {
      if (!job.signal.aborted) setError('Le recadrage a échoué. Ajuste les coins ou utilise la photo d’origine.');
    } finally {
      if (!job.signal.aborted) setBusy(false);
    }
  }

  return (
    <section aria-label="Cadrage de la pochette" className="space-y-4 rounded-2xl border border-slate-700 bg-slate-950/60 p-4">
      {busy && <p role="status" className="flex items-center justify-center gap-2 text-sm text-amber-200"><LoaderCircle size={17} className="animate-spin" aria-hidden="true" /> Préparation de la pochette…</p>}
      {!busy && adjusting && source && originalUrl && (
        <>
          <p className="text-center text-sm text-slate-200">Place les quatre points sur les coins de la pochette.</p>
          <CoverCornerControls url={originalUrl} aspect={source.width / source.height} corners={corners} onChange={setCorners} />
        </>
      )}
      {!busy && !adjusting && resultUrl && <img src={resultUrl} alt="Aperçu de la pochette redressée" className="mx-auto aspect-square w-full max-w-64 rounded-xl object-cover" />}
      {error && <p role="alert" className="text-sm text-rose-200">{source ? error : 'Impossible d’ouvrir cette photo. Essaie une autre image.'}</p>}
      <div className="flex flex-wrap justify-center gap-2">
        {busy || !source ? (
          <button type="button" className={secondary} onClick={onCancel}>Annuler le cadrage</button>
        ) : adjusting ? (
          <>
            <button type="button" className={secondary} onClick={() => onAccept(photo)}>Garder l’original</button>
            <button type="button" className={primary} onClick={() => void applyCorners()}><Crop size={16} aria-hidden="true" /> Voir le carré</button>
          </>
        ) : (
          <>
            <button type="button" className={secondary} onClick={() => setAdjusting(true)}>Ajuster les coins</button>
            <button type="button" className={primary} disabled={!result} onClick={() => result && onAccept(result)}><Check size={16} aria-hidden="true" /> Utiliser la photo</button>
          </>
        )}
      </div>
    </section>
  );
}
