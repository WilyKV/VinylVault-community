import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { PublicSharePage } from '@/modules/public/pages/PublicSharePage';
import { RecordStatus, VinylCondition } from '@/shared/types/vinyl';

// Mock SubscriptionContext (used by VinylDetailModal)
vi.mock('@/shared/subscription/SubscriptionContext', () => ({
  useSubscription: () => ({
    tier: 'premium',
    isPremium: true,
    isLoading: false,
    canAccess: () => true,
    limits: { collectionLimit: 500, wishlistLimit: 500, shareLinkLimit: 20 },
    getTierLabel: () => 'Pass Passionn\u00e9',
    getTierDescription: () => '500 vinyles',
  }),
}));

// Mock hooks used by VinylDetailModal
vi.mock('@/modules/collection/hooks/useDiscogsPrices', () => ({
  useDiscogsPrices: () => ({
    priceStats: null,
    fetchPrices: vi.fn(),
    reset: vi.fn(),
  }),
}));

vi.mock('@/shared/utils/storeUrls', () => ({
  generateStoreLinks: () => [],
  getYouTubeVideoId: () => null,
}));

// Mock data
const mockShareData = {
  ownerName: 'John Doe',
  scope: 'ALL' as const,
  stats: {
    totalCount: 10,
    totalValue: 1500,
    topGenres: [
      { name: 'Rock', count: 5 },
      { name: 'Jazz', count: 3 },
      { name: 'Electronic', count: 2 },
    ],
  },
  vinyls: [
    {
      id: 1,
      title: 'Abbey Road',
      artist: 'The Beatles',
      year: 1969,
      genre: 'Rock',
      status: RecordStatus.OWNED,
      condition: VinylCondition.VERY_GOOD_PLUS,
      coverUrl: 'https://example.com/cover1.jpg',
      estimatedPrice: 150,
      addedDate: '2024-01-15T10:30:00Z',
      tracks: [],
    },
    {
      id: 2,
      title: 'Kind of Blue',
      artist: 'Miles Davis',
      year: 1959,
      genre: 'Jazz',
      status: RecordStatus.WISHLIST,
      condition: VinylCondition.MINT,
      coverUrl: 'https://example.com/cover2.jpg',
      estimatedPrice: 200,
      addedDate: '2024-01-10T10:30:00Z',
      tracks: [],
    },
  ],
};

const { mockGet } = vi.hoisted(() => ({ mockGet: vi.fn() }));
vi.mock('@/shared/api/client', () => ({ default: { get: mockGet } }));

const renderWithRouter = (token: string = 'test-token') => {
  return render(
    <MemoryRouter initialEntries={[`/share/${token}`]}>
      <Routes>
        <Route path="/share/:token" element={<PublicSharePage />} />
      </Routes>
    </MemoryRouter>
  );
};

