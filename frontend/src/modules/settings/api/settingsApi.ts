import apiClient from '@/shared/api/client';

interface DiscogsTokenResponse {
  hasToken: boolean;
}

export const settingsApi = {
  async getDiscogsToken(): Promise<DiscogsTokenResponse> {
    const response = await apiClient.get<DiscogsTokenResponse>('/api/discogs/token');
    return response.data;
  },
};

export default settingsApi;
