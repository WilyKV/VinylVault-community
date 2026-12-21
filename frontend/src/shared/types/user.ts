export type SubscriptionTier = 'free' | 'standard' | 'premium';

export interface User {
  id: number;
  email: string;
  displayName: string | null;
  roles: string[];
  isAdmin: boolean;
  createdAt?: string;
  discogsUsername?: string | null;
  isConnectedToDiscogs?: boolean;
  subscriptionTier: SubscriptionTier;
  subscriptionExpiresAt: string | null;
  isPremium: boolean;
}

export interface ChangePasswordRequest {
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
}

export interface CreateUserRequest {
  email: string;
  password: string;
  displayName?: string;
}
