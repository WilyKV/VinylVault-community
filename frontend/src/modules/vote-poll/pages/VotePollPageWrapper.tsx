import { useModal } from '@/contexts/ModalContext';
import { VotePollPage } from '@/modules/vote-poll/pages/VotePollPage';

export default function VotePollPageWrapper() {
  const { openModal, votePollRefreshTrigger } = useModal();

  return (
    <VotePollPage
      onCreateNew={() => openModal('votePollSetup')}
      refreshTrigger={votePollRefreshTrigger}
    />
  );
}
