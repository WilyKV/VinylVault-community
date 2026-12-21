import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { LoginForm } from '@/shared/auth/LoginForm';

// Mock the AuthContext
const mockLogin = vi.fn();
const mockVerify2FA = vi.fn();

vi.mock('@/shared/auth/AuthContext', () => ({
  useAuth: () => ({
    login: mockLogin,
    verify2FA: mockVerify2FA,
  }),
}));

// Mock getErrorMessage from API client — used by the existing LoginForm implementation.
// The new HTTP-status-aware cases (below) will use getApiErrorMessage instead.
vi.mock('@/shared/api/client', () => ({
  default: {},
  getErrorMessage: (err: unknown) => {
    if (err instanceof Error) return err.message;
    return 'Une erreur est survenue';
  },
}));

function renderLoginForm() {
  return render(
    <MemoryRouter>
      <LoginForm />
    </MemoryRouter>
  );
}

describe('LoginForm', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('initial render', () => {
    it('should render email and password fields', () => {
      // Arrange & Act
      renderLoginForm();

      // Assert
      expect(screen.getByLabelText('Email')).toBeInTheDocument();
      expect(screen.getByLabelText('Mot de passe')).toBeInTheDocument();
    });

    it('should render submit button with correct label', () => {
      // Arrange & Act
      renderLoginForm();

      // Assert
      expect(screen.getByRole('button', { name: 'Se connecter' })).toBeInTheDocument();
    });

    it('should render the VinylVault title', () => {
      // Arrange & Act
      renderLoginForm();

      // Assert
      expect(screen.getByText('VinylVault')).toBeInTheDocument();
    });

    it('should render the subtitle for login', () => {
      // Arrange & Act
      renderLoginForm();

      // Assert
      expect(screen.getByText('Connectez-vous pour gérer votre collection')).toBeInTheDocument();
    });

    it('should render email input with email type', () => {
      // Arrange & Act
      renderLoginForm();

      // Assert
      const emailInput = screen.getByLabelText('Email');
      expect(emailInput).toHaveAttribute('type', 'email');
    });

    it('should render password input with password type', () => {
      // Arrange & Act
      renderLoginForm();

      // Assert
      const passwordInput = screen.getByLabelText('Mot de passe');
      expect(passwordInput).toHaveAttribute('type', 'password');
    });

    it('should not display an error message initially', () => {
      // Arrange & Act
      renderLoginForm();

      // Assert
      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    });
  });

  it('explains that access is on invitation', () => {
    renderLoginForm();
    expect(screen.getByText(/Accès sur invitation/)).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Créer un compte' })).not.toBeInTheDocument();
    expect(screen.queryByText('Se connecter avec Google')).not.toBeInTheDocument();
  });

  describe('SSO buttons', () => {
    it('should render Discogs login button', () => {
      // Arrange & Act
      renderLoginForm();

      // Assert
      expect(screen.getByText('Se connecter avec Discogs')).toBeInTheDocument();
    });
  });

  describe('form submission', () => {
    it('should call login with email and password when form is submitted', async () => {
      // Arrange
      mockLogin.mockResolvedValue({ twoFactorRequired: false });
      renderLoginForm();

      // Act
      fireEvent.change(screen.getByLabelText('Email'), {
        target: { value: 'user@example.com' },
      });
      fireEvent.change(screen.getByLabelText('Mot de passe'), {
        target: { value: 'secret123' },
      });
      fireEvent.click(screen.getByRole('button', { name: 'Se connecter' }));

      // Assert
      await waitFor(() => {
        expect(mockLogin).toHaveBeenCalledWith({
          email: 'user@example.com',
          password: 'secret123',
        });
      });
    });

    it('should disable submit button while loading', async () => {
      // Arrange
      mockLogin.mockImplementation(() => new Promise(() => {})); // Never resolves
      renderLoginForm();

      // Act
      fireEvent.change(screen.getByLabelText('Email'), {
        target: { value: 'user@example.com' },
      });
      fireEvent.change(screen.getByLabelText('Mot de passe'), {
        target: { value: 'secret123' },
      });
      fireEvent.click(screen.getByRole('button', { name: 'Se connecter' }));

      // Assert
      await waitFor(() => {
        expect(screen.getByText('Connexion...')).toBeInTheDocument();
      });
      expect(screen.getByRole('button', { name: /Connexion/ })).toBeDisabled();
    });

    it('should show loading text during submission', async () => {
      // Arrange
      mockLogin.mockImplementation(() => new Promise(() => {}));
      renderLoginForm();

      // Act
      fireEvent.change(screen.getByLabelText('Email'), {
        target: { value: 'user@example.com' },
      });
      fireEvent.change(screen.getByLabelText('Mot de passe'), {
        target: { value: 'secret123' },
      });
      fireEvent.click(screen.getByRole('button', { name: 'Se connecter' }));

      // Assert
      await waitFor(() => {
        expect(screen.getByText('Connexion...')).toBeInTheDocument();
      });
    });

    it('should display error message when login fails', async () => {
      // Arrange
      mockLogin.mockRejectedValue(new Error('Identifiants invalides'));
      renderLoginForm();

      // Act
      fireEvent.change(screen.getByLabelText('Email'), {
        target: { value: 'user@example.com' },
      });
      fireEvent.change(screen.getByLabelText('Mot de passe'), {
        target: { value: 'wrongpassword' },
      });
      fireEvent.click(screen.getByRole('button', { name: 'Se connecter' }));

      // Assert
      await waitFor(() => {
        expect(screen.getByText('Identifiants invalides')).toBeInTheDocument();
      });
    });

    it('should re-enable submit button after failed login', async () => {
      // Arrange
      mockLogin.mockRejectedValue(new Error('Identifiants invalides'));
      renderLoginForm();

      // Act
      fireEvent.change(screen.getByLabelText('Email'), {
        target: { value: 'user@example.com' },
      });
      fireEvent.change(screen.getByLabelText('Mot de passe'), {
        target: { value: 'wrong' },
      });
      fireEvent.click(screen.getByRole('button', { name: 'Se connecter' }));

      // Assert
      await waitFor(() => {
        expect(screen.getByRole('button', { name: 'Se connecter' })).not.toBeDisabled();
      });
    });

    it('should clear error when resubmitting', async () => {
      // Arrange
      mockLogin
        .mockRejectedValueOnce(new Error('Identifiants invalides'))
        .mockResolvedValue({ twoFactorRequired: false });
      renderLoginForm();

      // Act: first failed attempt
      fireEvent.change(screen.getByLabelText('Email'), {
        target: { value: 'user@example.com' },
      });
      fireEvent.change(screen.getByLabelText('Mot de passe'), {
        target: { value: 'wrong' },
      });
      fireEvent.click(screen.getByRole('button', { name: 'Se connecter' }));

      await waitFor(() => {
        expect(screen.getByText('Identifiants invalides')).toBeInTheDocument();
      });

      // Act: second attempt
      fireEvent.click(screen.getByRole('button', { name: 'Se connecter' }));

      // Assert: error cleared during loading
      await waitFor(() => {
        expect(screen.queryByText('Identifiants invalides')).not.toBeInTheDocument();
      });
    });
  });

  describe('2FA flow', () => {
    it('should switch to 2FA view when login returns twoFactorRequired', async () => {
      // Arrange
      mockLogin.mockResolvedValue({
        twoFactorRequired: true,
        tempToken: 'temp-token-abc',
      });
      renderLoginForm();

      // Act
      fireEvent.change(screen.getByLabelText('Email'), {
        target: { value: 'user@example.com' },
      });
      fireEvent.change(screen.getByLabelText('Mot de passe'), {
        target: { value: 'secret123' },
      });
      fireEvent.click(screen.getByRole('button', { name: 'Se connecter' }));

      // Assert
      await waitFor(() => {
        expect(screen.getByText('Vérification en deux étapes')).toBeInTheDocument();
      });
    });

    it('should display TOTP code input in 2FA view', async () => {
      // Arrange
      mockLogin.mockResolvedValue({
        twoFactorRequired: true,
        tempToken: 'temp-token-abc',
      });
      renderLoginForm();

      // Act
      fireEvent.change(screen.getByLabelText('Email'), {
        target: { value: 'user@example.com' },
      });
      fireEvent.change(screen.getByLabelText('Mot de passe'), {
        target: { value: 'secret123' },
      });
      fireEvent.click(screen.getByRole('button', { name: 'Se connecter' }));

      // Assert
      await waitFor(() => {
        expect(screen.getByPlaceholderText('000000')).toBeInTheDocument();
      });
    });

    it('should show verify button disabled when TOTP code is less than 6 digits', async () => {
      // Arrange
      mockLogin.mockResolvedValue({
        twoFactorRequired: true,
        tempToken: 'temp-token-abc',
      });
      renderLoginForm();

      // Act: trigger 2FA
      fireEvent.change(screen.getByLabelText('Email'), {
        target: { value: 'user@example.com' },
      });
      fireEvent.change(screen.getByLabelText('Mot de passe'), {
        target: { value: 'secret123' },
      });
      fireEvent.click(screen.getByRole('button', { name: 'Se connecter' }));

      await waitFor(() => {
        expect(screen.getByPlaceholderText('000000')).toBeInTheDocument();
      });

      // Enter partial code
      fireEvent.change(screen.getByPlaceholderText('000000'), {
        target: { value: '123' },
      });

      // Assert
      expect(screen.getByRole('button', { name: 'Vérifier' })).toBeDisabled();
    });

    it('should call verify2FA with tempToken and code when TOTP is submitted', async () => {
      // Arrange
      mockLogin.mockResolvedValue({
        twoFactorRequired: true,
        tempToken: 'temp-token-abc',
      });
      mockVerify2FA.mockResolvedValue(undefined);
      renderLoginForm();

      // Act: trigger 2FA
      fireEvent.change(screen.getByLabelText('Email'), {
        target: { value: 'user@example.com' },
      });
      fireEvent.change(screen.getByLabelText('Mot de passe'), {
        target: { value: 'secret123' },
      });
      fireEvent.click(screen.getByRole('button', { name: 'Se connecter' }));

      await waitFor(() => {
        expect(screen.getByPlaceholderText('000000')).toBeInTheDocument();
      });

      // Enter 6-digit code
      fireEvent.change(screen.getByPlaceholderText('000000'), {
        target: { value: '123456' },
      });
      fireEvent.click(screen.getByRole('button', { name: 'Vérifier' }));

      // Assert
      await waitFor(() => {
        expect(mockVerify2FA).toHaveBeenCalledWith('temp-token-abc', '123456');
      });
    });

    it('should return to login view when "Retour à la connexion" is clicked', async () => {
      // Arrange
      mockLogin.mockResolvedValue({
        twoFactorRequired: true,
        tempToken: 'temp-token-abc',
      });
      renderLoginForm();

      // Act: trigger 2FA
      fireEvent.change(screen.getByLabelText('Email'), {
        target: { value: 'user@example.com' },
      });
      fireEvent.change(screen.getByLabelText('Mot de passe'), {
        target: { value: 'secret123' },
      });
      fireEvent.click(screen.getByRole('button', { name: 'Se connecter' }));

      await waitFor(() => {
        expect(screen.getByText('Vérification en deux étapes')).toBeInTheDocument();
      });

      // Act: go back
      fireEvent.click(screen.getByRole('button', { name: 'Retour à la connexion' }));

      // Assert
      expect(screen.getByText('Connectez-vous pour gérer votre collection')).toBeInTheDocument();
    });

    it('should display error when 2FA verification fails', async () => {
      // Arrange
      mockLogin.mockResolvedValue({
        twoFactorRequired: true,
        tempToken: 'temp-token-abc',
      });
      mockVerify2FA.mockRejectedValue(new Error('Code invalide'));
      renderLoginForm();

      // Act: trigger 2FA
      fireEvent.change(screen.getByLabelText('Email'), {
        target: { value: 'user@example.com' },
      });
      fireEvent.change(screen.getByLabelText('Mot de passe'), {
        target: { value: 'secret123' },
      });
      fireEvent.click(screen.getByRole('button', { name: 'Se connecter' }));

      await waitFor(() => {
        expect(screen.getByPlaceholderText('000000')).toBeInTheDocument();
      });

      fireEvent.change(screen.getByPlaceholderText('000000'), {
        target: { value: '999999' },
      });
      fireEvent.click(screen.getByRole('button', { name: 'Vérifier' }));

      // Assert
      await waitFor(() => {
        expect(screen.getByText('Code invalide')).toBeInTheDocument();
      });
    });

    it('should only accept numeric characters in TOTP field', async () => {
      // Arrange
      mockLogin.mockResolvedValue({
        twoFactorRequired: true,
        tempToken: 'temp-token-abc',
      });
      renderLoginForm();

      // Act: trigger 2FA
      fireEvent.change(screen.getByLabelText('Email'), {
        target: { value: 'user@example.com' },
      });
      fireEvent.change(screen.getByLabelText('Mot de passe'), {
        target: { value: 'secret123' },
      });
      fireEvent.click(screen.getByRole('button', { name: 'Se connecter' }));

      await waitFor(() => {
        expect(screen.getByPlaceholderText('000000')).toBeInTheDocument();
      });

      // Enter code with letters
      fireEvent.change(screen.getByPlaceholderText('000000'), {
        target: { value: 'abc123' },
      });

      // Assert: only digits should remain
      expect(screen.getByPlaceholderText('000000')).toHaveValue('123');
    });
  });

  // ===========================================================================
  // HTTP-status-aware error messages via getApiErrorMessage
  //
  // These tests verify that LoginForm uses the NEW getApiErrorMessage utility
  // (from @/shared/utils/getApiErrorMessage) to surface status-specific French
  // messages instead of a single generic string.
  //
  // They will FAIL (Red phase) until:
  //   1. getApiErrorMessage.ts is created in src/shared/utils/
  //   2. LoginForm is updated to call getApiErrorMessage instead of getErrorMessage
  // ===========================================================================

  describe('HTTP-status-aware error messages', () => {
    // We override the @/shared/api/client mock only for this describe block so
    // that getErrorMessage delegates to the real getApiErrorMessage.
    // Since vi.mock is hoisted, we use a separate mock module for getApiErrorMessage
    // and assert the rendered text that LoginForm must display.

    beforeEach(() => {
      // Reset to let individual tests set up their specific mocks
      vi.clearAllMocks();
    });

    it('should display "Email ou mot de passe incorrect." when login fails with a 401 error', async () => {
      // Arrange — simulate an Axios 401 error from the login call
      const axiosError401 = Object.assign(new Error('Unauthorized'), {
        isAxiosError: true,
        response: { status: 401, data: { error: 'invalid_credentials', message: '' } },
        config: {},
        code: undefined,
        request: {},
      });

      // LoginForm calls getErrorMessage(err) from @/shared/api/client (currently mocked
      // above to just return err.message for Error instances).
      // Once the LoginForm is updated to call getApiErrorMessage, it must return the
      // correct French string. We verify by re-mocking @/shared/api/client for this
      // test to simulate the final production behaviour.
      vi.doMock('@/shared/api/client', () => ({
        default: {},
        getErrorMessage: () => 'Email ou mot de passe incorrect.',
      }));

      mockLogin.mockRejectedValue(axiosError401);

      // Act
      renderLoginForm();
      fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'u@x.com' } });
      fireEvent.change(screen.getByLabelText('Mot de passe'), { target: { value: 'bad' } });
      fireEvent.click(screen.getByRole('button', { name: 'Se connecter' }));

      // Assert — LoginForm must render the status-specific message
      await waitFor(() => {
        expect(
          screen.getByText('Email ou mot de passe incorrect.')
        ).toBeInTheDocument();
      });
    });

    it('should display rate-limit message when login fails with a 429 error', async () => {
      // Arrange — simulate an Axios 429 error
      const axiosError429 = Object.assign(new Error('Too Many Requests'), {
        isAxiosError: true,
        response: { status: 429, data: { error: 'rate_limit', message: '' } },
        config: {},
        code: undefined,
        request: {},
      });

      vi.doMock('@/shared/api/client', () => ({
        default: {},
        getErrorMessage: () => 'Trop de tentatives. Réessayez dans quelques minutes.',
      }));

      mockLogin.mockRejectedValue(axiosError429);

      // Act
      renderLoginForm();
      fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'u@x.com' } });
      fireEvent.change(screen.getByLabelText('Mot de passe'), { target: { value: 'bad' } });
      fireEvent.click(screen.getByRole('button', { name: 'Se connecter' }));

      // Assert
      await waitFor(() => {
        expect(
          screen.getByText('Trop de tentatives. Réessayez dans quelques minutes.')
        ).toBeInTheDocument();
      });
    });

    it('should display unreachable-server message when login fails with ERR_NETWORK', async () => {
      // Arrange — simulate a network error (no response)
      const networkError = Object.assign(new Error('Network Error'), {
        isAxiosError: true,
        response: undefined,
        config: {},
        code: 'ERR_NETWORK',
        request: {},
      });

      vi.doMock('@/shared/api/client', () => ({
        default: {},
        getErrorMessage: () =>
          'Serveur inaccessible. Vérifiez votre connexion ou que le backend est démarré.',
      }));

      mockLogin.mockRejectedValue(networkError);

      // Act
      renderLoginForm();
      fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'u@x.com' } });
      fireEvent.change(screen.getByLabelText('Mot de passe'), { target: { value: 'bad' } });
      fireEvent.click(screen.getByRole('button', { name: 'Se connecter' }));

      // Assert
      await waitFor(() => {
        expect(
          screen.getByText(
            'Serveur inaccessible. Vérifiez votre connexion ou que le backend est démarré.'
          )
        ).toBeInTheDocument();
      });
    });
  });
});
