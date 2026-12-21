import { useEffect, useState } from 'react';
import { catalogueApi, type CatalogueMode, type CatalogueRelease, type CatalogueReview } from '@/shared/api/catalogueApi';
import { getErrorMessage } from '@/shared/api/client';

function ReleaseSummary({ release }: { release: CatalogueRelease }) {
  const details = [release.genre, release.year, release.label, release.catalogueNumber, release.editionCountry, release.recordSize && `${release.recordSize} pouces`, release.barcode].filter(Boolean).join(' · ');
  return (
    <div>
      <p className="font-medium text-white">{release.artist} - {release.title}</p>
      {details && <p className="text-sm text-slate-300">{details}</p>}
      {release.shopPriceCents !== null && release.shopName && (
        <p className="text-sm text-slate-300">{(release.shopPriceCents / 100).toLocaleString('fr-FR', { style: 'currency', currency: 'EUR' })} observés chez {release.shopName}</p>
      )}
    </div>
  );
}

function CataloguePhoto({ id }: { id: number }) {
  const [open, setOpen] = useState(false);
  const [photo, setPhoto] = useState<string>();
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    const request = new AbortController();
    let url: string | undefined;
    void catalogueApi.coverEvidence(id, request.signal).then(blob => {
      if (request.signal.aborted) return;
      url = URL.createObjectURL(blob);
      setPhoto(url);
    }).catch(reason => {
      if (!request.signal.aborted) setError(getErrorMessage(reason));
    });
    return () => {
      request.abort();
      if (url) URL.revokeObjectURL(url);
    };
  }, [id, open]);

  if (!open) return <button type="button" className="text-sm text-amber-300 underline" onClick={() => setOpen(true)}>Voir la photo</button>;
  if (error) return <p role="alert" className="text-sm text-red-300">{error}</p>;
  if (!photo) return <p role="status" className="text-sm text-slate-300">Chargement de la photo…</p>;
  return <img src={photo} alt="Photo de la pochette proposée" className="max-h-96 max-w-full rounded-lg object-contain" />;
}

export function CatalogueModeration({ onModeChange }: { onModeChange: () => Promise<void> }) {
  const [mode, setMode] = useState<CatalogueMode>();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const request = new AbortController();
    void catalogueApi.mode(request.signal).then(result => {
      if (!request.signal.aborted) setMode(result);
    }).catch(reason => {
      if (!request.signal.aborted) setError(getErrorMessage(reason));
    });
    return () => request.abort();
  }, []);

  const toggle = async (enabled: boolean) => {
    setSaving(true);
    setError('');
    try {
      setMode(await catalogueApi.setMode(enabled));
      await onModeChange();
    } catch (reason) {
      setError(getErrorMessage(reason));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <section className="space-y-3 rounded-xl border border-slate-700 p-4">
        <h2 className="text-lg font-semibold text-white">Bêta du catalogue</h2>
        {error && <p role="alert" className="text-sm text-red-300">{error}</p>}
        {!error && !mode && <p role="status" className="text-slate-300">Chargement…</p>}
        {mode && (
          <label className="flex items-center gap-3 text-sm text-slate-200">
            <input type="checkbox" role="switch" checked={mode.enabled} disabled={saving} onChange={event => void toggle(event.target.checked)} />
            Ouvrir le catalogue aux testeurs
          </label>
        )}
        {mode && <p className="text-sm text-slate-400">Les utilisateurs choisissent de participer depuis l’accueil. Les inscriptions sont conservées si la bêta est mise en pause.</p>}
      </section>
      {mode?.enabled && <CatalogueReviewQueue />}
    </div>
  );
}

function CatalogueReviewQueue() {
  const [contributions, setContributions] = useState<CatalogueReview[]>([]);
  const [after, setAfter] = useState(0);
  const [next, setNext] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [reviewing, setReviewing] = useState<number | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    void catalogueApi.pending(after).then(items => {
      if (!active) return;
      setContributions(items);
      setNext(items.length === 30 ? items[items.length - 1].id : null);
    }).catch(reason => {
      if (active) setError(getErrorMessage(reason));
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, [after]);

  const review = async (id: number, decision: 'approve' | 'reject') => {
    setReviewing(id);
    setError('');
    try {
      await catalogueApi.review(id, decision);
      setContributions(items => items.filter(item => item.id !== id));
    } catch (reason) {
      setError(getErrorMessage(reason));
    } finally {
      setReviewing(null);
    }
  };

  return (
    <section className="space-y-4">
      <h2 className="text-lg font-semibold text-white">Propositions au catalogue</h2>
      {error && <p role="alert" className="rounded-lg bg-red-900/30 p-3 text-red-300">{error}</p>}
      {loading ? <p role="status" className="text-slate-300">Chargement…</p> : (
        contributions.length === 0 && !error && <p className="text-slate-300">Aucune proposition à traiter sur cette page.</p>
      )}
      {!loading && contributions.map(({ id, proposed, current, hasCoverEvidence, noVisibleBarcode, eligibleForCredit }) => (
        <article key={id} className="space-y-3 rounded-xl border border-slate-700 p-3">
          {current && (
            <div className="rounded-lg bg-slate-800 p-3">
              <p className="mb-1 text-xs text-slate-300">Fiche publiée</p>
              <ReleaseSummary release={current} />
            </div>
          )}
          <div className="rounded-lg bg-slate-800 p-3">
            <p className="mb-1 text-xs text-slate-300">{current ? 'Correction proposée' : 'Nouvelle édition'}</p>
            <ReleaseSummary release={proposed} />
          </div>
          {hasCoverEvidence && <CataloguePhoto id={id} />}
          {noVisibleBarcode && <p className="text-sm text-amber-200">Aucun code-barres visible selon le contributeur. Vérifie les doublons par artiste, titre et édition.</p>}
          {eligibleForCredit && <p className="text-sm text-amber-200">Cette fiche est éligible aux crédits de découverte. Vérifie le titre et que la pochette est lisible, bien éclairée et sans reflet.</p>}
          <div className="flex flex-wrap gap-2">
            <button type="button" disabled={reviewing !== null} onClick={() => review(id, 'approve')} className="rounded-lg bg-emerald-700 px-3 py-2 text-sm text-white disabled:opacity-50">Valider</button>
            <button type="button" disabled={reviewing !== null} onClick={() => review(id, 'reject')} className="rounded-lg bg-slate-700 px-3 py-2 text-sm text-white disabled:opacity-50">Refuser</button>
          </div>
        </article>
      ))}
      <div className="flex gap-4">
        {after > 0 && <button type="button" onClick={() => setAfter(0)} className="text-amber-300 underline">Revenir au début</button>}
        {next !== null && <button type="button" onClick={() => setAfter(next)} className="text-amber-300 underline">Propositions suivantes</button>}
      </div>
    </section>
  );
}
