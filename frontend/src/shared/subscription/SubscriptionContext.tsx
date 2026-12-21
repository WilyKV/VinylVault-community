import React, { createContext, useCallback, useContext, useMemo, useState, useEffect } from 'react';
import { useAuth } from '@/shared/auth/AuthContext';
import { subscriptionApi } from '@/shared/subscription/subscriptionApi';
import type { SubscriptionInfo, TrialStatus } from '@/shared/subscription/subscriptionApi';
import type { SubscriptionTier } from '@/shared/types/user';

interface SubscriptionLimits {
  collectionLimit: number | null;
  wishlistLimit: number | null;
  shareLinkLimit: number | null;
  diggerNotebookLimit: number | null;
  blindTestWeeklyLimit: number | null;
  votePollWeeklyLimit: number | null;
  aiMonthlyBudgetCents: number | null;
  aiCreditsMonthly: number | null;
}

interface SubscriptionContextValue {
  tier: SubscriptionTier;
  isPremium: boolean;
  isLoading: boolean;
  canAccess: (feature: string) => boolean;
  limits: SubscriptionLimits;
  getTierLabel: (tier: SubscriptionTier) => string;
  getTierDescription: (tier: SubscriptionTier) => string;
  trialStatus: TrialStatus | null;
  remainingTrialsCount: number;
  hasUsedTrial: (feature: string) => boolean;
  consumeTrial: (feature: string) => Promise<void>;
  grandfatheredUntil: Date | null;
}

const SubscriptionContext = createContext<SubscriptionContextValue | null>(null);

// Fallback hardcoded values used when API is unavailable
const FEATURES = {
  free: ['scan', 'view_prices', 'collection', 'wishlist'],
  standard: [
    'scan',
    'view_prices',
    'collection',
    'wishlist',
    'share_limited',
    'rpm_detection',
    'digger_notebook',
    'financial_analysis_basic',
  ],
  premium: [
    'scan',
    'view_prices',
    'collection',
    'wishlist',
    'share',
    'rpm_detection',
    'maintenance_journal',
    'personal_page',
    'digger_notebook',
    'financial_analysis_basic',
    'financial_analysis_advanced',
    'recommendations',
    'blind_test',
    'community_vote',
    'ai_chat',
  ],
};

const LIMITS: Record<string, SubscriptionLimits> = {
  free: {
    collectionLimit: 50,
    wishlistLimit: 5,
    shareLinkLimit: 0,
    diggerNotebookLimit: 0,
    blindTestWeeklyLimit: 0,
    votePollWeeklyLimit: 0,
    aiMonthlyBudgetCents: 0,
    aiCreditsMonthly: 0,
  },
  // Legacy tier kept for backward compatibility
  free_plus: {
    collectionLimit: 25,
    wishlistLimit: 25,
    shareLinkLimit: 1,
    diggerNotebookLimit: 5,
    blindTestWeeklyLimit: 0,
    votePollWeeklyLimit: 0,
    aiMonthlyBudgetCents: 0,
    aiCreditsMonthly: 0,
  },
  standard: {
    collectionLimit: 250,
    wishlistLimit: 25,
    shareLinkLimit: 1,
    diggerNotebookLimit: 5,
    blindTestWeeklyLimit: 0,
    votePollWeeklyLimit: 0,
    aiMonthlyBudgetCents: 0,
    aiCreditsMonthly: 0,
  },
  premium: {
    collectionLimit: 500,
    wishlistLimit: 500,
    shareLinkLimit: 20,
    diggerNotebookLimit: 50,
    blindTestWeeklyLimit: 10,
    votePollWeeklyLimit: 10,
    aiMonthlyBudgetCents: 100,
    aiCreditsMonthly: 5,
  },
};

const TIER_LABELS: Record<string, string> = {
  free: 'Gratuit',
  free_plus: 'Gratuit+',
  standard: 'Pass Mélomane',
  premium: 'Pass Passionné',
};

const TIER_DESCRIPTIONS: Record<string, string> = {
  free: '50 vinyles en collection et 5 souhaits',
  free_plus: '25 vinyles en collection et wishlist + 1 partage',
  standard: '250 vinyles en collection, 25 souhaits et 1 partage',
  premium: '500 vinyles en collection et wishlist + 20 partages',
};

