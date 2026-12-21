import apiClient from '@/shared/api/client';
import type { SubscriptionTier } from '@/shared/types/user';

export interface PublicPlan {
  slug: string;
  name: string;
  description: string | null;
  price: number | null;
  color: string | null;
  sortOrder: number;
  collectionLimit: number;
  wishlistLimit: number;
  shareLinkLimit: number;
  diggerNotebookLimit: number | null;
  blindTestWeeklyLimit: number | null;
  votePollWeeklyLimit: number | null;
  aiMonthlyBudgetCents: number | null;
  aiCreditsMonthly: number | null;
  features: string[];
}

export interface SubscriptionInfo {
  tier: string;
  label: string;
  description: string;
  collection_limit: number | null;
  wishlist_limit: number | null;
  share_link_limit: number | null;
  digger_notebook_limit: number | null;
  blind_test_weekly_limit: number | null;
  vote_poll_weekly_limit: number | null;
  ai_monthly_budget_cents: number | null;
  ai_credits_monthly: number | null;
  current_collection_count: number;
  current_wishlist_count: number;
  current_share_link_count: number;
  current_record_shop_count: number;
  current_blind_test_week_count: number;
  current_vote_poll_week_count: number;
  current_ai_usage_cents: number;
  current_ai_credits_used: number;
  features: string[];
  expires_at: string | null;
  grandfathered_until: string | null;
}

export interface StripeInvoice {
  id: string;
  number: string | null;
  amount: number;
  currency: string;
  status: string | null;
  created: number;
  hosted_invoice_url: string | null;
  invoice_pdf: string | null;
}

interface ChangeSubscriptionResponse {
  success: boolean;
  tier: SubscriptionInfo;
  message?: string;
}

export interface TrialEntry {
  feature: string;
  consumed: boolean;
  consumed_at: string | null;
}

export interface TrialStatus {
  trials: TrialEntry[];
  remaining_count: number;
}

export interface ConsumeTrialResponse {
  consumed: boolean;
  already_consumed: boolean;
  feature: string;
  consumed_at: string;
}

export const subscriptionApi = {
  getInfo: async (): Promise<SubscriptionInfo> => {
    const response = await apiClient.get('/api/subscription/info');
    return response.data;
  },

  getTrialStatus: async (): Promise<TrialStatus> => {
    const response = await apiClient.get('/api/subscription/trial/status');
    return response.data;
  },

  consumeTrial: async (feature: string): Promise<ConsumeTrialResponse> => {
    const response = await apiClient.post('/api/subscription/trial/consume', { feature });
    return response.data;
  },

  changeTier: async (tier: SubscriptionTier): Promise<ChangeSubscriptionResponse> => {
    const response = await apiClient.post('/api/subscription/change', { tier });
    return response.data;
  },

  cancelSubscription: async (): Promise<{ success: boolean; message: string }> => {
    const response = await apiClient.post('/api/subscription/cancel');
    return response.data;
  },

  getBillingPortalUrl: async (): Promise<{ url: string }> => {
    const response = await apiClient.get('/api/subscription/billing-portal');
    return response.data;
  },

  getInvoices: async (): Promise<StripeInvoice[]> => {
    const response = await apiClient.get('/api/subscription/invoices');
    return response.data;
  },

  getPublicPlans: async (): Promise<PublicPlan[]> => {
    const response = await apiClient.get('/api/plans/public');
    return response.data.plans;
  },
};
