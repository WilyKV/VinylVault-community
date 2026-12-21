import { useEffect, useRef } from 'react';
import { routePrefetchers } from '@/shared/utils/routePrefetchers';

/** Routes prefetched after browser idle (highest-traffic routes first). */
const IDLE_PREFETCH_ROUTES: (keyof typeof routePrefetchers)[] = [
  'stats',
  'tools',
  'blindTest',
];

function isSlowConnection(): boolean {
  const nav = navigator as Navigator & {
    connection?: { saveData?: boolean; effectiveType?: string };
  };
  const conn = nav.connection;
  if (!conn) return false;
  if (conn.saveData) return true;
  return conn.effectiveType === 'slow-2g' || conn.effectiveType === '2g';
}

/**
 * Prefetches the most-visited lazy routes once per session after browser idle.
 * Skips prefetch on Data Saver / slow connections.
 */
export function useRoutePrefetch(): void {
  const hasPrefetched = useRef(false);

  useEffect(() => {
    if (hasPrefetched.current || isSlowConnection()) return;

    const prefetch = () => {
      if (hasPrefetched.current) return;
      hasPrefetched.current = true;
      for (const route of IDLE_PREFETCH_ROUTES) {
        routePrefetchers[route]().catch(() => {});
      }
    };

    if (typeof requestIdleCallback !== 'undefined') {
      const id = requestIdleCallback(prefetch, { timeout: 3000 });
      return () => cancelIdleCallback(id);
    }

    // Safari fallback
    const id = setTimeout(prefetch, 300);
    return () => clearTimeout(id);
  }, []);
}
