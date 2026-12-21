import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { ProfileSettings } from '@/modules/settings/pages/ProfileSettings';

// Mock the AuthContext
const mockLogout = vi.fn();
const mockAuthUser = {
  id: 1,
  email: 'test@example.com',
  isAdmin: false,
};

vi.mock('@/shared/auth/AuthContext', () => ({
  useAuth: () => ({
    logout: mockLogout,
    user: mockAuthUser,
  }),
}));

vi.mock('@/contexts/VinylDataContext', () => ({
  useVinylData: () => ({
    catalogueStatus: { enabled: false, privatePilot: false, discogsLinked: false },
    catalogueStatusFailed: false,
    refetchCatalogueStatus: vi.fn(),
  }),
}));

// Mock the APIs
vi.mock('@/modules/settings/api/profileApi', () => ({
  profileApi: {
    getProfile: vi.fn().mockResolvedValue({
      id: 1,
      email: 'test@example.com',
      firstName: 'John',
      lastName: 'Doe',
      displayName: 'JohnD',
      twoFactorEnabled: false,
    }),
    updateProfile: vi.fn().mockResolvedValue({}),
    setup2FA: vi.fn().mockResolvedValue({ qrCodeUrl: 'test', secret: 'SECRET' }),
    verify2FA: vi.fn().mockResolvedValue({}),
    disable2FA: vi.fn().mockResolvedValue({}),
  },
}));

vi.mock('@/modules/collection/api/discogsApi', () => ({
  initiateDiscogsAuth: vi.fn().mockResolvedValue({ authorizeUrl: 'https://discogs.com/oauth' }),
  getDiscogsAuthStatus: vi.fn().mockResolvedValue({ connected: false, username: null }),
  disconnectDiscogs: vi.fn().mockResolvedValue({}),
}));

vi.mock('@/modules/settings/api/userApi', () => ({
  userApi: {
    changePassword: vi.fn().mockResolvedValue({}),
  },
  adminApi: {
    getUsers: vi.fn().mockResolvedValue([]),
    createUser: vi.fn().mockResolvedValue({}),
    deleteUser: vi.fn().mockResolvedValue({}),
  },
}));

describe('ProfileSettings', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders the settings header', async () => {
    render(<MemoryRouter><ProfileSettings /></MemoryRouter>);

    await waitFor(() => {
      expect(screen.getByText('R\u00e9glages')).toBeInTheDocument();
    });
  });

  it('renders all section headers collapsed by default', async () => {
    render(<MemoryRouter><ProfileSettings /></MemoryRouter>);

    await waitFor(() => {
      expect(screen.getByText('Mon profil')).toBeInTheDocument();
      expect(screen.getByText('S\u00e9curit\u00e9')).toBeInTheDocument();
      expect(screen.getByText('Int\u00e9gration Discogs')).toBeInTheDocument();
    });
  });

  it('expands profile section when clicked', async () => {
    render(<MemoryRouter><ProfileSettings /></MemoryRouter>);

    await waitFor(() => {
      expect(screen.getByText('Mon profil')).toBeInTheDocument();
    });

    // Click to expand
    const profileButton = screen.getByText('Mon profil').closest('button');
    fireEvent.click(profileButton!);

    // Should show email field
    await waitFor(() => {
      expect(screen.getByText('Email')).toBeInTheDocument();
      expect(screen.getByText('Pr\u00e9nom')).toBeInTheDocument();
      expect(screen.getByText('Nom')).toBeInTheDocument();
    });
  });

  it('collapses profile section when clicked again', async () => {
    render(<MemoryRouter><ProfileSettings /></MemoryRouter>);

    await waitFor(() => {
      expect(screen.getByText('Mon profil')).toBeInTheDocument();
    });

    const profileButton = screen.getByText('Mon profil').closest('button');

    // Expand
    fireEvent.click(profileButton!);
    await waitFor(() => {
      expect(screen.getByText('Email')).toBeInTheDocument();
    });

    // Collapse
    fireEvent.click(profileButton!);
    await waitFor(() => {
      expect(screen.queryByText('Email')).not.toBeInTheDocument();
    });
  });

  it('expands security section when clicked', async () => {
    render(<MemoryRouter><ProfileSettings /></MemoryRouter>);

    await waitFor(() => {
      expect(screen.getByText('S\u00e9curit\u00e9')).toBeInTheDocument();
    });

    const securityButton = screen.getByText('S\u00e9curit\u00e9').closest('button');
    fireEvent.click(securityButton!);

    await waitFor(() => {
      expect(screen.getByText('Changer le mot de passe')).toBeInTheDocument();
      expect(screen.getByText('Authentification \u00e0 deux facteurs')).toBeInTheDocument();
    });
  });

  it('expands discogs section when clicked', async () => {
    render(<MemoryRouter><ProfileSettings /></MemoryRouter>);

    await waitFor(() => {
      expect(screen.getByText('Int\u00e9gration Discogs')).toBeInTheDocument();
    });

    const discogsButton = screen.getByText('Int\u00e9gration Discogs').closest('button');
    fireEvent.click(discogsButton!);

    await waitFor(() => {
      expect(screen.getByText('Connecter mon compte Discogs')).toBeInTheDocument();
    });
  });

  it('renders logout button', async () => {
    render(<MemoryRouter><ProfileSettings /></MemoryRouter>);

    await waitFor(() => {
      expect(screen.getByText('Se d\u00e9connecter')).toBeInTheDocument();
    });
  });

  it('calls logout when logout button is clicked', async () => {
    render(<MemoryRouter><ProfileSettings /></MemoryRouter>);

    await waitFor(() => {
      expect(screen.getByText('Se d\u00e9connecter')).toBeInTheDocument();
    });

    const logoutButton = screen.getByText('Se d\u00e9connecter');
    fireEvent.click(logoutButton);

    expect(mockLogout).toHaveBeenCalled();
  });

  it('allows multiple sections to be expanded', async () => {
    render(<MemoryRouter><ProfileSettings /></MemoryRouter>);

    await waitFor(() => {
      expect(screen.getByText('Mon profil')).toBeInTheDocument();
    });

    // Expand profile
    const profileButton = screen.getByText('Mon profil').closest('button');
    fireEvent.click(profileButton!);

    // Expand security
    const securityButton = screen.getByText('S\u00e9curit\u00e9').closest('button');
    fireEvent.click(securityButton!);

    await waitFor(() => {
      // Both sections should be visible
      expect(screen.getByText('Email')).toBeInTheDocument();
      expect(screen.getByText('Changer le mot de passe')).toBeInTheDocument();
    });
  });
});

describe('ProfileSettings - Admin', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    // Set admin user
    mockAuthUser.isAdmin = true;
  });

  afterEach(() => {
    // Reset to non-admin
    mockAuthUser.isAdmin = false;
  });

  it('shows administration section for admin users', async () => {
    render(<MemoryRouter><ProfileSettings /></MemoryRouter>);

    await waitFor(() => {
      expect(screen.getByText('Administration')).toBeInTheDocument();
    });
  });

  it('expands administration section when clicked', async () => {
    render(<MemoryRouter><ProfileSettings /></MemoryRouter>);

    await waitFor(() => {
      expect(screen.getByText('Administration')).toBeInTheDocument();
    });

    const adminButton = screen.getByText('Administration').closest('button');
    fireEvent.click(adminButton!);

    await waitFor(() => {
      expect(screen.getByText('G\u00e9rer les utilisateurs de l\'application')).toBeInTheDocument();
      expect(screen.getByText('Nouvel utilisateur')).toBeInTheDocument();
    });
  });
});
