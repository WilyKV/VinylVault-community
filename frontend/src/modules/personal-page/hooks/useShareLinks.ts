import { useState, useCallback } from 'react';
import { shareApi } from '@/modules/personal-page/api/shareApi';
import { getErrorMessage } from '@/shared/api/client';
import type { ShareLink, CreateShareLinkRequest, ShowcaseConfig } from '@/shared/types/share';

interface UseShareLinksReturn {
  shareLinks: ShareLink[];
  isLoading: boolean;
  error: string | null;
  fetchShareLinks: () => Promise<void>;
  createShareLink: (data: CreateShareLinkRequest) => Promise<ShareLink>;
  revokeShareLink: (id: number) => Promise<void>;
  deleteShareLink: (id: number) => Promise<void>;
  updateShowcase: (id: number, config: ShowcaseConfig | null) => Promise<ShareLink>;
}

export function useShareLinks(): UseShareLinksReturn {
  const [shareLinks, setShareLinks] = useState<ShareLink[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchShareLinks = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await shareApi.getAll();
      setShareLinks(data);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setIsLoading(false);
    }
  }, []);

  const createShareLink = useCallback(async (data: CreateShareLinkRequest): Promise<ShareLink> => {
    const shareLink = await shareApi.create(data);
    setShareLinks((prev) => [shareLink, ...prev]);
    return shareLink;
  }, []);

  const revokeShareLink = useCallback(async (id: number): Promise<void> => {
    const updated = await shareApi.revoke(id);
    setShareLinks((prev) => prev.map((sl) => (sl.id === id ? updated : sl)));
  }, []);

  const deleteShareLink = useCallback(async (id: number): Promise<void> => {
    await shareApi.delete(id);
    setShareLinks((prev) => prev.filter((sl) => sl.id !== id));
  }, []);

  const updateShowcase = useCallback(async (id: number, config: ShowcaseConfig | null): Promise<ShareLink> => {
    const updated = await shareApi.updateShowcase(id, config);
    setShareLinks((prev) => prev.map((sl) => (sl.id === id ? updated : sl)));
    return updated;
  }, []);

  return {
    shareLinks,
    isLoading,
    error,
    fetchShareLinks,
    createShareLink,
    revokeShareLink,
    deleteShareLink,
    updateShowcase,
  };
}

export default useShareLinks;
