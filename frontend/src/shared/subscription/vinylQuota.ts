import { isApiError } from '@/shared/api/client';

export function isVinylQuotaCode(code: string | undefined) {
  return code === 'collection_limit_reached' || code === 'wishlist_limit_reached';
}

export function isVinylQuotaError(error: unknown) {
  return isApiError(error) && isVinylQuotaCode(error.response?.data?.error);
}

export function getVinylSubscriptionError(error: unknown, discogsId?: number) {
  if (!isApiError(error)) return null;
  const data = error.response?.data;
  if (!data || (!isVinylQuotaCode(data.error) && data.error !== 'subscription_required')) return null;

  return { type: data.error, message: data.message, limit: data.limit, discogsId };
}