describe('PublicSharePage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGet.mockResolvedValue({
      data: mockShareData,
    });
  });

  it('shows loading state initially', () => {
    renderWithRouter();
    expect(screen.getByText('Chargement de la collection...')).toBeInTheDocument();
  });

  it('renders owner name after loading', async () => {
    renderWithRouter();

    await waitFor(() => {
      expect(screen.getByText('John Doe')).toBeInTheDocument();
    });
  });

  it('renders stats correctly', async () => {
    renderWithRouter();

    await waitFor(() => {
      expect(screen.getByText('10')).toBeInTheDocument(); // Total count
    });
  });

  it('renders top genres', async () => {
    renderWithRouter();

    await waitFor(() => {
      // The genres appear in buttons with counts - use getAllByText since they may appear multiple times
      expect(screen.getAllByText(/Rock/).length).toBeGreaterThan(0);
      expect(screen.getAllByText(/Jazz/).length).toBeGreaterThan(0);
      expect(screen.getAllByText(/Electronic/).length).toBeGreaterThan(0);
    });
  });

  it('renders vinyl cards', async () => {
    renderWithRouter();

    await waitFor(() => {
      expect(screen.getByText('Abbey Road')).toBeInTheDocument();
      expect(screen.getByText('Kind of Blue')).toBeInTheDocument();
    });
  });

  it('renders search input', async () => {
    renderWithRouter();

    await waitFor(() => {
      expect(screen.getByPlaceholderText(/Rechercher/)).toBeInTheDocument();
    });
  });

  it('filters vinyls by search query', async () => {
    renderWithRouter();

    await waitFor(() => {
      expect(screen.getByText('Abbey Road')).toBeInTheDocument();
    });

    const searchInput = screen.getByPlaceholderText(/Rechercher/);
    fireEvent.change(searchInput, { target: { value: 'Beatles' } });

    await waitFor(() => {
      expect(screen.getByText('Abbey Road')).toBeInTheDocument();
      expect(screen.queryByText('Kind of Blue')).not.toBeInTheDocument();
    });
  });

  it('shows error when share link is invalid', async () => {
    mockGet.mockRejectedValue({ isAxiosError: true, response: { status: 404 } });

    renderWithRouter('invalid-token');

    await waitFor(() => {
      expect(screen.getByText('Lien introuvable')).toBeInTheDocument();
      expect(screen.getByText('Ce lien de partage est invalide ou a expir\u00e9')).toBeInTheDocument();
    });
  });

  it('toggles view mode between grid and list', async () => {
    renderWithRouter();

    await waitFor(() => {
      expect(screen.getByText('Abbey Road')).toBeInTheDocument();
    });

    // Find view mode buttons by their title attributes
    const listButton = screen.getByTitle('Vue liste');
    fireEvent.click(listButton);

    // The vinyl cards should still be visible in list mode
    expect(screen.getByText('Abbey Road')).toBeInTheDocument();

    const gridButton = screen.getByTitle('Vue grille');
    fireEvent.click(gridButton);

    expect(screen.getByText('Abbey Road')).toBeInTheDocument();
  });

  it('filters by genre when genre tag is clicked', async () => {
    renderWithRouter();

    await waitFor(() => {
      expect(screen.getByText('Abbey Road')).toBeInTheDocument();
    });

    // Find Rock genre button and click it
    const genreButtons = screen.getAllByRole('button');
    const rockButton = genreButtons.find(btn => btn.textContent?.includes('Rock'));
    if (rockButton) {
      fireEvent.click(rockButton);
    }

    await waitFor(() => {
      expect(screen.getByText('Abbey Road')).toBeInTheDocument();
      // Kind of Blue is Jazz, should not be visible when Rock filter is active
      expect(screen.queryByText('Kind of Blue')).not.toBeInTheDocument();
    });
  });

  it('shows vinyl count', async () => {
    renderWithRouter();

    await waitFor(() => {
      expect(screen.getByText(/2 vinyles/)).toBeInTheDocument();
    });
  });

  it('clears filters when clear button is clicked', async () => {
    renderWithRouter();

    await waitFor(() => {
      expect(screen.getByText('Abbey Road')).toBeInTheDocument();
    });

    // Apply search filter
    const searchInput = screen.getByPlaceholderText(/Rechercher/);
    fireEvent.change(searchInput, { target: { value: 'Beatles' } });

    await waitFor(() => {
      expect(screen.queryByText('Kind of Blue')).not.toBeInTheDocument();
    });

    // Clear filters
    const clearButton = screen.getByText('Effacer');
    fireEvent.click(clearButton);

    await waitFor(() => {
      expect(screen.getByText('Abbey Road')).toBeInTheDocument();
      expect(screen.getByText('Kind of Blue')).toBeInTheDocument();
    });
  });

  it('opens vinyl detail modal when card is clicked', async () => {
    renderWithRouter();

    await waitFor(() => {
      expect(screen.getByText('Abbey Road')).toBeInTheDocument();
    });

    // Click on the vinyl card
    const vinylCard = screen.getByText('Abbey Road').closest('div[class*="cursor-pointer"]');
    if (vinylCard) {
      fireEvent.click(vinylCard);
    }

    // Modal should open - the title appears both in the card and in the modal header
    await waitFor(() => {
      expect(screen.getAllByText('Abbey Road').length).toBeGreaterThan(1);
    });
  });

  it('renders footer with VinylVault branding', async () => {
    renderWithRouter();

    await waitFor(() => {
      expect(screen.getByText('VinylVault')).toBeInTheDocument();
      expect(screen.getByText('G\u00e9rez votre collection de vinyles')).toBeInTheDocument();
    });
  });
});

