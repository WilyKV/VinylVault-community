import { vi } from 'vitest';

// @testing-library/react's asyncWrapper uses `jestFakeTimersAreEnabled()` which
// checks `typeof jest !== 'undefined'`. Vitest does not expose a global `jest`,
// so fake-timer detection fails and timeouts hang.
// Exposing `vi` as `jest` makes the detection work since sinon-fake-timers (used
// by Vitest) sets `setTimeout.clock`, which is what the check inspects.
(globalThis as unknown as Record<string, unknown>).jest = vi;
