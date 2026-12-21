import { useState } from 'react';
import { Link } from 'react-router';
import apiClient from '@/shared/api/client';
import { useAuth } from './AuthContext';

export default function VerifyEmailPage() {
  const {isAuthenticated,refreshUser} = useAuth();
  const [token] = useState(()=>window.location.hash.slice(1));
  const [state,setState]=useState(/^[a-f0-9]{64}$/.test(token) ? 'ready' : 'error');
  async function confirm() {
    setState('sending');
    try {
      await apiClient.post('/api/auth/verify-email',{token});
      window.history.replaceState({},'',window.location.pathname);
      setState('success');
      if(isAuthenticated) void refreshUser().catch(()=>undefined);
    } catch { setState('error'); }
  }
  return <main className="min-h-screen flex items-center justify-center p-5">
    <section className="max-w-md rounded-2xl bg-slate-800 p-7 space-y-5">
      <p className="font-bold text-amber-400">◎ VinylVault</p>
      <h1 className="text-2xl font-semibold" aria-live="polite">{state==='success' ? 'Adresse confirmée' : 'Confirme ton adresse e-mail'}</h1>
      {state==='error' && <p role="alert">Ce lien est invalide, expiré ou temporairement indisponible. Tu peux demander un nouvel e-mail depuis ton compte.</p>}
      {state!=='success' && token && <button className="bg-amber-400 rounded-xl text-slate-900 px-4 py-3" disabled={state==='sending'} onClick={confirm}>{state==='sending' ? 'Vérification…' : 'Valider mon adresse'}</button>}
      <Link className="block underline" to={isAuthenticated ? '/' : '/login'}>{isAuthenticated?'Retrouver ma collection':'Se connecter'}</Link>
    </section>
  </main>;
}
