import { useEffect, useState } from 'react';
import { ArrowRight, Disc3 } from 'lucide-react';
import { Link } from 'react-router';
import { catalogueApi } from '@/shared/api/catalogueApi';

export function CatalogueInvite({ publicEntry = false, to = '/catalogue' }: { publicEntry?: boolean; to?: string }) {
  const [open, setOpen] = useState(!publicEntry);

  useEffect(() => {
    if (!publicEntry) return;
    const request = new AbortController();
    void catalogueApi.pilotOpen(request.signal).then(result => {
      if (!request.signal.aborted) setOpen(result);
    }).catch(() => undefined);
    return () => request.abort();
  }, [publicEntry]);

  if (!open) return null;

  return (
    <Link
      to={to}
      className="group flex items-center gap-3 rounded-2xl border border-amber-400/30 bg-gradient-to-br from-amber-950/60 to-slate-800 px-4 py-4 text-left text-white transition-colors hover:border-amber-300"
    >
      <Disc3 className="h-9 w-9 shrink-0 rounded-full bg-amber-400/15 p-2 text-amber-300" aria-hidden="true" />
      <span className="min-w-0 flex-1">
        <span className="block font-semibold">Devenir bêta-testeur</span>
        <span className="block text-sm text-slate-300">Scanne tes vinyles et aide à construire le catalogue VinylVault.</span>
      </span>
      <ArrowRight className="h-5 w-5 shrink-0 text-amber-300 transition-transform group-hover:translate-x-1" aria-hidden="true" />
    </Link>
  );
}
