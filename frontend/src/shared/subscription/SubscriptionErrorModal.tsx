import { useRef } from 'react';
import { Lock, X } from 'lucide-react';
import { useFocusTrap } from '@/shared/hooks/useFocusTrap';
import { isVinylQuotaCode } from '@/shared/subscription/vinylQuota';
import { discogsReleaseUrl } from '@/shared/utils/storeUrls';

interface SubscriptionErrorModalProps {
  isOpen: boolean;
  onClose: () => void;
  errorType: string;
  message: string;
  limit?: number;
  discogsId?: number;
}

export default function SubscriptionErrorModal({
  isOpen,
  onClose,
  errorType,
  message,
  limit,
  discogsId,
}: SubscriptionErrorModalProps) {
  const modalRef = useRef<HTMLDivElement>(null);
  useFocusTrap(modalRef, isOpen, { onEscape: onClose });

  if (!isOpen) return null;
  const isQuota = isVinylQuotaCode(errorType);
  const destination = errorType === 'wishlist_limit_reached' ? 'liste de souhaits' : 'collection';
  const discogsUrl = isQuota && discogsId ? discogsReleaseUrl(discogsId) : null;

  const getTitle = () => {
    switch (errorType) {
      case 'collection_limit_reached':
        return 'Limite de collection atteinte';
      case 'wishlist_limit_reached':
        return 'Limite de liste de souhaits atteinte';
      default:
        return 'Fonctionnalité restreinte';
    }
  };

  const getDescription = () => {
    if (isQuota) {
      const count = typeof limit === 'number' ? ` de ${limit} vinyle${limit === 1 ? '' : 's'}` : '';
      return `Tu as atteint la limite${count} dans ta ${destination}. Tu peux toujours rechercher des vinyles et consulter leurs fiches.`;
    }
    if (message) return message;
    return 'Cette action n’est pas disponible pour le moment.';
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/70 backdrop-blur-sm px-4">
      <div
        ref={modalRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="subscription-error-title"
        className="bg-slate-800 rounded-xl shadow-2xl max-w-md w-full mx-4 p-6"
      >
        <div className="flex justify-end mb-2">
          <button
            onClick={onClose}
            className="p-1 hover:bg-slate-700 rounded-lg transition-colors"
            aria-label="Fermer"
          >
            <X className="w-5 h-5 text-slate-400" />
          </button>
        </div>

        <div className="text-center space-y-4">
          <div className="w-16 h-16 bg-amber-600/20 rounded-full flex items-center justify-center mx-auto">
            <Lock className="w-8 h-8 text-amber-500" />
          </div>

          <h3 id="subscription-error-title" className="text-xl font-bold text-white">{getTitle()}</h3>

          <p className="text-slate-300 text-sm leading-relaxed">
            {getDescription()}
          </p>

          <div className="grid gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="py-2.5 bg-slate-700 hover:bg-slate-600 text-white rounded-lg transition-colors"
            >
              {discogsUrl ? 'Revenir à la fiche' : 'Fermer'}
            </button>
            {discogsUrl && (
              <a href={discogsUrl} target="_blank" rel="noopener noreferrer" className="py-2.5 text-amber-300 hover:text-amber-200 font-medium underline underline-offset-2">
                Voir cette édition sur Discogs
              </a>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
