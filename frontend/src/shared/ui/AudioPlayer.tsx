import { useState, useEffect } from 'react';
import { Play, Pause, Volume2, VolumeX, ExternalLink } from 'lucide-react';

interface AudioPlayerProps {
  url?: string;
  listenUrl?: string;
  title?: string;
  artist?: string;
  autoPlay?: boolean;
  minimal?: boolean;
  hideVideo?: boolean;
}

/**
 * AudioPlayer component pour lire des previews audio depuis YouTube, Spotify, Deezer, etc.
 *
 * Supporte:
 * - YouTube (embed iframe)
 * - Spotify (embed iframe)
 * - Deezer (embed iframe)
 * - Liens directs MP3/M4A (audio element)
 */
export default function AudioPlayer({ url, listenUrl, title = '', artist = '', autoPlay = false, minimal = false, hideVideo = false }: AudioPlayerProps) {
  const [isPlaying, setIsPlaying] = useState(autoPlay);
  const [isMuted, setIsMuted] = useState(false);
  const [embedType, setEmbedType] = useState<'youtube' | 'spotify' | 'deezer' | 'deezer-preview' | 'audio' | 'unknown'>('unknown');
  const [embedUrl, setEmbedUrl] = useState<string>('');

  // Support both 'url' and 'listenUrl' props
  const audioUrl = url || listenUrl || '';

  useEffect(() => {
    // Déterminer le type d'embed et construire l'URL appropriée
    if (!audioUrl) {
      setEmbedType('unknown');
      return;
    }

    const urlLower = audioUrl.toLowerCase();

    // YouTube
    if (urlLower.includes('youtube.com') || urlLower.includes('youtu.be')) {
      let videoId = '';

      if (urlLower.includes('youtu.be/')) {
        videoId = audioUrl.split('youtu.be/')[1].split('?')[0];
      } else if (urlLower.includes('watch?v=')) {
        videoId = audioUrl.split('watch?v=')[1].split('&')[0];
      } else if (urlLower.includes('embed/')) {
        videoId = audioUrl.split('embed/')[1].split('?')[0];
      }

      if (videoId) {
        setEmbedType('youtube');
        setEmbedUrl(`https://www.youtube.com/embed/${videoId}?enablejsapi=1&autoplay=${autoPlay ? 1 : 0}`);
      }
    }
    // Spotify
    else if (urlLower.includes('spotify.com')) {
      let trackId = '';

      if (urlLower.includes('/track/')) {
        trackId = audioUrl.split('/track/')[1].split('?')[0];
      } else if (urlLower.includes('embed/track/')) {
        trackId = audioUrl.split('embed/track/')[1].split('?')[0];
      }

      if (trackId) {
        setEmbedType('spotify');
        setEmbedUrl(`https://open.spotify.com/embed/track/${trackId}`);
      }
    }
    // Deezer
    else if (urlLower.includes('deezer.com')) {
      let trackId = '';

      if (urlLower.includes('/track/')) {
        trackId = audioUrl.split('/track/')[1].split('?')[0];
      }

      if (trackId) {
        setEmbedType('deezer');
        setEmbedUrl(`https://www.deezer.com/plugins/player?type=tracks&id=${trackId}&autoplay=${autoPlay}`);
      }
    }
    // Deezer preview (direct MP3 stream from CDN)
    else if (urlLower.includes('dzcdn.net') || urlLower.includes('cdns-preview')) {
      setEmbedType('deezer-preview');
      setEmbedUrl(audioUrl);
    }
    // Fichier audio direct
    else if (urlLower.endsWith('.mp3') || urlLower.endsWith('.m4a') || urlLower.endsWith('.ogg') || urlLower.endsWith('.wav')) {
      setEmbedType('audio');
      setEmbedUrl(audioUrl);
    }
    else {
      setEmbedType('unknown');
    }
  }, [audioUrl, autoPlay]);

  const handlePlayPause = () => {
    setIsPlaying(!isPlaying);
  };

  const handleMuteToggle = () => {
    setIsMuted(!isMuted);
  };

  if (!audioUrl || embedType === 'unknown') {
    return null;
  }

  return (
    <div className="bg-gradient-to-r from-purple-900/20 to-blue-900/20 rounded-lg p-4 border border-purple-500/30">
      {!minimal && (
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center space-x-2">
            <Volume2 className="w-4 h-4 text-purple-400" />
            <span className="text-sm font-medium text-purple-300">Audio Preview</span>
          </div>
          <a
            href={audioUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="text-xs text-gray-400 hover:text-purple-400 transition-colors flex items-center space-x-1"
          >
            <span>Ouvrir</span>
            <ExternalLink className="w-3 h-3" />
          </a>
        </div>
      )}

      {/* YouTube Embed */}
      {embedType === 'youtube' && (
        hideVideo ? (
          <div className="relative">
            <div className="h-0 overflow-hidden">
              <iframe
                className="w-full rounded"
                src={embedUrl}
                title={`${artist} - ${title}`}
                width="560"
                height="315"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              />
            </div>
            <div className="flex items-center justify-center gap-3 py-3">
              <button
                onClick={handlePlayPause}
                className="p-3 bg-purple-600 hover:bg-purple-700 rounded-full transition-colors"
                aria-label={isPlaying ? 'Pause' : 'Play'}
              >
                {isPlaying ? (
                  <Pause className="w-5 h-5 text-white" />
                ) : (
                  <Play className="w-5 h-5 text-white" />
                )}
              </button>
              <span className="text-sm text-slate-400">Audio YouTube</span>
            </div>
          </div>
        ) : (
          <div className="relative w-full" style={{ paddingBottom: '56.25%' }}>
            <iframe
              className="absolute top-0 left-0 w-full h-full rounded"
              src={embedUrl}
              title={`${artist} - ${title}`}
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
            />
          </div>
        )
      )}

      {/* Spotify Embed */}
      {embedType === 'spotify' && (
        <div className="w-full">
          <iframe
            className="w-full rounded"
            src={embedUrl}
            height="80"
            frameBorder="0"
            allow="encrypted-media"
            title={`${artist} - ${title}`}
          />
        </div>
      )}

      {/* Deezer Embed */}
      {embedType === 'deezer' && (
        <div className="w-full space-y-2">
          <iframe
            className="w-full rounded"
            src={embedUrl}
            height="80"
            frameBorder="0"
            allow="encrypted-media"
            title={`${artist} - ${title}`}
          />
          <a
            href={artist || title ? `https://www.deezer.com/search/${encodeURIComponent([artist, title].filter(Boolean).join(' '))}` : 'https://www.deezer.com'}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-center gap-1.5 text-xs text-purple-300 hover:text-purple-200 transition-colors"
          >
            <ExternalLink className="w-3 h-3" />
            Écouter en entier sur Deezer
          </a>
        </div>
      )}

      {/* Deezer Preview (CDN stream) */}
      {embedType === 'deezer-preview' && (
        <div className="space-y-2">
          <audio
            src={embedUrl}
            controls
            className="w-full"
            autoPlay={autoPlay}
          />
          <a
            href={artist || title ? `https://www.deezer.com/search/${encodeURIComponent([artist, title].filter(Boolean).join(' '))}` : 'https://www.deezer.com'}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-center gap-1.5 text-xs text-purple-300 hover:text-purple-200 transition-colors"
          >
            <ExternalLink className="w-3 h-3" />
            Écouter en entier sur Deezer
          </a>
        </div>
      )}

      {/* Audio HTML5 */}
      {embedType === 'audio' && (
        <div className="flex items-center space-x-4">
          <button
            onClick={handlePlayPause}
            className="p-3 bg-purple-600 hover:bg-purple-700 rounded-full transition-colors"
            aria-label={isPlaying ? 'Pause' : 'Play'}
          >
            {isPlaying ? (
              <Pause className="w-5 h-5 text-white" />
            ) : (
              <Play className="w-5 h-5 text-white" />
            )}
          </button>

          <div className="flex-1">
            <audio
              src={embedUrl}
              controls
              className="w-full"
              autoPlay={autoPlay}
              muted={isMuted}
            />
          </div>

          <button
            onClick={handleMuteToggle}
            className="p-2 hover:bg-gray-700 rounded transition-colors"
            aria-label={isMuted ? 'Unmute' : 'Mute'}
          >
            {isMuted ? (
              <VolumeX className="w-5 h-5 text-gray-400" />
            ) : (
              <Volume2 className="w-5 h-5 text-gray-400" />
            )}
          </button>
        </div>
      )}
    </div>
  );
}
