/**
 * Route prefetchers — import paths must match exactly those used in React.lazy() calls
 * in main.tsx and AppLayout.tsx so Vite reuses the same chunk instead of creating a new one.
 */
export const routePrefetchers = {
  // Lazy routes from main.tsx
  stats: () => import('@/modules/stats/pages/StatsPageWrapper'),
  tools: () => import('@/modules/tools/pages/ToolsPageWrapper'),
  blindTest: () => import('@/modules/blind-test/pages/BlindTestPageWrapper'),
  votePoll: () => import('@/modules/vote-poll/pages/VotePollPageWrapper'),
  digger: () => import('@/modules/digger/pages/DiggerNotebook'),
  myPage: () => import('@/modules/personal-page/pages/PersonalPageWrapper'),
  admin: () => import('@/modules/admin/pages/AdminPanelWrapper'),
  contact: () => import('@/modules/contact/pages/ContactPage'),
  settings: () =>
    import('@/modules/settings/pages/ProfileSettings').then(m => ({ default: m.ProfileSettings })),
} as const;

export type PrefetchableRoute = keyof typeof routePrefetchers;
