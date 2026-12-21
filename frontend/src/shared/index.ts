// Shared API
export { default as apiClient, isApiError, getErrorMessage, createAbortConfig } from './api/client';

// Shared Auth
export { AuthProvider, useAuth } from './auth/AuthContext';
export { ProtectedRoute } from './auth/ProtectedRoute';
export { LoginForm } from './auth/LoginForm';
export { RegisterForm } from './auth/RegisterForm';
export { authApi } from './auth/authApi';

// Shared Subscription
export { SubscriptionProvider, useSubscription } from './subscription/SubscriptionContext';
export { subscriptionApi } from './subscription/subscriptionApi';
export { useSubscriptionInfo } from './subscription/useSubscriptionInfo';
export { default as FeatureGate } from './subscription/FeatureGate';
export { default as SubscriptionErrorModal } from './subscription/SubscriptionErrorModal';

// Shared UI
export { Toast } from './ui/Toast';
export { ErrorBoundary } from './ui/ErrorBoundary';
export { CookieBanner } from './ui/CookieBanner';
export { InstallPWA } from './ui/InstallPWA';
export { PWAPrompt } from './ui/PWAPrompt';
export { OfflineIndicator } from './ui/OfflineIndicator';

// Shared UI (additional)
export { default as AudioPlayer } from './ui/AudioPlayer';
export { PasswordStrengthMeter } from './ui/PasswordStrengthMeter';

// Shared Hooks
export { useOnlineStatus } from './hooks/useOnlineStatus';
export { usePWA } from './hooks/usePWA';
export { usePushNotifications } from './hooks/usePushNotifications';
export { useFocusTrap } from './hooks/useFocusTrap';

// Shared Types
export type {
  VinylRecord,
  Track,
  CollectionSpace,
  CreateSpaceRequest,
  UpdateSpaceRequest,
  MoveVinylRequest,
  CreateVinylRequest,
  UpdateVinylRequest,
  DuplicateCheckResponse,
  CollectionStats,
  PaginatedResponse,
  VinylFilters,
} from './types/vinyl';
export { RecordStatus, VinylCondition, ConditionLabels } from './types/vinyl';

export type { LoginCredentials, AuthTokens, AuthUser, AuthState } from './types/auth';

export type { User, SubscriptionTier, ChangePasswordRequest, CreateUserRequest } from './types/user';

export type { BlindTest, BlindTestRound, BlindTestPlayerGuess, CreateBlindTestRequest, BlindTestScoreRequest, UpdateBlindTestRequest, AddTeamRequest, AddPlayerRequest, BlindTestGameMode, BlindTestPlaylist, BlindTestStatus, BlindTestPlayer } from './types/blindTest';

export type { RecordShop, CreateRecordShopRequest, UpdateRecordShopRequest, ShopVisit, CreateShopVisitRequest, Recommendation } from './types/recordShop';

export { ShareLinkType, ShareScope } from './types/share';
export type { ShareLink, CreateShareLinkRequest, PublicShareData, ShowcaseConfig } from './types/share';

export { TicketStatus, TicketCategory } from './types/ticket';
export type { Ticket, TicketReply, CreateTicketRequest } from './types/ticket';

export type { VotePoll, CreateVotePollRequest, CastVoteRequest } from './types/votePoll';

export type { AdminUser, AdminStats, SubscriptionPlan } from './types/admin';

// Shared Utils
export {
  FEATURE_LABELS,
  FEATURE_LIMIT_MAP,
  ORDERED_FEATURE_KEYS,
  getFeatureValue,
  getPlanStyle,
} from './utils/planUtils';
export type { LimitKey } from './utils/planUtils';

export {
  getAccessToken,
  getRefreshToken,
  setTokens,
  clearTokens,
  isTokenExpired,
  getOriginalAdminToken,
  setOriginalAdminToken,
  clearOriginalAdminToken,
  isImpersonating,
} from './utils/tokenStorage';

export {
  generateStoreLinks,
  detectMediaType,
  parseMedia,
  sortMediaByPriority,
  getYouTubeVideoId,
  extractArtistAndTitle,
  extractBarcode,
} from './utils/storeUrls';
export type { StoreLink, MediaType, ParsedMedia } from './utils/storeUrls';

export { generateFingerprint } from './utils/fingerprint';