export function SubscriptionProvider({ children }: { children: React.ReactNode }) {
  const { user, isLoading } = useAuth();
  const [dynamicInfo, setDynamicInfo] = useState<SubscriptionInfo | null>(null);
  const [trialStatus, setTrialStatus] = useState<TrialStatus | null>(null);

  const tier = user?.subscriptionTier || 'free';
  const isPremium = dynamicInfo ? dynamicInfo.tier === 'premium' : user?.isPremium || false;

  useEffect(() => {
    if (user) {
      subscriptionApi.getInfo().then(setDynamicInfo).catch(() => {
        // Silently fall back to hardcoded values
      });
      void (subscriptionApi.getTrialStatus as (() => Promise<TrialStatus>) | undefined)?.()
        ?.then(setTrialStatus)
        .catch(() => {
          // Silently fall back to empty trial state
        });
    } else {
      setDynamicInfo(null);
      setTrialStatus(null);
    }
  }, [user]);

  const grandfatheredUntil: Date | null = useMemo(() => {
    const raw = dynamicInfo?.grandfathered_until;
    return raw ? new Date(raw) : null;
  }, [dynamicInfo]);

  const limits: SubscriptionLimits = useMemo(() => {
    if (dynamicInfo) {
      return {
        collectionLimit: dynamicInfo.collection_limit,
        wishlistLimit: dynamicInfo.wishlist_limit,
        shareLinkLimit: dynamicInfo.share_link_limit,
        diggerNotebookLimit: dynamicInfo.digger_notebook_limit,
        blindTestWeeklyLimit: dynamicInfo.blind_test_weekly_limit,
        votePollWeeklyLimit: dynamicInfo.vote_poll_weekly_limit,
        aiMonthlyBudgetCents: dynamicInfo.ai_monthly_budget_cents,
        aiCreditsMonthly: dynamicInfo.ai_credits_monthly,
      };
    }
    return LIMITS[tier] ?? LIMITS.free;
  }, [dynamicInfo, tier]);

  const canAccess = useMemo(() => {
    return (feature: string): boolean => {
      if (dynamicInfo) {
        return dynamicInfo.features.includes(feature);
      }
      const tierFeatures = FEATURES[tier as keyof typeof FEATURES] || FEATURES.free;
      return tierFeatures.includes(feature);
    };
  }, [tier, dynamicInfo]);

  const remainingTrialsCount = trialStatus?.remaining_count ?? 0;

  const hasUsedTrial = useCallback((feature: string): boolean => {
    if (!trialStatus) return false;
    const entry = trialStatus.trials.find((t) => t.feature === feature);
    return entry?.consumed === true;
  }, [trialStatus]);

  const consumeTrial = useCallback(async (feature: string): Promise<void> => {
    const result = await subscriptionApi.consumeTrial(feature);
    setTrialStatus((prev) => {
      if (!prev) return prev;
      const exists = prev.trials.some((t) => t.feature === feature);
      const updatedTrials = exists
        ? prev.trials.map((t) => t.feature === feature ? { ...t, consumed: true } : t)
        : [...prev.trials, { feature, consumed: true, consumed_at: result.consumed_at }];
      // Only decrement remaining count if the trial was newly consumed (not already_consumed)
      const newCount = result.already_consumed
        ? prev.remaining_count
        : Math.max(0, prev.remaining_count - 1);
      return { trials: updatedTrials, remaining_count: newCount };
    });
  }, []);

  const value: SubscriptionContextValue = {
    tier,
    isPremium,
    isLoading,
    canAccess,
    limits,
    getTierLabel: (t: SubscriptionTier) => TIER_LABELS[t] ?? t,
    getTierDescription: (t: SubscriptionTier) => TIER_DESCRIPTIONS[t] ?? '',
    trialStatus,
    remainingTrialsCount,
    hasUsedTrial,
    consumeTrial,
    grandfatheredUntil,
  };

  return (
    <SubscriptionContext.Provider value={value}>
      {children}
    </SubscriptionContext.Provider>
  );
}

export function useSubscription(): SubscriptionContextValue {
  const context = useContext(SubscriptionContext);
  if (!context) {
    throw new Error('useSubscription must be used within a SubscriptionProvider');
  }
  return context;
}
