import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { UserAvatarMenu } from '@/shared/ui/UserAvatarMenu';

// Mock useNavigate
const mockNavigate = vi.fn();
vi.mock('react-router', () => ({
  useNavigate: () => mockNavigate,
}));

// Mock useAuth
const mockLogout = vi.fn();
const mockUseAuth = vi.fn();
vi.mock('@/shared/auth/AuthContext', () => ({
  useAuth: () => mockUseAuth(),
}));

describe('UserAvatarMenu', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('avatar / initials rendering', () => {
    it('should render the first character of displayName as initials', () => {
      // Arrange
      mockUseAuth.mockReturnValue({
        user: { displayName: 'Kevin', email: 'kevin@example.com' },
        logout: mockLogout,
      });

      // Act
      render(<UserAvatarMenu />);

      // Assert
      expect(screen.getByText('K')).toBeInTheDocument();
    });

    it('should render the first character of email when displayName is null', () => {
      // Arrange
      mockUseAuth.mockReturnValue({
        user: { displayName: null, email: 'alice@example.com' },
        logout: mockLogout,
      });

      // Act
      render(<UserAvatarMenu />);

      // Assert
      expect(screen.getByText('A')).toBeInTheDocument();
    });

    it('should render the first character of email when displayName is empty string', () => {
      // Arrange
      mockUseAuth.mockReturnValue({
        user: { displayName: '', email: 'bob@example.com' },
        logout: mockLogout,
      });

      // Act
      render(<UserAvatarMenu />);

      // Assert
      expect(screen.getByText('B')).toBeInTheDocument();
    });
  });

  describe('dropdown default state', () => {
    it('should not show the dropdown menu by default', () => {
      // Arrange
      mockUseAuth.mockReturnValue({
        user: { displayName: 'Kevin', email: 'kevin@example.com' },
        logout: mockLogout,
      });

      // Act
      render(<UserAvatarMenu />);

      // Assert
      expect(screen.queryByTestId('avatar-dropdown')).not.toBeVisible();
    });
  });

  describe('dropdown open on click', () => {
    it('should show the dropdown after clicking the avatar button', async () => {
      // Arrange
      const user = userEvent.setup();
      mockUseAuth.mockReturnValue({
        user: { displayName: 'Kevin', email: 'kevin@example.com' },
        logout: mockLogout,
      });
      render(<UserAvatarMenu />);
      const avatarButton = screen.getByRole('button', { name: /avatar|menu|profil/i });

      // Act
      await user.click(avatarButton);

      // Assert
      expect(screen.getByTestId('avatar-dropdown')).toBeVisible();
    });
  });

  describe('dropdown links', () => {
    beforeEach(async () => {
      mockUseAuth.mockReturnValue({
        user: { displayName: 'Kevin', email: 'kevin@example.com' },
        logout: mockLogout,
      });
    });

    async function openDropdown() {
      const user = userEvent.setup();
      render(<UserAvatarMenu />);
      const avatarButton = screen.getByRole('button', { name: /avatar|menu|profil/i });
      await user.click(avatarButton);
      return user;
    }

    it('should contain a link to Ma Page', async () => {
      // Arrange + Act
      await openDropdown();

      // Assert
      expect(screen.getByText(/ma page/i)).toBeInTheDocument();
    });

    it('should contain a link to Outils', async () => {
      // Arrange + Act
      await openDropdown();

      // Assert
      expect(screen.getByText(/outils/i)).toBeInTheDocument();
    });

    it('should contain a link to Aide / Contact', async () => {
      // Arrange + Act
      await openDropdown();

      // Assert
      expect(screen.getByText(/aide|contact/i)).toBeInTheDocument();
    });

    it('should contain a logout option', async () => {
      // Arrange + Act
      await openDropdown();

      // Assert
      expect(screen.getByText(/d[eé]connexion/i)).toBeInTheDocument();
    });
  });

  describe('navigation from dropdown', () => {
    it('should navigate to /my-page when clicking Ma Page', async () => {
      // Arrange
      const user = userEvent.setup();
      mockUseAuth.mockReturnValue({
        user: { displayName: 'Kevin', email: 'kevin@example.com' },
        logout: mockLogout,
      });
      render(<UserAvatarMenu />);
      await user.click(screen.getByRole('button', { name: /avatar|menu|profil/i }));

      // Act
      await user.click(screen.getByText(/ma page/i));

      // Assert
      expect(mockNavigate).toHaveBeenCalledWith('/my-page');
    });

    it('should navigate to /tools when clicking Outils', async () => {
      // Arrange
      const user = userEvent.setup();
      mockUseAuth.mockReturnValue({
        user: { displayName: 'Kevin', email: 'kevin@example.com' },
        logout: mockLogout,
      });
      render(<UserAvatarMenu />);
      await user.click(screen.getByRole('button', { name: /avatar|menu|profil/i }));

      // Act
      await user.click(screen.getByText(/outils/i));

      // Assert
      expect(mockNavigate).toHaveBeenCalledWith('/tools');
    });

    it('should navigate to /contact when clicking Aide / Contact', async () => {
      // Arrange
      const user = userEvent.setup();
      mockUseAuth.mockReturnValue({
        user: { displayName: 'Kevin', email: 'kevin@example.com' },
        logout: mockLogout,
      });
      render(<UserAvatarMenu />);
      await user.click(screen.getByRole('button', { name: /avatar|menu|profil/i }));

      // Act
      await user.click(screen.getByText(/aide|contact/i));

      // Assert
      expect(mockNavigate).toHaveBeenCalledWith('/contact');
    });
  });

  describe('logout', () => {
    it('should call logout when clicking Déconnexion', async () => {
      // Arrange
      const user = userEvent.setup();
      mockUseAuth.mockReturnValue({
        user: { displayName: 'Kevin', email: 'kevin@example.com' },
        logout: mockLogout,
      });
      render(<UserAvatarMenu />);
      await user.click(screen.getByRole('button', { name: /avatar|menu|profil/i }));

      // Act
      await user.click(screen.getByText(/d[eé]connexion/i));

      // Assert
      expect(mockLogout).toHaveBeenCalledOnce();
    });
  });

  describe('dropdown closes after navigation', () => {
    it('should close the dropdown after clicking Ma Page', async () => {
      // Arrange
      const user = userEvent.setup();
      mockUseAuth.mockReturnValue({
        user: { displayName: 'Kevin', email: 'kevin@example.com' },
        logout: mockLogout,
      });
      render(<UserAvatarMenu />);
      await user.click(screen.getByRole('button', { name: /avatar|menu|profil/i }));
      expect(screen.getByTestId('avatar-dropdown')).toBeVisible();

      // Act
      await user.click(screen.getByText(/ma page/i));

      // Assert
      expect(screen.queryByTestId('avatar-dropdown')).not.toBeVisible();
    });

    it('should close the dropdown after clicking Déconnexion', async () => {
      // Arrange
      const user = userEvent.setup();
      mockUseAuth.mockReturnValue({
        user: { displayName: 'Kevin', email: 'kevin@example.com' },
        logout: mockLogout,
      });
      render(<UserAvatarMenu />);
      await user.click(screen.getByRole('button', { name: /avatar|menu|profil/i }));
      expect(screen.getByTestId('avatar-dropdown')).toBeVisible();

      // Act
      await user.click(screen.getByText(/d[eé]connexion/i));

      // Assert
      expect(screen.queryByTestId('avatar-dropdown')).not.toBeVisible();
    });
  });
});
