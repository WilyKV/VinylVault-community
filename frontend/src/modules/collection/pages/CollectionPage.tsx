import { useState } from 'react';
import { useVinylData } from '@/contexts/VinylDataContext';
import { VinylListView } from './VinylListView';

export default function CollectionPage() {
  const { ownedVinyls } = useVinylData();
  const [collectionViewMode, setCollectionViewMode] = useState<'grid' | 'spaces'>('grid');

  return (
    <VinylListView
      vinyls={ownedVinyls}
      emptyMessage="Aucun vinyle dans votre collection"
      showViewToggle={true}
      collectionViewMode={collectionViewMode}
      onViewModeChange={setCollectionViewMode}
    />
  );
}
