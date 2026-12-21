import { useEffect } from 'react';
import apiClient from '@/shared/api/client';

// The server owns the queue. Closing a tab only pauses this consumer.
export function wakePreviews(): void {
  window.dispatchEvent(new Event('vinylvault:previews'));
}

export function usePreviewQueue(userId?: number): void {
  useEffect(() => {
    if (!userId) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let running = false;
    let wakeRequested = false;
    const controller = new AbortController();
    const schedule = (seconds: number) => {
      if (timer || controller.signal.aborted) return;
      timer = setTimeout(processBatch, seconds * 1000);
    };
    const processBatch = async () => {
      timer = undefined;
      if (controller.signal.aborted) return;
      if (document.hidden || !navigator.onLine) {
        wakeRequested = true;
        return;
      }
      running = true;
      wakeRequested = false;
      try {
        const { data } = await apiClient.post<{ pending: boolean; delay: number }>(
          '/api/vinyls/previews/process', {}, { signal: controller.signal }
        );
        if (data.pending || wakeRequested) schedule(Math.max(12, data.delay || 12));
      } catch {
        // Resume on the next explicit wake or on the next session.
      } finally {
        running = false;
      }
    };
    const wake = () => {
      if (running) wakeRequested = true;
      else schedule(5);
    };
    const resume = () => {
      if (wakeRequested && !document.hidden && navigator.onLine) wake();
    };
    window.addEventListener('vinylvault:previews', wake);
    window.addEventListener('online', resume);
    document.addEventListener('visibilitychange', resume);
    return () => {
      controller.abort();
      clearTimeout(timer);
      window.removeEventListener('vinylvault:previews', wake);
      window.removeEventListener('online', resume);
      document.removeEventListener('visibilitychange', resume);
    };
  }, [userId]);
}
