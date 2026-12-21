export enum RecordStatus {
  OWNED = 'OWNED',
  WISHLIST = 'WISHLIST',
}

export enum VinylCondition {
  MINT = 'MINT',
  NEAR_MINT = 'NEAR_MINT',
  VERY_GOOD_PLUS = 'VERY_GOOD_PLUS',
  VERY_GOOD = 'VERY_GOOD',
  GOOD = 'GOOD',
  POOR = 'POOR',
}

export const ConditionLabels: Record<VinylCondition, string> = {
  [VinylCondition.MINT]: 'Neuf (M)',
  [VinylCondition.NEAR_MINT]: 'Quasi Neuf (NM)',
  [VinylCondition.VERY_GOOD_PLUS]: 'Très Bon+ (VG+)',
  [VinylCondition.VERY_GOOD]: 'Très Bon (VG)',
  [VinylCondition.GOOD]: 'Bon (G)',
  [VinylCondition.POOR]: 'Mauvais (P)',
};

export interface Track {
  id?: number;
  position: string;
  title: string;
  duration?: string;
  deezerPreviewUrl?: string;
  deezerTrackId?: number;
}

export interface VinylRecord {
  id: number;
  discogsId?: number;
  title: string;
  artist: string;
  year?: number;
  label?: string;
  genre?: string;
  coverUrl?: string;
  listenUrl?: string;
  status: RecordStatus;
  condition?: VinylCondition;
  estimatedPrice?: number;
  paidPrice?: number;
  addedDate: string;
  notes?: string;
  tracks: Track[];
  rating?: number;
  spaceId?: number;
  positionInSpace?: number;
  barcode?: string;
  color?: string;
}

export interface CollectionSpace {
  id: number;
  name: string;
  color?: string;
  sortOrder: number;
  vinylCount: number;
  createdAt: string;
}

export interface CreateSpaceRequest {
  name: string;
  color?: string;
}

export interface UpdateSpaceRequest {
  name?: string;
  color?: string;
  sortOrder?: number;
}

export interface MoveVinylRequest {
  spaceId?: number | null;
  position?: number;
}

export interface CreateVinylRequest {
  title: string;
  artist: string;
  year?: number;
  label?: string;
  genre?: string;
  coverUrl?: string;
  listenUrl?: string;
  status?: RecordStatus;
  condition?: VinylCondition;
  estimatedPrice?: number;
  paidPrice?: number;
  notes?: string;
  rating?: number;
  discogsId?: number;
  barcode?: string;
  catalogueReleaseId?: number;
  color?: string;
  tracks?: Omit<Track, 'id'>[];
}

export interface UpdateVinylRequest {
  title?: string;
  artist?: string;
  year?: number;
  label?: string;
  genre?: string;
  coverUrl?: string;
  listenUrl?: string;
  status?: RecordStatus;
  condition?: VinylCondition;
  estimatedPrice?: number;
  paidPrice?: number;
  notes?: string;
  rating?: number;
  discogsId?: number;
  barcode?: string;
  color?: string;
  tracks?: Omit<Track, 'id'>[];
}

export interface DuplicateCheckResponse {
  inCollection: boolean;
  inWishlist: boolean;
  vinyl: VinylRecord | null;
}

export interface CollectionStats {
  totalCount: number;
  wishlistCount: number;
  totalValue: number | null;
  totalSpent: number | null;
  profit: number | null;
  topGenres: { name: string; count: number }[];
  conditionDistribution: Record<VinylCondition, number>;
  totalTracks: number;
  totalListeningMinutes: number;
  colorDistribution: { name: string; count: number }[];
  decadeDistribution: { name: string; count: number }[];
  topArtists: { name: string; count: number }[];
  avgPrice: number | null;
  topLabels: { name: string; count: number }[];
  acquisitionTimeline: { month: string; count: number; spent: number; value: number }[] | null;
  mostValuableVinyls: { title: string; artist: string; coverUrl: string | null; price: number }[] | null;
  rarityTiers: { over50: number; over100: number; over200: number } | null;
  ratingDistribution: Record<number, number>;
  avgRating: number;
  wishlistInsights: { totalValue: number; count: number; topGenres: { name: string; count: number }[] } | null;
  priceByGenre: { genre: string; avgPrice: number; count: number }[] | null;
  financialLevel?: 'none' | 'basic' | 'advanced';
}

export interface PaginatedResponse<T> {
  data: T[];
  meta: {
    currentPage: number;
    totalPages: number;
    totalItems: number;
    itemsPerPage: number;
  };
}

export interface VinylFilters {
  status?: RecordStatus;
  search?: string;
  sort?: 'addedDate' | 'artist' | 'title' | 'year' | 'estimatedPrice';
  order?: 'ASC' | 'DESC';
  page?: number;
  limit?: number;
}
