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
  await waitFor(() => expect(screen.getByRole('button', { name: 'Lecture' })).toBeEnabled());
  expect(player).toHaveTextContent('Extrait Deezer · 30 s');
  expect(apiClient.get).toHaveBeenCalledWith('/api/vinyls/deezer-preview/3135556', expect.anything());
  expect(play).not.toHaveBeenCalled();

  fireEvent.click(screen.getByRole('button', { name: 'Lecture' }));
  expect(play).toHaveBeenCalledOnce();
  await screen.findByRole('button', { name: 'Pause' });
  expect(container.querySelector('audio')).toHaveAttribute('src', previewUrl);

  fireEvent.click(screen.getByRole('button', { name: 'Piste suivante' }));
  expect(player).toHaveTextContent('Aerodynamic');
  expect(pause).toHaveBeenCalledOnce();
  expect(container.querySelector('audio')).not.toHaveAttribute('src');

  await waitFor(() => expect(apiClient.get).toHaveBeenCalledWith('/api/vinyls/deezer-track', expect.objectContaining({
    params: { artist: 'Daft Punk', title: 'Aerodynamic' },
  })));
  await waitFor(() => expect(screen.getByRole('button', { name: 'Lecture' })).toBeEnabled());
  fireEvent.click(screen.getByRole('button', { name: 'Lecture' }));
  await screen.findByRole('button', { name: 'Pause' });
});

it('keeps the available clip when the browser asks for another click', async () => {
  const play = vi.spyOn(HTMLMediaElement.prototype, 'play')
    .mockRejectedValueOnce(new DOMException('Playback needs a gesture', 'NotAllowedError'))
    .mockResolvedValue();
  vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => {});
  vi.spyOn(HTMLMediaElement.prototype, 'load').mockImplementation(() => {});
  const previewUrl = 'https://cdnt-preview.dzcdn.net/example.mp3';
  vi.mocked(apiClient.get).mockResolvedValue({ data: { previewUrl } });
  const { container } = render(
    <DeezerPreviewPlayer artist="Daft Punk" tracks={[{ position: 'A1', title: 'One More Time' }]} />,
  );
  await waitFor(() => expect(screen.getByRole('button', { name: 'Lecture' })).toBeEnabled());
  fireEvent.click(screen.getByRole('button', { name: 'Lecture' }));
  expect(await screen.findByText('Appuie à nouveau sur Lecture')).toBeInTheDocument();
  expect(container.querySelector('audio')).toHaveAttribute('src', previewUrl);

  fireEvent.click(screen.getByRole('button', { name: 'Lecture' }));
  await screen.findByRole('button', { name: 'Pause' });
  expect(play).toHaveBeenCalledTimes(2);
  expect(apiClient.get).toHaveBeenCalledOnce();
});

it('opens the official player inside the bar when direct audio fails', async () => {
  vi.spyOn(HTMLMediaElement.prototype, 'play').mockRejectedValue(new DOMException('Media unavailable', 'NotSupportedError'));
  vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => {});
  vi.spyOn(HTMLMediaElement.prototype, 'load').mockImplementation(() => {});
  vi.mocked(apiClient.get).mockResolvedValue({ data: {
    previewUrl: 'https://cdnt-preview.dzcdn.net/example.mp3',
    trackId: 3135556,
  } });
  render(<DeezerPreviewPlayer artist="Daft Punk" tracks={[{ position: 'A1', title: 'One More Time' }]} />);

  await waitFor(() => expect(screen.getByRole('button', { name: 'Lecture' })).toBeEnabled());
  fireEvent.click(screen.getByRole('button', { name: 'Lecture' }));

  const widget = await screen.findByTitle('Extrait Deezer - One More Time');
  expect(widget).toHaveAttribute('src', 'https://widget.deezer.com/widget/dark/track/3135556');
  expect(screen.queryByRole('button', { name: 'Lecture' })).not.toBeInTheDocument();
});

it('renews a link before trying to play it once its validity has elapsed', async () => {
  const clock = vi.spyOn(Date, 'now').mockReturnValue(10_000);
  const play = vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue();
  vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => {});
  vi.spyOn(HTMLMediaElement.prototype, 'load').mockImplementation(() => {});
  vi.mocked(apiClient.get)
    .mockResolvedValueOnce({ data: { previewUrl: 'https://cdnt-preview.dzcdn.net/old.mp3', expiresIn: 15 } })
    .mockResolvedValueOnce({ data: { previewUrl: 'https://cdnt-preview.dzcdn.net/new.mp3', expiresIn: 900 } });
  const { container } = render(<DeezerPreviewPlayer artist="Daft Punk" tracks={[
    { position: 'A1', title: 'One More Time', deezerTrackId: 3135556 },
  ]} />);

  await waitFor(() => expect(screen.getByRole('button', { name: 'Lecture' })).toBeEnabled());
  clock.mockReturnValue(26_000);
  fireEvent.click(screen.getByRole('button', { name: 'Lecture' }));

  expect(play).not.toHaveBeenCalled();
  await waitFor(() => expect(container.querySelector('audio')).toHaveAttribute('src', 'https://cdnt-preview.dzcdn.net/new.mp3'));
  expect(apiClient.get).toHaveBeenLastCalledWith('/api/vinyls/deezer-preview/3135556', expect.objectContaining({ params: { refresh: 1 } }));

  fireEvent.click(screen.getByRole('button', { name: 'Lecture' }));
  await screen.findByRole('button', { name: 'Pause' });
});
