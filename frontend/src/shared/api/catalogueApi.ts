import apiClient from '@/shared/api/client';

export interface CatalogueMetadata {
  artist: string;
  title: string;
  barcode: string | null;
  noVisibleBarcode?: boolean;
  year: number | null;
  label: string | null;
  catalogueNumber: string | null;
  editionCountry: string | null;
  recordSize: number | null;
  genre?: string | null;
  clearGenre?: boolean;
}

export interface CatalogueRelease extends CatalogueMetadata {
  id: number;
  revision: number;
  source: 'community' | 'musicbrainz' | 'discogs_cc0' | 'discogs_dump';
  sourceReference: string | null;
  shopPriceCents: number | null;
  shopName: string | null;
  observedAt: string | null;
  collectionCount?: number | null;
}

export type CatalogueBrowseView = 'recent' | 'popular' | 'all';

export interface CatalogueBrowseResult {
  total: number;
  genres: Array<{ name: string; count: number }>;
  unclassified: number;
  releases: CatalogueRelease[];
  hasMore: boolean;
}

export type CataloguePlan = 'standard' | 'premium';

export interface CatalogueProgress {
  pending: number;
  approved: number;
  rejected: number;
  creditsEarned: number;
  discoveryCredits: number;
  creditsSpent: number;
  creditsAvailable: number;
  completionPoints: number;
  profilePoints: number;
  canRedeem: boolean;
  offers: Record<CataloguePlan, number>;
  periods: Array<{ plan: CataloguePlan; months: number; credits: number; startsAt: string; endsAt: string }>;
  profileVisible: boolean;
}

export type CatalogueStatus = {
  privatePilot: boolean;
  open: boolean;
  joined: boolean;
  discogsLinked: boolean;
} & ({ enabled: false } | ({ enabled: true } & CatalogueProgress));

export interface CatalogueMode {
  enabled: boolean;
}

export interface CatalogueReview {
  id: number;
  proposed: CatalogueRelease;
  current: CatalogueRelease | null;
  hasCoverEvidence: boolean;
  noVisibleBarcode: boolean;
  eligibleForCredit: boolean;
}

export interface CatalogueEvidence {
  photo: File | null;
  price: string;
  shop: string;
}

export interface CatalogueContributor {
  name: string;
  points: number;
  discoveries: number;
}

async function prepareCover(photo: File): Promise<Blob> {
  if (photo.size > 12_000_000) throw new Error('Choisis une photo de couverture de moins de 12 Mo.');
  const picture = await createImageBitmap(photo).catch(() => {
    throw new Error('Cette photo ne peut pas être ouverte. Essaie une image JPEG, PNG ou WebP.');
  });
  try {
    const scale = Math.min(1, 1500 / Math.max(picture.width, picture.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(picture.width * scale));
    canvas.height = Math.max(1, Math.round(picture.height * scale));
    const context = canvas.getContext('2d');
    if (!context) throw new Error('La photo n’a pas pu être préparée.');
    context.drawImage(picture, 0, 0, canvas.width, canvas.height);
    const jpeg = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.8));
    if (!jpeg || jpeg.size > 1_048_576) throw new Error('La photo est trop volumineuse. Essaie de la reprendre.');
    return jpeg;
  } finally {
    picture.close();
  }
}

export const catalogueApi = {
  async status(): Promise<CatalogueStatus> {
    const { data } = await apiClient.get<CatalogueStatus>('/api/catalogue/status');
    if (typeof data?.enabled !== 'boolean' || typeof data?.discogsLinked !== 'boolean') {
      throw new Error('Impossible de vérifier le catalogue actif.');
    }
    return data;
  },

  async pilotOpen(signal: AbortSignal): Promise<boolean> {
    const { data } = await apiClient.get<{ open: boolean }>('/api/catalogue/pilot', { signal });
    return data.open;
  },

  async setMembership(joined: boolean): Promise<CatalogueStatus> {
    const { data } = await apiClient.patch<CatalogueStatus>('/api/catalogue/membership', { joined });
    return data;
  },

  async search(params: { q: string } | { barcode: string }, signal?: AbortSignal): Promise<CatalogueRelease[]> {
    const { data } = await apiClient.get<{ releases: CatalogueRelease[] }>('/api/catalogue/releases', { params, signal });
    return data.releases;
  },

  async browse(params: { q: string; view: CatalogueBrowseView; genre: string; page: number }, signal: AbortSignal): Promise<CatalogueBrowseResult> {
    const { data } = await apiClient.get<CatalogueBrowseResult>('/api/catalogue/browse', { params, signal });
    return data;
  },

  async contribute(metadata: CatalogueMetadata, original: boolean, evidence: CatalogueEvidence, target?: CatalogueRelease): Promise<CatalogueProgress> {
    const body = new FormData();
    body.append('metadata', JSON.stringify({
      ...metadata,
      original,
      targetId: target?.id,
      targetRevision: target?.revision,
      shopPriceCents: evidence.price ? Math.round(Number(evidence.price) * 100) : null,
      shopName: evidence.shop.trim() || null,
    }));
    if (evidence.photo) body.append('coverPhoto', await prepareCover(evidence.photo), 'couverture.jpg');
    const { data } = await apiClient.post<CatalogueProgress>('/api/catalogue/contributions', body, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return data;
  },

  async redeem(plan: CataloguePlan, months: number, requestId: string): Promise<CatalogueProgress> {
    const { data } = await apiClient.post<CatalogueProgress>('/api/catalogue/reward', { plan, months, requestId });
    return data;
  },

  async profile(visible: boolean): Promise<CatalogueProgress> {
    const { data } = await apiClient.patch<CatalogueProgress>('/api/catalogue/profile', { visible });
    return data;
  },

  async leaderboard(): Promise<CatalogueContributor[]> {
    const { data } = await apiClient.get<{ contributors: CatalogueContributor[] }>('/api/catalogue/leaderboard');
    return data.contributors;
  },

  async coverEvidence(id: number, signal: AbortSignal): Promise<Blob> {
    const { data } = await apiClient.get<Blob>(`/api/admin/catalogue/${id}/cover`, { responseType: 'blob', signal });
    return data;
  },

  async mode(signal?: AbortSignal): Promise<CatalogueMode> {
    const { data } = await apiClient.get<CatalogueMode>('/api/admin/catalogue/mode', { signal });
    return data;
  },

  async setMode(enabled: boolean): Promise<CatalogueMode> {
    const { data } = await apiClient.patch<CatalogueMode>('/api/admin/catalogue/mode', { enabled });
    return data;
  },

  async pending(after: number): Promise<CatalogueReview[]> {
    const { data } = await apiClient.get<{ contributions: CatalogueReview[] }>('/api/admin/catalogue/pending', { params: { after } });
    return data.contributions;
  },

  async review(id: number, decision: 'approve' | 'reject'): Promise<void> {
    await apiClient.post(`/api/admin/catalogue/${id}/${decision}`);
  },
};
