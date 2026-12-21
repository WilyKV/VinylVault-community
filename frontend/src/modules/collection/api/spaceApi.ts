import apiClient from '@/shared/api/client';
import type {
  CollectionSpace,
  CreateSpaceRequest,
  UpdateSpaceRequest,
  MoveVinylRequest,
  VinylRecord,
} from '@/shared/types/vinyl';

export const spaceApi = {
  async getAll(): Promise<CollectionSpace[]> {
    const response = await apiClient.get<CollectionSpace[]>('/api/spaces');
    return response.data;
  },

  async getById(id: number): Promise<CollectionSpace> {
    const response = await apiClient.get<CollectionSpace>(`/api/spaces/${id}`);
    return response.data;
  },

  async create(space: CreateSpaceRequest): Promise<CollectionSpace> {
    const response = await apiClient.post<CollectionSpace>('/api/spaces', space);
    return response.data;
  },

  async update(id: number, space: UpdateSpaceRequest): Promise<CollectionSpace> {
    const response = await apiClient.put<CollectionSpace>(`/api/spaces/${id}`, space);
    return response.data;
  },

  async delete(id: number): Promise<void> {
    await apiClient.delete(`/api/spaces/${id}`);
  },

  async reorder(spaceIds: number[]): Promise<CollectionSpace[]> {
    const response = await apiClient.post<CollectionSpace[]>('/api/spaces/reorder', { spaceIds });
    return response.data;
  },

  async getVinyls(spaceId: number): Promise<VinylRecord[]> {
    const response = await apiClient.get<VinylRecord[]>(`/api/spaces/${spaceId}/vinyls`);
    return response.data;
  },

  async moveVinyl(vinylId: number, request: MoveVinylRequest): Promise<VinylRecord> {
    const response = await apiClient.patch<VinylRecord>(`/api/vinyls/${vinylId}/move`, request);
    return response.data;
  },
};

export default spaceApi;
