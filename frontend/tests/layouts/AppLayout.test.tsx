import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { AppLayout } from '@/layouts/AppLayout';

// ---------------------------------------------------------------------------
// Mock all heavy hooks and context dependencies so the layout renders in tests
// ---------------------------------------------------------------------------

vi.mock('@/shared/auth/AuthContext', () => ({
  useAuth: () => ({
    user: { displayName: 'Kevin', email: 'kevin@example.com', emailVerified: true, subscriptionTier: 'free', isPremium: false },
    isImpersonating: false,
    stopImpersonation: vi.fn(),
  }),
}));

vi.mock('@/shared/subscription/SubscriptionContext', () => ({
  useSubscription: () => ({
    tier: 'free',
    isPremium: false,
    getTierLabel: (t: string) => t,
    remainingTrialsCount: 3,
    trialStatus: null,
  }),
}));

vi.mock('@/contexts/ModalContext', () => ({
  useModal: () => ({
    openModal: vi.fn(),
    closeModal: vi.fn(),
    isModalOpen: vi.fn(() => false),
    editingVinyl: null,
    setEditingVinyl: vi.fn(),
    selectedVinyl: null,
    setSelectedVinyl: vi.fn(),
    activeBlindTestId: null,
    setActiveBlindTestId: vi.fn(),
    finishedBlindTest: null,
    setFinishedBlindTest: vi.fn(),
    selectedTrendingReleaseId: undefined,
    setSelectedTrendingReleaseId: vi.fn(),
    showToast: vi.fn(),
    subscriptionError: null,
    setSubscriptionError: vi.fn(),
    votePollRefreshTrigger: 0,
    triggerVotePollRefresh: vi.fn(),
  }),
}));

