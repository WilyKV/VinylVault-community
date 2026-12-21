import apiClient from '@/shared/api/client';

export const uploadApi = {
  async uploadCoverFile(file: File): Promise<string> {
    const formData = new FormData();
    formData.append('file', file);

    const response = await apiClient.post<{ url: string }>('/api/upload/cover', formData, {
      headers: {
        'Content-Type': undefined,
      },
    });

    return response.data.url;
  },

  async uploadCoverBase64(base64Image: string): Promise<string> {
    const response = await apiClient.post<{ url: string }>('/api/upload/cover', {
      image: base64Image,
    });
    return response.data.url;
  },
};
