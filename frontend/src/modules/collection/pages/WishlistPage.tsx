import { useVinylData } from '@/contexts/VinylDataContext';
import { VinylListView } from './VinylListView';

export default function WishlistPage() {
  const { wishlistVinyls } = useVinylData();

  return (
    <VinylListView
      vinyls={wishlistVinyls}
      emptyMessage="Votre wishlist est vide"
      showAiChatButton={true}
    />
  );
}
