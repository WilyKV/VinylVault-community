export interface DiscogsSearchResult {
  id: number;
  title: string;
  thumb: string;
  year?: string;
  label?: string[];
  barcode?: string[];
  format?: string[];
  country?: string;
  community?: {
    have: number;
    want: number;
  };
}

export interface DiscogsVideo {
  uri: string;
  title: string;
  description?: string;
  duration?: number;
  embed?: boolean;
}

export interface DiscogsRelease {
  id: number;
  title: string;
  artists?: Array<{ name: string }>;
  year?: number;
  labels?: Array<{ name: string }>;
  genres?: string[];
  styles?: string[];
  images?: Array<{ uri: string }>;
  tracklist?: Array<{ position: string; title: string; duration: string }>;
  lowest_price?: number;
  identifiers?: Array<{ type: string; value: string }>;
  videos?: DiscogsVideo[];
  community?: {
    rating: { average: number; count: number };
    have: number;
    want: number;
  };
  num_for_sale?: number;
}
