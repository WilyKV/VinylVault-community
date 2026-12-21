import { useEffect, useState } from 'react';
import { ChevronRight, Search } from 'lucide-react';
import { catalogueApi, type CatalogueRelease } from '@/shared/api/catalogueApi';

export function CatalogueQuickSearch({ onSelect }: { onSelect: (release: CatalogueRelease) => void }) {
  const [query, setQuery] = useState('');
  const [answer, setAnswer] = useState<{ term: string; releases: CatalogueRelease[] | null }>();
  const term = query.trim();
  const current = answer?.term === term ? answer : undefined;

  useEffect(() => {
    if (term.length < 2) return;
    const request = new AbortController();
    const timer = window.setTimeout(async () => {
      try {
        const releases = await catalogueApi.search(/^\d{8,14}$/.test(term) ? { barcode: term } : { q: term }, request.signal);
        if (!request.signal.aborted) setAnswer({ term, releases });
      } catch {
        if (!request.signal.aborted) setAnswer({ term, releases: null });
      }
    }, 250);
    return () => {
      window.clearTimeout(timer);
      request.abort();
    };
  }, [term]);

  return (
    <div className="space-y-2">
      <label className="flex items-center gap-2 rounded-xl border border-slate-600 bg-slate-950/60 px-3 text-slate-300 focus-within:border-amber-300">
        <Search size={18} className="shrink-0" aria-hidden="true" />
        <input type="search" aria-label="Rechercher dans VinylVault" placeholder="Artiste, titre, genre ou code-barres"
          value={query} onChange={event => setQuery(event.target.value)} maxLength={180}
          className="min-w-0 flex-1 bg-transparent py-3 text-sm text-white outline-none placeholder:text-slate-300" />
      </label>
      {term.length >= 2 && !current && <p role="status" className="px-1 text-sm text-slate-300">Recherche en cours…</p>}
      {current?.releases === null && <p role="alert" className="px-1 text-sm text-amber-200">Recherche indisponible. Modifie la recherche ou saisis le vinyle à la main.</p>}
      {current?.releases?.length === 0 && <p role="status" className="px-1 text-sm text-slate-300">Aucune fiche trouvée. Tu peux saisir le vinyle à la main.</p>}
      {!!current?.releases?.length && (
        <ul className="max-h-60 divide-y divide-slate-700 overflow-y-auto rounded-xl border border-slate-700">
          {current.releases.map(release => (
            <li key={release.id}>
              <button type="button" onClick={() => onSelect(release)} className="flex w-full items-center justify-between gap-3 p-3 text-left hover:bg-slate-700">
                <span className="min-w-0">
                  <span className="block break-words font-medium text-white">{release.title}</span>
                  <span className="block text-sm text-slate-300">{[release.artist, release.year, release.genre].filter(Boolean).join(' · ')}</span>
                </span>
                <ChevronRight size={17} className="shrink-0 text-amber-200" aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
