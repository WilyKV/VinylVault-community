import apiClient from '@/shared/api/client';

export interface CommunityVinylResult {
  id: number;
  barcode: string;
  title: string;
  artist: string;
  year?: number;
  label?: string;
  genre?: string;
  coverUrl?: string;
  tracks?: Array<{ position: string; title: string; duration?: string }>;
  createdAt: string;
  source?: 'community' | 'musicbrainz' | 'discogs_cc0' | 'discogs_dump';
  sourceReference?: string | null;
  shopPriceCents?: number | null;
  shopName?: string | null;
  catalogueNumber?: string | null;
  editionCountry?: string | null;
  recordSize?: number | null;
}

export const communityVinylApi = {
  async findByBarcode(barcode: string): Promise<CommunityVinylResult | null> {
    try {
      const response = await apiClient.get<CommunityVinylResult>(
        `/api/community-vinyls/barcode/${encodeURIComponent(barcode)}`
      );
      return response.data;
    } catch {
      return null; // 404 or error = not found
    }
  },
};
