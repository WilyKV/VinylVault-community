export interface AdminUser {
  id: number;
  email: string;
  displayName: string | null;
  roles: string[];
  isAdmin: boolean;
  subscriptionTier: string;
  subscriptionExpiresAt: string | null;
  customCollectionLimit: number | null;
  customWishlistLimit: number | null;
  customShareLinkLimit: number | null;
  customSubscriptionLabel: string | null;
  createdAt: string;
}

export interface UpdateUserSubscriptionRequest {
  tier: string;
  customLabel?: string | null;
}

export interface UpdateCustomLimitsRequest {
  collectionLimit?: number | null;
  wishlistLimit?: number | null;
  shareLinkLimit?: number | null;
}

export interface AuditLog {
  id: number;
  userId: number | null;
  userEmail: string | null;
  action: string;
  context: Record<string, unknown> | null;
  ipAddress: string | null;
  createdAt: string;
}

export interface AuditLogsListResponse {
  logs: AuditLog[];
  total: number;
  page: number;
  limit: number;
}

export interface Transaction {
  id: string;
  customer: string | null;
  amount: number;
  currency: string;
  status: string | null;
  created: number;
}

export interface TransactionsListResponse {
  transactions: Transaction[];
}

export interface ImpersonationResponse {
  token: string;
  user: AdminUser;
  impersonated_by: number;
}

export interface SubscriptionPlan {
  id: number;
  slug: string;
  name: string;
  description: string | null;
  collectionLimit: number;
  wishlistLimit: number;
  shareLinkLimit: number;
  features: string[];
  stripePriceId: string | null;
  isPublic: boolean;
  isActive: boolean;
  price: number | null;
  sortOrder: number;
  color: string | null;
  diggerNotebookLimit: number | null;
  blindTestWeeklyLimit: number | null;
  votePollWeeklyLimit: number | null;
  aiMonthlyBudgetCents: number | null;
  aiCreditsMonthly: number | null;
  createdAt: string;
}

export interface AdminStats {
  totalUsers: number;
  usersByTier: Record<string, number>;
  recentSignups: number;
}
