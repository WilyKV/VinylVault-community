import { Download, RefreshCw, X } from 'lucide-react';
import { usePWA } from '@/shared/hooks/usePWA';

export function PWAPrompt() {
  const { isInstallable, needRefresh, promptInstall, updateApp, dismissUpdate } = usePWA();

  // Show update notification
  if (needRefresh) {
    return (
      <div className="fixed bottom-4 left-4 right-4 md:left-auto md:right-4 md:max-w-md z-50 bg-gradient-to-r from-blue-600 to-blue-700 text-white rounded-lg shadow-2xl p-4 animate-slide-up">
        <div className="flex items-start gap-3">
          <div className="flex-shrink-0 w-10 h-10 bg-white/20 rounded-full flex items-center justify-center">
            <RefreshCw className="w-5 h-5" />
          </div>
          <div className="flex-1 min-w-0">
            <h3 className="font-semibold text-sm">Mise à jour disponible</h3>
            <p className="text-xs text-blue-100 mt-1">
              Une nouvelle version de VinylVault est prête. Rechargez pour profiter des dernières améliorations.
            </p>
            <div className="flex gap-2 mt-3">
              <button
                onClick={updateApp}
                className="flex-1 bg-white text-blue-600 px-4 py-2 rounded-lg text-sm font-medium hover:bg-blue-50 transition-colors"
              >
                Recharger maintenant
              </button>
              <button
                onClick={dismissUpdate}
                className="px-3 py-2 text-blue-100 hover:text-white transition-colors"
                aria-label="Fermer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Show install prompt
  if (isInstallable) {
    return (
      <div className="fixed bottom-4 left-4 right-4 md:left-auto md:right-4 md:max-w-md z-50 bg-gradient-to-r from-slate-800 to-slate-900 text-white rounded-lg shadow-2xl p-4 animate-slide-up">
        <div className="flex items-start gap-3">
          <div className="flex-shrink-0 w-10 h-10 bg-white/10 rounded-full flex items-center justify-center">
            <Download className="w-5 h-5" />
          </div>
          <div className="flex-1 min-w-0">
            <h3 className="font-semibold text-sm">Installer VinylVault</h3>
            <p className="text-xs text-slate-300 mt-1">
              Installez l'application sur votre appareil pour un accès rapide et une expérience optimale.
            </p>
            <div className="flex gap-2 mt-3">
              <button
                onClick={promptInstall}
                className="flex-1 bg-white text-slate-900 px-4 py-2 rounded-lg text-sm font-medium hover:bg-slate-100 transition-colors"
              >
                Installer
              </button>
              <button
                onClick={() => {}}
                className="px-3 py-2 text-slate-300 hover:text-white transition-colors text-sm"
              >
                Plus tard
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return null;
}
