import apiClient from '@/shared/api/client';

export interface DiscogsAuthStatus {
  connected: boolean;
  username: string | null;
}

/**
 * Initie le flow OAuth Discogs
 */
export const initiateDiscogsAuth = async (): Promise<{ authorizeUrl: string }> => {
  const response = await apiClient.get('/api/discogs/auth/initiate');
  return response.data;
};

/**
 * Obtient le statut de connexion Discogs
 */
export const getDiscogsAuthStatus = async (): Promise<DiscogsAuthStatus> => {
  const response = await apiClient.get('/api/discogs/auth/status');
  return response.data;
};

/**
 * Déconnecte le compte Discogs
 */
export const disconnectDiscogs = async (): Promise<void> => {
  await apiClient.delete('/api/discogs/auth/disconnect');
};
