import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { notify, subscribeToToasts } from '@/shared/ui/globalToast';

describe('globalToast', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(0);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('emits a toast event for a message', () => {
    const received: string[] = [];
    const unsubscribe = subscribeToToasts((detail) => received.push(detail.message));

    notify('hello', 'success');

    expect(received).toEqual(['hello']);
    unsubscribe();
  });

  it('deduplicates identical messages within the dedup window', () => {
    const received: string[] = [];
    const unsubscribe = subscribeToToasts((detail) => received.push(detail.message));

    notify('same');
    notify('same'); // dropped: within 4s window

    expect(received).toEqual(['same']);

    vi.setSystemTime(5000); // past the 4s window
    notify('same'); // allowed again

    expect(received).toEqual(['same', 'same']);
    unsubscribe();
  });

  it('does not grow the dedup map without bound', () => {
    const received: string[] = [];
    const unsubscribe = subscribeToToasts((detail) => received.push(detail.message));

    // Emit far more distinct messages than the internal cap (100), advancing
    // time so nothing is deduplicated away. Every one must still be delivered,
    // and the module must not leak/throw as the map is pruned and capped.
    for (let i = 0; i < 500; i++) {
      vi.setSystemTime(i * 10);
      notify(`message-${i}`);
    }

    expect(received).toHaveLength(500);

    // A previously-seen message whose entry was long evicted still emits again.
    vi.setSystemTime(1_000_000);
    notify('message-0');
    expect(received[received.length - 1]).toBe('message-0');

    unsubscribe();
  });
});
