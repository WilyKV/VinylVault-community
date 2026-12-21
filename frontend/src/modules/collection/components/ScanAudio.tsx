import { useMemo } from 'react';
import { Play, Pause, SkipForward, SkipBack } from 'lucide-react';
import { sortMediaByPriority, type ParsedMedia } from '@/shared/utils/storeUrls';

interface AudioPlayerProps {
  videos: Array<{ uri: string; title: string }>;
  coverUrl?: string;
  currentVideoIndex: number | null;
  artist: string;
  title: string;
  onPlay: (index: number) => void;
  onStop: () => void;
  onNext: () => void;
  onPrev: () => void;
}

export function AudioPlayer({ videos, coverUrl, currentVideoIndex, onPlay, onStop, onNext, onPrev }: AudioPlayerProps) {
  // Parse and sort media by priority (audio sources first)
  const sortedMedia = useMemo(() => sortMediaByPriority(videos), [videos]);
  const currentMedia = currentVideoIndex !== null ? sortedMedia[currentVideoIndex] : sortedMedia[0] || null;
  const isPlaying = currentVideoIndex !== null;
  const displayIndex = currentVideoIndex ?? 0;

  // Get source label
  const getSourceLabel = (media: ParsedMedia): string => {
    switch (media.type) {
      case 'soundcloud': return 'SoundCloud';
      case 'bandcamp': return 'Bandcamp';
      case 'spotify': return 'Spotify';
      case 'youtube': return 'YouTube';
      case 'vimeo': return 'Vimeo';
      default: return 'Audio';
    }
  };

  // Get source color
  const getSourceColor = (type: ParsedMedia['type']): string => {
    switch (type) {
      case 'soundcloud': return 'text-orange-400';
      case 'bandcamp': return 'text-cyan-400';
      case 'spotify': return 'text-green-400';
      case 'youtube': return 'text-red-400';
      case 'vimeo': return 'text-blue-400';
      default: return 'text-slate-400';
    }
  };

  if (!currentMedia) return null;

  return (
    <div className="bg-gradient-to-r from-slate-800 to-slate-700 rounded-xl overflow-hidden">
      {/* Hidden iframe for audio playback when playing */}
      {isPlaying && currentMedia.embedUrl && (
        <div className="hidden">
          {currentMedia.type === 'soundcloud' ? (
            <iframe
              src={currentMedia.embedUrl}
              title={currentMedia.title}
              className="w-full h-20"
              allow="autoplay"
              scrolling="no"
              frameBorder="0"
            />
          ) : currentMedia.type === 'spotify' ? (
            <iframe
              src={currentMedia.embedUrl}
              title={currentMedia.title}
              className="w-full h-20"
              allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
              loading="lazy"
            />
          ) : (
            <iframe
              src={currentMedia.embedUrl}
              title={currentMedia.title}
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            />
          )}
        </div>
      )}

      {/* Compact player bar */}
      <div className="flex items-center gap-3 p-3">
        {/* Album cover with play indicator */}
        <div className="relative flex-shrink-0">
          <img
            src={coverUrl || '/placeholder-album.png'}
            alt=""
            className="w-12 h-12 object-cover rounded-lg"
          />
          {isPlaying && (
            <div className="absolute inset-0 flex items-center justify-center bg-black/40 rounded-lg">
              <div className="flex gap-0.5">
                <div className="w-1 h-3 bg-emerald-400 rounded-full animate-pulse" style={{ animationDelay: '0ms' }} />
                <div className="w-1 h-4 bg-emerald-400 rounded-full animate-pulse" style={{ animationDelay: '150ms' }} />
                <div className="w-1 h-2 bg-emerald-400 rounded-full animate-pulse" style={{ animationDelay: '300ms' }} />
              </div>
            </div>
          )}
        </div>

        {/* Track info */}
        <div className="flex-1 min-w-0">
          <p className={`text-sm font-medium truncate ${isPlaying ? 'text-emerald-300' : 'text-white'}`}>
            {currentMedia.title}
          </p>
          <p className={`text-xs ${getSourceColor(currentMedia.type)}`}>
            {getSourceLabel(currentMedia)} • {displayIndex + 1}/{sortedMedia.length}
          </p>
        </div>

        {/* Controls */}
        <div className="flex items-center gap-1 flex-shrink-0">
          <button
            onClick={onPrev}
            disabled={sortedMedia.length <= 1}
            className="p-2 hover:bg-slate-600 disabled:opacity-30 rounded-full transition-colors"
          >
            <SkipBack className="w-4 h-4 text-slate-300" />
          </button>

          {isPlaying ? (
            <button
              onClick={onStop}
              className="p-2.5 bg-emerald-600 hover:bg-emerald-500 rounded-full transition-colors"
            >
              <Pause className="w-5 h-5 text-white" />
            </button>
          ) : (
            <button
              onClick={() => currentMedia.type === 'bandcamp' && !currentMedia.embedUrl
                ? window.open(currentMedia.url, '_blank')
                : onPlay(displayIndex)
              }
              className="p-2.5 bg-emerald-600 hover:bg-emerald-500 rounded-full transition-colors"
            >
              <Play className="w-5 h-5 text-white ml-0.5" />
            </button>
          )}

          <button
            onClick={onNext}
            disabled={sortedMedia.length <= 1}
            className="p-2 hover:bg-slate-600 disabled:opacity-30 rounded-full transition-colors"
          >
            <SkipForward className="w-4 h-4 text-slate-300" />
          </button>
        </div>
      </div>

      {/* Bandcamp notice if no embed */}
      {currentMedia.type === 'bandcamp' && !currentMedia.embedUrl && (
        <div className="px-3 pb-2">
          <p className="text-xs text-cyan-400 text-center">Ouverture sur Bandcamp</p>
        </div>
      )}
    </div>
  );
}
