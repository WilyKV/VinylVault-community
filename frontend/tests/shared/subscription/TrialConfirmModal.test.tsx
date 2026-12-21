import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import React from 'react';

// RED: TrialConfirmModal does not exist yet — this import will fail
import TrialConfirmModal from '@/shared/subscription/TrialConfirmModal';

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe('TrialConfirmModal', () => {
  const onConfirm = vi.fn();
  const onCancel = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('should render the feature human-readable label in the message body', () => {
    // Arrange — 'rpm_detection' maps to 'Détection automatique RPM' in FEATURE_LABELS
    // Act
    // RED: component does not exist
    render(
      <TrialConfirmModal
        feature="rpm_detection"
        onConfirm={onConfirm}
        onCancel={onCancel}
      />
    );

    // Assert — human label displayed, not the raw key
    expect(screen.getByText(/Détection automatique RPM/i)).toBeInTheDocument();
    expect(screen.queryByText('rpm_detection')).not.toBeInTheDocument();
  });

  it('should call onConfirm when the confirm button is clicked', async () => {
    // Arrange
    const user = userEvent.setup();
    render(
      <TrialConfirmModal
        feature="rpm_detection"
        onConfirm={onConfirm}
        onCancel={onCancel}
      />
    );

    // Act
    await user.click(screen.getByTestId('trial-confirm-btn'));

    // Assert
    // RED: component does not exist
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  it('should call onCancel when the cancel button is clicked', async () => {
    // Arrange
    const user = userEvent.setup();
    render(
      <TrialConfirmModal
        feature="rpm_detection"
        onConfirm={onConfirm}
        onCancel={onCancel}
      />
    );

    // Act
    await user.click(screen.getByTestId('trial-cancel-btn'));

    // Assert
    // RED: component does not exist
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it('should display the feature label sourced from FEATURE_LABELS (planUtils)', () => {
    // Arrange — test a different feature to confirm the label mapping is used broadly
    render(
      <TrialConfirmModal
        feature="blind_test"
        onConfirm={onConfirm}
        onCancel={onCancel}
      />
    );

    // Assert — 'blind_test' maps to 'Blind Test' in FEATURE_LABELS
    // RED: component does not exist, and FEATURE_LABELS is not consumed by it yet
    expect(screen.getByText(/Blind Test/i)).toBeInTheDocument();
  });

  it('should not call onConfirm when onCancel is clicked and vice-versa', async () => {
    // Arrange
    const user = userEvent.setup();
    render(
      <TrialConfirmModal
        feature="rpm_detection"
        onConfirm={onConfirm}
        onCancel={onCancel}
      />
    );

    // Act — only cancel
    await user.click(screen.getByTestId('trial-cancel-btn'));

    // Assert
    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(onConfirm).not.toHaveBeenCalled();
  });
});
