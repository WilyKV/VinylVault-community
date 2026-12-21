import { FEATURE_LABELS } from '@/shared/utils/planUtils';

interface TrialEndedModalProps {
  feature: string;
  onDismiss: () => void;
  onUpgrade: () => void;
}

export default function TrialEndedModal({ feature, onDismiss, onUpgrade }: TrialEndedModalProps) {
  const label = FEATURE_LABELS[feature] ?? feature;

  return (
    <div
      role="dialog"
      data-testid="trial-ended-modal"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
    >
      <div className="bg-slate-800 border border-slate-700 rounded-xl p-6 max-w-sm w-full text-center">
        <h2 className="text-lg font-semibold text-white mb-3">
          Vous avez aimé {label} ?
        </h2>
        <p className="text-gray-300 text-sm mb-5">
          Gardez cette fonctionnalité avec un abonnement Pass Mélomane (1,99 €/mois) ou Pass Passionné (3,99 €/mois).
        </p>
        <div className="flex gap-3 justify-center">
          <button
            onClick={onUpgrade}
            data-testid="trial-ended-upgrade-btn"
            className="bg-gradient-to-r from-purple-600 to-pink-600 text-white px-4 py-2 rounded-lg font-medium text-sm hover:from-purple-700 hover:to-pink-700 transition-all"
          >
            Voir les abonnements Pass Mélomane
          </button>
          <button
            onClick={onDismiss}
            data-testid="trial-ended-dismiss-btn"
            className="bg-slate-700 text-gray-300 px-4 py-2 rounded-lg font-medium text-sm hover:bg-slate-600 transition-all"
          >
            Plus tard
          </button>
        </div>
      </div>
    </div>
  );
}
