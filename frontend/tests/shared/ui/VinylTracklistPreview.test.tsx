import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import apiClient from '@/shared/api/client';
import { VinylTracklist } from '@/shared/ui/VinylDetailModal';

vi.mock('@/shared/api/client', () => ({ default: { get: vi.fn() } }));

it('shows the 30-second action and loads the official player on demand', async () => {
  vi.mocked(apiClient.get).mockResolvedValue({ data: { trackId: 3135556 } });
  render(
    <VinylTracklist
      previewArtist="Daft Punk"
      tracklist={[{ position: 'A1', title: 'One More Time', duration: '5:20' }]}
    />,
  );

  const preview = screen.getByRole('button', { name: 'Écouter 30 secondes de One More Time sur Deezer' });
  expect(apiClient.get).not.toHaveBeenCalled();
  fireEvent.click(preview);

  const player = await screen.findByTitle('Lecteur officiel Deezer - One More Time');
  expect(player).toHaveAttribute('src', 'https://widget.deezer.com/widget/dark/track/3135556');
  expect(player).toHaveAttribute('referrerpolicy', 'no-referrer');
  fireEvent.click(screen.getByRole('button', { name: 'Fermer' }));
  expect(player).not.toBeInTheDocument();
});
