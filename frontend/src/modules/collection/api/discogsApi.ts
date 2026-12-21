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

export interface DiscogsVideo {
  url: string;
  title: string;
  description?: string;
  duration?: number;
  embed: boolean;
}

export interface DiscogsAudioResponse {
  videos: DiscogsVideo[];
  success: boolean;
  error?: string;
}

/**
 * Récupère les liens audio/vidéo pour un release Discogs
 */
export const getDiscogsAudio = async (discogsId: number): Promise<DiscogsAudioResponse> => {
  const response = await apiClient.get(`/api/discogs-proxy/audio/${discogsId}`);
  return response.data;
};

/**
 * Récupère le premier lien audio disponible (pour auto-fill)
 */
export const getFirstDiscogsAudio = async (discogsId: number): Promise<{ url: string }> => {
  const response = await apiClient.get(`/api/discogs-proxy/audio/${discogsId}/first`);
  return response.data;
};
