import { useState, useCallback } from 'react';
import { spaceApi } from '@/modules/collection/api/spaceApi';
import type { CollectionSpace, CreateSpaceRequest, UpdateSpaceRequest, MoveVinylRequest, VinylRecord } from '@/shared/types/vinyl';

export function useSpaces() {
  const [spaces, setSpaces] = useState<CollectionSpace[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchSpaces = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await spaceApi.getAll();
      setSpaces(data);
    } catch (err) {
      setError('Erreur lors du chargement des espaces');
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  }, []);

  const createSpace = useCallback(async (request: CreateSpaceRequest): Promise<CollectionSpace | null> => {
    setError(null);
    try {
      const newSpace = await spaceApi.create(request);
      setSpaces(prev => [...prev, newSpace]);
      return newSpace;
    } catch (err) {
      setError('Erreur lors de la création de l\'espace');
      console.error(err);
      return null;
    }
  }, []);

  const updateSpace = useCallback(async (id: number, request: UpdateSpaceRequest): Promise<CollectionSpace | null> => {
    setError(null);
    try {
      const updatedSpace = await spaceApi.update(id, request);
      setSpaces(prev => prev.map(s => s.id === id ? updatedSpace : s));
      return updatedSpace;
    } catch (err) {
      setError('Erreur lors de la mise à jour de l\'espace');
      console.error(err);
      return null;
    }
  }, []);

  const deleteSpace = useCallback(async (id: number): Promise<boolean> => {
    setError(null);
    try {
      await spaceApi.delete(id);
      setSpaces(prev => prev.filter(s => s.id !== id));
      return true;
    } catch (err) {
      setError('Erreur lors de la suppression de l\'espace');
      console.error(err);
      return false;
    }
  }, []);

  const reorderSpaces = useCallback(async (spaceIds: number[]): Promise<boolean> => {
    setError(null);
    try {
      const reorderedSpaces = await spaceApi.reorder(spaceIds);
      setSpaces(reorderedSpaces);
      return true;
    } catch (err) {
      setError('Erreur lors de la réorganisation des espaces');
      console.error(err);
      return false;
    }
  }, []);

  const moveVinyl = useCallback(async (vinylId: number, request: MoveVinylRequest): Promise<VinylRecord | null> => {
    setError(null);
    try {
      const updatedVinyl = await spaceApi.moveVinyl(vinylId, request);
      // Update space counts
      setSpaces(prev => prev.map(s => {
        if (s.id === request.spaceId) {
          return { ...s, vinylCount: s.vinylCount + 1 };
        }
        return s;
      }));
      return updatedVinyl;
    } catch (err) {
      setError('Erreur lors du déplacement du vinyle');
      console.error(err);
      return null;
    }
  }, []);

  return {
    spaces,
    isLoading,
    error,
    fetchSpaces,
    createSpace,
    updateSpace,
    deleteSpace,
    reorderSpaces,
    moveVinyl,
  };
}

export default useSpaces;
