export enum ShareLinkType {
  PERMANENT = 'PERMANENT',
  TEMPORARY = 'TEMPORARY',
}

export enum ShareScope {
  COLLECTION = 'COLLECTION',
  WISHLIST = 'WISHLIST',
  ALL = 'ALL',
}

export interface ShowcaseConfig {
  showStats?: boolean;
  showTopGenres?: boolean;
  showTopArtists?: boolean;
  showRecentAdditions?: boolean;
  showRatings?: boolean;
  showBio?: boolean;
  bio?: string;
  headerColor?: string;
  displayMode?: 'grid' | 'list';
  theme?: 'dark' | 'light' | 'vinyl' | 'gradient';
  accentColor?: string;
  avatarUrl?: string;
  displayNameOverride?: string;
  showDecadeDistribution?: boolean;
  showColorDistribution?: boolean;
  showListeningTime?: boolean;
}

export interface ShareLink {
  id: number;
  token: string;
  type: ShareLinkType;
  scope: ShareScope;
  url: string;
  expiresAt: string | null;
  isActive: boolean;
  viewCount: number;
  createdAt: string;
  showcaseConfig: ShowcaseConfig | null;
}

export interface CreateShareLinkRequest {
  type: ShareLinkType;
  scope: ShareScope;
  expiresIn?: number; // seconds
}

export interface PublicShareData {
  ownerName: string;
  scope: ShareScope;
  showcaseConfig: ShowcaseConfig | null;
  stats: {
    totalCount: number;
    totalValue?: number;
    topGenres: { name: string; count: number }[];
  };
  showcase: {
    topArtists: { name: string; count: number }[];
    recentAdditions: import('./vinyl').VinylRecord[];
    avgRating: number;
    ratingDistribution: Record<string, number>;
    decadeDistribution: { name: string; count: number }[];
  };
  vinyls: import('./vinyl').VinylRecord[];
}
