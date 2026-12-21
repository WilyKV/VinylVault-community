export interface LoginCredentials {
  email: string;
  password: string;
}

export interface AuthTokens {
  token: string;
  refreshToken?: string;
}

export interface AuthUser {
  id: number;
  email: string;
  displayName: string | null;
  roles: string[];
  isAdmin: boolean;
  isConnectedToDiscogs?: boolean;
  privateDeezerBetaEnabled?: boolean;
  subscriptionTier: 'free' | 'standard' | 'premium';
  subscriptionExpiresAt: string | null;
  isPremium: boolean;
  emailVerified: boolean;
}

export interface AuthState {
  isAuthenticated: boolean;
  isLoading: boolean;
  user: AuthUser | null;
}
