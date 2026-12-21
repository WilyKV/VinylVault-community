import apiClient from '@/shared/api/client';
import type { CollectionStats } from '@/shared/types/vinyl';

export const statsApi = {
  async getStats(): Promise<CollectionStats> {
    const response = await apiClient.get<CollectionStats>('/api/stats');
    return response.data;
  },
};

export default statsApi;
