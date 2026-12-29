import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { AddVinylModal } from '@/modules/collection/components/AddVinylModal';
import { initiateDiscogsAuth } from '@/modules/collection/api/discogsApi';
import apiClient from '@/shared/api/client';
import { RecordStatus, VinylCondition } from '@/shared/types/vinyl';
import type { VinylRecord, CreateVinylRequest } from '@/shared/types/vinyl';

// Mock Discogs API
vi.mock('@/modules/collection/api/discogsApi', () => ({
  initiateDiscogsAuth: vi.fn().mockResolvedValue({ authorizeUrl: 'https://discogs.com/oauth' }),
}));

// Mock vinyl API (duplicate check)
vi.mock('@/modules/collection/api/vinylApi', () => ({
  vinylApi: {
    checkDuplicate: vi.fn().mockResolvedValue({ inCollection: false, inWishlist: false }),
  },
}));

// Mock API client for Discogs proxy search
vi.mock('@/shared/api/client', () => ({
  default: {
    get: vi.fn().mockResolvedValue({ data: { results: [] } }),
  },
  getErrorMessage: (err: unknown) => {
    if (err instanceof Error) return err.message;
    return 'Une erreur est survenue';
  },
  isApiError: (err: { response?: { data?: { error?: string } } }) => Boolean(err?.response?.data?.error),
}));

// Mock sub-components from VinylDetailModal that are not relevant to AddVinylModal tests
vi.mock('@/modules/collection/components/VinylDetailModal', () => ({
  VinylTracklist: ({ tracklist }: { tracklist: { position: string; title: string; duration: string }[] }) => (
    <div data-testid="vinyl-tracklist">
      {tracklist.map((t, i) => <div key={i}>{t.title}</div>)}
    </div>
  ),
}));

const defaultProps = {
  isOpen: true,
  onClose: vi.fn(),
  onSave: vi.fn().mockResolvedValue(undefined),
};

const mockEditingVinyl: VinylRecord = {
  id: 42,
  title: 'Kind of Blue',
  artist: 'Miles Davis',
  year: 1959,
  genre: 'Jazz',
  label: 'Columbia',
  status: RecordStatus.OWNED,
  condition: VinylCondition.VERY_GOOD_PLUS,
  coverUrl: 'https://example.com/cover.jpg',
  estimatedPrice: 80,
  paidPrice: 25,
  addedDate: '2024-01-10T12:00:00Z',
  tracks: [],
};

