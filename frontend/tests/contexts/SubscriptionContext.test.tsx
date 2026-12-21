import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { useSubscription, SubscriptionProvider } from '@/shared/subscription/SubscriptionContext';
import { subscriptionApi } from '@/shared/subscription/subscriptionApi';
import React from 'react';

// Mock subscriptionApi
vi.mock('@/shared/subscription/subscriptionApi', () => ({
  subscriptionApi: {
    getInfo: vi.fn(),
  },
}));

// Controlled mock for useAuth
let mockUser: null | { subscriptionTier: string; isPremium: boolean } = null;
let mockIsLoading = false;

vi.mock('@/shared/auth/AuthContext', () => ({
  useAuth: () => ({
    user: mockUser,
    isLoading: mockIsLoading,
  }),
}));

function wrapper({ children }: { children: React.ReactNode }) {
  return React.createElement(SubscriptionProvider, null, children);
}

describe('SubscriptionContext', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockUser = null;
    mockIsLoading = false;
    vi.mocked(subscriptionApi.getInfo).mockRejectedValue(new Error('not called'));
  });

  it('provides free tier for unauthenticated users', () => {
    const { result } = renderHook(() => useSubscription(), { wrapper });

    expect(result.current.tier).toBe('free');
    expect(result.current.isPremium).toBe(false);
  });

  it('provides premium tier for premium users', () => {
    mockUser = { subscriptionTier: 'premium', isPremium: true };

    const { result } = renderHook(() => useSubscription(), { wrapper });

    expect(result.current.tier).toBe('premium');
    expect(result.current.isPremium).toBe(true);
  });

  it('canAccess returns true for features in free tier', () => {
    mockUser = { subscriptionTier: 'free', isPremium: false };
    vi.mocked(subscriptionApi.getInfo).mockRejectedValue(new Error('fallback'));

    const { result } = renderHook(() => useSubscription(), { wrapper });

    expect(result.current.canAccess('scan')).toBe(true);
    expect(result.current.canAccess('collection')).toBe(true);
    expect(result.current.canAccess('wishlist')).toBe(true);
  });

  it('canAccess returns false for premium features on free tier', () => {
    mockUser = { subscriptionTier: 'free', isPremium: false };
    vi.mocked(subscriptionApi.getInfo).mockRejectedValue(new Error('fallback'));

    const { result } = renderHook(() => useSubscription(), { wrapper });

    expect(result.current.canAccess('ai_chat')).toBe(false);
    expect(result.current.canAccess('blind_test')).toBe(false);
    expect(result.current.canAccess('share')).toBe(false);
  });

  it('canAccess returns true for premium features on premium tier', () => {
    mockUser = { subscriptionTier: 'premium', isPremium: true };
    vi.mocked(subscriptionApi.getInfo).mockRejectedValue(new Error('fallback'));

    const { result } = renderHook(() => useSubscription(), { wrapper });

    expect(result.current.canAccess('ai_chat')).toBe(true);
    expect(result.current.canAccess('blind_test')).toBe(true);
    expect(result.current.canAccess('recommendations')).toBe(true);
  });

  it('uses dynamic features from API when available', async () => {
    mockUser = { subscriptionTier: 'free', isPremium: false };
    vi.mocked(subscriptionApi.getInfo).mockResolvedValue({
      tier: 'free',
      features: ['scan', 'collection', 'ai_chat'], // ai_chat granted dynamically
      collection_limit: 10,
      wishlist_limit: 10,
      share_link_limit: 0,
      digger_notebook_limit: 0,
      blind_test_weekly_limit: 0,
      vote_poll_weekly_limit: 0,
      ai_monthly_budget_cents: 500,
      ai_credits_monthly: 10,
    });

    const { result } = renderHook(() => useSubscription(), { wrapper });

    await waitFor(() => {
      // After dynamic info loads, should reflect API-provided features
      expect(result.current.canAccess('ai_chat')).toBe(true);
    });
  });

  it('uses dynamic limits from API when available', async () => {
    mockUser = { subscriptionTier: 'free', isPremium: false };
    vi.mocked(subscriptionApi.getInfo).mockResolvedValue({
      tier: 'free',
      features: ['scan', 'collection'],
      collection_limit: 100,
      wishlist_limit: 50,
      share_link_limit: 5,
      digger_notebook_limit: 10,
      blind_test_weekly_limit: 2,
      vote_poll_weekly_limit: 3,
      ai_monthly_budget_cents: 0,
      ai_credits_monthly: 0,
    });

    const { result } = renderHook(() => useSubscription(), { wrapper });

    await waitFor(() => {
      expect(result.current.limits.collectionLimit).toBe(100);
      expect(result.current.limits.wishlistLimit).toBe(50);
      expect(result.current.limits.shareLinkLimit).toBe(5);
    });
  });

  it('falls back to hardcoded limits when API fails', async () => {
    mockUser = { subscriptionTier: 'free_plus', isPremium: false };
    vi.mocked(subscriptionApi.getInfo).mockRejectedValue(new Error('API down'));

    const { result } = renderHook(() => useSubscription(), { wrapper });

    await waitFor(() => {
      // free_plus hardcoded: collectionLimit = 25
      expect(result.current.limits.collectionLimit).toBe(25);
    });
  });

  it('getTierLabel returns correct labels', () => {
    const { result } = renderHook(() => useSubscription(), { wrapper });

    expect(result.current.getTierLabel('free')).toBe('Gratuit');
    expect(result.current.getTierLabel('free_plus')).toBe('Gratuit+');
    expect(result.current.getTierLabel('premium')).toBe('Pass Passionné');
  });

  it('getTierDescription returns correct descriptions', () => {
    const { result } = renderHook(() => useSubscription(), { wrapper });

    expect(result.current.getTierDescription('free')).toContain('50 vinyles');
    expect(result.current.getTierDescription('premium')).toContain('500 vinyles');
  });

  it('does not call subscriptionApi when user is null', () => {
    mockUser = null;

    renderHook(() => useSubscription(), { wrapper });

    expect(subscriptionApi.getInfo).not.toHaveBeenCalled();
  });
});
