import { useEffect, useState } from 'react';
import { Archive, ChevronLeft, ChevronRight, Clock3, Disc3, ListMusic, TrendingUp } from 'lucide-react';
import { catalogueApi, type CatalogueBrowseResult, type CatalogueBrowseView, type CatalogueRelease } from '@/shared/api/catalogueApi';
import { DiscogsCredit } from '@/shared/ui/DiscogsCredit';
import { RecordStatus, type VinylRecord } from '@/shared/types/vinyl';

export type CatalogueView = CatalogueBrowseView | 'personal';

interface Props {
  query: string;
  view: CatalogueView;
  onView: (view: CatalogueView) => void;
  revision: number;
  vinyls: VinylRecord[];
  collectionLoading: boolean;
  collectionError: string | null;
  savingId: number | null;
  onAdd: (release: CatalogueRelease) => void;
  onCorrect: (release: CatalogueRelease) => void;
  onOpenVinyl: (vinyl: VinylRecord) => void;
}

const views = [
  { view: 'recent', title: 'Les 10 dernières', icon: Clock3 },
  { view: 'popular', title: 'Les 10 plus ajoutées', icon: TrendingUp },
  { view: 'all', title: 'Toutes les fiches', icon: ListMusic },
  { view: 'personal', title: 'Mes vinyles et souhaits', icon: Archive },
] as const;
const noGenre = '__none__';
const control = 'inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-slate-600 px-3 text-sm text-slate-100 hover:border-amber-300 disabled:opacity-40';
const normalize = (value: string) => value.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLocaleLowerCase('fr');

