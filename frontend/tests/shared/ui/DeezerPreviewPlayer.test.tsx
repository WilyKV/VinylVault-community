import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import apiClient from '@/shared/api/client';
import { DeezerPreviewPlayer } from '@/shared/ui/DeezerPreviewPlayer';

vi.mock('@/shared/api/client', () => ({ default: { get: vi.fn() } }));

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.clearAllMocks();
});

it('plays excerpts from a single compact bar and clears the audio when changing tracks', async () => {
  const play = vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue();
  const pause = vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => {});
  vi.spyOn(HTMLMediaElement.prototype, 'load').mockImplementation(() => {});
  const previewUrl = 'https://cdnt-preview.dzcdn.net/example.mp3';
  vi.mocked(apiClient.get).mockResolvedValue({ data: { previewUrl } });
  const { container } = render(
    <DeezerPreviewPlayer
      artist="Daft Punk"
      tracks={[
        { position: 'A1', title: 'One More Time', deezerTrackId: 3135556 },
        { position: 'A2', title: 'Aerodynamic' },
      ]}
    />,
  );

  const player = screen.getByRole('region', { name: 'Lecteur Deezer' });
  expect(screen.getAllByRole('button', { name: 'Lecture' })).toHaveLength(1);
  expect(player).toHaveTextContent('Extrait Deezer · 30 s');
  expect(apiClient.get).not.toHaveBeenCalled();

  fireEvent.click(screen.getByRole('button', { name: 'Lecture' }));
  await screen.findByRole('button', { name: 'Pause' });
  expect(apiClient.get).toHaveBeenCalledWith('/api/vinyls/deezer-preview/3135556', expect.anything());
  expect(container.querySelector('audio')).toHaveAttribute('src', previewUrl);
  expect(play).toHaveBeenCalledOnce();

  fireEvent.click(screen.getByRole('button', { name: 'Piste suivante' }));
  expect(player).toHaveTextContent('Aerodynamic');
  expect(pause).toHaveBeenCalledOnce();
  expect(container.querySelector('audio')).not.toHaveAttribute('src');

  fireEvent.click(screen.getByRole('button', { name: 'Lecture' }));
  await waitFor(() => expect(apiClient.get).toHaveBeenCalledWith('/api/vinyls/deezer-track', expect.objectContaining({
    params: { artist: 'Daft Punk', title: 'Aerodynamic' },
  })));
  await screen.findByRole('button', { name: 'Pause' });
});
