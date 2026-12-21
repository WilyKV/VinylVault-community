import apiClient from '@/shared/api/client';

export interface UserProfile {
  id: number;
  email: string;
  displayName: string | null;
  firstName: string | null;
  lastName: string | null;
  isAdmin: boolean;
  twoFactorEnabled: boolean;
  createdAt: string;
}

export interface UpdateProfileRequest {
  firstName?: string;
  lastName?: string;
  displayName?: string;
}

export interface TwoFactorSetupResponse {
  secret: string;
  qrCodeUrl: string;
}

export const profileApi = {
  async getProfile(): Promise<UserProfile> {
    const response = await apiClient.get<UserProfile>('/api/profile');
    return response.data;
  },

  async updateProfile(data: UpdateProfileRequest): Promise<void> {
    await apiClient.put('/api/profile', data);
  },

  async setup2FA(): Promise<TwoFactorSetupResponse> {
    const response = await apiClient.post<TwoFactorSetupResponse>('/api/profile/2fa/setup');
    return response.data;
  },

  async verify2FA(code: string): Promise<void> {
    await apiClient.post('/api/profile/2fa/verify', { code });
  },

  async disable2FA(code: string): Promise<void> {
    await apiClient.post('/api/profile/2fa/disable', { code });
  },

  async validate2FA(code: string): Promise<boolean> {
    const response = await apiClient.post<{ valid: boolean }>('/api/profile/2fa/validate', { code });
    return response.data.valid;
  },
};

export default profileApi;
