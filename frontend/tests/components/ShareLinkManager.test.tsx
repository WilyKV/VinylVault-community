import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { ShareLinkManager } from '@/modules/personal-page/components/ShareLinkManager';
import { ShareLinkType, ShareScope } from '@/shared/types/share';

// Mock the useShareLinks hook
const mockFetchShareLinks = vi.fn();
const mockCreateShareLink = vi.fn();
const mockRevokeShareLink = vi.fn();
const mockDeleteShareLink = vi.fn();

let mockShareLinks: Array<{
  id: number;
  type: ShareLinkType;
  scope: ShareScope;
  url: string;
  isActive: boolean;
  viewCount: number;
  createdAt: string;
  expiresAt: string | null;
}> = [];
let mockIsLoading = false;

vi.mock('@/modules/personal-page/hooks/useShareLinks', () => ({
  useShareLinks: () => ({
    shareLinks: mockShareLinks,
    isLoading: mockIsLoading,
    fetchShareLinks: mockFetchShareLinks,
    createShareLink: mockCreateShareLink,
    revokeShareLink: mockRevokeShareLink,
    deleteShareLink: mockDeleteShareLink,
  }),
}));

// Mock clipboard API
Object.assign(navigator, {
  clipboard: {
    writeText: vi.fn().mockResolvedValue(undefined),
  },
});

describe('ShareLinkManager', () => {
  const mockOnClose = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    mockShareLinks = [];
    mockIsLoading = false;
  });

  it('does not render when closed', () => {
    render(<ShareLinkManager isOpen={false} onClose={mockOnClose} />);
    expect(screen.queryByText('Partager ma collection')).not.toBeInTheDocument();
  });

  it('renders when open', () => {
    render(<ShareLinkManager isOpen={true} onClose={mockOnClose} />);
    expect(screen.getByText('Partager ma collection')).toBeInTheDocument();
  });

  it('shows two tabs: Create and Manage', () => {
    render(<ShareLinkManager isOpen={true} onClose={mockOnClose} />);
    expect(screen.getByText('Créer un lien')).toBeInTheDocument();
    expect(screen.getByText(/Mes liens/)).toBeInTheDocument();
  });

  it('shows create link form by default', () => {
    render(<ShareLinkManager isOpen={true} onClose={mockOnClose} />);
    expect(screen.getByText('Type de lien')).toBeInTheDocument();
    expect(screen.getByText('Contenu à partager')).toBeInTheDocument();
  });

  it('shows link type options', () => {
    render(<ShareLinkManager isOpen={true} onClose={mockOnClose} />);
    expect(screen.getByText('Temporaire')).toBeInTheDocument();
    expect(screen.getByText('Permanent')).toBeInTheDocument();
  });

  it('shows scope options', () => {
    render(<ShareLinkManager isOpen={true} onClose={mockOnClose} />);
    // Use getAllByText since text appears in both the button and summary
    expect(screen.getAllByText(/Tous les vinyles/).length).toBeGreaterThan(0);
    expect(screen.getByText('Collection uniquement')).toBeInTheDocument();
    expect(screen.getByText('Liste de souhaits uniquement')).toBeInTheDocument();
  });

  it('shows expiration options for temporary link type', () => {
    render(<ShareLinkManager isOpen={true} onClose={mockOnClose} />);
    expect(screen.getByText('Durée de validité')).toBeInTheDocument();
    expect(screen.getByText('1h')).toBeInTheDocument();
    expect(screen.getByText('1j')).toBeInTheDocument();
    expect(screen.getByText('7j')).toBeInTheDocument();
    expect(screen.getByText('30j')).toBeInTheDocument();
  });

  it('hides expiration options when permanent is selected', async () => {
    render(<ShareLinkManager isOpen={true} onClose={mockOnClose} />);

    // Click permanent
    const permanentButton = screen.getByText('Permanent').closest('button');
    fireEvent.click(permanentButton!);

    await waitFor(() => {
      expect(screen.queryByText('Durée de validité')).not.toBeInTheDocument();
    });
  });

  it('shows summary section', () => {
    render(<ShareLinkManager isOpen={true} onClose={mockOnClose} />);
    expect(screen.getByText('Résumé')).toBeInTheDocument();
  });

  it('calls createShareLink when create button is clicked', async () => {
    mockCreateShareLink.mockResolvedValue({});

    render(<ShareLinkManager isOpen={true} onClose={mockOnClose} />);

    const createButton = screen.getByText('Créer le lien de partage');
    fireEvent.click(createButton);

    await waitFor(() => {
      expect(mockCreateShareLink).toHaveBeenCalledWith({
        type: ShareLinkType.TEMPORARY,
        scope: ShareScope.ALL,
        expiresIn: 604800, // 7 days default
      });
    });
  });

  it('creates permanent link without expiration', async () => {
    mockCreateShareLink.mockResolvedValue({});

    render(<ShareLinkManager isOpen={true} onClose={mockOnClose} />);

    // Select permanent
    const permanentButton = screen.getByText('Permanent').closest('button');
    fireEvent.click(permanentButton!);

    const createButton = screen.getByText('Créer le lien de partage');
    fireEvent.click(createButton);

    await waitFor(() => {
      expect(mockCreateShareLink).toHaveBeenCalledWith({
        type: ShareLinkType.PERMANENT,
        scope: ShareScope.ALL,
        expiresIn: undefined,
      });
    });
  });

  it('closes when clicking outside the modal', () => {
    render(<ShareLinkManager isOpen={true} onClose={mockOnClose} />);

    // Click the backdrop (the fixed div)
    const backdrop = document.querySelector('.fixed.inset-0');
    if (backdrop) {
      fireEvent.click(backdrop);
      expect(mockOnClose).toHaveBeenCalled();
    }
  });

  it('fetches share links when opened', () => {
    render(<ShareLinkManager isOpen={true} onClose={mockOnClose} />);
    expect(mockFetchShareLinks).toHaveBeenCalled();
  });
});

