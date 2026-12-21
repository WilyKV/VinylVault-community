import { useEffect, useRef, useState } from 'react';
import { ExternalLink, Loader2, Pause, Play, SkipBack, SkipForward } from 'lucide-react';
import apiClient from '@/shared/api/client';
import type { Track } from '@/shared/types/vinyl';

type PreviewTrack = Pick<Track, 'position' | 'title' | 'deezerTrackId'>;
type PlaybackStatus = 'idle' | 'loading' | 'playing' | 'unavailable';

function isDeezerPreview(value: string | null): value is string {
  if (!value) return false;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && url.hostname.endsWith('.dzcdn.net') &&
      !url.port && !url.username && !url.password;
  } catch {
    return false;
  }
}

export function DeezerPreviewPlayer({ tracks, coverUrl, artist }: {
  tracks: PreviewTrack[];
  coverUrl?: string;
  artist: string;
}) {
  const [trackIndex, setTrackIndex] = useState(0);
  const [status, setStatus] = useState<PlaybackStatus>('idle');
  const [resolvedTrackId, setResolvedTrackId] = useState<number>();
  const audioRef = useRef<HTMLAudioElement>(null);
  const requestRef = useRef<AbortController | null>(null);
  const currentTrack = tracks[trackIndex];

  useEffect(() => {
    const audio = audioRef.current;
    return () => {
      requestRef.current?.abort();
      if (audio?.hasAttribute('src')) {
        audio.pause();
        audio.removeAttribute('src');
        audio.load();
      }
    };
  }, []);

  if (!currentTrack) return null;

  const changeTrack = (index: number) => {
    requestRef.current?.abort();
    const audio = audioRef.current;
    if (audio?.hasAttribute('src')) {
      audio.pause();
      audio.removeAttribute('src');
      audio.load();
    }
    setTrackIndex(index);
    setResolvedTrackId(undefined);
    setStatus('idle');
  };

  const togglePlayback = async () => {
    const audio = audioRef.current;
    if (!audio || status === 'loading') return;
    if (status === 'playing') {
      audio.pause();
      setStatus('idle');
      return;
    }

    const request = new AbortController();
    requestRef.current = request;
    setStatus('loading');
    try {
      if (!audio.hasAttribute('src')) {
        const { deezerTrackId, title } = currentTrack;
        const { data } = deezerTrackId
          ? await apiClient.get<{ previewUrl: string | null }>(`/api/vinyls/deezer-preview/${deezerTrackId}`, {
            signal: request.signal,
          })
          : await apiClient.get<{ previewUrl: string | null; trackId?: number }>(
            '/api/vinyls/deezer-track', { signal: request.signal, params: { artist, title } },
          );
        if (request.signal.aborted) return;
        if (!isDeezerPreview(data.previewUrl)) {
          setStatus('unavailable');
          return;
        }
        if ('trackId' in data && typeof data.trackId === 'number' && Number.isSafeInteger(data.trackId) && data.trackId > 0) {
          setResolvedTrackId(data.trackId);
        }
        audio.src = data.previewUrl;
      }
      await audio.play();
      if (!request.signal.aborted) setStatus('playing');
    } catch {
      if (request.signal.aborted) return;
      audio.removeAttribute('src');
      setStatus('unavailable');
    }
  };

  const trackId = currentTrack.deezerTrackId ?? resolvedTrackId;
  const deezerUrl = trackId
    ? `https://www.deezer.com/track/${trackId}`
    : `https://www.deezer.com/search/${encodeURIComponent(`${artist} ${currentTrack.title}`)}`;

  return (
    <section aria-label="Lecteur Deezer" className="overflow-hidden rounded-xl border border-purple-500/30 bg-gradient-to-r from-purple-900/20 to-blue-900/20">
      <audio ref={audioRef} preload="none" onEnded={() => setStatus('idle')} />
      <div className="flex items-center gap-3 p-3">
        {coverUrl && <img src={coverUrl} alt="" className="size-12 shrink-0 rounded-lg object-cover" />}
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium text-white">{currentTrack.title}</p>
          <p role="status" className="text-xs text-purple-300">
            {status === 'unavailable' ? 'Extrait indisponible' : `Extrait Deezer · 30 s · ${trackIndex + 1}/${tracks.length}`}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <button type="button" onClick={() => changeTrack(trackIndex - 1)} disabled={trackIndex === 0} aria-label="Piste précédente" className="rounded-full p-2 text-slate-300 hover:bg-purple-900/40 disabled:opacity-30">
            <SkipBack className="size-4" aria-hidden="true" />
          </button>
          <button type="button" onClick={() => void togglePlayback()} disabled={status === 'loading'} aria-label={status === 'playing' ? 'Pause' : 'Lecture'} className="rounded-full bg-purple-600 p-2.5 text-white hover:bg-purple-500 disabled:opacity-50">
            {status === 'loading' ? <Loader2 className="size-5 animate-spin" aria-hidden="true" /> : status === 'playing' ? <Pause className="size-5" aria-hidden="true" /> : <Play className="size-5" aria-hidden="true" />}
          </button>
          <button type="button" onClick={() => changeTrack(trackIndex + 1)} disabled={trackIndex === tracks.length - 1} aria-label="Piste suivante" className="rounded-full p-2 text-slate-300 hover:bg-purple-900/40 disabled:opacity-30">
            <SkipForward className="size-4" aria-hidden="true" />
          </button>
        </div>
      </div>
      <a href={deezerUrl} target="_blank" rel="noopener noreferrer" className="flex items-center justify-center gap-1.5 border-t border-purple-500/20 bg-purple-900/20 px-3 py-1.5 text-xs text-purple-200 hover:bg-purple-900/40">
        <ExternalLink className="size-3" aria-hidden="true" />
        Écouter en entier sur Deezer
      </a>
    </section>
  );
}
