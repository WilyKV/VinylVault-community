import { describe, it, expect, vi, beforeEach } from 'vitest';

// ---------------------------------------------------------------------------
// Mocks
// ---------------------------------------------------------------------------

vi.mock('@/shared/api/client', () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
  },
}));

import apiClient from '@/shared/api/client';
import { subscriptionApi } from '@/shared/subscription/subscriptionApi';

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe('subscriptionApi', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  // -------------------------------------------------------------------------
  // getTrialStatus
  // -------------------------------------------------------------------------

  describe('getTrialStatus', () => {
    it('should call GET /api/subscription/trial/status', async () => {
      // Arrange
      const mockResponse = {
        data: {
          trials: [
            { feature: 'rpm_detection', consumed: false, consumed_at: null },
          ],
          remaining_count: 9,
        },
      };
      vi.mocked(apiClient.get).mockResolvedValue(mockResponse);

      // Act
      // RED: getTrialStatus does not exist on subscriptionApi yet
      const result = await subscriptionApi.getTrialStatus();

      // Assert
      expect(vi.mocked(apiClient.get)).toHaveBeenCalledWith('/api/subscription/trial/status');
      expect(result).toEqual(mockResponse.data);
    });

    it('should return the full trial status object with trials array and remaining_count', async () => {
      // Arrange
      const statusPayload = {
        trials: [
          { feature: 'rpm_detection', consumed: true, consumed_at: '2026-05-04T10:00:00Z' },
          { feature: 'blind_test', consumed: false, consumed_at: null },
        ],
        remaining_count: 8,
      };
      vi.mocked(apiClient.get).mockResolvedValue({ data: statusPayload });

      // Act
      const result = await subscriptionApi.getTrialStatus();

      // Assert
      expect(result.remaining_count).toBe(8);
      expect(result.trials).toHaveLength(2);
      expect(result.trials[0].feature).toBe('rpm_detection');
      expect(result.trials[0].consumed).toBe(true);
    });
  });

  // -------------------------------------------------------------------------
  // consumeTrial
  // -------------------------------------------------------------------------

  describe('consumeTrial', () => {
    it('should POST to /api/subscription/trial/consume with the correct payload', async () => {
      // Arrange
      const mockResponse = {
        data: {
          consumed: true,
          already_consumed: false,
          feature: 'rpm_detection',
          consumed_at: '2026-05-04T10:00:00Z',
        },
      };
      vi.mocked(apiClient.post).mockResolvedValue(mockResponse);

      // Act
      // RED: consumeTrial does not exist on subscriptionApi yet
      const result = await subscriptionApi.consumeTrial('rpm_detection');

      // Assert — endpoint and payload are correct
      expect(vi.mocked(apiClient.post)).toHaveBeenCalledWith(
        '/api/subscription/trial/consume',
        { feature: 'rpm_detection' }
      );
      expect(result.consumed).toBe(true);
      expect(result.feature).toBe('rpm_detection');
    });

    it('should return already_consumed true when feature was already consumed', async () => {
      // Arrange
      const mockResponse = {
        data: {
          consumed: false,
          already_consumed: true,
          feature: 'rpm_detection',
          consumed_at: '2026-05-03T09:00:00Z',
        },
      };
      vi.mocked(apiClient.post).mockResolvedValue(mockResponse);

      // Act
      const result = await subscriptionApi.consumeTrial('rpm_detection');

      // Assert
      expect(result.already_consumed).toBe(true);
      expect(result.consumed).toBe(false);
    });

    it('should propagate errors when the API call fails', async () => {
      // Arrange
      vi.mocked(apiClient.post).mockRejectedValue(new Error('Network error'));

      // Act + Assert
      await expect(subscriptionApi.consumeTrial('rpm_detection')).rejects.toThrow('Network error');
    });
  });
});
