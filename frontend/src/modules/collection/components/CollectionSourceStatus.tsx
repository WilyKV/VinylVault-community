import { useState } from 'react';
import { ExternalLink, Loader2 } from 'lucide-react';
import { initiateDiscogsAuth } from '@/modules/collection/api/discogsApi';
import { isApiError } from '@/shared/api/client';

export type CatalogueCheck = 'loading' | 'failed';

export function CollectionSourceStatus({ check, onRefresh }: { check: CatalogueCheck; onRefresh?: () => Promise<void> }) {
  const [retrying, setRetrying] = useState(false);

  const retry = async () => {
    setRetrying(true);
    try {
      await onRefresh?.();
    } finally {
      setRetrying(false);
    }
  };

  if (check === 'loading' || retrying) {
    return <p role="status" className="text-sm text-slate-300">Vérification du catalogue de ton compte…</p>;
  }

  return (
    <div className="space-y-2 text-sm">
      <p role="alert" className="text-amber-200">Impossible de vérifier le catalogue de ton compte.</p>
      {onRefresh && <button type="button" className="text-amber-300 underline" onClick={retry}>Réessayer</button>}
    </div>
  );
}

export function ConnectDiscogsButton({ onRefresh }: { onRefresh?: () => Promise<void> }) {
  const [connecting, setConnecting] = useState(false);
  const [message, setMessage] = useState('');

  const connect = async () => {
    setConnecting(true);
    setMessage('');
    try {
      const { authorizeUrl } = await initiateDiscogsAuth();
      window.location.assign(authorizeUrl);
    } catch (error) {
      const usesVinylVault = isApiError(error) && error.response?.data.error === 'catalogue_beta_independent';
      setMessage(usesVinylVault
        ? 'Ton compte utilise le catalogue VinylVault.'
        : 'La connexion à Discogs a échoué. Tu peux réessayer.');
      if (usesVinylVault) void onRefresh?.();
    } finally {
      setConnecting(false);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={connect}
        disabled={connecting}
        className="inline-flex items-center gap-2 rounded-lg bg-orange-700 px-6 py-3 font-medium text-white hover:bg-orange-600 disabled:opacity-50"
      >
        {connecting ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" /> : <ExternalLink className="h-5 w-5" aria-hidden="true" />}
        Connecter mon compte Discogs
      </button>
      {message && <p role="alert" className="text-sm text-amber-200">{message}</p>}
    </>
  );
}
