import apiClient from '@/shared/api/client';
import type { ShareLink, CreateShareLinkRequest, PublicShareData, ShowcaseConfig } from '@/shared/types/share';

export const shareApi = {
  async getAll(): Promise<ShareLink[]> {
    const response = await apiClient.get<ShareLink[]>('/api/share-links');
    return response.data;
  },

  async create(request: CreateShareLinkRequest): Promise<ShareLink> {
    const response = await apiClient.post<ShareLink>('/api/share-links', request);
    return response.data;
  },

  async revoke(id: number): Promise<ShareLink> {
    const response = await apiClient.patch<ShareLink>(`/api/share-links/${id}/revoke`);
    return response.data;
  },

  async delete(id: number): Promise<void> {
    await apiClient.delete(`/api/share-links/${id}`);
  },

  async updateShowcase(id: number, showcaseConfig: ShowcaseConfig | null): Promise<ShareLink> {
    const response = await apiClient.patch<ShareLink>(`/api/share-links/${id}/showcase`, { showcaseConfig });
    return response.data;
  },

  // Public endpoint - no auth required
  async getPublicShare(token: string): Promise<PublicShareData> {
    const response = await apiClient.get<PublicShareData>(`/api/share/${token}`);
    return response.data;
  },
};

export default shareApi;
