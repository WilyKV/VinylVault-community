import type { ToastType } from './Toast';

export interface ToastEventDetail {
  id: number;
  message: string;
  type: ToastType;
}

const TOAST_EVENT_NAME = 'vinylvault:toast';
const DEDUP_WINDOW_MS = 4000;
// Hard cap so a long-lived session emitting many distinct messages can never
// grow the dedup Map without bound (each entry older than the dedup window is
// already dead weight; this is a belt-and-braces upper limit).
const MAX_DEDUP_ENTRIES = 100;

let nextId = 0;
const lastShownAt = new Map<string, number>();

/**
 * Drop dedup entries whose window has elapsed, then, if still over the cap,
 * evict the oldest-inserted keys. Map iteration order is insertion order, so
 * the first keys are the least recently (re)inserted.
 */
function pruneDedupMap(now: number): void {
  for (const [message, time] of lastShownAt) {
    if (now - time >= DEDUP_WINDOW_MS) {
      lastShownAt.delete(message);
    }
  }
  while (lastShownAt.size > MAX_DEDUP_ENTRIES) {
    const oldest = lastShownAt.keys().next().value;
    if (oldest === undefined) {
      break;
    }
    lastShownAt.delete(oldest);
  }
}

/**
 * Dispatch a global toast notification, deduplicated per message: identical
 * messages are dropped if one was already emitted within DEDUP_WINDOW_MS.
 * Safe to call from non-React modules (e.g. the axios client interceptor).
 */
export function notify(message: string, type: ToastType = 'error'): void {
  const now = Date.now();
  const lastTime = lastShownAt.get(message);
  if (lastTime !== undefined && now - lastTime < DEDUP_WINDOW_MS) {
    return;
  }
  pruneDedupMap(now);
  // Re-insert last so the freshest message sits at the tail of the Map.
  lastShownAt.delete(message);
  lastShownAt.set(message, now);

  const detail: ToastEventDetail = { id: nextId++, message, type };
  window.dispatchEvent(new CustomEvent<ToastEventDetail>(TOAST_EVENT_NAME, { detail }));
}

/** Subscribe to global toast events. Returns an unsubscribe function. */
export function subscribeToToasts(listener: (detail: ToastEventDetail) => void): () => void {
  const handler = (event: Event) => {
    listener((event as CustomEvent<ToastEventDetail>).detail);
  };
  window.addEventListener(TOAST_EVENT_NAME, handler);
  return () => window.removeEventListener(TOAST_EVENT_NAME, handler);
}
