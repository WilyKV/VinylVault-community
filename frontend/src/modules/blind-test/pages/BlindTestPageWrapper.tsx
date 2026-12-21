import { useModal } from '@/contexts/ModalContext';
import { BlindTestPage } from '@/modules/blind-test/pages/BlindTestPage';

export default function BlindTestPageWrapper() {
  const { openModal, setActiveBlindTestId } = useModal();

  return (
    <BlindTestPage
      onCreateNew={() => openModal('blindTestSetup')}
      onOpenGame={(id) => setActiveBlindTestId(id)}
    />
  );
}
