import apiClient from '@/shared/api/client';
import type { LoginCredentials, AuthTokens, AuthUser } from '@/shared/types/auth';

export interface LoginResponse {
  token?: string;
  refresh_token?: string;
  twoFactorRequired?: boolean;
  tempToken?: string;
}

export interface RegisterRequest {
  email: string;
  password: string;
  displayName?: string;
  acceptedTerms?: boolean;
  acceptedPrivacy?: boolean;
}

export interface RegisterResponse {
  token: string;
  refresh_token?: string;
  user: {
    id: number;
    email: string;
    displayName: string | null;
  };
}

export const authApi = {
  async login(credentials: LoginCredentials): Promise<LoginResponse> {
    const response = await apiClient.post<LoginResponse>('/api/auth/login', credentials);
    return response.data;
  },

  async register(data: RegisterRequest): Promise<RegisterResponse> {
    const response = await apiClient.post<RegisterResponse>('/api/auth/register', data);
    return response.data;
  },

  async verify2FA(tempToken: string, code: string): Promise<AuthTokens> {
    const response = await apiClient.post<{ token: string; refresh_token?: string }>('/api/auth/2fa/verify', {
      tempToken,
      code,
    });
    return {
      token: response.data.token,
      refreshToken: response.data.refresh_token,
    };
  },

  async refresh(refreshToken: string): Promise<{ token: string; refresh_token: string }> {
    const response = await apiClient.post<{ token: string; refresh_token: string }>('/api/auth/refresh', {
      refresh_token: refreshToken,
    });
    return response.data;
  },

  async logout(refreshToken?: string): Promise<void> {
    await apiClient.post('/api/auth/logout', { refresh_token: refreshToken ?? null });
  },

  async exchangeCode(code: string): Promise<LoginResponse> {
    const response = await apiClient.post<LoginResponse>('/api/auth/exchange-code', { code });
    return response.data;
  },

  async getMe(): Promise<AuthUser> {
    const response = await apiClient.get<AuthUser>('/api/auth/me');
    return response.data;
  },
};

export default authApi;
