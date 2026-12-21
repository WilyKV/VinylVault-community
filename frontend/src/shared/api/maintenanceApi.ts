import apiClient from '@/shared/api/client';

export interface MaintenanceLog {
  id: number;
  vinylId: number;
  type: 'cleaning' | 'sleeve_change' | 'repair' | 'inspection' | 'other';
  typeLabel: string;
  typeIcon: string;
  description: string | null;
  performedAt: string;
  nextDueAt: string | null;
  cost: number | null;
  createdAt: string;
}

export interface CreateMaintenanceLogRequest {
  type: 'cleaning' | 'sleeve_change' | 'repair' | 'inspection' | 'other';
  description?: string;
  performedAt?: string;
  nextDueAt?: string;
  cost?: number;
}

export interface UpdateMaintenanceLogRequest {
  type?: 'cleaning' | 'sleeve_change' | 'repair' | 'inspection' | 'other';
  description?: string;
  performedAt?: string;
  nextDueAt?: string;
  cost?: number;
}

export async function getMaintenanceLogs(vinylId: number): Promise<MaintenanceLog[]> {
  const response = await apiClient.get<MaintenanceLog[]>(`/api/vinyls/${vinylId}/maintenance`);
  return response.data;
}

export async function createMaintenanceLog(
  vinylId: number,
  data: CreateMaintenanceLogRequest
): Promise<MaintenanceLog> {
  const response = await apiClient.post<MaintenanceLog>(`/api/vinyls/${vinylId}/maintenance`, data);
  return response.data;
}

export async function updateMaintenanceLog(
  id: number,
  data: UpdateMaintenanceLogRequest
): Promise<MaintenanceLog> {
  const response = await apiClient.put<MaintenanceLog>(`/api/maintenance/${id}`, data);
  return response.data;
}

export async function deleteMaintenanceLog(id: number): Promise<void> {
  await apiClient.delete(`/api/maintenance/${id}`);
}
