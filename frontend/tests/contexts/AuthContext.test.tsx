import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor, act } from '@testing-library/react';
import React from 'react';
import { AuthProvider, useAuth } from '@/contexts/AuthContext';
import { authApi } from '@/shared/auth/authApi';
import * as tokenStorage from '@/shared/utils/tokenStorage';

// Mock authApi
vi.mock('@/shared/auth/authApi', () => ({
  authApi: {
    login: vi.fn(),
    register: vi.fn(),
    verify2FA: vi.fn(),
    getMe: vi.fn(),
    logout: vi.fn(),
    exchangeCode: vi.fn(),
  },
}));

// Mock tokenStorage utilities
vi.mock('@/shared/utils/tokenStorage', () => ({
  getAccessToken: vi.fn(),
  getRefreshToken: vi.fn(),
  setTokens: vi.fn(),
  clearTokens: vi.fn(),
  isTokenExpired: vi.fn(),
  isImpersonating: vi.fn(),
  setOriginalAdminToken: vi.fn(),
  getOriginalAdminToken: vi.fn(),
  clearOriginalAdminToken: vi.fn(),
}));

const mockUser = {
  id: 1,
  email: 'test@example.com',
  subscriptionTier: 'free' as const,
  isPremium: false,
  isAdmin: false,
};

function wrapper({ children }: { children: React.ReactNode }) {
  return React.createElement(AuthProvider, null, children);
}

