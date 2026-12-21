import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { VinylCard } from '@/modules/collection/components/VinylCard';
import { RecordStatus, VinylCondition } from '@/shared/types/vinyl';
import type { VinylRecord } from '@/shared/types/vinyl';

const mockVinyl: VinylRecord = {
  id: 1,
  title: 'Abbey Road',
  artist: 'The Beatles',
  year: 1969,
  genre: 'Rock',
  status: RecordStatus.OWNED,
  condition: VinylCondition.VERY_GOOD_PLUS,
  coverUrl: 'https://example.com/cover.jpg',
  estimatedPrice: 150,
  paidPrice: 45,
  addedDate: '2024-01-15T10:30:00Z',
  tracks: [],
};

describe('VinylCard', () => {
  const mockOnView = vi.fn();
  const mockOnDelete = vi.fn();
  const mockOnToggleStatus = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders vinyl information correctly', () => {
    render(
      <VinylCard
        record={mockVinyl}
        onView={mockOnView}
        onDelete={mockOnDelete}
        onToggleStatus={mockOnToggleStatus}
      />
    );

    expect(screen.getByText('Abbey Road')).toBeInTheDocument();
    expect(screen.getByText('The Beatles')).toBeInTheDocument();
    expect(screen.getByText('1969')).toBeInTheDocument();
    expect(screen.getByText('150 €')).toBeInTheDocument();
    expect(screen.getByText('45 €')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Data provided by Discogs.' })).not.toBeInTheDocument();
  });

  it('links to the Discogs release without opening the collection record', () => {
    render(<VinylCard record={{ ...mockVinyl, discogsId: 12345 }} onView={mockOnView} />);

    const credit = screen.getByRole('link', { name: 'Data provided by Discogs.' });
    expect(credit).toHaveAttribute('href', 'https://www.discogs.com/release/12345');
    expect(credit.getAttribute('rel')).not.toContain('nofollow');
    fireEvent.click(credit);

    expect(mockOnView).not.toHaveBeenCalled();
  });

  it('displays the correct condition label', () => {
    render(
      <VinylCard
        record={mockVinyl}
        onView={mockOnView}
        onDelete={mockOnDelete}
        onToggleStatus={mockOnToggleStatus}
      />
    );

    expect(screen.getByText('Très Bon+ (VG+)')).toBeInTheDocument();
  });

  it('displays genre tag', () => {
    render(
      <VinylCard
        record={mockVinyl}
        onView={mockOnView}
        onDelete={mockOnDelete}
        onToggleStatus={mockOnToggleStatus}
      />
    );

    expect(screen.getByText('Rock')).toBeInTheDocument();
  });

  it('calls onToggleStatus when status button is clicked', () => {
    render(
      <VinylCard
        record={mockVinyl}
        onView={mockOnView}
        onDelete={mockOnDelete}
        onToggleStatus={mockOnToggleStatus}
      />
    );

    const statusButton = screen.getByTitle('Déplacer vers souhaits');
    fireEvent.click(statusButton);

    expect(mockOnToggleStatus).toHaveBeenCalledWith(1);
  });

  it('handles vinyl without prices', () => {
    const vinylWithoutPrices: VinylRecord = {
      ...mockVinyl,
      estimatedPrice: undefined,
      paidPrice: undefined,
    };

    render(
      <VinylCard
        record={vinylWithoutPrices}
        onView={mockOnView}
        onDelete={mockOnDelete}
        onToggleStatus={mockOnToggleStatus}
      />
    );

    expect(screen.queryByText(/€/)).not.toBeInTheDocument();
  });

  it('handles vinyl without year', () => {
    const vinylWithoutYear: VinylRecord = {
      ...mockVinyl,
      year: undefined,
    };

    render(
      <VinylCard
        record={vinylWithoutYear}
        onView={mockOnView}
        onDelete={mockOnDelete}
        onToggleStatus={mockOnToggleStatus}
      />
    );

    expect(screen.getByText('N/A')).toBeInTheDocument();
  });

  it('shows correct status icon for wishlist items', () => {
    const wishlistVinyl: VinylRecord = {
      ...mockVinyl,
      status: RecordStatus.WISHLIST,
    };

    render(
      <VinylCard
        record={wishlistVinyl}
        onView={mockOnView}
        onDelete={mockOnDelete}
        onToggleStatus={mockOnToggleStatus}
      />
    );

    expect(screen.getByTitle('Marquer comme possédé')).toBeInTheDocument();
  });
});
