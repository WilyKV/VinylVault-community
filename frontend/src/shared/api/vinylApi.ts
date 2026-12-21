import apiClient from '@/shared/api/client';
import type {
  VinylRecord,
  CreateVinylRequest,
  UpdateVinylRequest,
  PaginatedResponse,
  VinylFilters,
  DuplicateCheckResponse,
} from '@/shared/types/vinyl';

export interface DeezerAlbumResult {
  deezerAlbumId: number;
  title: string;
  artist: string;
  coverUrl: string | null;
  tracks: DeezerTrack[];
}

export interface DeezerTrack {
  title: string;
  audioUrl: string;
  deezerTrackId: number;
}

export const vinylApi = {
  async getAll(filters?: VinylFilters): Promise<PaginatedResponse<VinylRecord>> {
    const params = new URLSearchParams();

    if (filters?.status) params.append('status', filters.status);
    if (filters?.search) params.append('search', filters.search);
    if (filters?.sort) params.append('sort', filters.sort);
    if (filters?.order) params.append('order', filters.order);
    if (filters?.page) params.append('page', filters.page.toString());
    if (filters?.limit) params.append('limit', filters.limit.toString());

    const response = await apiClient.get<PaginatedResponse<VinylRecord>>('/api/vinyls', {
      params,
    });
    return response.data;
  },

  async getById(id: number): Promise<VinylRecord> {
    const response = await apiClient.get<VinylRecord>(`/api/vinyls/${id}`);
    return response.data;
  },

  async create(vinyl: CreateVinylRequest, skipDeezer = false): Promise<VinylRecord> {
    const response = await apiClient.post<VinylRecord>(
      `/api/vinyls${skipDeezer ? '?skipDeezer=1' : ''}`,
      vinyl
    );
    return response.data;
  },

  async update(id: number, vinyl: UpdateVinylRequest): Promise<VinylRecord> {
    const response = await apiClient.put<VinylRecord>(`/api/vinyls/${id}`, vinyl);
    return response.data;
  },

  async delete(id: number): Promise<void> {
    await apiClient.delete(`/api/vinyls/${id}`);
  },

  async toggleStatus(id: number): Promise<VinylRecord> {
    const response = await apiClient.patch<VinylRecord>(`/api/vinyls/${id}/status`);
    return response.data;
  },

  async checkDuplicate(barcode?: string, discogsId?: number): Promise<DuplicateCheckResponse> {
    const params = new URLSearchParams();
    if (barcode) params.append('barcode', barcode);
    if (discogsId) params.append('discogsId', discogsId.toString());

    const response = await apiClient.get<DuplicateCheckResponse>('/api/vinyls/check-duplicate', {
      params,
    });
    return response.data;
  },

  async enrichDeezerSingle(vinylId: number): Promise<{ queued: number }> {
    const response = await apiClient.post(`/api/vinyls/${vinylId}/enrich-deezer`);
    return response.data;
  },

  async enrichDeezer(force = false): Promise<{ queued: number }> {
    const response = await apiClient.post<{ queued: number }>(
      `/api/vinyls/enrich-deezer${force ? '?force=1' : ''}`
    );
    return response.data;
  },

  async getDeezerPreview(deezerTrackId: number): Promise<string | null> {
    try {
      const response = await apiClient.get<{ previewUrl: string }>(`/api/vinyls/deezer-preview/${deezerTrackId}`);
      return response.data.previewUrl;
    } catch {
      return null;
    }
  },

  async searchDeezer(artist: string, title: string): Promise<DeezerAlbumResult[]> {
    try {
      const response = await apiClient.get<{ results: DeezerAlbumResult[] }>('/api/vinyls/deezer-search', {
        params: { artist, title },
      });
      return response.data.results;
    } catch {
      return [];
    }
  },
};

export default vinylApi;
