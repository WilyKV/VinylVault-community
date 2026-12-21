import apiClient from '@/shared/api/client';
import type { User, ChangePasswordRequest, CreateUserRequest } from '@/shared/types/user';

export const userApi = {
  async getProfile(): Promise<User> {
    const response = await apiClient.get<User>('/api/user/profile');
    return response.data;
  },

  async changePassword(data: ChangePasswordRequest): Promise<void> {
    await apiClient.put('/api/user/password', data);
  },

  async deleteAccount(): Promise<void> {
    await apiClient.delete('/api/user/account');
  },

  async getPreferences(): Promise<UserPreferences> {
    const response = await apiClient.get<UserPreferences>('/api/user/preferences');
    return response.data;
  },

  async updatePreferences(data: Partial<UserPreferences>): Promise<UserPreferences> {
    const response = await apiClient.put<UserPreferences>('/api/user/preferences', data);
    return response.data;
  },

  async exportData(): Promise<unknown> {
    const response = await apiClient.get('/api/user/export-data');
    return response.data;
  },
};

export interface UserPreferences {
  notificationPushEnabled: boolean;
  notificationEmailEnabled: boolean;
  notifyNewFeatures: boolean;
  notifyPromotions: boolean;
  notifyAccountActivity: boolean;
  notifyCommunityUpdates: boolean;
  cookieAnalytics: boolean;
  cookieMarketing: boolean;
}

export const adminApi = {
  async getUsers(): Promise<User[]> {
    const response = await apiClient.get<{ users: User[] }>('/api/admin/users');
    return response.data.users;
  },

  async createUser(data: CreateUserRequest): Promise<User> {
    const response = await apiClient.post<User>('/api/admin/users', data);
    return response.data;
  },

  async deleteUser(id: number): Promise<void> {
    await apiClient.delete(`/api/admin/users/${id}`);
  },
};

export default userApi;
