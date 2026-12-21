import { useEffect, useRef, useState } from 'react';
import { isAxiosError } from 'axios';
import { ExternalLink, Loader2, Pause, Play, SkipBack, SkipForward } from 'lucide-react';
import apiClient from '@/shared/api/client';
import type { Track } from '@/shared/types/vinyl';

type PreviewTrack = Pick<Track, 'position' | 'title' | 'deezerTrackId'>;
type PlaybackStatus = 'loading' | 'ready' | 'playing' | 'missing' | 'lookup-error' | 'blocked' | 'playback-error' | 'widget';

interface Preview {
  url?: string;
  trackId?: number;
  expiresAt?: number;
}

interface PreviewResponse {
  previewUrl: string | null;
  trackId?: number | null;
  expiresIn?: number | null;
}

const statusMessage: Partial<Record<PlaybackStatus, string>> = {
  loading: 'Recherche de l’extrait…',
  missing: 'Extrait indisponible sur Deezer',
  'lookup-error': 'Deezer est temporairement indisponible',
  blocked: 'Appuie à nouveau sur Lecture',
  'playback-error': 'Impossible de charger l’extrait',
  widget: 'Extrait Deezer · 30 s',
};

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

function readPreview({ previewUrl, trackId, expiresIn }: PreviewResponse): Preview | null {
  const url = isDeezerPreview(previewUrl) ? previewUrl : undefined;
  const id = typeof trackId === 'number' && Number.isSafeInteger(trackId) && trackId > 0 ? trackId : undefined;
  if (!url && !id) return null;

  return {
    url,
    trackId: id,
    expiresAt: typeof expiresIn === 'number' && Number.isFinite(expiresIn) ? Date.now() + expiresIn * 1000 : undefined,
  };
}

async function findPreview(artist: string, title: string, trackId: number | undefined, signal: AbortSignal, refresh: boolean): Promise<Preview | null> {
  const refreshParams = refresh ? { refresh: 1 } : {};
  if (trackId) {
    try {
      const { data } = await apiClient.get<PreviewResponse>(`/api/vinyls/deezer-preview/${trackId}`, { signal, params: refreshParams });
      const preview = readPreview({ ...data, trackId });
      if (preview?.url) return preview;
    } catch (error) {
      if (!isAxiosError(error) || error.response?.status !== 404) throw error;
    }
  }

  if (signal.aborted) return null;
  const { data } = await apiClient.get<PreviewResponse>(
    '/api/vinyls/deezer-track', { signal, params: { artist, title, ...refreshParams } },
  );
  return readPreview(data);
}

