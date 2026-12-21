import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import apiClient from '@/shared/api/client';
import { useAuth } from '@/shared/auth/AuthContext';

const fieldClass = 'w-full rounded-lg border border-slate-600 bg-slate-700 px-4 py-3 text-white focus:outline-none focus:ring-2 focus:ring-amber-400';

export default function PasswordRecoveryPage({ reset = false }: { reset?: boolean }) {
  const { logout } = useAuth();
  const [token] = useState(() => reset ? window.location.hash.slice(1) : '');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [pending, setPending] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState('');
  const validLink = /^[a-f0-9]{64}$/.test(token);

  useEffect(() => {
    if (reset && window.location.hash) {
      window.history.replaceState(window.history.state, '', window.location.pathname);
    }
  }, [reset]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    if (reset && password !== confirm) {
      setError('Les mots de passe doivent être identiques.');
      return;
    }
    if (reset && (new TextEncoder().encode(password).length > 72
        || !/[A-Z]/.test(password) || !/[a-z]/.test(password) || !/[0-9]/.test(password) || !/[\W_]/.test(password))) {
      setError('Utilise une majuscule, une minuscule, un chiffre et un symbole, dans la limite de 72 octets.');
      return;
    }

    setPending(true);
    try {
      if (reset) {
        await apiClient.post('/api/auth/reset-password', { token, password });
        logout();
        setPassword('');
        setConfirm('');
      } else {
        await apiClient.post('/api/auth/forgot-password', { email });
      }
      setDone(true);
    } catch {
      setError(reset ? 'Le lien a expiré, a déjà été utilisé ou est momentanément indisponible.' : 'La demande a échoué. Réessaie dans quelques instants.');
    } finally {
      setPending(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-900 p-4 text-slate-100">
      <section className="w-full max-w-md space-y-5 rounded-2xl bg-slate-800 p-6">
        <h1 className="text-xl font-semibold">{reset ? 'Nouveau mot de passe' : 'Mot de passe oublié'}</h1>
        {done ? (
          <p role="status">{reset ? 'Ton mot de passe a été modifié. Tu peux te reconnecter.' : 'Si cette adresse correspond à un compte confirmé, tu recevras un lien de réinitialisation.'}</p>
        ) : reset && !validLink ? (
          <p role="alert">Ce lien est incomplet. Tu peux en demander un nouveau.</p>
        ) : (
          <form onSubmit={submit} className="space-y-4">
            {reset ? (
              <>
                <label className="block space-y-1">
                  <span>Nouveau mot de passe</span>
                  <input className={fieldClass} type="password" autoComplete="new-password" minLength={12} maxLength={72} required value={password} onChange={event => setPassword(event.target.value)} />
                </label>
                <p className="text-sm text-slate-300">Au moins 12 caractères avec une majuscule, une minuscule, un chiffre et un symbole.</p>
                <label className="block space-y-1">
                  <span>Confirmer le mot de passe</span>
                  <input className={fieldClass} type="password" autoComplete="new-password" minLength={12} maxLength={72} required value={confirm} onChange={event => setConfirm(event.target.value)} />
                </label>
              </>
            ) : (
              <label className="block space-y-1">
                <span>Adresse e-mail</span>
                <input className={fieldClass} type="email" autoComplete="email" maxLength={180} required value={email} onChange={event => setEmail(event.target.value)} />
              </label>
            )}
            {error && <p role="alert" className="text-sm text-red-300">{error}</p>}
            <button type="submit" disabled={pending} className="w-full rounded-lg bg-amber-400 px-4 py-3 font-semibold text-slate-950 disabled:opacity-60">
              {pending ? 'En cours…' : reset ? 'Modifier le mot de passe' : 'Envoyer le lien'}
            </button>
          </form>
        )}
        {reset && !done && <Link to="/forgot-password" className="block text-amber-300 underline">Demander un nouveau lien</Link>}
        <Link to="/login" className="block text-slate-300 underline">Revenir à la connexion</Link>
      </section>
    </main>
  );
}