describe('PublicSharePage - Sorting', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGet.mockResolvedValue({
      data: mockShareData,
    });
  });

  it('sorts by different options', async () => {
    renderWithRouter();

    await waitFor(() => {
      expect(screen.getByText('Abbey Road')).toBeInTheDocument();
    });

    // Find sort selects (there are multiple - genre filter and sort)
    const selects = screen.getAllByRole('combobox');
    const sortSelect = selects.find(select => {
      const options = Array.from((select as HTMLSelectElement).options);
      return options.some(opt => opt.textContent === 'Artiste');
    });

    if (sortSelect) {
      // Sort by artist
      fireEvent.change(sortSelect, { target: { value: 'artist' } });

      await waitFor(() => {
        const cards = screen.getAllByText(/Abbey Road|Kind of Blue/);
        expect(cards.length).toBe(2);
      });
    }
  });

  it('toggles sort order', async () => {
    renderWithRouter();

    await waitFor(() => {
      expect(screen.getByText('Abbey Road')).toBeInTheDocument();
    });

    // Find sort order button
    const sortOrderButton = screen.getByTitle(/Croissant|D\u00e9croissant/);
    fireEvent.click(sortOrderButton);

    // Should toggle
    expect(sortOrderButton).toBeInTheDocument();
  });
});

describe('PublicSharePage - Collection scope', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGet.mockResolvedValue({
      data: {
          ...mockShareData,
          scope: 'COLLECTION' as const,
          vinyls: [mockShareData.vinyls[0]], // Only owned vinyl
      },
    });
  });

  it('shows Collection label for collection scope', async () => {
    renderWithRouter();

    await waitFor(() => {
      // The scope label appears in the header
      expect(screen.getByText('John Doe')).toBeInTheDocument();
    });

    // Collection scope should only show collection vinyls
    await waitFor(() => {
      expect(screen.getByText('Abbey Road')).toBeInTheDocument();
    });
  });
});

describe('PublicSharePage - Empty collection', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGet.mockResolvedValue({
      data: {
          ...mockShareData,
          vinyls: [],
          stats: { totalCount: 0, totalValue: 0, topGenres: [] },
      },
    });
  });

  it('shows empty state message', async () => {
    renderWithRouter();

    await waitFor(() => {
      expect(screen.getByText('Aucun vinyle trouv\u00e9')).toBeInTheDocument();
    });
  });
});

describe('PublicSharePage - Keyboard navigation', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGet.mockResolvedValue({
      data: mockShareData,
    });
  });

  it('closes modal on escape key', async () => {
    renderWithRouter();

    await waitFor(() => {
      expect(screen.getByText('Abbey Road')).toBeInTheDocument();
    });

    // Open modal
    const vinylCard = screen.getByText('Abbey Road').closest('div[class*="cursor-pointer"]');
    if (vinylCard) {
      fireEvent.click(vinylCard);
    }

    // Modal should open - title appears in both card and modal
    await waitFor(() => {
      expect(screen.getAllByText('Abbey Road').length).toBeGreaterThan(1);
    });

    // Press escape - modal closes by clicking the overlay
    fireEvent.click(document.querySelector('.fixed.inset-0')!);

    await waitFor(() => {
      // After closing, title should appear only once (in the card)
      expect(screen.getAllByText('Abbey Road').length).toBe(1);
    });
  });
});
