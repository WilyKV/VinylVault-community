export interface RecordShop {
  id: number;
  name: string;
  address: string | null;
  city: string | null;
  country: string | null;
  latitude: number | null;
  longitude: number | null;
  description: string | null;
  rating: number | null; // 1-5
  specialties: string[] | null;
  website: string | null;
  phone: string | null;
  lastVisitedAt: string | null;
  isFavorite: boolean;
  visitsCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface CreateRecordShopRequest {
  name: string;
  address?: string;
  city?: string;
  country?: string;
  latitude?: number;
  longitude?: number;
  description?: string;
  rating?: number;
  specialties?: string[];
  website?: string;
  phone?: string;
  isFavorite?: boolean;
}

export interface UpdateRecordShopRequest extends Partial<CreateRecordShopRequest> {}

export interface ShopVisit {
  id: number;
  visitedAt: string;
  notes: string | null;
  purchases: string[] | null;
  rating: number | null;
  createdAt: string;
}

export interface CreateShopVisitRequest {
  visitedAt?: string;
  notes?: string;
  purchases?: string[];
  rating?: number;
}

export interface Recommendation {
  discogsId: number;
  score: number;
  reason: string;
  data: {
    title: string;
    artist: string;
    year?: string;
    thumb?: string;
    genre?: string[];
    label?: string[];
    community?: {
      want: number;
      have: number;
    };
  };
}
