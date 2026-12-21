import { useNavigate } from 'react-router';
import { useModal } from '@/contexts/ModalContext';
import ToolsPage from '@/modules/tools/pages/ToolsPage';

export default function ToolsPageWrapper() {
  const navigate = useNavigate();
  const { openModal } = useModal();

  return (
    <ToolsPage
      onNavigateToBlindTest={() => navigate('/blind-test-app')}
      onNavigateToCommunityVote={() => navigate('/community-vote')}
      onOpenAiChat={() => openModal('aiChat')}
    />
  );
}
