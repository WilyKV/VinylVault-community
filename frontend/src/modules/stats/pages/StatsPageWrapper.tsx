import { useNavigate } from 'react-router';
import { useVinylData } from '@/contexts/VinylDataContext';
import { StatsPage } from '@/modules/stats/pages/StatsPage';

export default function StatsPageWrapper() {
  const navigate = useNavigate();
  const { stats, statsLoading } = useVinylData();

  return (
    <StatsPage
      stats={stats}
      isLoading={statsLoading}
      onBack={() => navigate('/')}
    />
  );
}
