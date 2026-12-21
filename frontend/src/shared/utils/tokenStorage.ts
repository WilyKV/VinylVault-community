const ACCESS_TOKEN_KEY = 'vinylvault_access_token';
const REFRESH_TOKEN_KEY = 'vinylvault_refresh_token';
const ORIGINAL_ADMIN_TOKEN_KEY = 'vinylvault_original_admin_token';
const SESSION_EXPIRED_FLAG_KEY = 'vinylvault_session_expired';

// Same-origin HTTPS sessions keep the JWT in memory and only a non-secret cookie marker on disk.
let currentAccess: string | null = null;
let adminAccess: string | null = null;

export function getAccessToken(): string | null {
  return currentAccess ?? localStorage.getItem(ACCESS_TOKEN_KEY);
}

export function getRefreshToken(): string | null {
  return localStorage.getItem(REFRESH_TOKEN_KEY);
}

export function setTokens(accessToken: string, refreshToken?: string): void {
  currentAccess = accessToken;
  localStorage.removeItem(ACCESS_TOKEN_KEY);
  if (refreshToken && refreshToken !== 'cookie') localStorage.setItem(ACCESS_TOKEN_KEY, accessToken);
  if (refreshToken) {
    localStorage.setItem(REFRESH_TOKEN_KEY, refreshToken);
  }
}

export function clearTokens(): void {
  currentAccess = null;
  adminAccess = null;
  localStorage.removeItem('vinylvault_recommendations');
  Object.keys(sessionStorage).filter(key => key.startsWith('vinylvault_recommendations_')).forEach(key => sessionStorage.removeItem(key));
  localStorage.removeItem(ACCESS_TOKEN_KEY);
  localStorage.removeItem(REFRESH_TOKEN_KEY);
  localStorage.removeItem(ORIGINAL_ADMIN_TOKEN_KEY);
}

export function isTokenExpired(token: string): boolean {
  try {
    const payload = JSON.parse(atob(token.split('.')[1]));
    const exp = payload.exp * 1000; // Convert to milliseconds
    return Date.now() >= exp;
  } catch {
    return true;
  }
}

// Impersonation token management
export function getOriginalAdminToken(): string | null {
  return adminAccess;
}

export function setOriginalAdminToken(token: string): void {
  adminAccess = token;
  localStorage.removeItem(ORIGINAL_ADMIN_TOKEN_KEY);
}

export function clearOriginalAdminToken(): void {
  adminAccess = null;
  localStorage.removeItem(ORIGINAL_ADMIN_TOKEN_KEY);
}

export function isImpersonating(): boolean {
  return !!getOriginalAdminToken();
}

// Session-expired notice: set right before a forced logout redirect (a full
// page navigation, which destroys any in-memory toast) and consumed once by
// the login page so the user gets a clear explanation instead of a silent
// disconnect.
export function flagSessionExpired(): void {
  localStorage.setItem(SESSION_EXPIRED_FLAG_KEY, '1');
}

export function consumeSessionExpiredFlag(): boolean {
  const wasFlagged = localStorage.getItem(SESSION_EXPIRED_FLAG_KEY) === '1';
  if (wasFlagged) {
    localStorage.removeItem(SESSION_EXPIRED_FLAG_KEY);
  }
  return wasFlagged;
}
