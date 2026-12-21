import { useState, useEffect, useCallback } from 'react';
import { Cookie, X } from 'lucide-react';
import { Link, useNavigate } from 'react-router';
import { useAuth } from '@/shared/auth/AuthContext';
import { userApi } from '@/shared/api/userApi';

const COOKIE_CONSENT_KEY = 'vinylvault_cookie_consent';

export interface CookieConsent {
  analytics: boolean;
  marketing: boolean;
}

export function getCookieConsent(): CookieConsent | null {
  try {
    const raw = localStorage.getItem(COOKIE_CONSENT_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as CookieConsent;
  } catch {
    return null;
  }
}

export function CookieBanner() {
  const [visible, setVisible] = useState(false);
  const navigate = useNavigate();
  const { isAuthenticated } = useAuth();

  useEffect(() => {
    const consent = getCookieConsent();
    if (!consent) {
      setVisible(true);
    }
  }, []);

  const syncWithBackend = useCallback(async (consent: CookieConsent) => {
    if (!isAuthenticated) return;
    try {
      await userApi.updatePreferences({
        cookieAnalytics: consent.analytics,
        cookieMarketing: consent.marketing,
      });
    } catch {
      // Silently ignore - localStorage is the source of truth for cookie consent
    }
  }, [isAuthenticated]);

  const saveConsent = useCallback((consent: CookieConsent) => {
    localStorage.setItem(COOKIE_CONSENT_KEY, JSON.stringify(consent));
    setVisible(false);
    syncWithBackend(consent);
  }, [syncWithBackend]);

  const handleAcceptAll = () => saveConsent({ analytics: true, marketing: true });

  const handleRejectAll = () => saveConsent({ analytics: false, marketing: false });

  const handleCustomize = () => {
    saveConsent({ analytics: false, marketing: false });
    navigate('/settings');
  };

  if (!visible) return null;

  return (
    <div className="fixed bottom-20 left-4 right-4 z-50 max-w-lg mx-auto">
      <div className="bg-slate-800 border border-slate-700 rounded-xl p-4 shadow-2xl shadow-black/50">
        <div className="flex items-start gap-3">
          <Cookie className="w-5 h-5 text-amber-500 shrink-0 mt-0.5" />
          <div className="flex-1 min-w-0">
            <p className="text-sm text-slate-300 mb-1">
              Nous utilisons des cookies pour améliorer votre expérience.{' '}
              <Link to="/legal/privacy" className="text-amber-400 hover:text-amber-300 underline">
                En savoir plus
              </Link>
            </p>
            <p className="text-xs text-slate-500 mb-3">
              Les cookies essentiels (authentification) sont toujours actifs.
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                onClick={handleAcceptAll}
                className="px-4 py-2 bg-amber-600 hover:bg-amber-500 text-white text-sm rounded-lg font-medium transition-colors"
              >
                Accepter tout
              </button>
              <button
                onClick={handleRejectAll}
                className="px-4 py-2 bg-slate-700 hover:bg-slate-600 text-white text-sm rounded-lg font-medium transition-colors"
              >
                Refuser tout
              </button>
              <button
                onClick={handleCustomize}
                className="px-4 py-2 text-amber-400 hover:text-amber-300 text-sm font-medium transition-colors"
              >
                Personnaliser
              </button>
            </div>
          </div>
          <button onClick={handleRejectAll} className="p-1 hover:bg-slate-700 rounded-lg shrink-0" aria-label="Fermer la bannière de cookies">
            <X className="w-4 h-4 text-slate-400" />
          </button>
        </div>
      </div>
    </div>
  );
}

export default CookieBanner;