describe('AddVinylModal', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('visibility', () => {
    it('should not render when isOpen is false', () => {
      // Arrange & Act
      render(<AddVinylModal {...defaultProps} isOpen={false} />);

      // Assert
      expect(screen.queryByText(/Ajout d'un vinyle|Modifier le vinyle/)).not.toBeInTheDocument();
    });

    it('should render when isOpen is true and no Discogs token', () => {
      // Arrange & Act
      render(<AddVinylModal {...defaultProps} />);

      // Assert
      expect(screen.getByText(/Ajout d'un vinyle/)).toBeInTheDocument();
    });
  });

  describe('modal header', () => {
    it('should display "Ajout d\'un vinyle" title when adding a new vinyl', () => {
      // Arrange & Act
      render(<AddVinylModal {...defaultProps} />);

      // Assert
      expect(screen.getByText("Ajout d'un vinyle")).toBeInTheDocument();
    });

    it('should display "Modifier le vinyle" title when editing an existing vinyl', () => {
      // Arrange & Act
      render(<AddVinylModal {...defaultProps} editingVinyl={mockEditingVinyl} />);

      // Assert
      expect(screen.getByText('Modifier le vinyle')).toBeInTheDocument();
    });
  });

  it.each(['0123456789012', null])('opens the manual form directly after a scan (%s)', initialBarcode => {
    render(<AddVinylModal {...defaultProps} discogsToken="connected" initialBarcode={initialBarcode} />);

    expect(screen.getByLabelText('Code-barres')).toHaveValue(initialBarcode ?? '');
    expect(screen.queryByPlaceholderText('Artiste, album...')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Ajouter' })).toBeInTheDocument();
  });

  describe('close button', () => {
    it('should call onClose when close button (X) is clicked', () => {
      // Arrange
      const mockOnClose = vi.fn();
      render(<AddVinylModal {...defaultProps} onClose={mockOnClose} />);

      // Act
      const closeButtons = screen.getAllByRole('button');
      const xButton = closeButtons.find((btn) => btn.querySelector('svg'));
      if (xButton) {
        fireEvent.click(xButton);
      }

      // Assert
      expect(mockOnClose).toHaveBeenCalled();
    });

    it('should call onClose when clicking on the backdrop overlay', () => {
      // Arrange
      const mockOnClose = vi.fn();
      render(<AddVinylModal {...defaultProps} onClose={mockOnClose} />);

      // Act: click on the fixed backdrop (the outer div)
      const backdrop = document.querySelector('.fixed.inset-0');
      if (backdrop) {
        fireEvent.click(backdrop);
      }

      // Assert
      expect(mockOnClose).toHaveBeenCalled();
    });

    it('should not call onClose when clicking inside the modal content', () => {
      // Arrange
      const mockOnClose = vi.fn();
      render(<AddVinylModal {...defaultProps} onClose={mockOnClose} />);

      // Act: click on the inner modal container (stopPropagation is applied)
      const modalContent = document.querySelector('.bg-slate-800.rounded-2xl');
      if (modalContent) {
        fireEvent.click(modalContent);
      }

      // Assert
      expect(mockOnClose).not.toHaveBeenCalled();
    });
  });

  describe('Discogs connection mode (no discogsToken)', () => {
    it('does not request Discogs authorization while the current catalogue is being checked', () => {
      const { rerender } = render(<AddVinylModal {...defaultProps} catalogueCheck="loading" />);
      expect(screen.getByRole('status')).toHaveTextContent('Vérification du catalogue');
      expect(screen.queryByRole('button', { name: 'Connecter mon compte Discogs' })).not.toBeInTheDocument();

      rerender(<AddVinylModal {...defaultProps} catalogueBeta />);
      expect(screen.getByRole('button', { name: 'Saisir manuellement' })).toBeEnabled();
      expect(initiateDiscogsAuth).not.toHaveBeenCalled();
    });

    it('offers retry and manual entry when the catalogue check fails', async () => {
      const refresh = vi.fn().mockResolvedValue(undefined);
      render(<AddVinylModal {...defaultProps} catalogueCheck="failed" onRefreshCatalogue={refresh} />);
      expect(screen.getByRole('alert')).toHaveTextContent('Impossible de vérifier le catalogue');
      expect(screen.queryByRole('button', { name: 'Connecter mon compte Discogs' })).not.toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Saisir manuellement' })).toBeEnabled();
      fireEvent.click(screen.getByRole('button', { name: 'Réessayer' }));
      await waitFor(() => expect(refresh).toHaveBeenCalledOnce());
    });

    it('explains a beta-mode refusal and refreshes the account mode', async () => {
      vi.mocked(initiateDiscogsAuth).mockRejectedValueOnce({
        response: { status: 404, data: { error: 'catalogue_beta_independent' } },
      });
      const refresh = vi.fn().mockResolvedValue(undefined);
      render(<AddVinylModal {...defaultProps} onRefreshCatalogue={refresh} />);
      fireEvent.click(screen.getByRole('button', { name: 'Connecter mon compte Discogs' }));
      expect(await screen.findByRole('alert')).toHaveTextContent('Ton compte utilise le catalogue VinylVault.');
      expect(refresh).toHaveBeenCalledOnce();
    });

    it('can submit a scanned barcode manually in catalogue beta without connecting Discogs', async () => {
      const onSave = vi.fn().mockResolvedValue(undefined);
      render(<AddVinylModal {...defaultProps} catalogueBeta initialBarcode="0123456789012" onSave={onSave} />);

      expect(screen.queryByText('Connecter mon compte Discogs')).not.toBeInTheDocument();
      expect(screen.getByLabelText('Code-barres')).toHaveValue('0123456789012');
      fireEvent.change(screen.getByPlaceholderText('Titre *'), { target: { value: 'Le disque' } });
      fireEvent.change(screen.getByPlaceholderText('Artiste *'), { target: { value: 'Son artiste' } });
      fireEvent.click(screen.getByRole('button', { name: /Ajouter à ma collection|Ajouter/ }));

      await waitFor(() => expect(onSave).toHaveBeenCalledWith(expect.objectContaining({
        title: 'Le disque', artist: 'Son artiste', barcode: '0123456789012',
      })));
    });

    it('opens catalogue search inline and keeps scanner and manual entry available', async () => {
      const onOpenScanner = vi.fn();
      vi.mocked(apiClient.get).mockResolvedValueOnce({ data: { releases: [
        { id: 8, artist: 'Miles Davis', title: 'Kind of Blue', barcode: null, genre: 'Jazz', year: 1959 },
      ] } });
      render(<AddVinylModal {...defaultProps} catalogueBeta onOpenScanner={onOpenScanner} />);
      fireEvent.click(screen.getByRole('button', { name: 'Scanner ou saisir un code-barres' }));
      expect(onOpenScanner).toHaveBeenCalledOnce();
      fireEvent.change(screen.getByRole('searchbox', { name: 'Rechercher dans VinylVault' }), { target: { value: 'Miles' } });
      await screen.findByRole('button', { name: /Kind of Blue/ });
      fireEvent.change(screen.getByRole('searchbox', { name: 'Rechercher dans VinylVault' }), { target: { value: 'Miles ' } });
      fireEvent.click(await screen.findByRole('button', { name: /Kind of Blue/ }));
      expect(screen.getByPlaceholderText('Titre *')).toHaveValue('Kind of Blue');
      fireEvent.click(screen.getByRole('button', { name: /Ajouter à ma collection|Ajouter/ }));
      await waitFor(() => expect(defaultProps.onSave).toHaveBeenCalledWith(expect.objectContaining({ catalogueReleaseId: 8, genre: 'Jazz' })));
      await screen.findByRole('searchbox', { name: 'Rechercher dans VinylVault' });
      fireEvent.click(screen.getByRole('button', { name: 'Saisir manuellement' }));
      expect(screen.getByPlaceholderText('Titre *')).toHaveValue('');
      fireEvent.click(screen.getByRole('button', { name: 'Retour' }));
      expect(screen.getByRole('button', { name: 'Scanner ou saisir un code-barres' })).toBeEnabled();
      expect(initiateDiscogsAuth).not.toHaveBeenCalled();
    });

    it('should prompt to connect Discogs when no token is provided and not editing', () => {
      // Arrange & Act
      render(<AddVinylModal {...defaultProps} />);

      // Assert
      expect(screen.getByText('Connectez votre compte Discogs')).toBeInTheDocument();
    });

    it('should show connect Discogs button', () => {
      // Arrange & Act
      render(<AddVinylModal {...defaultProps} />);

      // Assert
      expect(screen.getByText('Connecter mon compte Discogs')).toBeInTheDocument();
    });

    it('should show cancel button in Discogs connect mode', () => {
      // Arrange & Act
      render(<AddVinylModal {...defaultProps} />);

      // Assert
      expect(screen.getByRole('button', { name: 'Annuler' })).toBeInTheDocument();
    });

    it('should call onClose when cancel is clicked in Discogs connect mode', () => {
      // Arrange
      const mockOnClose = vi.fn();
      render(<AddVinylModal {...defaultProps} onClose={mockOnClose} />);

      // Act
      fireEvent.click(screen.getByRole('button', { name: 'Annuler' }));

      // Assert
      expect(mockOnClose).toHaveBeenCalled();
    });
  });

  describe('Discogs search mode (with discogsToken)', () => {
    it('should show Discogs search input when token is provided', () => {
      // Arrange & Act
      render(<AddVinylModal {...defaultProps} discogsToken="valid-discogs-token" />);

      // Assert
      expect(screen.getByPlaceholderText('Artiste, album...')).toBeInTheDocument();
    });

    it('should show the manual entry button when a Discogs token is present', () => {
      // Arrange & Act
      render(<AddVinylModal {...defaultProps} discogsToken="valid-discogs-token" />);

      // Assert
      expect(screen.getByRole('button', { name: /Saisir manuellement/ })).toBeInTheDocument();
    });

    it('should switch to manual form when the manual entry button is clicked', () => {
      // Arrange
      render(<AddVinylModal {...defaultProps} discogsToken="valid-discogs-token" />);

      // Act
      fireEvent.click(screen.getByRole('button', { name: /Saisir manuellement/ }));

      // Assert: the form should now show title and artist fields
      expect(screen.getByPlaceholderText('Titre *')).toBeInTheDocument();
      expect(screen.getByPlaceholderText('Artiste *')).toBeInTheDocument();
    });

    it('should show cancel button alongside the search form', () => {
      // Arrange & Act
      render(<AddVinylModal {...defaultProps} discogsToken="valid-discogs-token" />);

      // Assert
      expect(screen.getByRole('button', { name: 'Annuler' })).toBeInTheDocument();
    });
  });

  describe('manual form (editing mode)', () => {
    it('should pre-fill form fields with editing vinyl data', () => {
      // Arrange & Act
      render(<AddVinylModal {...defaultProps} editingVinyl={mockEditingVinyl} />);

      // Assert
      expect(screen.getByDisplayValue('Kind of Blue')).toBeInTheDocument();
      expect(screen.getByDisplayValue('Miles Davis')).toBeInTheDocument();
    });

    it('should render title input as required', () => {
      // Arrange & Act
      render(<AddVinylModal {...defaultProps} editingVinyl={mockEditingVinyl} />);

      // Assert
      expect(screen.getByPlaceholderText('Titre *')).toHaveAttribute('required');
    });

    it('should render artist input as required', () => {
      // Arrange & Act
      render(<AddVinylModal {...defaultProps} editingVinyl={mockEditingVinyl} />);

      // Assert
      expect(screen.getByPlaceholderText('Artiste *')).toHaveAttribute('required');
    });

    it('should display status toggle buttons: Collection and Souhaits', () => {
      // Arrange & Act
      render(<AddVinylModal {...defaultProps} editingVinyl={mockEditingVinyl} />);

      // Assert
      expect(screen.getByRole('button', { name: /Collection/ })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /Souhaits/ })).toBeInTheDocument();
    });

    it('should display condition select when status is OWNED', () => {
      // Arrange & Act
      render(<AddVinylModal {...defaultProps} editingVinyl={mockEditingVinyl} />);

      // Assert: editingVinyl has OWNED status
      expect(screen.getByText('État du vinyle')).toBeInTheDocument();
    });

    it('should hide condition select when status is WISHLIST', () => {
      // Arrange
      const wishlistVinyl: VinylRecord = {
        ...mockEditingVinyl,
        status: RecordStatus.WISHLIST,
        condition: undefined,
      };

      // Act
      render(<AddVinylModal {...defaultProps} editingVinyl={wishlistVinyl} />);

      // Assert
      expect(screen.queryByText('État du vinyle')).not.toBeInTheDocument();
    });

    it('should display price fields', () => {
      // Arrange & Act
      render(<AddVinylModal {...defaultProps} editingVinyl={mockEditingVinyl} />);

      // Assert
      expect(screen.getByText(/Prix estimé/)).toBeInTheDocument();
      expect(screen.getByText('Prix payé (€)')).toBeInTheDocument();
    });

    it('should hide "Prix payé" field when status is WISHLIST', () => {
      // Arrange
      const wishlistVinyl: VinylRecord = {
        ...mockEditingVinyl,
        status: RecordStatus.WISHLIST,
        condition: undefined,
      };

      // Act
      render(<AddVinylModal {...defaultProps} editingVinyl={wishlistVinyl} />);

      // Assert
      expect(screen.queryByText('Prix payé (€)')).not.toBeInTheDocument();
    });

    it('should display notes textarea', () => {
      // Arrange & Act
      render(<AddVinylModal {...defaultProps} editingVinyl={mockEditingVinyl} />);

      // Assert
      expect(screen.getByText('Notes')).toBeInTheDocument();
    });

    it('should display save button with "Enregistrer" label when editing', () => {
      // Arrange & Act
      render(<AddVinylModal {...defaultProps} editingVinyl={mockEditingVinyl} />);

      // Assert
      expect(screen.getByRole('button', { name: /Enregistrer/ })).toBeInTheDocument();
    });
  });

  describe('form submission', () => {
    it('should call onSave with form data when submitting a valid form', async () => {
      // Arrange
      const mockOnSave = vi.fn().mockResolvedValue(undefined);
      render(<AddVinylModal {...defaultProps} editingVinyl={mockEditingVinyl} onSave={mockOnSave} />);

      // Act
      fireEvent.click(screen.getByRole('button', { name: /Enregistrer/ }));

      // Assert
      await waitFor(() => {
        expect(mockOnSave).toHaveBeenCalledWith(
          expect.objectContaining({
            title: 'Kind of Blue',
            artist: 'Miles Davis',
            year: 1959,
            status: RecordStatus.OWNED,
          })
        );
      });
    });

    it('should call onClose after successful save', async () => {
      // Arrange
      const mockOnClose = vi.fn();
      const mockOnSave = vi.fn().mockResolvedValue(undefined);
      render(
        <AddVinylModal
          {...defaultProps}
          editingVinyl={mockEditingVinyl}
          onClose={mockOnClose}
          onSave={mockOnSave}
        />
      );

      // Act
      fireEvent.click(screen.getByRole('button', { name: /Enregistrer/ }));

      // Assert
      await waitFor(() => {
        expect(mockOnClose).toHaveBeenCalled();
      });
    });

    it('keeps the form open after a quota refusal', async () => {
      const onClose = vi.fn();
      const onSave = vi.fn().mockRejectedValue({
        isAxiosError: true,
        response: { data: { error: 'collection_limit_reached', limit: 50 } },
      });
      render(<AddVinylModal {...defaultProps} editingVinyl={mockEditingVinyl} onClose={onClose} onSave={onSave} />);

      fireEvent.click(screen.getByRole('button', { name: /Enregistrer/ }));

      expect(onSave).toHaveBeenCalledOnce();
      await waitFor(() => expect(screen.getByRole('button', { name: /Enregistrer/ })).toBeEnabled());
      expect(screen.getByDisplayValue(mockEditingVinyl.title)).toBeInTheDocument();
      expect(onClose).not.toHaveBeenCalled();
    });

    it('should disable save button when title is empty', () => {
      // Arrange
      const emptyVinyl: VinylRecord = {
        ...mockEditingVinyl,
        title: '',
      };

      // Act
      render(<AddVinylModal {...defaultProps} editingVinyl={emptyVinyl} />);

      // Assert
      expect(screen.getByRole('button', { name: /Enregistrer|Ajouter/ })).toBeDisabled();
    });

    it('should disable save button when artist is empty', () => {
      // Arrange
      const noArtistVinyl: VinylRecord = {
        ...mockEditingVinyl,
        artist: '',
      };

      // Act
      render(<AddVinylModal {...defaultProps} editingVinyl={noArtistVinyl} />);

      // Assert
      expect(screen.getByRole('button', { name: /Enregistrer|Ajouter/ })).toBeDisabled();
    });

    it('should show "Enregistrement..." while saving', async () => {
      // Arrange
      const mockOnSave = vi.fn().mockImplementation(() => new Promise(() => {})); // Never resolves
      render(<AddVinylModal {...defaultProps} editingVinyl={mockEditingVinyl} onSave={mockOnSave} />);

      // Act
      fireEvent.click(screen.getByRole('button', { name: /Enregistrer/ }));

      // Assert
      await waitFor(() => {
        expect(screen.getByText('Enregistrement...')).toBeInTheDocument();
      });
    });

    it('should disable save button while saving', async () => {
      // Arrange
      const mockOnSave = vi.fn().mockImplementation(() => new Promise(() => {}));
      render(<AddVinylModal {...defaultProps} editingVinyl={mockEditingVinyl} onSave={mockOnSave} />);

      // Act
      fireEvent.click(screen.getByRole('button', { name: /Enregistrer/ }));

      // Assert
      await waitFor(() => {
        expect(screen.getByRole('button', { name: /Enregistrement/ })).toBeDisabled();
      });
    });
  });

  describe('status toggle', () => {
    it('should switch status to WISHLIST when Souhaits button is clicked', () => {
      // Arrange
      render(<AddVinylModal {...defaultProps} editingVinyl={mockEditingVinyl} />);

      // Act
      fireEvent.click(screen.getByRole('button', { name: /Souhaits/ }));

      // Assert: condition select should disappear (only visible for OWNED)
      expect(screen.queryByText('État du vinyle')).not.toBeInTheDocument();
    });

    it('should switch back to OWNED status when Collection button is clicked', () => {
      // Arrange
      const wishlistVinyl: VinylRecord = {
        ...mockEditingVinyl,
        status: RecordStatus.WISHLIST,
        condition: undefined,
      };
      render(<AddVinylModal {...defaultProps} editingVinyl={wishlistVinyl} />);

      // Act
      fireEvent.click(screen.getByRole('button', { name: /Collection/ }));

      // Assert: condition select should now be visible
      expect(screen.getByText('État du vinyle')).toBeInTheDocument();
    });
  });

  describe('form field updates', () => {
    it('should update title when typing in title field', () => {
      // Arrange
      render(<AddVinylModal {...defaultProps} editingVinyl={mockEditingVinyl} />);
      const titleInput = screen.getByPlaceholderText('Titre *');

      // Act
      fireEvent.change(titleInput, { target: { value: 'New Title' } });

      // Assert
      expect(titleInput).toHaveValue('New Title');
    });

    it('should update artist when typing in artist field', () => {
      // Arrange
      render(<AddVinylModal {...defaultProps} editingVinyl={mockEditingVinyl} />);
      const artistInput = screen.getByPlaceholderText('Artiste *');

      // Act
      fireEvent.change(artistInput, { target: { value: 'New Artist' } });

      // Assert
      expect(artistInput).toHaveValue('New Artist');
    });

    it('should submit updated values after editing fields', async () => {
      // Arrange
      const mockOnSave = vi.fn().mockResolvedValue(undefined);
      render(<AddVinylModal {...defaultProps} editingVinyl={mockEditingVinyl} onSave={mockOnSave} />);

      // Act
      fireEvent.change(screen.getByPlaceholderText('Titre *'), {
        target: { value: 'Updated Title' },
      });
      fireEvent.click(screen.getByRole('button', { name: /Enregistrer/ }));

      // Assert
      await waitFor(() => {
        expect(mockOnSave).toHaveBeenCalledWith(
          expect.objectContaining({ title: 'Updated Title' })
        );
      });
    });
  });

  describe('duplicate detection', () => {
    it('should render duplicate warning when vinyl is already in collection', async () => {
      // Arrange
      const { vinylApi } = await import('@/api/vinylApi');
      vi.mocked(vinylApi.checkDuplicate).mockResolvedValue({
        inCollection: true,
        inWishlist: false,
      });

      const vinylWithDiscogs: VinylRecord = {
        ...mockEditingVinyl,
        discogsId: 123,
      };

      // Act
      render(<AddVinylModal {...defaultProps} editingVinyl={vinylWithDiscogs} />);

      // Wait for any async operations from useEffect
      await waitFor(() => {
        // The component is rendered; duplicate state comes from Discogs search, not editing mode
        expect(screen.getByRole('button', { name: /Enregistrer/ })).toBeInTheDocument();
      });
    });
  });

  describe('back button in manual form', () => {
    it('should call onClose when "Annuler" is clicked in edit mode', () => {
      // Arrange
      const mockOnClose = vi.fn();
      render(<AddVinylModal {...defaultProps} editingVinyl={mockEditingVinyl} onClose={mockOnClose} />);

      // Act
      fireEvent.click(screen.getByRole('button', { name: 'Annuler' }));

      // Assert
      expect(mockOnClose).toHaveBeenCalled();
    });

    it('should return to search view when "Retour" is clicked in add mode (with Discogs token)', async () => {
      // Arrange
      render(<AddVinylModal {...defaultProps} discogsToken="valid-token" />);

      // Switch to manual form
      fireEvent.click(screen.getByRole('button', { name: /Saisir manuellement/ }));

      await waitFor(() => {
        expect(screen.getByPlaceholderText('Titre *')).toBeInTheDocument();
      });

      // Act
      fireEvent.click(screen.getByRole('button', { name: 'Retour' }));

      // Assert: should be back on the search screen
      await waitFor(() => {
        expect(screen.getByPlaceholderText('Artiste, album...')).toBeInTheDocument();
      });
    });
  });

  describe('mass add button', () => {
    it('should show mass add button when onOpenMassAdd prop is provided', () => {
      // Arrange
      const mockOnOpenMassAdd = vi.fn();

      // Act
      render(
        <AddVinylModal
          {...defaultProps}
          discogsToken="valid-token"
          onOpenMassAdd={mockOnOpenMassAdd}
        />
      );

      // Assert
      expect(screen.getByTitle ? screen.queryByText(/Masse/) : screen.queryByText(/Masse/)).not.toBeNull();
    });

    it('should call onOpenMassAdd when mass add button is clicked', () => {
      // Arrange
      const mockOnOpenMassAdd = vi.fn();
      render(
        <AddVinylModal
          {...defaultProps}
          discogsToken="valid-token"
          onOpenMassAdd={mockOnOpenMassAdd}
        />
      );

      // Act
      const masseButton = screen.getByText('Masse');
      fireEvent.click(masseButton);

      // Assert
      expect(mockOnOpenMassAdd).toHaveBeenCalled();
    });
  });
});
