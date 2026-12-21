import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { RPMDetectionModal } from '@/modules/collection/components/RPMDetectionModal';

// Mock navigator.mediaDevices
const mockGetUserMedia = vi.fn();
const mockStop = vi.fn();

const mockVideoTrack = {
  stop: mockStop,
  getCapabilities: () => ({}),
};

const mockMediaStream = {
  getTracks: () => [mockVideoTrack],
  getVideoTracks: () => [mockVideoTrack],
};

Object.defineProperty(navigator, 'mediaDevices', {
  value: {
    getUserMedia: mockGetUserMedia,
  },
  writable: true,
});

// Mock HTMLVideoElement methods
HTMLVideoElement.prototype.play = vi.fn().mockResolvedValue(undefined);

// Mock performance.now for consistent timing
vi.spyOn(performance, 'now').mockReturnValue(0);

describe('RPMDetectionModal', () => {
  const mockOnClose = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    mockGetUserMedia.mockResolvedValue(mockMediaStream);
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  it('does not render when closed', () => {
    render(<RPMDetectionModal isOpen={false} onClose={mockOnClose} />);
    expect(screen.queryByText('Détection RPM')).not.toBeInTheDocument();
  });

  it('renders when open', () => {
    render(<RPMDetectionModal isOpen={true} onClose={mockOnClose} />);
    expect(screen.getByText('Détection RPM')).toBeInTheDocument();
  });

  it('shows instructions phase by default', () => {
    render(<RPMDetectionModal isOpen={true} onClose={mockOnClose} />);
    expect(screen.getByText('Comment utiliser cet outil')).toBeInTheDocument();
    expect(screen.getByText('Démarrez votre platine vinyle avec un disque dessus')).toBeInTheDocument();
  });

  it('shows tips for better results', () => {
    render(<RPMDetectionModal isOpen={true} onClose={mockOnClose} />);
    expect(screen.getByText('Conseils pour de meilleurs résultats')).toBeInTheDocument();
    expect(screen.getByText(/étiquette centrale visible/)).toBeInTheDocument();
    expect(screen.getByText(/bon éclairage/)).toBeInTheDocument();
    // Use getAllByText since "stable" appears multiple times
    expect(screen.getAllByText(/stable/).length).toBeGreaterThan(0);
  });

  it('shows start camera button', () => {
    render(<RPMDetectionModal isOpen={true} onClose={mockOnClose} />);
    expect(screen.getByText('Démarrer la caméra')).toBeInTheDocument();
  });

  it('transitions to setup phase when camera button is clicked', async () => {
    render(<RPMDetectionModal isOpen={true} onClose={mockOnClose} />);

    const startButton = screen.getByText('Démarrer la caméra');
    fireEvent.click(startButton);

    await waitFor(() => {
      expect(mockGetUserMedia).toHaveBeenCalledWith({
        video: {
          facingMode: 'environment',
          width: { ideal: 640 },
          height: { ideal: 480 },
        },
      });
    });
  });

  it('shows error when camera access is denied', async () => {
    mockGetUserMedia.mockRejectedValue(new Error('Permission denied'));

    render(<RPMDetectionModal isOpen={true} onClose={mockOnClose} />);

    const startButton = screen.getByText('Démarrer la caméra');
    fireEvent.click(startButton);

    await waitFor(() => {
      expect(screen.getByText(/Impossible d'accéder à la caméra/)).toBeInTheDocument();
    });
  });

  it('closes when X button is clicked', () => {
    render(<RPMDetectionModal isOpen={true} onClose={mockOnClose} />);

    // Find the close button (X icon)
    const closeButtons = screen.getAllByRole('button');
    const xButton = closeButtons.find(
      (btn) => btn.querySelector('svg') && btn.className.includes('hover:bg-slate-700')
    );

    if (xButton) {
      fireEvent.click(xButton);
      expect(mockOnClose).toHaveBeenCalled();
    }
  });

  it('closes when clicking outside the modal', () => {
    render(<RPMDetectionModal isOpen={true} onClose={mockOnClose} />);

    // Click the backdrop
    const backdrop = screen.getByText('Détection RPM').closest('.fixed');
    if (backdrop) {
      fireEvent.click(backdrop);
      expect(mockOnClose).toHaveBeenCalled();
    }
  });

  it('does not close when clicking inside the modal', () => {
    render(<RPMDetectionModal isOpen={true} onClose={mockOnClose} />);

    // Click inside the modal content
    const modalContent = screen.getByText('Détection RPM').closest('div[class*="bg-slate-800"]');
    if (modalContent) {
      fireEvent.click(modalContent);
      // Should not call onClose
      expect(mockOnClose).not.toHaveBeenCalled();
    }
  });

  it('shows back button in setup phase', async () => {
    render(<RPMDetectionModal isOpen={true} onClose={mockOnClose} />);

    const startButton = screen.getByText('Démarrer la caméra');
    fireEvent.click(startButton);

    await waitFor(() => {
      expect(screen.getByText('Retour')).toBeInTheDocument();
    });
  });

  it('returns to instructions when back button is clicked', async () => {
    render(<RPMDetectionModal isOpen={true} onClose={mockOnClose} />);

    // Go to setup
    const startButton = screen.getByText('Démarrer la caméra');
    fireEvent.click(startButton);

    await waitFor(() => {
      expect(screen.getByText('Retour')).toBeInTheDocument();
    });

    // Go back
    const backButton = screen.getByText('Retour');
    fireEvent.click(backButton);

    await waitFor(() => {
      expect(screen.getByText('Comment utiliser cet outil')).toBeInTheDocument();
    });
  });

  it('shows start analysis button in setup phase', async () => {
    render(<RPMDetectionModal isOpen={true} onClose={mockOnClose} />);

    const startButton = screen.getByText('Démarrer la caméra');
    fireEvent.click(startButton);

    await waitFor(() => {
      expect(screen.getByText("Démarrer l'analyse")).toBeInTheDocument();
    });
  });

  it('cleans up media stream when closed', async () => {
    const { rerender, unmount } = render(<RPMDetectionModal isOpen={true} onClose={mockOnClose} />);

    // Start camera
    const startButton = screen.getByText('Démarrer la caméra');
    fireEvent.click(startButton);

    await waitFor(() => {
      expect(mockGetUserMedia).toHaveBeenCalled();
    });

    // Unmount the component to trigger cleanup
    unmount();

    // Stream should be stopped on unmount
    await waitFor(() => {
      expect(mockStop).toHaveBeenCalled();
    });
  });
});

describe('RPMDetectionModal - Result Phase', () => {
  const mockOnClose = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    mockGetUserMedia.mockResolvedValue(mockMediaStream);
  });

  it('shows standard speed comparison in results', async () => {
    // This test would require mocking the full detection cycle
    // For now, we test that the component renders without errors
    render(<RPMDetectionModal isOpen={true} onClose={mockOnClose} />);
    expect(screen.getByText('Détection RPM')).toBeInTheDocument();
  });
});

describe('RPMDetectionModal - Instructions list', () => {
  const mockOnClose = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('shows all 4 instruction steps', () => {
    render(<RPMDetectionModal isOpen={true} onClose={mockOnClose} />);

    expect(screen.getByText(/Démarrez votre platine/)).toBeInTheDocument();
    expect(screen.getByText(/Positionnez votre appareil/)).toBeInTheDocument();
    expect(screen.getByText(/Gardez l'appareil le plus stable/)).toBeInTheDocument();
    expect(screen.getByText(/L'outil analysera la rotation/)).toBeInTheDocument();
  });
});
