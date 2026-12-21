import { useEffect, useRef, useState } from 'react';
import { ExternalLink, Loader, Music, Pause, Play } from 'lucide-react';

interface BlindTestPlayerProps {
  url?: string;
  autoPlay?: boolean;
  deezerTrackId?: number;
  artist?: string;
  title?: string;
  showProgressBar?: boolean;
}

export function BlindTestPlayer({ url, autoPlay = false, deezerTrackId, artist, title, showProgressBar = false }: BlindTestPlayerProps) {
  const [isPlaying, setIsPlaying] = useState(false);
  const [needsInteraction, setNeedsInteraction] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    if (!url) return;

    // Cleanup previous audio
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.src = '';
    }

    setIsPlaying(false);
    setNeedsInteraction(false);
    setIsLoading(true);
    setCurrentTime(0);
    setDuration(0);

    const audio = new Audio();
    audioRef.current = audio;

    const onCanPlay = () => {
      setIsLoading(false);
      if (autoPlay) {
        audio.play()
          .then(() => {
            setIsPlaying(true);
            setNeedsInteraction(false);
          })
          .catch(() => {
            // Browser blocked autoplay — show click-to-play
            setNeedsInteraction(true);
          });
      }
    };
    const onEnded = () => { setIsPlaying(false); };
    const onError = () => setIsLoading(false);
    const onTimeUpdate = () => { setCurrentTime(audio.currentTime); };
    const onDurationChange = () => { setDuration(audio.duration || 0); };

    audio.addEventListener('canplay', onCanPlay);
    audio.addEventListener('ended', onEnded);
    audio.addEventListener('error', onError);
    audio.addEventListener('timeupdate', onTimeUpdate);
    audio.addEventListener('durationchange', onDurationChange);

    // Start loading
    audio.src = url;

    return () => {
      audio.pause();
      audio.removeEventListener('canplay', onCanPlay);
      audio.removeEventListener('ended', onEnded);
      audio.removeEventListener('error', onError);
      audio.removeEventListener('timeupdate', onTimeUpdate);
      audio.removeEventListener('durationchange', onDurationChange);
      audio.src = '';
      audioRef.current = null;
    };
  }, [url, autoPlay]);

  const togglePlay = () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (isPlaying) {
      audio.pause();
      setIsPlaying(false);
    } else {
      audio.play().then(() => {
        setIsPlaying(true);
        setNeedsInteraction(false);
      }).catch(() => {});
    }
  };

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const audio = audioRef.current;
    if (!audio) return;
    const time = parseFloat(e.target.value);
    audio.currentTime = time;
    setCurrentTime(time);
  };

  const formatTime = (t: number) => {
    const m = Math.floor(t / 60);
    const s = Math.floor(t % 60);
    return `${m}:${s.toString().padStart(2, '0')}`;
  };

  const getDeezerLink = (): string | null => {
    if (deezerTrackId) {
      return `https://www.deezer.com/track/${deezerTrackId}`;
    }
    if (artist && title) {
      const query = [artist, title].filter(Boolean).join(' ');
      return `https://www.deezer.com/search/${encodeURIComponent(query)}`;
    }
    return null;
  };

  if (!url) return null;

  const deezerLink = getDeezerLink();

  return (
    <div className="bg-gradient-to-r from-purple-900/20 to-blue-900/20 rounded-xl overflow-hidden border border-purple-500/30">
      {/* Autoplay blocked — big click-to-play prompt */}
      {needsInteraction && (
        <button
          onClick={togglePlay}
          className="w-full px-4 py-3 bg-purple-600 hover:bg-purple-500 text-white font-medium flex items-center justify-center gap-2 animate-pulse"
        >
          <Play className="w-5 h-5" />
          Appuyez pour lancer la musique
        </button>
      )}
      <div className="flex items-center gap-3 p-3">
        {/* Animated music icon */}
        <div className="flex-shrink-0 w-10 h-10 bg-slate-900/60 rounded-lg flex items-center justify-center">
          {isLoading ? (
            <Loader className="w-5 h-5 text-purple-400 animate-spin" />
          ) : isPlaying ? (
            <div className="flex items-end gap-[3px] h-4">
              <div className="w-[3px] bg-purple-400 rounded-full animate-bounce" style={{ height: '60%', animationDuration: '0.6s', animationDelay: '0ms' }} />
              <div className="w-[3px] bg-purple-400 rounded-full animate-bounce" style={{ height: '100%', animationDuration: '0.6s', animationDelay: '150ms' }} />
              <div className="w-[3px] bg-purple-400 rounded-full animate-bounce" style={{ height: '40%', animationDuration: '0.6s', animationDelay: '300ms' }} />
              <div className="w-[3px] bg-purple-400 rounded-full animate-bounce" style={{ height: '80%', animationDuration: '0.6s', animationDelay: '100ms' }} />
            </div>
          ) : (
            <Music className="w-5 h-5 text-slate-500" />
          )}
        </div>

        {/* Play/Pause button */}
        <button
          onClick={togglePlay}
          className="flex-shrink-0 w-9 h-9 bg-purple-600 hover:bg-purple-500 rounded-full flex items-center justify-center transition-colors"
        >
          {isPlaying ? (
            <Pause className="w-4 h-4 text-white" />
          ) : (
            <Play className="w-4 h-4 text-white ml-0.5" />
          )}
        </button>

        {/* Label */}
        <span className="text-xs text-purple-400">Deezer Preview</span>
      </div>

      {/* Progress bar (solo mode only) */}
      {showProgressBar && duration > 0 && (
        <div className="px-3 pb-2 flex items-center gap-2">
          <span className="text-xs text-slate-500 w-8 text-right">{formatTime(currentTime)}</span>
          <input
            type="range"
            min={0}
            max={duration}
            step={0.1}
            value={currentTime}
            onChange={handleSeek}
            className="flex-1 h-1 accent-purple-500 cursor-pointer"
          />
          <span className="text-xs text-slate-500 w-8">{formatTime(duration)}</span>
        </div>
      )}

      {/* Deezer link */}
      {deezerLink && (
        <a
          href={deezerLink}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs text-purple-300 hover:text-purple-200 bg-purple-900/20 hover:bg-purple-900/40 transition-colors border-t border-purple-500/20"
        >
          <ExternalLink className="w-3 h-3" />
          Écouter en entier sur Deezer
        </a>
      )}
    </div>
  );
}
