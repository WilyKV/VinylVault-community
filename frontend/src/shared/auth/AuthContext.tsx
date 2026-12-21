import { createContext, useContext, useState, useEffect, useCallback, ReactNode } from 'react';
import { authApi, type LoginResponse, type RegisterRequest } from '@/shared/auth/authApi';
import {
  getAccessToken,
  getRefreshToken,
  setTokens,
  clearTokens,
  isTokenExpired,
  isImpersonating as checkIsImpersonating,
  setOriginalAdminToken,
  getOriginalAdminToken,
  clearOriginalAdminToken,
} from '@/shared/utils/tokenStorage';
import type { AuthUser, LoginCredentials } from '@/shared/types/auth';

interface AuthContextType {
  isAuthenticated: boolean;
  isLoading: boolean;
  user: AuthUser | null;
  isImpersonating: boolean;
  ssoChallenge: string | null;
  clearSsoChallenge: () => void;
  login: (credentials: LoginCredentials) => Promise<LoginResponse | undefined>;
  register: (data: RegisterRequest) => Promise<void>;
  verify2FA: (tempToken: string, code: string) => Promise<void>;
  logout: () => void;
  refreshUser: () => Promise<void>;
  startImpersonation: (token: string) => Promise<void>;
  stopImpersonation: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

interface AuthProviderProps {
  children: ReactNode;
}

export function AuthProvider({ children }: AuthProviderProps) {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isImpersonating, setIsImpersonating] = useState(checkIsImpersonating());
  const [ssoChallenge, setSsoChallenge] = useState<string | null>(null);

  const checkAuth = useCallback(async () => {
    // Vérifier si on revient d'un SSO (Discogs ou Google) avec un code temporaire
    const params = new URLSearchParams(window.location.search);
    const ssoCode = params.get('code');
    const isSSO = (params.get('discogs') === 'login' || params.get('google') === 'login') && ssoCode;
    if (isSSO) {
      window.history.replaceState({}, '', window.location.pathname);
      try {
        const response = await authApi.exchangeCode(ssoCode);
        if (response.twoFactorRequired && response.tempToken) {
          clearTokens();
          setUser(null);
          setIsAuthenticated(false);
          setIsImpersonating(false);
          setSsoChallenge(response.tempToken);
        } else if (response.token) {
          setTokens(response.token, response.refresh_token);
          const userData = await authApi.getMe();
          setUser(userData);
          setIsAuthenticated(true);
        }
      } catch {
        clearTokens();
        setIsAuthenticated(false);
        setUser(null);
      }
      setIsLoading(false);
      return;
    }

    let token = getAccessToken();
    if ((!token || isTokenExpired(token)) && getRefreshToken() && !checkIsImpersonating()) {
      try {
        const { getSharedRefreshPromise } = await import('@/shared/api/client');
        token = await getSharedRefreshPromise();
      } catch (error) {
        const status = (error as { response?: { status?: number } }).response?.status;
        if (status && [400, 401, 403].includes(status)) clearTokens();
        setIsAuthenticated(false);
        setUser(null);
        setIsLoading(false);
        return;
      }
    }

    if (!token || isTokenExpired(token)) {
      clearTokens();
      setIsAuthenticated(false);
      setUser(null);
      setIsLoading(false);
      return;
    }

    try {
      const userData = await authApi.getMe();
      setUser(userData);
      setIsAuthenticated(true);
    } catch {
      clearTokens();
      setIsAuthenticated(false);
      setUser(null);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    checkAuth();
  }, [checkAuth]);

  const login = async (credentials: LoginCredentials): Promise<LoginResponse | undefined> => {
    const response = await authApi.login(credentials);

    // If 2FA is required, return the response without authenticating
    if (response.twoFactorRequired && response.tempToken) {
      return response;
    }

    // Normal login - set token and authenticate
    if (response.token) {
      setTokens(response.token, response.refresh_token);
      const userData = await authApi.getMe();
      setUser(userData);
      setIsAuthenticated(true);
    }

    return undefined;
  };

  const register = async (data: RegisterRequest): Promise<void> => {
    const response = await authApi.register(data);
    setTokens(response.token, response.refresh_token);
    const userData = await authApi.getMe();
    setUser(userData);
    setIsAuthenticated(true);
    setSsoChallenge(null);
  };

  const verify2FA = async (tempToken: string, code: string): Promise<void> => {
    const response = await authApi.verify2FA(tempToken, code);
    setTokens(response.token, response.refreshToken);
    const userData = await authApi.getMe();
    setUser(userData);
    setIsAuthenticated(true);
    setSsoChallenge(null);
  };

  const refreshUser = useCallback(async () => {
    try {
      const userData = await authApi.getMe();
      setUser(userData);
    } catch {
      // Ignore - user data will stay stale
    }
  }, []);

  const logout = () => {
    const refreshToken = getRefreshToken();
    // Fire and forget - invalidate refresh token server-side
    if (refreshToken) {
      authApi.logout(refreshToken).catch(() => {});
    }
    clearTokens();
    setUser(null);
    setIsAuthenticated(false);
    setIsImpersonating(false);
    setSsoChallenge(null);
  };

  const startImpersonation = async (token: string): Promise<void> => {
    // Store current admin token
    const currentToken = getAccessToken();
    if (currentToken) {
      setOriginalAdminToken(currentToken);
    }

    // Set new user token
    setTokens(token, '');

    // Reload user data for impersonated user
    const userData = await authApi.getMe();
    setUser(userData);
    setIsAuthenticated(true);
    setIsImpersonating(true);
  };

  const stopImpersonation = async (): Promise<void> => {
    // Restore original admin token
    const originalToken = getOriginalAdminToken();
    if (!originalToken) {
      // Safety fallback - logout if no original token
      logout();
      return;
    }

    clearOriginalAdminToken();
    setTokens(originalToken, '');

    // Reload admin user data
    const userData = await authApi.getMe();
    setUser(userData);
    setIsAuthenticated(true);
    setIsImpersonating(false);
  };

  return (
    <AuthContext.Provider
      value={{
        isAuthenticated,
        isLoading,
        user,
        isImpersonating,
        ssoChallenge,
        clearSsoChallenge: () => setSsoChallenge(null),
        login,
        register,
        verify2FA,
        logout,
        refreshUser,
        startImpersonation,
        stopImpersonation,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextType {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