describe('ShareLinkManager - With existing links', () => {
  const mockOnClose = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    mockShareLinks = [
      {
        id: 1,
        type: ShareLinkType.TEMPORARY,
        scope: ShareScope.ALL,
        url: 'https://example.com/share/abc123',
        isActive: true,
        viewCount: 5,
        createdAt: '2024-01-15T10:00:00Z',
        expiresAt: '2024-01-22T10:00:00Z',
      },
      {
        id: 2,
        type: ShareLinkType.PERMANENT,
        scope: ShareScope.COLLECTION,
        url: 'https://example.com/share/def456',
        isActive: false,
        viewCount: 10,
        createdAt: '2024-01-10T10:00:00Z',
        expiresAt: null,
      },
    ];
    mockIsLoading = false;
  });

  it('shows link count in manage tab', async () => {
    render(<ShareLinkManager isOpen={true} onClose={mockOnClose} />);

    // Check that manage tab shows count
    expect(screen.getByText(/Mes liens \(2\)/)).toBeInTheDocument();
  });

  it('shows active links section in manage tab', async () => {
    render(<ShareLinkManager isOpen={true} onClose={mockOnClose} />);

    // Click manage tab
    const manageTab = screen.getByText(/Mes liens/);
    fireEvent.click(manageTab);

    await waitFor(() => {
      expect(screen.getByText(/Liens actifs \(1\)/)).toBeInTheDocument();
    });
  });

  it('shows revoked links section in manage tab', async () => {
    render(<ShareLinkManager isOpen={true} onClose={mockOnClose} />);

    // Click manage tab
    const manageTab = screen.getByText(/Mes liens/);
    fireEvent.click(manageTab);

    await waitFor(() => {
      expect(screen.getByText(/Liens révoqués \(1\)/)).toBeInTheDocument();
    });
  });
});

describe('ShareLinkManager - Loading state', () => {
  const mockOnClose = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    mockShareLinks = [];
    mockIsLoading = false;
  });

  it('shows loading state in create button while creating', async () => {
    // Make createShareLink return a pending promise
    let resolvePromise: () => void;
    mockCreateShareLink.mockImplementation(
      () => new Promise((resolve) => {
        resolvePromise = resolve;
      })
    );

    render(<ShareLinkManager isOpen={true} onClose={mockOnClose} />);

    const createButton = screen.getByText('Créer le lien de partage');
    fireEvent.click(createButton);

    await waitFor(() => {
      expect(screen.getByText('Création en cours...')).toBeInTheDocument();
    });

    // Resolve the promise to clean up
    resolvePromise!();
  });
});

describe('ShareLinkManager - Empty state', () => {
  const mockOnClose = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    mockShareLinks = [];
    mockIsLoading = false;
  });

  it('shows empty state message when no links exist', async () => {
    render(<ShareLinkManager isOpen={true} onClose={mockOnClose} />);

    // Click manage tab
    const manageTab = screen.getByText(/Mes liens/);
    fireEvent.click(manageTab);

    await waitFor(() => {
      expect(screen.getByText('Aucun lien de partage')).toBeInTheDocument();
      expect(screen.getByText('Créez votre premier lien pour partager votre collection')).toBeInTheDocument();
    });
  });
});
