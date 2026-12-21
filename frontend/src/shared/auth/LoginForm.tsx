import React, { useState, useEffect } from 'react';
import { Disc3, Loader2, AlertCircle, Shield, ExternalLink } from 'lucide-react';
import { Link, useNavigate, useLocation } from 'react-router';
import { useAuth } from '@/shared/auth/AuthContext';
import { getApiErrorMessage } from '@/shared/utils/getApiErrorMessage';
import { consumeSessionExpiredFlag } from '@/shared/utils/tokenStorage';
import { notify } from '@/shared/ui/globalToast';
import { GlobalToastHost } from '@/shared/ui/GlobalToastHost';

export function LoginForm() {
  const { login, verify2FA, ssoChallenge, clearSsoChallenge, isAuthenticated, isLoading: authLoading } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const requestedPage = (location.state as { from?: string } | null)?.from;
  const from = typeof requestedPage === 'string' && /^\/(?:[a-z][a-z0-9-]*)(?:[/?#]|$)/i.test(requestedPage)
    ? requestedPage
    : '/app';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [totpCode, setTotpCode] = useState('');
  const [passwordChallenge, setPasswordChallenge] = useState<string | null>(null);
  const tempToken = passwordChallenge ?? ssoChallenge;
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!authLoading && isAuthenticated) {
      navigate(from, { replace: true });
    }
  }, [isAuthenticated, authLoading, from, navigate]);

  useEffect(() => {
    if (consumeSessionExpiredFlag()) {
      notify('Session expirée, reconnecte-toi.', 'warning');
    }
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError(null);

    try {
      const result = await login({ email, password });
      if (result?.twoFactorRequired && result?.tempToken) {
        setPasswordChallenge(result.tempToken);
        return;
      }
      navigate(from, { replace: true });
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setIsLoading(false);
    }
  };

  const handleVerify2FA = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tempToken || totpCode.length !== 6) return;

    setIsLoading(true);
    setError(null);

    try {
      await verify2FA(tempToken, totpCode);
      navigate(from, { replace: true });
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setIsLoading(false);
    }
  };

  const handleCancel2FA = () => {
    setPasswordChallenge(null);
    if (ssoChallenge) clearSsoChallenge();
    setTotpCode('');
    setError(null);
  };

  const handleDiscogsLogin = () => {
    const apiUrl = import.meta.env.VITE_API_URL || '';
    window.location.href = `${apiUrl}/api/discogs/auth/initiate-login`;
  };

  return (
    <div className="min-h-screen bg-slate-900 flex items-center justify-center p-4">
      <GlobalToastHost />
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <div className="flex items-center justify-center gap-3 mb-4">
            <Disc3 className="w-12 h-12 text-amber-500" />
            <h1 className="text-3xl font-bold text-white">VinylVault</h1>
          </div>
          <p className="text-slate-400">
            {tempToken
              ? 'Vérification en deux étapes'
              : 'Connectez-vous pour gérer votre collection'}
          </p>
        </div>

        {tempToken ? (
          <form onSubmit={handleVerify2FA} className="bg-slate-800 rounded-xl p-6 space-y-4">
            <div className="flex items-center justify-center gap-2 text-amber-500 mb-4">
              <Shield className="w-8 h-8" />
            </div>

            {error && (
              <div className="flex items-center gap-2 bg-red-500/10 border border-red-500/20 rounded-lg p-3 text-red-400">
                <AlertCircle className="w-5 h-5 flex-shrink-0" />
                <span className="text-sm">{error}</span>
              </div>
            )}

            <p className="text-slate-300 text-sm text-center">
              Entrez le code à 6 chiffres de votre application d'authentification
            </p>

            <div>
              <input
                type="text"
                inputMode="numeric"
                aria-label="Code de vérification"
                value={totpCode}
                onChange={(e) => setTotpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                className="w-full px-4 py-3 bg-slate-700 border border-slate-600 rounded-lg text-white text-center text-2xl tracking-widest font-mono placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-amber-500 focus:border-transparent"
                placeholder="000000"
                maxLength={6}
                autoFocus
                autoComplete="one-time-code"
              />
            </div>

            <button
              type="submit"
              disabled={isLoading || totpCode.length !== 6}
              className="w-full py-3 bg-amber-500 hover:bg-amber-400 disabled:opacity-60 disabled:cursor-not-allowed text-slate-950 font-semibold rounded-lg transition-colors flex items-center justify-center gap-2"
            >
              {isLoading ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" />
                  Vérification...
                </>
              ) : (
                'Vérifier'
              )}
            </button>

            <button
              type="button"
              onClick={handleCancel2FA}
              className="w-full py-2 text-slate-400 hover:text-white transition-colors text-sm"
            >
              Retour à la connexion
            </button>
          </form>
        ) : (
          <div className="space-y-4">
            <form onSubmit={handleSubmit} className="bg-slate-800 rounded-xl p-6 space-y-4">
              {error && (
                <div className="flex items-center gap-2 bg-red-500/10 border border-red-500/20 rounded-lg p-3 text-red-400">
                  <AlertCircle className="w-5 h-5 flex-shrink-0" />
                  <span className="text-sm">{error}</span>
                </div>
              )}

              <div>
                <label htmlFor="email" className="block text-sm font-medium text-slate-300 mb-1">
                  Email
                </label>
                <input
                  type="email"
                  id="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-4 py-2 bg-slate-700 border border-slate-600 rounded-lg text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-amber-500 focus:border-transparent"
                  placeholder="votre@email.com"
                  required
                  autoComplete="email"
                />
              </div>

              <div>
                <label htmlFor="password" className="block text-sm font-medium text-slate-300 mb-1">
                  Mot de passe
                </label>
                <input
                  type="password"
                  id="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full px-4 py-2 bg-slate-700 border border-slate-600 rounded-lg text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-amber-500 focus:border-transparent"
                  placeholder="Entrez votre mot de passe"
                  required
                  autoComplete="current-password"
                />
                <Link to="/forgot-password" className="mt-2 inline-block text-sm text-amber-300 underline">Mot de passe oublié</Link>
              </div>

              <button
                type="submit"
                disabled={isLoading}
                className="w-full py-3 bg-amber-500 hover:bg-amber-400 disabled:opacity-60 disabled:cursor-not-allowed text-slate-950 font-semibold rounded-lg transition-colors flex items-center justify-center gap-2"
              >
                {isLoading ? (
                  <>
                    <Loader2 className="w-5 h-5 animate-spin" />
                    Connexion...
                  </>
                ) : (
                  'Se connecter'
                )}
              </button>
            </form>

            {/* Separator */}
            <div className="flex items-center gap-3">
              <div className="flex-1 h-px bg-slate-700" />
              <span className="text-slate-400 text-sm">ou</span>
              <div className="flex-1 h-px bg-slate-700" />
            </div>

            {/* SSO Buttons */}
            <div className="space-y-3">
              <button
                onClick={handleDiscogsLogin}
                className="w-full py-3 bg-gradient-to-r from-orange-600 to-red-600 hover:from-orange-700 hover:to-red-700 text-white font-medium rounded-xl transition-all flex items-center justify-center gap-2 shadow-lg"
              >
                <ExternalLink className="w-5 h-5" />
                Se connecter avec Discogs
              </button>
            </div>
          </div>
        )}

        <p className="text-center text-slate-400 text-sm mt-4">
          Accès sur invitation · <Link to="/" className="text-amber-300 underline">Retour à l’accueil</Link>
        </p>
      </div>
    </div>
  );
}

export default LoginForm;
