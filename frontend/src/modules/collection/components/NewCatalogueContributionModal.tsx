import { useEffect, useRef, useState, type FormEvent } from 'react';
import { ArrowLeft, ArrowRight, Check, Coins, Sparkles, X } from 'lucide-react';
import { catalogueApi, type CatalogueMetadata } from '@/shared/api/catalogueApi';
import { getErrorMessage } from '@/shared/api/client';
import { ContributionEditionStep, type ContributionEdition } from './ContributionEditionStep';
import { ContributionPhotosStep } from './ContributionPhotosStep';
import { emptyCatalogueEvidence } from './CatalogueEvidenceFields';

const steps = ['Photos du vinyle', 'Artiste et titre', 'En magasin', 'Détails de l’édition'] as const;
const fieldClass = 'mt-1.5 w-full rounded-xl border border-slate-600 bg-slate-800 px-3 py-3 text-white focus:border-amber-400 focus:outline-none';
const primary = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-amber-300 px-4 py-2.5 text-sm font-bold text-slate-950 hover:bg-amber-200 disabled:opacity-50';
const secondary = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-slate-600 px-4 py-2.5 text-sm font-semibold text-slate-100 hover:border-amber-400/60 disabled:opacity-50';

interface Props {
  suggestedBarcode?: string;
  discoveryCredits: number;
  onCancel: () => void;
  onDone: (collectionEntry: CatalogueMetadata | null) => Promise<void>;
}

