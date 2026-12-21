import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import React from 'react';

// RED: TrialEndedModal does not exist yet — this import will fail
import TrialEndedModal from '@/shared/subscription/TrialEndedModal';

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe('TrialEndedModal', () => {
  const onDismiss = vi.fn();
  const onUpgrade = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('should render the feature name in the message body', () => {
    // Arrange — 'rpm_detection' → 'Détection automatique RPM' via FEATURE_LABELS
    // Act
    // RED: component does not exist
    render(
      <TrialEndedModal
        feature="rpm_detection"
        onDismiss={onDismiss}
        onUpgrade={onUpgrade}
      />
    );

    // Assert — feature label present, raw key not exposed
    expect(screen.getByText(/Détection automatique RPM/i)).toBeInTheDocument();
    expect(screen.queryByText('rpm_detection')).not.toBeInTheDocument();
  });

  it('should display an upgrade CTA targeted at the Standard plan', () => {
    // Arrange
    render(
      <TrialEndedModal
        feature="rpm_detection"
        onDismiss={onDismiss}
        onUpgrade={onUpgrade}
      />
    );

    // Assert — there must be a button/link referencing Standard (Pass Mélomane)
    // RED: component does not exist
    expect(
      screen.getByRole('button', { name: /pass mélomane|standard|passer/i })
    ).toBeInTheDocument();
  });

  it('should call onDismiss when the "later" button is clicked', async () => {
    // Arrange
    const user = userEvent.setup();
    render(
      <TrialEndedModal
        feature="rpm_detection"
        onDismiss={onDismiss}
        onUpgrade={onUpgrade}
      />
    );

    // Act
    await user.click(screen.getByTestId('trial-ended-dismiss-btn'));

    // Assert
    // RED: component does not exist
    expect(onDismiss).toHaveBeenCalledTimes(1);
    expect(onUpgrade).not.toHaveBeenCalled();
  });

  it('should call onUpgrade when the upgrade CTA is clicked', async () => {
    // Arrange
    const user = userEvent.setup();
    render(
      <TrialEndedModal
        feature="rpm_detection"
        onDismiss={onDismiss}
        onUpgrade={onUpgrade}
      />
    );

    // Act
    await user.click(screen.getByTestId('trial-ended-upgrade-btn'));

    // Assert
    // RED: component does not exist
    expect(onUpgrade).toHaveBeenCalledTimes(1);
    expect(onDismiss).not.toHaveBeenCalled();
  });

  it('should carry the data-testid trial-ended-modal on the root element', () => {
    // This is required by FeatureTrialGate tests that query the modal by testid
    render(
      <TrialEndedModal
        feature="rpm_detection"
        onDismiss={onDismiss}
        onUpgrade={onUpgrade}
      />
    );

    expect(screen.getByTestId('trial-ended-modal')).toBeInTheDocument();
  });
});
