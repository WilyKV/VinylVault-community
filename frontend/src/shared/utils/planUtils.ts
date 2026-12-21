import type { PublicPlan } from '@/shared/subscription/subscriptionApi';

export const FEATURE_LABELS: Record<string, string> = {
  scan: 'Scan de codes-barres',
  view_prices: 'Consultation des prix',
  rpm_detection: 'Détection automatique RPM',
  collection: 'Collection de vinyles',
  wishlist: 'Liste de souhaits',
  share_limited: 'Partage de collection (limité)',
  share: 'Partage de collection',
  maintenance_journal: "Journal d'entretien",
  personal_page: 'Page personnelle',
  digger_notebook: 'Carnet du Diggeur (carte)',
  financial_analysis_basic: 'Analyse financière (basique)',
  financial_analysis_advanced: 'Analyse financière (avancée)',
  recommendations: 'Recommandations personnalisées',
  blind_test: 'Blind Test',
  community_vote: 'Sondages Communautaires',
  ai_chat: 'Assistant IA',
};

export type LimitKey = keyof Pick<
  PublicPlan,
  | 'collectionLimit'
  | 'wishlistLimit'
  | 'shareLinkLimit'
  | 'diggerNotebookLimit'
  | 'blindTestWeeklyLimit'
  | 'votePollWeeklyLimit'
  | 'aiCreditsMonthly'
>;

export const FEATURE_LIMIT_MAP: Record<string, { field: LimitKey; suffix: string }> = {
  collection: { field: 'collectionLimit', suffix: ' vinyles max' },
  wishlist: { field: 'wishlistLimit', suffix: ' souhaits max' },
  share: { field: 'shareLinkLimit', suffix: ' lien(s)' },
  share_limited: { field: 'shareLinkLimit', suffix: ' lien(s)' },
  digger_notebook: { field: 'diggerNotebookLimit', suffix: ' boutiques max' },
  blind_test: { field: 'blindTestWeeklyLimit', suffix: '/semaine' },
  community_vote: { field: 'votePollWeeklyLimit', suffix: '/semaine' },
  ai_chat: { field: 'aiCreditsMonthly', suffix: ' messages/mois' },
};

export const ORDERED_FEATURE_KEYS: string[] = [
  'scan', 'view_prices', 'rpm_detection',
  'collection', 'wishlist', 'share_limited', 'share',
  'maintenance_journal', 'personal_page', 'digger_notebook',
  'financial_analysis_basic', 'financial_analysis_advanced',
  'recommendations', 'blind_test', 'community_vote', 'ai_chat',
];

export function getFeatureValue(plan: PublicPlan, featureKey: string): boolean | string {
  const hasFeature = plan.features.includes(featureKey);
  if (!hasFeature) return false;

  const limitInfo = FEATURE_LIMIT_MAP[featureKey];
  if (limitInfo) {
    const limit = plan[limitInfo.field];
    if (limit === null || limit === undefined) return true;
    if (limit === 0) return false;
    return `${limit}${limitInfo.suffix}`;
  }

  return true;
}

export function getPlanStyle(plan: PublicPlan): { className: string; style?: React.CSSProperties } {
  if (plan.slug === 'premium') {
    return { className: 'bg-gradient-to-r from-purple-600 to-pink-600' };
  }
  return {
    className: '',
    style: { backgroundColor: plan.color || '#64748b' },
  };
}
