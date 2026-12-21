import { useEffect, useRef, useState, type FormEvent } from 'react';
import { ChevronDown, CircleCheck, Clock3, Coins, Disc3, Gem, Trophy, XCircle } from 'lucide-react';
import { catalogueApi, type CatalogueContributor, type CataloguePlan, type CatalogueProgress } from '@/shared/api/catalogueApi';
import { getErrorMessage } from '@/shared/api/client';
import { CatalogueBadges } from '@/shared/ui/CatalogueBadges';
import { notify } from '@/shared/ui/globalToast';

const planNames: Record<CataloguePlan, string> = { standard: 'Mélomane', premium: 'Premium' };

export function CatalogueRewardsPanel({ progress, onRefresh }: { progress: CatalogueProgress; onRefresh: () => Promise<void> }) {
  const [plan, setPlan] = useState<CataloguePlan>('standard');
  const [months, setMonths] = useState('1');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [ranking, setRanking] = useState<CatalogueContributor[] | null>(null);
  const operation = useRef<{ key: string; id: string } | null>(null);

  const cost = progress.offers[plan];
  const maximum = Math.floor(progress.creditsAvailable / cost);
  const quantity = Number(months);
  const valid = Number.isSafeInteger(quantity) && quantity > 0 && quantity <= maximum;

  useEffect(() => {
    let active = true;
    void catalogueApi.leaderboard().then(values => {
      if (active) setRanking(values);
    }).catch(() => undefined);
    return () => { active = false; };
  }, []);

  const redeem = async (event: FormEvent) => {
    event.preventDefault();
    if (busy || !valid || !progress.canRedeem) return;
    setBusy(true);
    setError('');
    const key = `${plan}:${quantity}`;
    if (operation.current?.key !== key) operation.current = { key, id: crypto.randomUUID() };
    try {
      await catalogueApi.redeem(plan, quantity, operation.current.id);
      operation.current = null;
      setMonths('1');
      await onRefresh();
      notify('Tes mois de pass ont été ajoutés.', 'success');
    } catch (reason) {
      setError(getErrorMessage(reason));
    } finally {
      setBusy(false);
    }
  };

  const setVisibility = async (visible: boolean) => {
    setBusy(true);
    setError('');
    try {
      await catalogueApi.profile(visible);
      await onRefresh();
      setRanking(await catalogueApi.leaderboard());
    } catch (reason) {
      setError(getErrorMessage(reason));
    } finally {
      setBusy(false);
    }
  };

  const contributions = [
    { value: progress.approved, label: 'Validées', icon: CircleCheck, tone: 'text-emerald-300' },
    { value: progress.pending, label: 'En attente', icon: Clock3, tone: 'text-amber-200' },
    { value: progress.rejected, label: 'Refusées', icon: XCircle, tone: 'text-rose-300' },
  ];

  return (
    <section aria-label="Contributions et récompenses" className="space-y-3">
      <div className="grid gap-3 lg:grid-cols-[1fr_1.2fr]">
        <section className="rounded-3xl border border-slate-700 bg-slate-800/75 p-4 sm:p-5">
          <h2 className="text-lg font-semibold text-white">Tes contributions</h2>
          <dl className="my-4 grid grid-cols-3 gap-1.5 sm:gap-2">
            {contributions.map(({ value, label, icon: Icon, tone }) => (
              <div key={label} className="min-w-0 rounded-2xl border border-slate-700 bg-slate-950/45 p-2.5">
                <dt className="flex flex-wrap items-center gap-1 text-xs text-slate-300"><Icon size={14} className={tone} aria-hidden="true" />{label}</dt>
                <dd className={`mt-1 text-2xl font-semibold tabular-nums ${tone}`}>{value}</dd>
              </div>
            ))}
          </dl>
          <CatalogueBadges points={progress.profilePoints} />
          <details className="group mt-3 rounded-xl border border-slate-700 px-3 py-2.5">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-2 text-sm text-slate-200 [&::-webkit-details-marker]:hidden">
              Comment gagner des crédits ? <ChevronDown size={16} className="group-open:rotate-180" aria-hidden="true" />
            </summary>
            <p className="mt-2 text-sm text-slate-300">Une découverte validée rapporte {progress.discoveryCredits} crédits et {progress.discoveryCredits} points de profil. Chaque champ facultatif complété et validé ajoute un point.</p>
          </details>
        </section>
        <section className="overflow-hidden rounded-3xl border border-amber-300/25 bg-gradient-to-br from-amber-400/10 via-slate-800 to-slate-800 p-4 sm:p-5">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-lg font-semibold text-white">Tes pass</h2>
            <div className="flex items-center gap-2 rounded-full bg-slate-950/65 px-3 py-1.5 text-sm text-amber-100">
              <Coins size={16} className="text-amber-300" aria-hidden="true" />
              <strong className="tabular-nums">{progress.creditsAvailable}</strong> {progress.creditsAvailable === 1 ? 'crédit disponible' : 'crédits disponibles'}
            </div>
          </div>
          <form onSubmit={redeem} className="space-y-4">
            <fieldset className="grid grid-cols-2 gap-2" disabled={busy || !progress.canRedeem}>
              <legend className="sr-only">Choisir un pass</legend>
              {(['standard', 'premium'] as const).map(option => {
                const Icon = option === 'standard' ? Disc3 : Gem;
                return (
                  <label key={option} className="min-w-0 cursor-pointer">
                    <input type="radio" name="catalogue-pass" value={option} checked={plan === option}
                      onChange={() => { setPlan(option); setMonths('1'); }} className="peer sr-only" />
                    <span className="flex min-h-[5.5rem] flex-col justify-center gap-1 rounded-2xl border border-slate-600 bg-slate-950/55 px-3 py-2.5 peer-checked:border-amber-300 peer-checked:bg-amber-400/10 peer-focus-visible:ring-2 peer-focus-visible:ring-amber-200">
                      <span className="flex flex-wrap items-center gap-1.5 font-semibold text-white"><Icon size={17} className="shrink-0 text-amber-300" aria-hidden="true" />{planNames[option]}</span>
                      <span className="text-xs text-slate-200"><strong>{progress.offers[option]} crédits</strong> / 30 j</span>
                    </span>
                  </label>
                );
              })}
            </fieldset>
            {progress.canRedeem ? (
              <div className="flex flex-wrap items-end gap-2">
                <label className="flex flex-col gap-1 text-xs text-slate-200">Nombre de mois
                  <input type="number" min={1} max={Math.max(1, maximum)} value={months} disabled={maximum === 0 || busy}
                    onChange={event => setMonths(event.target.value)} className="w-24 rounded-xl border border-slate-600 bg-slate-950/60 px-3 py-2.5 text-sm text-white disabled:opacity-65" />
                </label>
                <button type="submit" disabled={busy || !valid} className="min-h-10 flex-1 rounded-xl bg-amber-300 px-3 py-2.5 text-sm font-bold text-slate-950 hover:bg-amber-200 disabled:bg-slate-700 disabled:text-slate-200">
                  {valid ? `Activer pour ${quantity * cost} crédits` : 'Solde insuffisant'}
                </button>
              </div>
            ) : <p className="text-sm text-slate-300">Tes crédits seront utilisables à la fin de ton abonnement payant.</p>}
          </form>
          {progress.periods.length > 0 && (
            <details className="mt-4 border-t border-slate-700 pt-3 text-sm text-slate-200">
              <summary className="cursor-pointer">Tes pass activés</summary>
              <ul className="mt-2 space-y-1.5">
                {progress.periods.map(period => (
                  <li key={period.startsAt}>{planNames[period.plan]} · du {new Date(period.startsAt).toLocaleDateString('fr-FR')} au {new Date(period.endsAt).toLocaleDateString('fr-FR')}</li>
                ))}
              </ul>
            </details>
          )}
        </section>
      </div>
      <details className="group rounded-2xl border border-slate-700 bg-slate-800/65 px-4 py-3.5">
        <summary className="flex cursor-pointer list-none items-center gap-2 font-semibold text-white [&::-webkit-details-marker]:hidden">
          <Trophy size={18} className="text-amber-300" aria-hidden="true" /> Classement des contributeurs
          <ChevronDown size={17} className="ml-auto group-open:rotate-180" aria-hidden="true" />
        </summary>
        <div className="mt-3 space-y-2">
        <label className="flex items-center gap-2 text-sm text-slate-300">
          <input type="checkbox" className="accent-amber-400" checked={progress.profileVisible} disabled={busy} onChange={event => setVisibility(event.target.checked)} />
          Afficher mon pseudo dans le classement
        </label>
        {ranking?.length === 0 && <p className="text-sm text-slate-400">Aucun contributeur classé pour le moment.</p>}
        {ranking && ranking.length > 0 && (
          <ol className="divide-y divide-slate-700">
            {ranking.map((entry, index) => (
              <li key={`${entry.name}:${index}`} className="flex justify-between gap-2 py-2 text-sm text-slate-200">
                <span>{index + 1}. {entry.name}</span><span>{entry.points} pts · {entry.discoveries} découvertes</span>
              </li>
            ))}
          </ol>
        )}
        </div>
      </details>
      {error && <p role="alert" className="text-sm text-red-300">{error}</p>}
    </section>
  );
}
