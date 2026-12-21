// Re-export from shared — maintenanceApi is needed by VinylDetailModal in shared/ui
export {
  getMaintenanceLogs,
  createMaintenanceLog,
  updateMaintenanceLog,
  deleteMaintenanceLog,
  type MaintenanceLog,
  type CreateMaintenanceLogRequest,
  type UpdateMaintenanceLogRequest,
} from '@/shared/api/maintenanceApi';
