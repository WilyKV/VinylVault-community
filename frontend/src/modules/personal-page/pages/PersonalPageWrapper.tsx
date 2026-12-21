import { useVinylData } from '@/contexts/VinylDataContext';
import { PersonalPage } from '@/modules/personal-page/pages/PersonalPage';

export default function PersonalPageWrapper() {
  const { vinyls, stats } = useVinylData();

  return <PersonalPage vinyls={vinyls} stats={stats} />;
}