export function DeezerPreviewPlayer({ tracks, coverUrl, artist }: {
  tracks: PreviewTrack[];
  coverUrl?: string;
  artist: string;
}) {
  const [trackIndex, setTrackIndex] = useState(0);
  const [status, setStatus] = useState<PlaybackStatus>('loading');
  const [preview, setPreview] = useState<Preview | null>(null);
  const [retry, setRetry] = useState(0);
  const audioRef = useRef<HTMLAudioElement>(null);
  const currentTrack = tracks[trackIndex];
  const title = currentTrack?.title;
  const storedTrackId = currentTrack?.deezerTrackId;

  useEffect(() => {
    if (!title) return;
    const audio = audioRef.current;
    const request = new AbortController();
    setStatus('loading');
    setPreview(null);
    void findPreview(artist, title, storedTrackId, request.signal, retry > 0).then(result => {
      if (request.signal.aborted) return;
      setPreview(result);
      setStatus(result || storedTrackId ? 'ready' : 'missing');
    }, () => {
      if (!request.signal.aborted) setStatus('lookup-error');
    });

    return () => {
      request.abort();
      if (audio?.hasAttribute('src')) {
        audio.pause();
        audio.removeAttribute('src');
        audio.load();
      }
    };
  }, [artist, title, storedTrackId, trackIndex, retry]);

  if (!currentTrack) return null;

  const changeTrack = (index: number) => {
    setPreview(null);
    setStatus('loading');
    setRetry(0);
    setTrackIndex(index);
  };

  const trackId = preview?.trackId ?? storedTrackId;
  const canEmbed = typeof trackId === 'number' && Number.isSafeInteger(trackId) && trackId > 0;
  const fallbackToWidget = () => setStatus(canEmbed ? 'widget' : 'playback-error');
  const canRetry = status === 'lookup-error' || status === 'playback-error';
  const togglePlayback = () => {
    const audio = audioRef.current;
    if (status === 'playing') {
      audio?.pause();
      setStatus('ready');
      return;
    }
    if (canRetry || (preview?.expiresAt !== undefined && preview.expiresAt <= Date.now() + 5000)) {
      setPreview(null);
      setStatus('loading');
      setRetry(current => current + 1);
      return;
    }
    if (!audio || !preview?.url) {
      fallbackToWidget();
      return;
    }

    // Keep play() in the click handler so it retains the browser's user gesture.
    void audio.play().then(() => {
      if (audioRef.current === audio) setStatus('playing');
    }, error => {
      if (audioRef.current !== audio) return;
      if (error instanceof DOMException && error.name === 'NotAllowedError') {
        setStatus('blocked');
      } else {
        fallbackToWidget();
      }
    });
  };

  const deezerUrl = canEmbed
    ? `https://www.deezer.com/track/${trackId}`
    : `https://www.deezer.com/search/${encodeURIComponent(`${artist} ${currentTrack.title}`)}`;

  return (
    <section aria-label="Lecteur Deezer" className="overflow-hidden rounded-xl border border-purple-500/30 bg-gradient-to-r from-purple-900/20 to-blue-900/20">
      {status !== 'widget' && (
        <audio
          key={`${trackIndex}-${retry}`}
          ref={audioRef}
          src={preview?.url}
          preload="none"
          onEnded={() => setStatus('ready')}
          onError={event => {
            if (audioRef.current === event.currentTarget && preview?.url) fallbackToWidget();
          }}
        />
      )}
      <div className="flex items-center gap-3 p-3">
        {coverUrl && <img src={coverUrl} alt="" className="size-12 shrink-0 rounded-lg object-cover" />}
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium text-white">{currentTrack.title}</p>
          <p role="status" className="text-xs text-purple-300">
            {statusMessage[status] ?? `Extrait Deezer · 30 s · ${trackIndex + 1}/${tracks.length}`}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <button type="button" onClick={() => changeTrack(trackIndex - 1)} disabled={trackIndex === 0} aria-label="Piste précédente" className="rounded-full p-2 text-slate-300 hover:bg-purple-900/40 disabled:opacity-30">
            <SkipBack className="size-4" aria-hidden="true" />
          </button>
          {status !== 'widget' && (
            <button type="button" onClick={togglePlayback} disabled={status === 'loading' || status === 'missing'} aria-label={status === 'playing' ? 'Pause' : canRetry ? 'Réessayer' : 'Lecture'} className="rounded-full bg-purple-600 p-2.5 text-white hover:bg-purple-500 disabled:opacity-50">
              {status === 'loading' ? <Loader2 className="size-5 animate-spin" aria-hidden="true" /> : status === 'playing' ? <Pause className="size-5" aria-hidden="true" /> : <Play className="size-5" aria-hidden="true" />}
            </button>
          )}
          <button type="button" onClick={() => changeTrack(trackIndex + 1)} disabled={trackIndex === tracks.length - 1} aria-label="Piste suivante" className="rounded-full p-2 text-slate-300 hover:bg-purple-900/40 disabled:opacity-30">
            <SkipForward className="size-4" aria-hidden="true" />
          </button>
        </div>
      </div>
      {status === 'widget' && canEmbed && (
        <iframe
          src={`https://widget.deezer.com/widget/dark/track/${trackId}`}
          title={`Extrait Deezer - ${currentTrack.title}`}
          height={150}
          allow="encrypted-media"
          referrerPolicy="no-referrer"
          className="w-full border-0"
        />
      )}
      <a href={deezerUrl} target="_blank" rel="noopener noreferrer" className="flex items-center justify-center gap-1.5 border-t border-purple-500/20 bg-purple-900/20 px-3 py-1.5 text-xs text-purple-200 hover:bg-purple-900/40">
        <ExternalLink className="size-3" aria-hidden="true" />
        Écouter en entier sur Deezer
      </a>
    </section>
  );
}
