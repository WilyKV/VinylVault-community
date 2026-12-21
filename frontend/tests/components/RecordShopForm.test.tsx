import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { RecordShopForm } from '@/modules/digger/components/RecordShopForm';
import type { RecordShop } from '@/shared/types/recordShop';

// Mock the useGeocoding hook - functions must be stable references
// to avoid infinite re-render loops via useEffect dependencies
const stableGeocodeAddress = vi.fn();
const stableReverseGeocode = vi.fn();
vi.mock('@/modules/digger/hooks/useGeocoding', () => ({
  useGeocoding: () => ({
    geocodeAddress: stableGeocodeAddress,
    reverseGeocode: stableReverseGeocode,
    isGeocoding: false,
  }),
}));

// Mock the ShopVisitList component
vi.mock('@/modules/digger/components/ShopVisitList', () => ({
  ShopVisitList: () => <div data-testid="visit-list">Visits</div>,
}));

describe('RecordShopForm', () => {
  const mockOnSave = vi.fn().mockResolvedValue(undefined);
  const mockOnClose = vi.fn();
  const mockOnDelete = vi.fn().mockResolvedValue(undefined);

  const defaultProps = {
    isOpen: true,
    onClose: mockOnClose,
    shop: null as RecordShop | null,
    onSave: mockOnSave,
    onDelete: mockOnDelete,
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders form when open', () => {
    render(<RecordShopForm {...defaultProps} />);

    expect(screen.getByText(/Nouveau disquaire|Ajouter/i)).toBeInTheDocument();
  });

  it('does not render when closed', () => {
    render(<RecordShopForm {...defaultProps} isOpen={false} />);

    expect(screen.queryByText(/Nouveau disquaire|Ajouter/i)).not.toBeInTheDocument();
  });

  it('renders form with shop data for edit', () => {
    const shop: RecordShop = {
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
    };

    render(<RecordShopForm {...defaultProps} shop={shop} />);

    expect(screen.getByDisplayValue('Vinyl Paradise')).toBeInTheDocument();
    expect(screen.getByDisplayValue('Paris')).toBeInTheDocument();
  });

  it('calls onClose when close button is clicked', () => {
    render(<RecordShopForm {...defaultProps} />);

    // Find the close button (X icon button)
    const closeButtons = screen.getAllByRole('button');
    const xButton = closeButtons.find(btn => btn.querySelector('svg'));
    if (xButton) {
      fireEvent.click(xButton);
    }

    // onClose should have been called
    expect(mockOnClose).toHaveBeenCalled();
  });
});
