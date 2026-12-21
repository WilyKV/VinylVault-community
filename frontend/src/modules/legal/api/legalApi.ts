import apiClient from '@/shared/api/client';

export interface LegalPage {
  slug: string;
  title: string;
  content: string | null;
  updatedAt: string;
}

export const legalApi = {
  async getPage(slug: string): Promise<LegalPage> {
    const response = await apiClient.get<LegalPage>(`/api/legal/${slug}`);
    return response.data;
  },

  async listPages(): Promise<{ pages: LegalPage[] }> {
    const response = await apiClient.get<{ pages: LegalPage[] }>('/api/legal');
    return response.data;
  },

  async updatePage(slug: string, data: { title?: string; content?: string | null }): Promise<LegalPage> {
    const response = await apiClient.put<LegalPage>(`/api/legal/${slug}`, data);
    return response.data;
  },
};