describe('AuthContext', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(tokenStorage.isImpersonating).mockReturnValue(false);
    vi.mocked(tokenStorage.getAccessToken).mockReturnValue(null);
    vi.mocked(tokenStorage.getRefreshToken).mockReturnValue(null);
    vi.mocked(tokenStorage.isTokenExpired).mockReturnValue(false);

    // Default: no SSO params in URL
    Object.defineProperty(window, 'location', {
      value: { search: '', href: '/', pathname: '/' },
      writable: true,
      configurable: true,
    });
  });

  it('initializes as unauthenticated when no token present', async () => {
    vi.mocked(tokenStorage.getAccessToken).mockReturnValue(null);

    const { result } = renderHook(() => useAuth(), { wrapper });

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    expect(result.current.isAuthenticated).toBe(false);
    expect(result.current.user).toBeNull();
  });

  it('authenticates user when valid token exists', async () => {
    vi.mocked(tokenStorage.getAccessToken).mockReturnValue('valid-jwt-token');
    vi.mocked(tokenStorage.isTokenExpired).mockReturnValue(false);
    vi.mocked(authApi.getMe).mockResolvedValue(mockUser);

    const { result } = renderHook(() => useAuth(), { wrapper });

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
      expect(result.current.isAuthenticated).toBe(true);
      expect(result.current.user).toEqual(mockUser);
    });
  });

  it('clears auth when token is expired', async () => {
    vi.mocked(tokenStorage.getAccessToken).mockReturnValue('expired-token');
    vi.mocked(tokenStorage.isTokenExpired).mockReturnValue(true);

    const { result } = renderHook(() => useAuth(), { wrapper });

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    expect(result.current.isAuthenticated).toBe(false);
    expect(tokenStorage.clearTokens).toHaveBeenCalled();
  });

  it('login sets authenticated state on success', async () => {
    vi.mocked(authApi.login).mockResolvedValue({
      token: 'new-jwt',
      refresh_token: 'refresh-xyz',
      twoFactorRequired: false,
    });
    vi.mocked(authApi.getMe).mockResolvedValue(mockUser);
    // Initial auth check: no token
    vi.mocked(tokenStorage.getAccessToken).mockReturnValue(null);

    const { result } = renderHook(() => useAuth(), { wrapper });

    await waitFor(() => expect(result.current.isLoading).toBe(false));

    await act(async () => {
      await result.current.login({ email: 'test@example.com', password: 'pass' });
    });

    expect(tokenStorage.setTokens).toHaveBeenCalledWith('new-jwt', 'refresh-xyz');
    expect(result.current.isAuthenticated).toBe(true);
    expect(result.current.user).toEqual(mockUser);
  });

  it('login returns response when 2FA required', async () => {
    vi.mocked(authApi.login).mockResolvedValue({
      twoFactorRequired: true,
      tempToken: 'temp-123',
    });
    vi.mocked(tokenStorage.getAccessToken).mockReturnValue(null);

    const { result } = renderHook(() => useAuth(), { wrapper });

    await waitFor(() => expect(result.current.isLoading).toBe(false));

    let loginResponse: unknown;
    await act(async () => {
      loginResponse = await result.current.login({ email: 'test@example.com', password: 'pass' });
    });

    expect(loginResponse).toMatchObject({ twoFactorRequired: true, tempToken: 'temp-123' });
    expect(result.current.isAuthenticated).toBe(false);
  });

  it('keeps an SSO session pending until the second factor is verified', async () => {
    window.location.search = '?google=login&code=sso-code';
    vi.mocked(authApi.exchangeCode).mockResolvedValue({ twoFactorRequired: true, tempToken: 'sso-challenge' });
    vi.mocked(authApi.verify2FA).mockResolvedValue({ token: 'verified-jwt', refreshToken: 'cookie' });
    vi.mocked(authApi.getMe).mockResolvedValue(mockUser);

    const { result } = renderHook(() => useAuth(), { wrapper });
    await waitFor(() => expect(result.current.ssoChallenge).toBe('sso-challenge'));

    expect(result.current.isAuthenticated).toBe(false);
    expect(tokenStorage.setTokens).not.toHaveBeenCalled();

    await act(async () => {
      await result.current.verify2FA('sso-challenge', '123456');
    });

    expect(tokenStorage.setTokens).toHaveBeenCalledWith('verified-jwt', 'cookie');
    expect(result.current.isAuthenticated).toBe(true);
    expect(result.current.ssoChallenge).toBeNull();
  });

  it('logout clears tokens and resets state', async () => {
    vi.mocked(tokenStorage.getAccessToken).mockReturnValue('valid-token');
    vi.mocked(tokenStorage.isTokenExpired).mockReturnValue(false);
    vi.mocked(authApi.getMe).mockResolvedValue(mockUser);
    vi.mocked(authApi.logout).mockResolvedValue(undefined);
    vi.mocked(tokenStorage.getRefreshToken).mockReturnValue('refresh-token');

    const { result } = renderHook(() => useAuth(), { wrapper });

    await waitFor(() => {
      expect(result.current.isAuthenticated).toBe(true);
    });

    act(() => {
      result.current.logout();
    });

    expect(tokenStorage.clearTokens).toHaveBeenCalled();
    expect(result.current.isAuthenticated).toBe(false);
    expect(result.current.user).toBeNull();
  });

  it('register authenticates user after successful registration', async () => {
    vi.mocked(tokenStorage.getAccessToken).mockReturnValue(null);
    vi.mocked(authApi.register).mockResolvedValue({
      token: 'new-jwt',
      refresh_token: 'refresh-xyz',
    });
    vi.mocked(authApi.getMe).mockResolvedValue(mockUser);

    const { result } = renderHook(() => useAuth(), { wrapper });

    await waitFor(() => expect(result.current.isLoading).toBe(false));

    await act(async () => {
      await result.current.register({
        email: 'new@example.com',
        password: 'password',
        firstName: 'New',
        lastName: 'User',
      });
    });

    expect(tokenStorage.setTokens).toHaveBeenCalledWith('new-jwt', 'refresh-xyz');
    expect(result.current.isAuthenticated).toBe(true);
  });

  it('refreshUser updates user data', async () => {
    vi.mocked(tokenStorage.getAccessToken).mockReturnValue('valid-token');
    vi.mocked(tokenStorage.isTokenExpired).mockReturnValue(false);
    vi.mocked(authApi.getMe).mockResolvedValueOnce(mockUser);

    const { result } = renderHook(() => useAuth(), { wrapper });

    await waitFor(() => expect(result.current.isAuthenticated).toBe(true));

    const updatedUser = { ...mockUser, email: 'updated@example.com' };
    vi.mocked(authApi.getMe).mockResolvedValueOnce(updatedUser);

    await act(async () => {
      await result.current.refreshUser();
    });

    expect(result.current.user?.email).toBe('updated@example.com');
  });
});