const { mockCatalogueStatus, mockChangeMembership } = vi.hoisted(() => ({
  mockCatalogueStatus: vi.fn(),
  mockChangeMembership: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('@/contexts/VinylDataContext', () => ({
  useVinylData: () => ({
    vinyls: [],
    createVinyl: vi.fn(),
    updateVinyl: vi.fn(),
    deleteVinyl: vi.fn(),
    toggleStatus: vi.fn(),
    fetchStats: vi.fn(),
    discogsToken: '',
    catalogueStatus: mockCatalogueStatus(),
    refetchCatalogueStatus: vi.fn(),
    changeCatalogueMembership: mockChangeMembership,
  }),
}));

vi.mock('@/modules/collection/hooks/useVinyls', () => ({
  useVinyls: () => ({
    vinyls: [],
    isLoading: false,
    fetchVinyls: vi.fn(),
    createVinyl: vi.fn(),
    updateVinyl: vi.fn(),
    deleteVinyl: vi.fn(),
    toggleStatus: vi.fn(),
  }),
}));

vi.mock('@/modules/stats/hooks/useStats', () => ({
  useStats: () => ({
    stats: null,
    fetchStats: vi.fn(),
  }),
}));

vi.mock('@/modules/dashboard/hooks/useDiscogsTrending', () => ({
  useDiscogsTrending: () => ({
    trendingReleases: [],
    isLoading: false,
    error: null,
    refresh: vi.fn(),
  }),
}));

vi.mock('@/modules/dashboard/hooks/useDiscogsRecommendations', () => ({
  useDiscogsRecommendations: () => ({
    recommendations: [],
    isLoading: false,
    error: null,
    refresh: vi.fn(),
  }),
}));

vi.mock('@/modules/collection/api/vinylApi', () => ({
  vinylApi: { enrichDeezer: vi.fn(() => Promise.resolve({ enriched: 0 })) },
}));

vi.mock('@/shared/api/client', () => ({
  default: { post: vi.fn(() => Promise.resolve()) },
  isApiError: vi.fn(() => false),
}));

vi.mock('@/shared/hooks/useRoutePrefetch', () => ({
  useRoutePrefetch: () => undefined,
}));

vi.mock('@/shared/utils/routePrefetchers', () => ({
  routePrefetchers: {},
}));

// Stub all modal/overlay components to lightweight no-ops
vi.mock('@/modules/collection/components/AddVinylModal', () => ({ AddVinylModal: () => null }));
vi.mock('@/modules/collection/components/ScanVinylModal', () => ({ ScanVinylModal: () => null }));
vi.mock('@/modules/collection/components/VinylDetailModal', () => ({ VinylDetailModal: () => null }));
vi.mock('@/modules/personal-page/components/ShareLinkManager', () => ({ ShareLinkManager: () => null }));
vi.mock('@/shared/subscription/SubscriptionErrorModal', () => ({ default: () => null }));
vi.mock('@/shared/ui/Toast', () => ({ Toast: () => null }));
vi.mock('@/shared/ui/CookieBanner', () => ({ CookieBanner: () => null }));
vi.mock('@/shared/ui/InstallPWA', () => ({ InstallPWA: () => null }));
vi.mock('@/shared/ui/PWAPrompt', () => ({ PWAPrompt: () => null }));
vi.mock('@/shared/ui/OfflineIndicator', () => ({ OfflineIndicator: () => null }));

// Lazy components — stubbed via factory to match React.lazy() dynamic import shape
vi.mock('@/modules/blind-test/components/BlindTestSetup', () => ({ BlindTestSetup: () => null }));
vi.mock('@/modules/blind-test/components/BlindTestGame', () => ({ BlindTestGame: () => null }));
vi.mock('@/modules/blind-test/components/BlindTestResults', () => ({ BlindTestResults: () => null }));
vi.mock('@/modules/vote-poll/components/VotePollSetup', () => ({ VotePollSetup: () => null }));
vi.mock('@/modules/collection/components/MassAddVinylModal', () => ({ MassAddVinylModal: () => null }));
vi.mock('@/modules/ai-chat/components/AiChatModal', () => ({ AiChatModal: () => null }));
vi.mock('@/modules/personal-page/components/SocialShareGenerator', () => ({ default: () => null }));

// New components expected in the header after GREEN phase refactor.
// Mocked here so that once AppLayout imports them the test infrastructure resolves them.
// These mocks use Vitest's automatic hoisting — they will NOT fail even if the real
// module doesn't exist yet because vi.mock replaces the module before any import.
vi.mock('@/shared/ui/UserAvatarMenu', () => ({
  UserAvatarMenu: () => React.createElement('div', { 'data-testid': 'user-avatar-menu' }, 'Avatar'),
}));

// ---------------------------------------------------------------------------

describe('AppLayout — bottom navigation', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('should have exactly five items in the bottom navigation', () => {
    // Arrange + Act
    render(
      <MemoryRouter initialEntries={['/collection']}>
        <AppLayout />
      </MemoryRouter>
    );

    // Assert — the bottom <nav> contains the central scan button + 4 text nav buttons = 5 total
    const nav = screen.getByRole('navigation');
    const navButtons = within(nav).getAllByRole('button');
    expect(navButtons).toHaveLength(5);
  });

  it('should display Accueil in the bottom navigation', () => {
    // Arrange + Act
    render(
      <MemoryRouter initialEntries={['/']}>
        <AppLayout />
      </MemoryRouter>
    );

    // Assert
    const nav = screen.getByRole('navigation');
    expect(within(nav).getByText('Accueil')).toBeInTheDocument();
  });

  it('should display Collection in the bottom navigation', () => {
    // Arrange + Act
    render(
      <MemoryRouter initialEntries={['/']}>
        <AppLayout />
      </MemoryRouter>
    );

    // Assert
    const nav = screen.getByRole('navigation');
    expect(within(nav).getByText('Collection')).toBeInTheDocument();
  });

  it('should display Scanner in the bottom navigation', () => {
    // Arrange + Act
    render(
      <MemoryRouter initialEntries={['/']}>
        <AppLayout />
      </MemoryRouter>
    );

    // Assert
    const nav = screen.getByRole('navigation');
    expect(within(nav).getByText('Scanner')).toBeInTheDocument();
  });

  it('should display Wishlist in the bottom navigation', () => {
    // Arrange + Act
    render(
      <MemoryRouter initialEntries={['/']}>
        <AppLayout />
      </MemoryRouter>
    );

    // Assert
    const nav = screen.getByRole('navigation');
    // Accept "Wishlist" or "Souhaits" (current label)
    expect(within(nav).getByText(/wishlist|souhaits/i)).toBeInTheDocument();
  });

  it('should display Plus in the bottom navigation', () => {
    // Arrange + Act
    render(
      <MemoryRouter initialEntries={['/']}>
        <AppLayout />
      </MemoryRouter>
    );

    // Assert
    const nav = screen.getByRole('navigation');
    expect(within(nav).getByText('Plus')).toBeInTheDocument();
  });

  it('should NOT contain Outils in the bottom navigation', () => {
    // Arrange + Act
    render(
      <MemoryRouter initialEntries={['/']}>
        <AppLayout />
      </MemoryRouter>
    );

    // Assert — Outils moved to UserAvatarMenu dropdown
    const nav = screen.getByRole('navigation');
    expect(within(nav).queryByText('Outils')).not.toBeInTheDocument();
  });

  it('should NOT contain Ma Page in the bottom navigation', () => {
    // Arrange + Act
    render(
      <MemoryRouter initialEntries={['/']}>
        <AppLayout />
      </MemoryRouter>
    );

    // Assert — Ma Page moved to UserAvatarMenu dropdown
    const nav = screen.getByRole('navigation');
    expect(within(nav).queryByText('Ma Page')).not.toBeInTheDocument();
  });

  it('should NOT contain Plans in the bottom navigation', () => {
    // Arrange + Act
    render(
      <MemoryRouter initialEntries={['/']}>
        <AppLayout />
      </MemoryRouter>
    );

    // Assert — Members have no plan navigation
    const nav = screen.getByRole('navigation');
    expect(within(nav).queryByText('Plans')).not.toBeInTheDocument();
  });

  it('should NOT contain Contact in the bottom navigation', () => {
    // Arrange + Act
    render(
      <MemoryRouter initialEntries={['/']}>
        <AppLayout />
      </MemoryRouter>
    );

    // Assert — Contact moved to UserAvatarMenu dropdown
    const nav = screen.getByRole('navigation');
    expect(within(nav).queryByText('Contact')).not.toBeInTheDocument();
  });
});

describe('AppLayout — header', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });



  it('should contain the UserAvatarMenu component in the header', () => {
    // Arrange + Act
    render(
      <MemoryRouter initialEntries={['/']}>
        <AppLayout />
      </MemoryRouter>
    );

    // Assert
    const header = screen.getByRole('banner');
    expect(within(header).getByTestId('user-avatar-menu')).toBeInTheDocument();
  });


  it('should contain the VinylVault logo link in the header', () => {
    // Arrange + Act
    render(
      <MemoryRouter initialEntries={['/collection']}>
        <AppLayout />
      </MemoryRouter>
    );

    // Assert
    const header = screen.getByRole('banner');
    expect(within(header).getByText('VinylVault')).toBeInTheDocument();
  });

});
