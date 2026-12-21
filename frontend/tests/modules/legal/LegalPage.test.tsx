import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { LegalPage } from '@/modules/legal/pages/LegalPage';

vi.mock('@/modules/legal/api/legalApi', () => ({
  legalApi: {
    getPage: vi.fn(),
  },
}));

vi.mock('@/shared/api/client', () => ({
  default: {},
}));

import { legalApi } from '@/modules/legal/api/legalApi';

function renderLegalPage(slug = 'privacy') {
  return render(
    <MemoryRouter>
      <LegalPage slug={slug} />
    </MemoryRouter>,
  );
}

describe('LegalPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('sanitizes XSS script tags from page content', async () => {
    vi.mocked(legalApi.getPage).mockResolvedValue({
      slug: 'privacy',
      title: 'Politique de confidentialité',
      content: '<p>Safe content</p><script>alert(1)</script>',
      updatedAt: '2024-01-01T00:00:00Z',
    });

    renderLegalPage('privacy');

    await waitFor(() => {
      expect(screen.getByText('Politique de confidentialité')).toBeInTheDocument();
    });

    const contentDiv = document.querySelector('.prose');
    expect(contentDiv).not.toBeNull();
    // DOMPurify strips <script> tags
    expect(contentDiv!.innerHTML).not.toContain('<script>');
    expect(contentDiv!.innerHTML).not.toContain('alert(1)');
  });

  it('sanitizes inline event handlers from page content', async () => {
    vi.mocked(legalApi.getPage).mockResolvedValue({
      slug: 'privacy',
      title: 'Politique de confidentialité',
      content: '<img src="x" onerror="alert(2)">',
      updatedAt: '2024-01-01T00:00:00Z',
    });

    renderLegalPage('privacy');

    await waitFor(() => {
      expect(screen.getByText('Politique de confidentialité')).toBeInTheDocument();
    });

    const contentDiv = document.querySelector('.prose');
    expect(contentDiv!.innerHTML).not.toContain('onerror');
  });

  it('renders safe HTML content without stripping it', async () => {
    vi.mocked(legalApi.getPage).mockResolvedValue({
      slug: 'privacy',
      title: 'CGU',
      content: '<p>Bienvenue sur VinylVault.</p>',
      updatedAt: '2024-01-01T00:00:00Z',
    });

    renderLegalPage('privacy');

    await waitFor(() => {
      expect(screen.getByText('Bienvenue sur VinylVault.')).toBeInTheDocument();
    });
  });
});
