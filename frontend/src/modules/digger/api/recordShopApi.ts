import apiClient from '@/shared/api/client';
import type {
  RecordShop,
  CreateRecordShopRequest,
  UpdateRecordShopRequest,
  ShopVisit,
  CreateShopVisitRequest,
} from '@/shared/types/recordShop';

export const recordShopApi = {
  async getAll(): Promise<RecordShop[]> {
    const response = await apiClient.get<RecordShop[]>('/api/record-shops');
    return response.data;
  },

  async getById(id: number): Promise<RecordShop> {
    const response = await apiClient.get<RecordShop>(`/api/record-shops/${id}`);
    return response.data;
  },

  async create(data: CreateRecordShopRequest): Promise<RecordShop> {
    const response = await apiClient.post<RecordShop>('/api/record-shops', data);
    return response.data;
  },

  async update(id: number, data: UpdateRecordShopRequest): Promise<RecordShop> {
    const response = await apiClient.put<RecordShop>(`/api/record-shops/${id}`, data);
    return response.data;
  },

  async delete(id: number): Promise<void> {
    await apiClient.delete(`/api/record-shops/${id}`);
  },

  async getVisits(shopId: number): Promise<ShopVisit[]> {
    const response = await apiClient.get<ShopVisit[]>(`/api/record-shops/${shopId}/visits`);
    return response.data;
  },

  async createVisit(shopId: number, data: CreateShopVisitRequest): Promise<ShopVisit> {
    const response = await apiClient.post<ShopVisit>(`/api/record-shops/${shopId}/visits`, data);
    return response.data;
  },

  async deleteVisit(shopId: number, visitId: number): Promise<void> {
    await apiClient.delete(`/api/record-shops/${shopId}/visits/${visitId}`);
  },
};

export default recordShopApi;
