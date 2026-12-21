export interface StoreLink {
  name: string;
  url: string;
  bgColor: string;
  textColor: string;
}

export function discogsReleaseUrl(releaseId: number) {
  return `https://www.discogs.com/release/${releaseId}`;
}

/**
 * Generate store search URLs for a vinyl
 */
export function generateStoreLinks(artist: string, title: string, discogsId?: number): StoreLink[] {
  const searchTerm = `${artist} ${title}`.replace(/[^\w\s]/g, ' ').trim();
  const vinylSearchTerm = `${searchTerm} vinyle`;

  return [
    {
      name: 'Amazon',
      url: `https://www.amazon.fr/s?k=${encodeURIComponent(vinylSearchTerm)}`,
      bgColor: 'bg-[#FF9900] hover:bg-[#FFa500]',
      textColor: 'text-black',
    },
    {
      name: 'Fnac',
      url: `https://www.fnac.com/SearchResult/ResultList.aspx?Search=${encodeURIComponent(vinylSearchTerm)}`,
      bgColor: 'bg-[#E1A924] hover:bg-[#D4A020]',
      textColor: 'text-black',
    },
    {
      name: 'eBay',
      url: `https://www.ebay.fr/sch/i.html?_nkw=${encodeURIComponent(vinylSearchTerm)}`,
      bgColor: 'bg-[#0064D2] hover:bg-[#0054B2]',
      textColor: 'text-white',
    },
    ...(discogsId ? [{
      name: 'Discogs',
      url: `https://www.discogs.com/sell/release/${discogsId}?ev=rb`,
      bgColor: 'bg-slate-900 hover:bg-slate-950',
      textColor: 'text-white',
    }] : []),
  ];
}

/**
 * Media types enum for prioritization
 */
export type MediaType = 'soundcloud' | 'bandcamp' | 'youtube' | 'vimeo' | 'spotify' | 'unknown';

/**
 * Parsed media info
 */
export interface ParsedMedia {
  type: MediaType;
  url: string;
  embedUrl: string | null;
  title: string;
  isAudio: boolean; // true for audio-only sources (higher priority)
}

/**
 * Detect media type from URL
 */
export function detectMediaType(url: string): MediaType {
  const lowerUrl = url.toLowerCase();
  if (lowerUrl.includes('soundcloud.com')) return 'soundcloud';
  if (lowerUrl.includes('bandcamp.com')) return 'bandcamp';
  if (lowerUrl.includes('youtube.com') || lowerUrl.includes('youtu.be')) return 'youtube';
  if (lowerUrl.includes('vimeo.com')) return 'vimeo';
  if (lowerUrl.includes('spotify.com')) return 'spotify';
  return 'unknown';
}

/**
 * Parse a Discogs video/media entry and determine its type and embed URL
 */
export function parseMedia(video: { uri: string; title: string }): ParsedMedia {
  const type = detectMediaType(video.uri);
  let embedUrl: string | null = null;
  let isAudio = false;

  switch (type) {
    case 'soundcloud':
      // Soundcloud embed - requires API call to get embed URL, use widget API
      embedUrl = `https://w.soundcloud.com/player/?url=${encodeURIComponent(video.uri)}&color=%23ff5500&auto_play=true&hide_related=true&show_comments=false&show_user=false&show_reposts=false&show_teaser=false`;
      isAudio = true;
      break;

    case 'bandcamp':
      // Bandcamp doesn't have a simple embed URL, link to page instead
      embedUrl = null; // Will open in new tab
      isAudio = true;
      break;

    case 'youtube': {
      const videoId = getYouTubeVideoId(video.uri);
      embedUrl = videoId ? `https://www.youtube.com/embed/${videoId}?autoplay=1&rel=0` : null;
      isAudio = false;
      break;
    }

    case 'vimeo': {
      const vimeoMatch = video.uri.match(/vimeo\.com\/(\d+)/);
      embedUrl = vimeoMatch ? `https://player.vimeo.com/video/${vimeoMatch[1]}?autoplay=1` : null;
      isAudio = false;
      break;
    }

    case 'spotify': {
      // Spotify embed - extract track/album ID
      const spotifyMatch = video.uri.match(/spotify\.com\/(track|album)\/([a-zA-Z0-9]+)/);
      if (spotifyMatch) {
        embedUrl = `https://open.spotify.com/embed/${spotifyMatch[1]}/${spotifyMatch[2]}?utm_source=generator&theme=0`;
      }
      isAudio = true;
      break;
    }

    default:
      embedUrl = null;
      isAudio = false;
  }

  return {
    type,
    url: video.uri,
    embedUrl,
    title: video.title,
    isAudio,
  };
}

/**
 * Sort media by priority: audio sources first, then video
 */
export function sortMediaByPriority(videos: Array<{ uri: string; title: string }>): ParsedMedia[] {
  const parsed = videos.map(parseMedia);

  // Sort: audio sources first (Soundcloud, Bandcamp, Spotify), then video sources
  return parsed.sort((a, b) => {
    // Audio sources have higher priority
    if (a.isAudio && !b.isAudio) return -1;
    if (!a.isAudio && b.isAudio) return 1;

    // Within audio, prioritize: Soundcloud > Bandcamp > Spotify
    const audioPriority: Record<MediaType, number> = {
      soundcloud: 1,
      bandcamp: 2,
      spotify: 3,
      youtube: 4,
      vimeo: 5,
      unknown: 6,
    };

    return audioPriority[a.type] - audioPriority[b.type];
  });
}

/**
 * Extract YouTube video ID from URL
 */
export function getYouTubeVideoId(url: string): string | null {
  const regExp = /^.*(youtu.be\/|v\/|u\/\w\/|embed\/|watch\?v=|&v=)([^#&?]*).*/;
  const match = url.match(regExp);
  return match && match[2].length === 11 ? match[2] : null;
}

/**
 * Extract artist and title from Discogs release
 * When fetching full release from API, title is album only and artists array is populated
 * When from search results, title is "Artist - Album" format
 */
export function extractArtistAndTitle(release: { title: string; artists?: Array<{ name: string }> }): {
  artist: string;
  title: string;
} {
  // If artists array is populated (from full release API), use it directly
  // In this case, release.title is already just the album title
  if (release.artists && release.artists.length > 0) {
    return {
      artist: release.artists[0].name,
      title: release.title,
    };
  }

  // Otherwise parse "Artist - Album" format (from search results)
  const titleParts = release.title.split(' - ');
  if (titleParts.length > 1) {
    return {
      artist: titleParts[0],
      title: titleParts.slice(1).join(' - '),
    };
  }

  // Fallback - no artist info available
  return { artist: '', title: release.title };
}

/**
 * Extract barcode from Discogs identifiers
 */
export function extractBarcode(identifiers?: Array<{ type: string; value: string }>): string | undefined {
  const barcodeIdentifier = identifiers?.find(
    id => id.type === 'Barcode' || id.type === 'EAN'
  );
  return barcodeIdentifier?.value?.replace(/\s/g, '');
}
