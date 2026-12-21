import { describe, it, expect } from 'vitest';
import {
  getPlanStyle,
  FEATURE_LIMIT_MAP,
} from '@/shared/utils/planUtils';
import type { PublicPlan } from '@/shared/subscription/subscriptionApi';

// ---------------------------------------------------------------------------
// Fixtures
// ---------------------------------------------------------------------------

const makeplan = (overrides: Partial<PublicPlan>): PublicPlan => ({
  slug: 'free',
  name: 'Gratuit',
  description: null,
  price: 0,
  color: '#64748b',
  sortOrder: 0,
  collectionLimit: 5,
  wishlistLimit: 5,
  shareLinkLimit: 0,
  diggerNotebookLimit: null,
  blindTestWeeklyLimit: null,
  votePollWeeklyLimit: null,
  aiMonthlyBudgetCents: null,
  aiCreditsMonthly: null,
  features: [],
  ...overrides,
});

const FREE_PLAN = makeplan({ slug: 'free', color: '#64748b' });

const STANDARD_PLAN = makeplan({
  slug: 'standard',
  name: 'Pass Mélomane',
  price: 1.99,
  color: '#3b82f6',
});

const PREMIUM_PLAN = makeplan({
  slug: 'premium',
  name: 'Pass Passionné',
  price: 9.99,
  color: null,
});

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe('planUtils', () => {
  // -------------------------------------------------------------------------
  // A. getPlanStyle — standard tier
  // -------------------------------------------------------------------------

  describe('getPlanStyle', () => {
    it('should return a non-gradient style for the standard plan that differs from free', () => {
      // Arrange + Act
      const standardStyle = getPlanStyle(STANDARD_PLAN);
      const freeStyle = getPlanStyle(FREE_PLAN);

      // Assert — standard must produce a style object (backgroundColor from plan.color)
      // and it must differ from the free plan style (different color).
      // RED: getPlanStyle currently only branches on "premium"; standard falls into the
      // generic colour path — but its color '#3b82f6' is different from free '#64748b'.
      // This test will be GREEN as soon as standard gets its own color in the data and
      // getPlanStyle does not inadvertently override it.
      expect(standardStyle).toBeDefined();
      expect(standardStyle.style?.backgroundColor).toBe('#3b82f6');
      expect(freeStyle.style?.backgroundColor).toBe('#64748b');
      expect(standardStyle.style?.backgroundColor).not.toBe(freeStyle.style?.backgroundColor);
    });

    it('should return a gradient className for the premium plan', () => {
      // Arrange + Act
      const premiumStyle = getPlanStyle(PREMIUM_PLAN);

      // Assert — premium must use the gradient class, not a plain backgroundColor
      expect(premiumStyle.className).toContain('gradient');
      expect(premiumStyle.style).toBeUndefined();
    });

    it('should return a non-gradient style for the standard plan (not gradient like premium)', () => {
      // Arrange + Act
      const standardStyle = getPlanStyle(STANDARD_PLAN);

      // Assert — standard is a paid tier but should NOT share the premium gradient
      // (it should be visually distinct from premium).
      // This test pins the expectation that standard uses backgroundColor, not a gradient.
      // RED: no specific "standard" branch exists yet in getPlanStyle.
      // The test is GREEN with the current fallback IF the color is supplied.
      // It becomes RED if a future change accidentally maps standard → gradient.
      expect(standardStyle.className).not.toContain('from-purple-600');
    });
  });

  // -------------------------------------------------------------------------
  // B. FEATURE_LIMIT_MAP — no free_plus key
  // -------------------------------------------------------------------------

  describe('FEATURE_LIMIT_MAP', () => {
    it('should not contain a key named "free_plus"', () => {
      // FEATURE_LIMIT_MAP keys are feature names (e.g. "collection", "blind_test"),
      // not tier names. This test guards against accidentally adding a "free_plus"
      // feature key.
      // RED: currently there is no "free_plus" key in FEATURE_LIMIT_MAP,
      // so this test is already GREEN — it is retained as a non-regression sentinel.
      expect(Object.keys(FEATURE_LIMIT_MAP)).not.toContain('free_plus');
    });
  });
});
