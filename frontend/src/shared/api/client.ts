import axios, { AxiosError, AxiosInstance, InternalAxiosRequestConfig } from 'axios';
import { getAccessToken, getRefreshToken, setTokens, clearTokens, flagSessionExpired } from '@/shared/utils/tokenStorage';
import { notify } from '@/shared/ui/globalToast';

// In production, VITE_API_URL is set at build time via .env.production
// In dev, use nginx Docker container directly (port 8094)
const API_BASE_URL = import.meta.env.DEV ? 'http://localhost:8094' : (import.meta.env.VITE_API_URL || '');

const apiOrigin = new URL(API_BASE_URL || '/', window.location.href).origin;
const browserHeaders = window.location.protocol === 'https:' && apiOrigin === window.location.origin
  ? { 'X-Requested-With': 'VinylVault' } : {};

interface AxiosRequestConfigWithRetry extends InternalAxiosRequestConfig {
  _retry?: boolean;
}

const apiClient: AxiosInstance = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
    ...browserHeaders,
  },
  timeout: 30000,
});

// Request interceptor - add JWT token and handle method override for OVH
apiClient.interceptors.request.use(
  (config) => {
    if (new URL(apiClient.getUri(config), window.location.href).origin !== apiOrigin) {
      throw new Error('Destination API invalide.');
    }

    const token = getAccessToken();
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }

    // OVH shared hosting blocks PUT, PATCH, DELETE methods
    // Convert to POST with X-HTTP-Method-Override header
    const method = config.method?.toUpperCase();
    if (method && ['PUT', 'PATCH', 'DELETE'].includes(method)) {
      config.headers['X-HTTP-Method-Override'] = method;
      config.method = 'POST';
    }

    return config;
  },
  (error) => Promise.reject(error)
);

// Single-flight refresh state: at most one refresh request in flight at a time.
// Concurrent 401s awaiting the same shared promise instead of each triggering
// their own refresh (which would race against the backend's token rotation).
let isRefreshing = false;
let refreshPromise: Promise<string> | null = null;

async function performTokenRefresh(): Promise<string> {
  const refreshToken = getRefreshToken();
  if (!refreshToken) {
    throw new Error('No refresh token available');
  }

  const refreshResponse = await axios.post<{ token: string; refresh_token: string }>(
    `${API_BASE_URL}/api/auth/refresh`,
    { refresh_token: refreshToken },
    { timeout: 15000, headers: browserHeaders }
  );
  const { token, refresh_token: newRefreshToken } = refreshResponse.data;
  setTokens(token, newRefreshToken);
  return token;
}

// Returns the shared in-flight refresh promise, starting a new refresh only
// if none is currently running.
export function getSharedRefreshPromise(): Promise<string> {
  if (!isRefreshing) {
    isRefreshing = true;
    const pending = navigator.locks
      ? navigator.locks.request('vinylvault-refresh', performTokenRefresh)
      : performTokenRefresh();
    refreshPromise = pending.finally(() => {
      isRefreshing = false;
      refreshPromise = null;
    });
  }
  return refreshPromise as Promise<string>;
}

// Response interceptor - handle 401 with automatic single-flight refresh token
apiClient.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    if (axios.isCancel(error)) {
      return Promise.reject(error); // Don't process cancelled requests
    }

    // 429 (Too Many Requests) must never be treated as an auth problem:
    // no refresh, no logout, just warn the user (deduped) and reject as-is.
    if (error.response?.status === 429) {
      const seconds = Number(error.response.headers?.['retry-after']);
      notify(seconds > 0 ? `Limite atteinte. Réessaie dans ${seconds} s.` : 'Trop de requêtes, patiente quelques secondes avant de réessayer.', 'warning');
      return Promise.reject(error);
    }

    const originalRequest = error.config as AxiosRequestConfigWithRetry;

    // Don't attempt refresh on auth endpoints
    const isAuthEndpoint = originalRequest?.url?.includes('/auth/login') ||
                           originalRequest?.url?.includes('/auth/register') ||
                           originalRequest?.url?.includes('/auth/refresh');

    if (error.response?.status === 401 && originalRequest && !originalRequest._retry && !isAuthEndpoint) {
      originalRequest._retry = true;

      try {
        const token = await getSharedRefreshPromise();
        originalRequest.headers.Authorization = `Bearer ${token}`;
        return apiClient(originalRequest);
      } catch (reason) {
        if (axios.isAxiosError(reason) && ![400, 401, 403].includes(reason.response?.status ?? 0)) {
          return Promise.reject(reason);
        }
        // Refresh failed (or was already failing for a concurrent request) -
        // clear all tokens and redirect. Safe to run more than once.
        // The redirect is a full page navigation, which destroys any
        // in-memory toast, so flag the notice for the login page to show.
        clearTokens();
        flagSessionExpired();
        window.location.href = '/login';
        return Promise.reject(error);
      }
    }

    return Promise.reject(error);
  }
);

export default apiClient;

// Helper for handling API errors
export interface ApiError {
  error: string;
  message: string;
  details?: Record<string, string[]>;
  limit?: number;
}

export function isApiError(error: unknown): error is AxiosError<ApiError> {
  return axios.isAxiosError(error) && error.response?.data?.error !== undefined;
}

export function getErrorMessage(error: unknown): string {
  if (isApiError(error)) {
    return error.response?.data?.message || 'An error occurred';
  }
  if (error instanceof Error) {
    return error.message;
  }
  return 'An unexpected error occurred';
}

/**
 * Create an AbortController-aware request config
 * Usage in hooks: const controller = new AbortController();
 * api.get('/endpoint', createAbortConfig(controller.signal))
 * return () => controller.abort(); // cleanup
 */
export const createAbortConfig = (signal: AbortSignal): { signal: AbortSignal } => ({
  signal,
});
