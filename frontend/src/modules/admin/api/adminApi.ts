import apiClient from '@/shared/api/client';
import type {
  AdminUser,
  AdminStats,
  SubscriptionPlan,
  UpdateUserSubscriptionRequest,
  UpdateCustomLimitsRequest,
  AuditLogsListResponse,
  TransactionsListResponse,
  ImpersonationResponse,
} from '@/shared/types/admin';
import type { Ticket, TicketReply, ReplyTicketRequest, TicketsListResponse } from '@/shared/types/ticket';

export interface AdminBlindTestPlaylistTrack {
  title: string;
  artist: string;
  audioUrl: string;
  coverUrl?: string;
}

export interface AdminBlindTestPlaylist {
  id: number;
  name: string;
  description: string | null;
  coverUrl: string | null;
  tracks: AdminBlindTestPlaylistTrack[];
  trackCount: number;
  active: boolean;
  createdAt: string;
}

export const adminApi = {
  // User management
  async setUserAccess(id: number, allowed: boolean): Promise<AdminUser> {
    return (await apiClient.put<AdminUser>(`/api/admin/users/${id}/access`, { allowed })).data;
  },

  async getUsers(): Promise<{ users: AdminUser[] }> {
    const response = await apiClient.get<{ users: AdminUser[] }>('/api/admin/users');
    return response.data;
  },

  async updateUserSubscription(
    userId: number,
    request: UpdateUserSubscriptionRequest
  ): Promise<AdminUser> {
    const response = await apiClient.put<AdminUser>(`/api/admin/users/${userId}/subscription`, request);
    return response.data;
  },

  async updateCustomLimits(
    userId: number,
    request: UpdateCustomLimitsRequest
  ): Promise<AdminUser> {
    const response = await apiClient.put<AdminUser>(`/api/admin/users/${userId}/custom-limits`, request);
    return response.data;
  },

  async getUserAuditLogs(userId: number, page: number = 1, limit: number = 50): Promise<AuditLogsListResponse> {
    const response = await apiClient.get<AuditLogsListResponse>(`/api/admin/users/${userId}/audit-logs`, {
      params: { page, limit },
    });
    return response.data;
  },

  async impersonateUser(userId: number): Promise<ImpersonationResponse> {
    const response = await apiClient.post<ImpersonationResponse>(`/api/admin/users/${userId}/impersonate`);
    return response.data;
  },

  // Audit logs
  async getAuditLogs(
    page: number = 1,
    limit: number = 50,
    filters?: {
      user_id?: number;
      action?: string;
      date_from?: string;
      date_to?: string;
    }
  ): Promise<AuditLogsListResponse> {
    const response = await apiClient.get<AuditLogsListResponse>('/api/admin/audit-logs', {
      params: { page, limit, ...filters },
    });
    return response.data;
  },

  // Ticket management
  async getAdminTickets(
    page: number = 1,
    limit: number = 50,
    filters?: {
      user_id?: number;
      status?: string;
      category?: string;
    }
  ): Promise<TicketsListResponse> {
    const response = await apiClient.get<TicketsListResponse>('/api/admin/tickets', {
      params: { page, limit, ...filters },
    });
    return response.data;
  },

  async getAdminTicket(ticketId: number): Promise<Ticket> {
    const response = await apiClient.get<Ticket>(`/api/admin/tickets/${ticketId}`);
    return response.data;
  },

  async replyToTicketAsAdmin(ticketId: number, message: string): Promise<TicketReply> {
    const request: ReplyTicketRequest = { message };
    const response = await apiClient.post<TicketReply>(`/api/admin/tickets/${ticketId}/reply`, request);
    return response.data;
  },

  async updateTicketStatus(ticketId: number, status: string): Promise<Ticket> {
    const response = await apiClient.patch<Ticket>(`/api/admin/tickets/${ticketId}/status`, { status });
    return response.data;
  },

  // Stripe transactions
  async getTransactions(limit: number = 100, startingAfter?: string): Promise<TransactionsListResponse> {
    const response = await apiClient.get<TransactionsListResponse>('/api/admin/transactions', {
      params: { limit, starting_after: startingAfter },
    });
    return response.data;
  },

  // Subscription plans
  async getPlans(): Promise<{ plans: SubscriptionPlan[] }> {
    const response = await apiClient.get<{ plans: SubscriptionPlan[] }>('/api/admin/subscription-plans');
    return response.data;
  },

  async createPlan(data: Partial<SubscriptionPlan>): Promise<SubscriptionPlan> {
    const response = await apiClient.post<SubscriptionPlan>('/api/admin/subscription-plans', data);
    return response.data;
  },

  async updatePlan(id: number, data: Partial<SubscriptionPlan>): Promise<SubscriptionPlan> {
    const response = await apiClient.put<SubscriptionPlan>(`/api/admin/subscription-plans/${id}`, data);
    return response.data;
  },

  async deletePlan(id: number): Promise<void> {
    await apiClient.delete(`/api/admin/subscription-plans/${id}`);
  },

  // Admin stats
  async getAdminStats(): Promise<AdminStats> {
    const response = await apiClient.get<AdminStats>('/api/admin/stats');
    return response.data;
  },

  // User profile update
  async updateUserProfile(userId: number, data: { displayName?: string; email?: string }): Promise<AdminUser> {
    const response = await apiClient.put<AdminUser>(`/api/admin/users/${userId}/profile`, data);
    return response.data;
  },

  // Blind Test Playlists
  async getBlindTestPlaylists(): Promise<AdminBlindTestPlaylist[]> {
    const response = await apiClient.get<AdminBlindTestPlaylist[]>('/api/admin/blind-test-playlists');
    return response.data;
  },

  async createBlindTestPlaylist(data: Partial<AdminBlindTestPlaylist>): Promise<AdminBlindTestPlaylist> {
    const response = await apiClient.post<AdminBlindTestPlaylist>('/api/admin/blind-test-playlists', data);
    return response.data;
  },

  async updateBlindTestPlaylist(id: number, data: Partial<AdminBlindTestPlaylist>): Promise<AdminBlindTestPlaylist> {
    const response = await apiClient.put<AdminBlindTestPlaylist>(`/api/admin/blind-test-playlists/${id}`, data);
    return response.data;
  },

  async deleteBlindTestPlaylist(id: number): Promise<void> {
    await apiClient.delete(`/api/admin/blind-test-playlists/${id}`);
  },
};
