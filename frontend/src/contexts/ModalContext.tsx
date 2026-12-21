import { createContext, useContext, useState, useEffect, useRef, useCallback } from 'react';
import type { ReactNode } from 'react';
import { notify } from '@/shared/ui/globalToast';
import type { VinylRecord } from '@/shared/types/vinyl';
import type { BlindTest } from '@/shared/types/blindTest';

export type ModalType = 'scan' | 'add' | 'share' | 'detail' | 'blindTestSetup' | 'votePollSetup' | 'socialShare' | 'massAdd' | 'aiChat' | null;

interface SubscriptionError {
  type: string;
  message: string;
  limit?: number;
  discogsId?: number;
}

export interface ModalContextValue {
  // Modal management
  activeModal: ModalType;
  openModal: (modal: ModalType) => void;
  closeModal: () => void;
  isModalOpen: (modal: ModalType) => boolean;
  hasOpenModal: boolean;

  // Vinyl modal state
  editingVinyl: VinylRecord | null;
  setEditingVinyl: (v: VinylRecord | null) => void;
  selectedVinyl: VinylRecord | null;
  setSelectedVinyl: (v: VinylRecord | null) => void;

  // BlindTest modal state
  activeBlindTestId: number | null;
  setActiveBlindTestId: (id: number | null) => void;
  finishedBlindTest: BlindTest | null;
  setFinishedBlindTest: (bt: BlindTest | null) => void;

  // Trending
  selectedTrendingReleaseId: number | undefined;
  setSelectedTrendingReleaseId: (id: number | undefined) => void;

  // Toast notifications — thin passthrough to the single global toast host.
  showToast: (message: string, type: 'success' | 'error') => void;

  // Subscription error
  subscriptionError: SubscriptionError | null;
  setSubscriptionError: (e: SubscriptionError | null) => void;

  // Vote poll refresh
  votePollRefreshTrigger: number;
  triggerVotePollRefresh: () => void;
}

const ModalContext = createContext<ModalContextValue | undefined>(undefined);

interface ModalProviderProps {
  children: ReactNode;
}

export function ModalProvider({ children }: ModalProviderProps) {
  const [activeModal, setActiveModal] = useState<ModalType>(null);
  const [editingVinyl, setEditingVinyl] = useState<VinylRecord | null>(null);
  const [selectedVinyl, setSelectedVinyl] = useState<VinylRecord | null>(null);
  const [activeBlindTestId, setActiveBlindTestId] = useState<number | null>(null);
  const [finishedBlindTest, setFinishedBlindTest] = useState<BlindTest | null>(null);
  const [selectedTrendingReleaseId, setSelectedTrendingReleaseId] = useState<number | undefined>(undefined);
  const [subscriptionError, setSubscriptionError] = useState<SubscriptionError | null>(null);
  const [votePollRefreshTrigger, setVotePollRefreshTrigger] = useState(0);

  const historyStateRef = useRef(0);

  const openModal = useCallback((modal: ModalType) => setActiveModal(modal), []);
  const closeModal = useCallback(() => setActiveModal(null), []);
  const isModalOpen = useCallback((modal: ModalType) => activeModal === modal, [activeModal]);

  const hasOpenModal = activeModal !== null || editingVinyl !== null;

  const showToast = useCallback((message: string, type: 'success' | 'error') => {
    notify(message, type);
  }, []);

  const triggerVotePollRefresh = useCallback(() => {
    setVotePollRefreshTrigger(prev => prev + 1);
  }, []);

  // Handle Android/iOS back button for modals only (view navigation handled by router)
  useEffect(() => {
    if (!hasOpenModal) return;

    // Push a state so pressing back closes the modal instead of navigating away
    window.history.pushState({ modal: true }, '');
    historyStateRef.current++;

    const handlePopState = () => {
      if (activeModal === 'detail') {
        closeModal();
        setSelectedVinyl(null);
      } else if (activeModal !== null) {
        closeModal();
      } else if (editingVinyl !== null) {
        setEditingVinyl(null);
      }
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [hasOpenModal, activeModal, editingVinyl, closeModal]);

  const value: ModalContextValue = {
    activeModal,
    openModal,
    closeModal,
    isModalOpen,
    hasOpenModal,
    editingVinyl,
    setEditingVinyl,
    selectedVinyl,
    setSelectedVinyl,
    activeBlindTestId,
    setActiveBlindTestId,
    finishedBlindTest,
    setFinishedBlindTest,
    selectedTrendingReleaseId,
    setSelectedTrendingReleaseId,
    showToast,
    subscriptionError,
    setSubscriptionError,
    votePollRefreshTrigger,
    triggerVotePollRefresh,
  };

  return (
    <ModalContext.Provider value={value}>
      {children}
    </ModalContext.Provider>
  );
}

export function useModal(): ModalContextValue {
  const context = useContext(ModalContext);
  if (context === undefined) {
    throw new Error('useModal must be used within a ModalProvider');
  }
  return context;
}
