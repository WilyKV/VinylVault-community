import { useState } from 'react';
import apiClient from '@/shared/api/client';
import { useAuth } from '@/shared/auth/AuthContext';
import { DeezerBetaPlayer } from '@/shared/ui/DeezerBetaPlayer';

type Status = {
  providers: Record<string,{used:number;limit:number;concurrent:number;retryAfter:number}>;
  traffic?: TrafficHour[];
  jobs: {total:number;failed:number;ready:number};
  tracks: {total:number;previews:number};
};

type TrafficHour = {
  hour: number;
  provider: string;
  requests: number;
  localThrottles: number;
  upstreamThrottles: number;
  failures: number;
  lastUpstreamThrottleAt: number;
};

const trafficTime = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'short', timeStyle: 'short' });

function MusicTrafficHistory({ hours }: { hours: TrafficHour[] }) {
  const alertSince = Math.floor(Date.now() / 1000) - 24 * 3600;
  const recentLimits = Object.entries(hours.reduce<Record<string, number>>((latest, hour) => {
    if (hour.lastUpstreamThrottleAt >= alertSince) {
      latest[hour.provider] = Math.max(latest[hour.provider] ?? 0, hour.lastUpstreamThrottleAt);
    }
    return latest;
  }, {}));

  if (hours.length === 0) {
    return <p className="text-sm text-slate-300">Aucun appel enregistré depuis l’activation du suivi.</p>;
  }

  return <>
    {recentLimits.length > 0 && (
      <ul role="alert" className="space-y-1 rounded-lg bg-amber-900/40 p-3 text-sm text-amber-100">
        {recentLimits.map(([provider, timestamp]) => (
          <li key={provider} className="capitalize">
            {provider} a renvoyé un HTTP 429 le {trafficTime.format(timestamp * 1000)}.
          </li>
        ))}
      </ul>
    )}
    <details className="text-sm">
      <summary className="cursor-pointer">Historique du trafic sur 14 jours</summary>
      <div className="mt-2 max-h-80 overflow-auto">
        <table className="w-full whitespace-nowrap text-left">
          <thead className="bg-slate-800">
            <tr>
              <th scope="col" className="p-2">Heure locale</th>
              <th scope="col" className="p-2">Fournisseur</th>
              <th scope="col" className="p-2">Appels envoyés</th>
              <th scope="col" className="p-2">Refus locaux</th>
              <th scope="col" className="p-2">429 fournisseur</th>
              <th scope="col" className="p-2">Erreurs réseau et 5xx</th>
            </tr>
          </thead>
          <tbody>
            {hours.map((hour) => (
              <tr key={hour.hour + '-' + hour.provider} className="border-t border-slate-700">
                <td className="p-2">{trafficTime.format(hour.hour * 1000)}</td>
                <td className="p-2 capitalize">{hour.provider}</td>
                <td className="p-2">{hour.requests}</td>
                <td className="p-2">{hour.localThrottles}</td>
                <td className="p-2">{hour.upstreamThrottles}</td>
                <td className="p-2">{hour.failures}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  </>;
}

export function MusicStatus(){
  const { user, isImpersonating, refreshUser } = useAuth();
  const [data,setData]=useState<Status>();
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState('');
  const [betaBusy, setBetaBusy] = useState(false);
  const [betaMessage, setBetaMessage] = useState('');
  const [betaResult, setBetaResult] = useState<{ userId: number; enabled: boolean }>();
  const betaEnabled = betaResult?.userId === user?.id ? betaResult?.enabled === true : user?.privateDeezerBetaEnabled === true;

  async function togglePrivateDeezer() {
    if (!user?.isAdmin || isImpersonating) return;
    setBetaBusy(true);
    setBetaMessage('');
    try {
      const { data: result } = await apiClient.patch<{ enabled: boolean }>('/api/admin/music-status/deezer-beta', { enabled: !betaEnabled });
      setBetaResult({ userId: user.id, enabled: result.enabled });
      setBetaMessage(result.enabled ? 'Lecteur activé pour ton compte.' : 'Lecteur désactivé.');
      await refreshUser();
    } catch {
      setBetaMessage('Impossible de modifier l’accès au lecteur Deezer.');
    } finally {
      setBetaBusy(false);
    }
  }

  async function load(retry=false) {
    setBusy(true);
    setMessage('');
    try {
      if(retry) {
        const res=await apiClient.post<{queued:number}>('/api/admin/music-status/retry');
        setMessage(res.data.queued+' piste(s) remise(s) en attente.');
      }
      setData((await apiClient.get<Status>('/api/admin/music-status')).data);
    } catch {setMessage('Impossible de mettre à jour le suivi.');}
    finally {setBusy(false);}
  }
  return <section className="space-y-4 rounded-xl p-4 bg-slate-800 border border-slate-700">
    <div className="flex flex-wrap gap-3 justify-between items-center">
      <h3 className="font-semibold">Discogs et Deezer</h3>
      <button disabled={busy} onClick={()=>load()} className="rounded-lg bg-slate-700 px-4 py-2">{busy?'Chargement…':data?'Actualiser':'Voir les quotas'}</button>
    </div>
    {user?.isAdmin && !isImpersonating && (
      <div className="space-y-3 border-t border-slate-700 pt-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h4 id="deezer-beta-label" className="font-medium text-white">Extraits Deezer en bêta privée</h4>
            <p className="text-sm text-slate-300">Réservé à ton compte administrateur, ici et dans ta collection.</p>
          </div>
          <button
            type="button"
            role="switch"
            aria-labelledby="deezer-beta-label"
            aria-checked={betaEnabled}
            disabled={betaBusy}
            className={`rounded-lg px-4 py-2 text-sm font-medium disabled:opacity-60 ${betaEnabled ? 'bg-purple-700 text-white' : 'bg-slate-700 text-slate-200'}`}
            onClick={togglePrivateDeezer}
          >
            {betaEnabled ? 'Activé' : 'Désactivé'}
          </button>
        </div>
        {betaMessage && <p role="status" className="text-sm text-slate-200">{betaMessage}</p>}
        {betaEnabled && <DeezerBetaPlayer />}
      </div>
    )}
    {data && <>
      <div className="grid gap-4 sm:grid-cols-2">
        {Object.entries(data.providers).map(([name,v])=><div key={name}>
          <div className="capitalize">{name} · {v.used}/{v.limit} appels sur 60 s</div>
          <progress className={'w-full '+(v.used/v.limit>=.8?'accent-orange-500':'accent-emerald-500')} max={v.limit} value={v.used}/>
          <p className="text-sm text-slate-300">{v.retryAfter?'Pause fournisseur · '+v.retryAfter+' s':v.concurrent+' en cours'}</p>
        </div>)}
      </div>
      <p>{data.tracks.previews}/{data.tracks.total} pistes avec extrait · {data.jobs.ready} prêtes · {data.jobs.total-data.jobs.ready-data.jobs.failed} différées ou en cours · {data.jobs.failed} en échec</p>
      {data.jobs.failed>0 && <button className="rounded-lg bg-amber-400 text-slate-950 px-4 py-2" disabled={busy} onClick={()=>load(true)}>Relancer les échecs (100 maximum)</button>}
      {data.traffic && <MusicTrafficHistory hours={data.traffic}/>}
    </>}
    <div role="status">{message}</div>
  </section>;
}
