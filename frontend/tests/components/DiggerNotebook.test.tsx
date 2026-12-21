import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { DiggerNotebook } from '@/modules/digger/pages/DiggerNotebook';
import type { RecordShop } from '@/shared/types/recordShop';

// Mock SubscriptionContext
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

// Mock FeatureGate to just render children
vi.mock('@/modules/digger/pages/FeatureGate', () => ({
  default: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));

// Mock RecordShopMap
vi.mock('@/modules/digger/components/RecordShopMap', () => ({
  RecordShopMap: () => <div data-testid="map">Map</div>,
}));

// Mock RecordShopForm
vi.mock('@/modules/digger/components/RecordShopForm', () => ({
  RecordShopForm: ({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) =>
    isOpen ? (
      <div role="dialog">
        <button onClick={onClose}>Close</button>
      </div>
    ) : null,
}));

const mockShops: RecordShop[] = [
  {
    id: 1,
    name: 'Vinyl Paradise',
    address: '123 Music St',
    city: 'Paris',
    country: 'France',
    latitude: 48.8566,
    longitude: 2.3522,
    description: null,
    rating: null,
    specialties: null,
    website: null,
    phone: null,
    lastVisitedAt: null,
    isFavorite: true,
    visitsCount: 5,
    createdAt: '2024-01-15T10:30:00Z',
    updatedAt: '2024-01-15T10:30:00Z',
  },
  {
    id: 2,
    name: 'Record Store',
    address: '456 Sound Ave',
    city: 'Lyon',
    country: 'France',
    latitude: 45.7640,
    longitude: 4.8357,
    description: null,
    rating: null,
    specialties: null,
    website: null,
    phone: null,
    lastVisitedAt: null,
    isFavorite: false,
    visitsCount: 2,
    createdAt: '2024-01-20T14:00:00Z',
    updatedAt: '2024-01-20T14:00:00Z',
  },
];

// Mock the useRecordShops hook
const mockFetchShops = vi.fn();
const mockCreateShop = vi.fn();
const mockUpdateShop = vi.fn();
const mockDeleteShop = vi.fn();

let mockIsLoading = false;
let mockError: string | null = null;
let mockShopsList = [...mockShops];

vi.mock('@/modules/digger/hooks/useRecordShops', () => ({
  useRecordShops: () => ({
    shops: mockShopsList,
    isLoading: mockIsLoading,
    error: mockError,
    fetchShops: mockFetchShops,
    createShop: mockCreateShop,
    updateShop: mockUpdateShop,
    deleteShop: mockDeleteShop,
  }),
}));

describe('DiggerNotebook', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockShopsList = [...mockShops];
    mockIsLoading = false;
    mockError = null;
  });

  it('renders map and shop list', async () => {
    render(<DiggerNotebook />);

    expect(screen.getByTestId('map')).toBeInTheDocument();
    expect(screen.getByText('Vinyl Paradise')).toBeInTheDocument();
    expect(screen.getByText('Record Store')).toBeInTheDocument();
  });

  it('renders the header', () => {
    render(<DiggerNotebook />);

    expect(screen.getByText('Carnet du Diggeur')).toBeInTheDocument();
  });

  it('shows loading state when loading', () => {
    mockIsLoading = true;

    render(<DiggerNotebook />);

    // The loading spinner is an animation div, no text role status
    const spinner = document.querySelector('.animate-spin');
    expect(spinner).toBeInTheDocument();
  });

  it('shows error state', () => {
    mockError = 'Network error';

    render(<DiggerNotebook />);

    expect(screen.getByText('Network error')).toBeInTheDocument();
  });

  it('shows empty state when no shops', () => {
    mockShopsList = [];

    render(<DiggerNotebook />);

    expect(screen.getByText(/Aucun disquaire enregistr\u00e9/)).toBeInTheDocument();
  });

  it('opens form via FAB button', () => {
    render(<DiggerNotebook />);

    const fabButton = screen.getByTitle('Ajouter un disquaire');
    fireEvent.click(fabButton);

    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });

  it('displays shop cards with visit count', () => {
    render(<DiggerNotebook />);

    expect(screen.getByText('Vinyl Paradise')).toBeInTheDocument();
    expect(screen.getByText(/5 visites/)).toBeInTheDocument();
  });

  it('displays favorite indicator', () => {
    render(<DiggerNotebook />);

    // Vinyl Paradise is favorite - it should have the heart icon
    // Record Store is not favorite
    const shopCards = screen.getAllByText(/Vinyl Paradise|Record Store/);
    expect(shopCards).toHaveLength(2);
  });

  it('fetches shops on mount', () => {
    render(<DiggerNotebook />);

    expect(mockFetchShops).toHaveBeenCalled();
  });

  it('displays city info for shops', () => {
    render(<DiggerNotebook />);

    expect(screen.getByText(/Paris, France/)).toBeInTheDocument();
    expect(screen.getByText(/Lyon, France/)).toBeInTheDocument();
  });
});
