import { describe, it, expect } from 'vitest';
import axios from 'axios';
import { getApiErrorMessage } from '@/shared/utils/getApiErrorMessage';

// ---------------------------------------------------------------------------
// Helpers — build minimal Axios-shaped error objects
// ---------------------------------------------------------------------------

function makeAxiosError(
  status: number,
  responseData: Record<string, unknown> = {}
): ReturnType<typeof axios.isAxiosError> extends boolean ? never : unknown {
  // axios.isAxiosError checks for the `isAxiosError` boolean flag
  const error = Object.assign(new Error('Request failed'), {
    isAxiosError: true as const,
    response: {
      status,
      data: responseData,
      headers: {},
      config: {},
      statusText: String(status),
    },
    config: {},
    code: undefined as string | undefined,
    request: {},
  });
  return error;
}

function makeNetworkError(): unknown {
  const error = Object.assign(new Error('Network Error'), {
    isAxiosError: true as const,
    response: undefined,
    config: {},
    code: 'ERR_NETWORK',
    request: {},
  });
  return error;
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe('getApiErrorMessage', () => {
  describe('Axios errors with HTTP status codes', () => {
    it('should return "Email ou mot de passe incorrect." when status is 401', () => {
      // Arrange
      const error = makeAxiosError(401);

      // Act
      const message = getApiErrorMessage(error);

      // Assert
      expect(message).toBe('Email ou mot de passe incorrect.');
    });

    it('should return account locked message when status is 423', () => {
      // Arrange
      const error = makeAxiosError(423);

      // Act
      const message = getApiErrorMessage(error);

      // Assert
      expect(message).toBe('Compte temporairement verrouillé. Réessayez plus tard.');
    });

    it('should return rate-limit message when status is 429', () => {
      // Arrange
      const error = makeAxiosError(429);

      // Act
      const message = getApiErrorMessage(error);

      // Assert
      expect(message).toBe('Trop de tentatives. Réessayez dans quelques minutes.');
    });

    it('should return server error message when status is 500', () => {
      // Arrange
      const error = makeAxiosError(500);

      // Act
      const message = getApiErrorMessage(error);

      // Assert
      expect(message).toBe('Erreur serveur. Réessayez dans un instant.');
    });
  });

  describe('Axios network error (no response)', () => {
    it('should return unreachable-server message when error code is ERR_NETWORK', () => {
      // Arrange
      const error = makeNetworkError();

      // Act
      const message = getApiErrorMessage(error);

      // Assert
      expect(message).toBe(
        'Serveur inaccessible. Vérifiez votre connexion ou que le backend est démarré.'
      );
    });
  });

  describe('Backend-provided message takes priority', () => {
    it('should return backend message when response.data.message is present alongside a known status', () => {
      // Arrange — status 401 but backend provides a custom message
      const error = makeAxiosError(401, {
        error: 'invalid_credentials',
        message: 'Ce compte a été désactivé par un administrateur.',
      });

      // Act
      const message = getApiErrorMessage(error);

      // Assert — backend message wins over the generic 401 fallback
      expect(message).toBe('Ce compte a été désactivé par un administrateur.');
    });

    it('should return backend message when response.data.message is present on a 429', () => {
      // Arrange
      const error = makeAxiosError(429, {
        error: 'rate_limit',
        message: 'Vous devez attendre 12 minutes avant de réessayer.',
      });

      // Act
      const message = getApiErrorMessage(error);

      // Assert
      expect(message).toBe('Vous devez attendre 12 minutes avant de réessayer.');
    });

    it('should fall back to status-based message when backend message is empty', () => {
      // Arrange
      const error = makeAxiosError(429, { error: 'rate_limit', message: '' });

      // Act
      const message = getApiErrorMessage(error);

      // Assert — empty string is falsy, so the status-based fallback must apply
      expect(message).toBe('Trop de tentatives. Réessayez dans quelques minutes.');
    });
  });

  describe('Native Error objects', () => {
    it('should return Error.message for a native Error instance', () => {
      // Arrange
      const error = new Error('La session a expiré.');

      // Act
      const message = getApiErrorMessage(error);

      // Assert
      expect(message).toBe('La session a expiré.');
    });
  });

  describe('Unknown / unexpected values', () => {
    it('should return generic message for null', () => {
      // Arrange & Act
      const message = getApiErrorMessage(null);

      // Assert
      expect(message).toBe('Une erreur inattendue est survenue.');
    });

    it('should return generic message for undefined', () => {
      // Arrange & Act
      const message = getApiErrorMessage(undefined);

      // Assert
      expect(message).toBe('Une erreur inattendue est survenue.');
    });

    it('should return generic message for a numeric value', () => {
      // Arrange & Act
      const message = getApiErrorMessage(42);

      // Assert
      expect(message).toBe('Une erreur inattendue est survenue.');
    });

    it('should return generic message for a plain object without axios shape', () => {
      // Arrange & Act
      const message = getApiErrorMessage({ code: 'UNKNOWN' });

      // Assert
      expect(message).toBe('Une erreur inattendue est survenue.');
    });
  });
});
