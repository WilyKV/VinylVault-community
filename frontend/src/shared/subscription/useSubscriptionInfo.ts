import { useState, useEffect, useCallback } from 'react';
import { subscriptionApi, type SubscriptionInfo } from '@/shared/subscription/subscriptionApi';

export function useSubscriptionInfo() {
  const [info, setInfo] = useState<SubscriptionInfo | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const refresh = useCallback(async () => {
    try {
      const data = await subscriptionApi.getInfo();
      setInfo(data);
    } catch {
      // ignore
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  return { info, isLoading, refresh };
}
