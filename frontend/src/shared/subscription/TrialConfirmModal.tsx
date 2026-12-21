import { FEATURE_LABELS } from '@/shared/utils/planUtils';

interface TrialConfirmModalProps {
  feature: string;
  onConfirm: () => void;
  onCancel: () => void;
}

export default function TrialConfirmModal({ feature, onConfirm, onCancel }: TrialConfirmModalProps) {
  const label = FEATURE_LABELS[feature] ?? feature;

  return (
    <div
      role="dialog"
      data-testid="trial-confirm-modal"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
    >
      <div className="bg-slate-800 border border-slate-700 rounded-xl p-6 max-w-sm w-full text-center">
        <h2 className="text-lg font-semibold text-white mb-3">
          Essai unique : {label}
        </h2>
        <p className="text-gray-300 text-sm mb-5">
          Vous allez utiliser votre essai unique de cette fonctionnalité. Après, un abonnement Pass Mélomane ou Pass Passionné sera nécessaire.
        </p>
        <div className="flex gap-3 justify-center">
          <button
            onClick={onConfirm}
            data-testid="trial-confirm-btn"
            className="bg-gradient-to-r from-purple-600 to-pink-600 text-white px-4 py-2 rounded-lg font-medium text-sm hover:from-purple-700 hover:to-pink-700 transition-all"
          >
            Essayer
          </button>
          <button
            onClick={onCancel}
            data-testid="trial-cancel-btn"
            className="bg-slate-700 text-gray-300 px-4 py-2 rounded-lg font-medium text-sm hover:bg-slate-600 transition-all"
          >
            Annuler
          </button>
        </div>
      </div>
    </div>
  );
}