export function CatalogueDiscovery({
  query, view, onView, revision, vinyls, collectionLoading, collectionError, savingId, onAdd, onCorrect, onOpenVinyl,
}: Props) {
  const personal = view === 'personal';
  const [catalogueGenre, setCatalogueGenre] = useState('');
  const [personalGenre, setPersonalGenre] = useState('');
  const genre = personal ? personalGenre : catalogueGenre;
  const listKey = JSON.stringify([view, query, genre]);
  const [pagination, setPagination] = useState({ key: '', page: 1 });
  const page = pagination.key === listKey ? pagination.page : 1;
  const [result, setResult] = useState<{ key: string; data: CatalogueBrowseResult | null }>();
  const [summary, setSummary] = useState<Pick<CatalogueBrowseResult, 'total' | 'genres' | 'unclassified'>>();
  const [retry, setRetry] = useState(0);
  const requestKey = JSON.stringify([listKey, page, revision, retry]);
  const current = result?.key === requestKey ? result : undefined;
  const rankedCollection = view === 'popular' ? vinyls : null;

  useEffect(() => {
    if (view === 'personal') return;
    const request = new AbortController();
    void catalogueApi.browse({ q: query, view, genre, page }, request.signal).then(data => {
      if (request.signal.aborted) return;
      setSummary({ total: data.total, genres: data.genres, unclassified: data.unclassified });
      setResult({ key: requestKey, data });
    }).catch(() => {
      if (!request.signal.aborted) setResult({ key: requestKey, data: null });
    });
    return () => request.abort();
  }, [genre, page, query, rankedCollection, requestKey, view]);

  const genres = personal
    ? [...new Set(vinyls.flatMap(vinyl => vinyl.genre ? [vinyl.genre] : []))].sort((a, b) => a.localeCompare(b, 'fr'))
    : summary?.genres.map(item => item.name) ?? [];
  const terms = normalize(query).split(/\s+/).filter(Boolean);
  const personalMatches = personal || query ? vinyls.filter(vinyl => {
    const searchable = normalize([vinyl.artist, vinyl.title, vinyl.genre, vinyl.label, vinyl.barcode].filter(Boolean).join(' '));
    return terms.every(term => searchable.includes(term));
  }) : [];
  const personalResults = personal && genre ? personalMatches.filter(vinyl => genre === noGenre ? !vinyl.genre : vinyl.genre === genre) : personalMatches;
  const filteredVinyls = personalResults.slice((page - 1) * 20, page * 20);
  const hasMore = personal ? personalResults.length > page * 20 : current?.data?.hasMore ?? false;
  const canPaginate = personal || view === 'all';
  const goTo = (next: number) => setPagination({ key: listKey, page: next });

  return (
    <section aria-label="Explorer le catalogue" className="space-y-4 rounded-3xl border border-slate-700 bg-slate-800/45 p-4 sm:p-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold text-white">{personal ? 'Mes vinyles et souhaits' : 'Explorer le catalogue'}</h2>
          <p className="mt-1 text-sm text-slate-300">{personal ? `${vinyls.length.toLocaleString('fr-FR')} dans ton espace privé`
            : summary && `${summary.total.toLocaleString('fr-FR')} fiches consultables`}</p>
        </div>
        <label className="flex items-center gap-2 text-sm text-slate-200">Genre
          <select aria-label="Filtrer par genre" value={genre} onChange={event => {
            if (personal) setPersonalGenre(event.target.value);
            else setCatalogueGenre(event.target.value);
            setPagination({ key: '', page: 1 });
          }} className="min-w-0 max-w-[13rem] rounded-lg border border-slate-600 bg-slate-900 px-2.5 py-2 text-white">
            <option value="">Tous les genres</option>
            {genres.map(name => <option key={name}>{name}</option>)}
            {(personal ? vinyls.some(vinyl => !vinyl.genre) : !!summary?.unclassified) && <option value={noGenre}>Genre à renseigner</option>}
          </select>
        </label>
      </div>
      <div className="flex flex-wrap gap-2" role="group" aria-label="Listes du catalogue">
        {views.map(({ view: option, title, icon: Icon }) => (
          <button type="button" aria-pressed={option === view} key={option} onClick={() => {
            setPagination({ key: '', page: 1 });
            onView(option);
          }} className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900/50 px-3 text-sm text-slate-100 hover:border-amber-300 aria-pressed:border-amber-300/60 aria-pressed:bg-amber-400/10 aria-pressed:text-amber-200">
            <Icon size={16} aria-hidden="true" />{title}
          </button>
        ))}
      </div>
      {!personal && query && <p className="text-sm text-slate-300">Résultats pour « {query} »</p>}
      {!personal && query && personalMatches.length > 0 && (
        <button type="button" className="text-sm text-amber-200 underline" onClick={() => onView('personal')}>
          Voir {personalMatches.length} {personalMatches.length === 1 ? 'résultat' : 'résultats'} dans mes vinyles et souhaits
        </button>
      )}
      {personal ? (
        <>
          {collectionLoading && <p role="status" className="text-sm text-slate-300">Chargement de ta collection…</p>}
          {collectionError && <p role="alert" className="text-sm text-amber-200">{collectionError}</p>}
          {!collectionLoading && !collectionError && !filteredVinyls.length && <p className="text-sm text-slate-300">Aucun disque ne correspond dans ton espace.</p>}
          <ul className="divide-y divide-slate-700/80">
            {filteredVinyls.map(vinyl => (
              <li key={vinyl.id}>
                <button type="button" onClick={() => onOpenVinyl(vinyl)} className="flex w-full items-center gap-3 rounded-lg px-2 py-3 text-left hover:bg-slate-700/60">
                  <Disc3 size={22} className="shrink-0 text-amber-200" aria-hidden="true" />
                  <span className="min-w-0 flex-1">
                    <span className="block break-words font-medium text-white">{vinyl.title}</span>
                    <span className="block text-sm text-slate-300">{[vinyl.artist, vinyl.genre, vinyl.year].filter(Boolean).join(' · ')}</span>
                  </span>
                  <span className="shrink-0 text-xs text-slate-300">{vinyl.status === RecordStatus.OWNED ? 'Collection' : 'Souhaits'}</span>
                  <ChevronRight size={16} className="shrink-0" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        </>
      ) : (
        <>
          {!current && <p role="status" className="text-sm text-slate-300">Chargement des fiches…</p>}
          {current?.data === null && <div role="alert" className="space-x-2 text-sm text-amber-200">
            <span>Le catalogue est momentanément indisponible.</span>
            <button type="button" className="underline" onClick={() => setRetry(value => value + 1)}>Réessayer</button>
          </div>}
          {current?.data?.releases.length === 0 && <p className="text-sm text-slate-300">{view === 'popular' ? 'Aucun ajout en collection pour ces fiches pour le moment.' : 'Aucune fiche ne correspond. Essaie une autre recherche ou propose une fiche.'}</p>}
          <div className="space-y-2">
            {current?.data?.releases.map(release => (
              <ReleaseCard key={release.id} release={release} saving={savingId !== null} onAdd={onAdd} onCorrect={onCorrect} />
            ))}
          </div>
        </>
      )}
      {canPaginate && (page > 1 || hasMore) && (
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <button type="button" disabled={page === 1} className={control} onClick={() => goTo(page - 1)}><ChevronLeft size={16} aria-hidden="true" /> Précédent</button>
          <span className="text-sm text-slate-300">Page {page}</span>
          <button type="button" disabled={!hasMore} className={control} onClick={() => goTo(page + 1)}>Suivant <ChevronRight size={16} aria-hidden="true" /></button>
        </div>
      )}
    </section>
  );
}

function ReleaseCard({ release, saving, onAdd, onCorrect }: {
  release: CatalogueRelease;
  saving: boolean;
  onAdd: (release: CatalogueRelease) => void;
  onCorrect: (release: CatalogueRelease) => void;
}) {
  return (
    <article className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-700 bg-slate-900/60 p-3.5">
      <div className="min-w-0">
        <h3 className="break-words font-semibold text-white">{release.artist} - {release.title}</h3>
        <p className="text-sm text-slate-300">{[release.genre, release.year, release.label, release.catalogueNumber, release.editionCountry, release.recordSize && `${release.recordSize} pouces`, release.barcode].filter(Boolean).join(' · ')}</p>
        {release.shopPriceCents !== null && release.shopName && (
          <p className="text-sm text-slate-300">{(release.shopPriceCents / 100).toLocaleString('fr-FR', { style: 'currency', currency: 'EUR' })} observés chez {release.shopName}</p>
        )}
        {release.collectionCount != null && <p className="text-xs text-emerald-300">{release.collectionCount} {release.collectionCount === 1 ? 'collection' : 'collections'}</p>}
        {(release.source === 'discogs_cc0' || release.source === 'discogs_dump') && release.sourceReference && <DiscogsCredit releaseId={Number(release.sourceReference)} />}
        {release.source === 'musicbrainz' && release.sourceReference && (
          <a className="text-xs text-slate-300 underline" href={`https://musicbrainz.org/release/${release.sourceReference}`} target="_blank" rel="noopener noreferrer">MusicBrainz (CC0)</a>
        )}
      </div>
      <div className="flex flex-wrap gap-2">
        <button type="button" disabled={saving} onClick={() => onAdd(release)} className="inline-flex min-h-10 items-center gap-1.5 rounded-lg bg-emerald-700 px-3 text-sm text-white hover:bg-emerald-600 disabled:opacity-50"><Archive size={16} aria-hidden="true" /> Ajouter à ma collection</button>
        <button type="button" onClick={() => onCorrect(release)} className={control}>Compléter ou corriger</button>
      </div>
    </article>
  );
}