export function NewCatalogueContributionModal({ suggestedBarcode, discoveryCredits, onCancel, onDone }: Props) {
  const [step, setStep] = useState(0);
  const [barcode, setBarcode] = useState(suggestedBarcode ?? '');
  const [noBarcode, setNoBarcode] = useState(false);
  const [artist, setArtist] = useState('');
  const [title, setTitle] = useState('');
  const [evidence, setEvidence] = useState(emptyCatalogueEvidence);
  const [edition, setEdition] = useState<ContributionEdition>({ year: '', label: '', catalogueNumber: '', editionCountry: '', recordSize: '', genre: '' });
  const [original, setOriginal] = useState(false);
  const [addToCollection, setAddToCollection] = useState(false);
  const [sending, setSending] = useState(false);
  const [editingCover, setEditingCover] = useState(false);
  const [error, setError] = useState('');
  const dialog = useRef<HTMLDialogElement>(null);
  const form = useRef<HTMLFormElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => { element?.close(); };
  }, []);

  useEffect(() => {
    if (stage.current) stage.current.scrollTop = 0;
    heading.current?.focus();
  }, [step]);

  const optionalCount = Object.values(edition).filter(value => value.trim()).length;

  const goTo = (next: number) => {
    setError('');
    setStep(next);
  };

  const checkStore = () => {
    if (!evidence.shop.trim()) {
      setError('Indique le nom du magasin.');
      return false;
    }
    return true;
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (sending || editingCover) return;
    setError('');

    if (step === 0) {
      if (!evidence.photo) {
        setError('Ajoute une photo de la pochette pour continuer.');
        return;
      }
      goTo(1);
      return;
    }
    if (step === 1) {
      if (!artist.trim() || !title.trim()) {
        setError('Renseigne l’artiste et le titre du vinyle.');
        return;
      }
      goTo(2);
      return;
    }
    if (!checkStore()) return;

    const metadata: CatalogueMetadata = {
      artist: artist.trim(),
      title: title.trim(),
      barcode: noBarcode ? null : barcode,
      noVisibleBarcode: noBarcode,
      year: edition.year ? Number(edition.year) : null,
      label: edition.label.trim() || null,
      catalogueNumber: edition.catalogueNumber.trim() || null,
      editionCountry: edition.editionCountry.trim() || null,
      recordSize: edition.recordSize ? Number(edition.recordSize) : null,
      genre: edition.genre || null,
    };

    setSending(true);
    try {
      await catalogueApi.contribute(metadata, original, evidence);
    } catch (reason) {
      setError(getErrorMessage(reason));
      setSending(false);
      return;
    }
    await onDone(addToCollection ? metadata : null);
  };

  return (
    <dialog ref={dialog} aria-labelledby="new-contribution-title" onCancel={event => {
      event.preventDefault();
      if (!sending) onCancel();
    }} className="m-auto max-h-[92dvh] w-[calc(100%-1rem)] max-w-2xl overflow-hidden rounded-3xl border border-slate-700 bg-slate-900 p-0 text-slate-100 shadow-2xl backdrop:bg-slate-950/85 backdrop:backdrop-blur-sm">
      <form ref={form} onSubmit={submit} className="flex max-h-[92dvh] flex-col">
        <header className="shrink-0 border-b border-slate-700 bg-gradient-to-br from-amber-400/15 via-slate-900 to-slate-900 px-4 pb-4 pt-4 sm:px-6">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-medium text-amber-200">Étape {step + 1} sur {steps.length}{step === 3 ? ' · Facultative' : ''}</p>
              <h2 id="new-contribution-title" className="mt-1 text-xl font-bold sm:text-2xl">Proposer une fiche</h2>
            </div>
            <button type="button" aria-label="Fermer" disabled={sending} onClick={onCancel} className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-slate-800 text-slate-200 hover:bg-slate-700"><X size={20} aria-hidden="true" /></button>
          </div>
          <ol aria-label="Progression" className="mt-3 grid grid-cols-4 gap-1.5">
            {steps.map((label, index) => (
              <li key={label} aria-current={index === step ? 'step' : undefined}
                className={`h-1.5 rounded-full ${index <= step ? 'bg-amber-300' : 'bg-slate-700'}`}>
                <span className="sr-only">{label}</span>
              </li>
            ))}
          </ol>
        </header>
        <div ref={stage} className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain px-4 py-4 sm:px-6">
          <h3 ref={heading} tabIndex={-1} className="text-lg font-semibold outline-none">{steps[step]}</h3>
          {step === 0 && <ContributionPhotosStep barcode={barcode} noBarcode={noBarcode} cover={evidence.photo}
            onBarcode={setBarcode} onNoBarcode={absent => { setNoBarcode(absent); if (absent) setBarcode(''); }}
            onCover={photo => setEvidence(previous => ({ ...previous, photo }))} onEditingCoverChange={setEditingCover} />}
          {step === 1 && (
            <div className="space-y-4">
              <p className="text-sm text-slate-300">Recopie l’artiste et le titre tels qu’ils figurent sur la pochette.</p>
              <label className="block text-sm font-medium">Artiste
                <input required maxLength={255} autoComplete="off" value={artist} onChange={event => setArtist(event.target.value)} className={fieldClass} />
              </label>
              <label className="block text-sm font-medium">Titre du vinyle
                <input required maxLength={255} autoComplete="off" value={title} onChange={event => setTitle(event.target.value)} className={fieldClass} />
              </label>
            </div>
          )}
          {step === 2 && (
            <div className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="text-sm font-medium">Nom du magasin
                  <input required maxLength={120} value={evidence.shop} onChange={event => setEvidence({ ...evidence, shop: event.target.value })} className={fieldClass} />
                </label>
                <label className="text-sm font-medium">Prix affiché (€)
                  <input required type="number" min="0.01" max="21474836.47" step="0.01" inputMode="decimal" placeholder="24,90"
                    value={evidence.price} onChange={event => setEvidence({ ...evidence, price: event.target.value })} className={fieldClass} />
                </label>
              </div>
              <aside className="flex items-start gap-3 rounded-xl border border-amber-400/30 bg-amber-400/10 p-3 text-sm text-amber-100">
                <Coins size={19} className="mt-0.5 shrink-0" aria-hidden="true" />
                <p>{noBarcode
                  ? 'Sans code-barres, les détails facultatifs validés rapportent des points de profil.'
                  : <><strong>{discoveryCredits} crédits et {discoveryCredits} points de profil</strong> si ce code-barres est nouveau et que la fiche est validée.</>}</p>
              </aside>
              <label className="flex cursor-pointer items-start gap-2 text-sm text-slate-200">
                <input required type="checkbox" className="mt-1 accent-amber-400" checked={original} onChange={event => setOriginal(event.target.checked)} />
                Je confirme avoir relevé ces informations sur le disque, la pochette et en magasin.
              </label>
              <label className="flex cursor-pointer items-start gap-2 text-sm text-slate-200">
                <input type="checkbox" className="mt-1 accent-amber-400" checked={addToCollection} onChange={event => setAddToCollection(event.target.checked)} />
                Ajouter aussi ce vinyle à ma collection
              </label>
            </div>
          )}
          {step === 3 && (
            <>
              <p className="flex items-center gap-2 text-sm text-amber-200"><Sparkles size={16} aria-hidden="true" /> Un point de profil par champ complété et validé{optionalCount ? ` · +${optionalCount} possible` : ''}</p>
              <ContributionEditionStep value={edition} onChange={setEdition} />
            </>
          )}
          {error && <p role="alert" className="rounded-xl bg-red-950/50 p-3 text-sm text-red-200">{error}</p>}
        </div>
        <footer className="flex shrink-0 flex-wrap justify-end gap-2 border-t border-slate-700 bg-slate-900 px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3 sm:px-6">
          {step > 0 && <button type="button" disabled={sending} onClick={() => goTo(step - 1)} className={`${secondary} mr-auto`}><ArrowLeft size={16} aria-hidden="true" /> Retour</button>}
          {step === 2 && (
            <button type="button" disabled={sending} className={secondary} onClick={() => {
              if (form.current?.reportValidity() && checkStore()) goTo(3);
            }}><Sparkles size={15} aria-hidden="true" /> Ajouter des détails</button>
          )}
          <button type="submit" disabled={sending || editingCover} className={primary}>
            {sending ? 'Envoi en cours…' : step < 2 ? 'Continuer' : 'Envoyer pour validation'}
            {!sending && (step < 2 ? <ArrowRight size={17} aria-hidden="true" /> : <Check size={17} aria-hidden="true" />)}
          </button>
        </footer>
      </form>
    </dialog>
  );
}
