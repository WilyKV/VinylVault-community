import { useState, useEffect } from 'react';
import { Download, X } from 'lucide-react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

declare global {
  interface Window {
    deferredPWAPrompt: BeforeInstallPromptEvent | null;
  }
}

export function InstallPWA() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [showBanner, setShowBanner] = useState(false);

  useEffect(() => {
    // Check if prompt was already captured before React mounted
    if (window.deferredPWAPrompt) {
      setDeferredPrompt(window.deferredPWAPrompt);
      setShowBanner(true);
    }

    // Listen for prompt captured event (if it fires after mount)
    const handlePromptCaptured = () => {
      if (window.deferredPWAPrompt) {
        setDeferredPrompt(window.deferredPWAPrompt);
        setShowBanner(true);
      }
    };

    window.addEventListener('pwaPromptCaptured', handlePromptCaptured);
    return () => window.removeEventListener('pwaPromptCaptured', handlePromptCaptured);
  }, []);

  const handleInstall = async () => {
    if (!deferredPrompt) return;

    await deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;

    if (outcome === 'accepted') {
      window.deferredPWAPrompt = null;
      setDeferredPrompt(null);
      setShowBanner(false);
    }
  };

  const handleDismiss = () => {
    setShowBanner(false);
  };

  if (!showBanner || !deferredPrompt) return null;

  return (
    <div className="fixed bottom-20 left-4 right-4 bg-slate-800 border border-amber-500/50 rounded-xl p-4 shadow-2xl z-50 flex items-center gap-3 animate-pulse">
      <Download className="w-10 h-10 text-amber-500 flex-shrink-0" />
      <div className="flex-1 min-w-0">
        <p className="text-white font-bold text-base">Installer VinylVault</p>
        <p className="text-slate-300 text-sm">Accès rapide depuis l'écran d'accueil</p>
      </div>
      <button
        onClick={handleInstall}
        className="px-4 py-2 bg-amber-500 hover:bg-amber-600 text-black text-sm font-bold rounded-lg transition-colors flex-shrink-0"
      >
        Installer
      </button>
      <button
        onClick={handleDismiss}
        className="p-1 text-slate-400 hover:text-white transition-colors flex-shrink-0"
        aria-label="Fermer"
      >
        <X className="w-5 h-5" />
      </button>
    </div>
  );
}
