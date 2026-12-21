import apiClient from '@/shared/api/client';
import type { Recommendation } from '@/shared/types/recordShop';

export const recommendationApi = {
  async getRecommendations(): Promise<Recommendation[]> {
    const response = await apiClient.get<Recommendation[]>('/api/recommendations');
    return response.data;
  },

  async dismiss(discogsId: number): Promise<void> {
    await apiClient.post(`/api/recommendations/dismiss/${discogsId}`);
  },
};

export default recommendationApi;
