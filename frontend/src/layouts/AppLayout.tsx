import { useEffect, useCallback, useRef, Suspense, useMemo, useState, lazy } from 'react';
import { routePrefetchers } from '@/shared/utils/routePrefetchers';
import { Outlet, useLocation, useNavigate } from 'react-router';
import {
  Disc3,
  Archive,
  Heart,
  Ellipsis,
  Plus,
  ScanLine,
  House,
} from 'lucide-react';
import { UserAvatarMenu } from '@/shared/ui/UserAvatarMenu';
import { useAuth } from '@/shared/auth/AuthContext';
import { useModal } from '@/contexts/ModalContext';
import { useVinylData } from '@/contexts/VinylDataContext';
import apiClient from '@/shared/api/client';
const AddVinylModal = lazy(() => import('@/modules/collection/components/AddVinylModal').then(m=>({default:m.AddVinylModal})));
const ScanVinylModal = lazy(() => import('@/modules/collection/components/ScanVinylModal').then(m=>({default:m.ScanVinylModal})));
const VinylDetailModal = lazy(() => import('@/modules/collection/components/VinylDetailModal').then(m=>({default:m.VinylDetailModal})));
const ShareLinkManager = lazy(() => import('@/modules/personal-page/components/ShareLinkManager').then(m=>({default:m.ShareLinkManager})));
import { GlobalToastHost } from '@/shared/ui/GlobalToastHost';
import { CookieBanner } from '@/shared/ui/CookieBanner';
import { InstallPWA } from '@/shared/ui/InstallPWA';
import { PWAPrompt } from '@/shared/ui/PWAPrompt';
import { OfflineIndicator } from '@/shared/ui/OfflineIndicator';
const BlindTestSetup = lazy(() =>
  import('@/modules/blind-test/components/BlindTestSetup').then(m => ({ default: m.BlindTestSetup }))
);
const BlindTestGame = lazy(() =>
  import('@/modules/blind-test/components/BlindTestGame').then(m => ({ default: m.BlindTestGame }))
);
const BlindTestResults = lazy(() =>
  import('@/modules/blind-test/components/BlindTestResults').then(m => ({ default: m.BlindTestResults }))
);
const VotePollSetup = lazy(() =>
  import('@/modules/vote-poll/components/VotePollSetup').then(m => ({ default: m.VotePollSetup }))
);
const MassAddVinylModal = lazy(() =>
  import('@/modules/collection/components/MassAddVinylModal').then(m => ({ default: m.MassAddVinylModal }))
);
const AiChatModal = lazy(() =>
  import('@/modules/ai-chat/components/AiChatModal').then(m => ({ default: m.AiChatModal }))
);
const SocialShareGenerator = lazy(() =>
  import('@/modules/personal-page/components/SocialShareGenerator')
);
import SubscriptionErrorModal from '@/shared/subscription/SubscriptionErrorModal';
import { getVinylSubscriptionError } from '@/shared/subscription/vinylQuota';
import type { VinylRecord, CreateVinylRequest, UpdateVinylRequest } from '@/shared/types/vinyl';

const LoadingSpinner = () => (
  <div className="flex justify-center py-20">
    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-amber-500" />
  </div>
);

type NavRoute = {
  path: string;
  icon: React.ComponentType<{ className?: string }>;
  label: string;
};

export function AppLayout() {
  const { user, isImpersonating, stopImpersonation, refreshUser } = useAuth();
  const {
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
    triggerVotePollRefresh,
  } = useModal();

  const location = useLocation();
  const navigate = useNavigate();

  // Handle ?action=scan deep-link (used by PWA shortcuts)
  const actionHandledRef = useRef(false);
  useEffect(() => {
    if (actionHandledRef.current) return;
    const params = new URLSearchParams(location.search);
    if (params.get('action') === 'scan') {
      actionHandledRef.current = true;
      openModal('scan');
      navigate(location.pathname, { replace: true });
    }
  }, [location.search, location.pathname, openModal, navigate]);



  const {
    vinyls,
    createVinyl,
    updateVinyl,
    deleteVinyl,
    toggleStatus,
    fetchStats,
    discogsToken,
  } = useVinylData();
  const [initialBarcode, setInitialBarcode] = useState<string>();

  // Handle OAuth & Stripe callback redirects
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const discogsStatus = params.get('discogs');
    const message = params.get('message');

    if (discogsStatus === 'success') {
      showToast('Compte Discogs connecté avec succès !', 'success');
      void refreshUser();
      window.history.replaceState({}, '', window.location.pathname);
    } else if (discogsStatus === 'error') {
      showToast(message ? decodeURIComponent(message) : 'Erreur lors de la connexion à Discogs', 'error');
      window.history.replaceState({}, '', window.location.pathname);
    }

    const verifyEmailToken = params.get('verify_email');
    if (verifyEmailToken) {
      apiClient.post('/api/auth/verify-email', { token: verifyEmailToken })
        .then(() => {
          showToast('Email vérifié avec succès !', 'success');
          window.history.replaceState({}, '', window.location.pathname);
        })
        .catch(() => {
          showToast('Lien de vérification invalide ou expiré', 'error');
          window.history.replaceState({}, '', window.location.pathname);
        });
    }

  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const showVinylSubscriptionError = useCallback((error: unknown, discogsId?: number) => {
    const subscriptionIssue = getVinylSubscriptionError(error, discogsId);
    if (subscriptionIssue) setSubscriptionError(subscriptionIssue);
  }, [setSubscriptionError]);

  const closeSubscriptionError = useCallback(() => setSubscriptionError(null), [setSubscriptionError]);

  const createVinylWithQuotaCheck = useCallback(async (data: CreateVinylRequest) => {
    try {
      return await createVinyl(data);
    } catch (error) {
      showVinylSubscriptionError(error, data.discogsId);
      throw error;
    }
  }, [createVinyl, showVinylSubscriptionError]);

  const handleSaveVinyl = useCallback(async (data: CreateVinylRequest) => {
    try {
      if (editingVinyl) {
        await updateVinyl(editingVinyl.id, data as UpdateVinylRequest);
        setEditingVinyl(null);
        closeModal();
      } else {
        const createdVinyl = await createVinyl(data);
        closeModal();
        setSelectedVinyl(createdVinyl);
        openModal('detail');
      }
      await fetchStats();
    } catch (error) {
      showVinylSubscriptionError(error, data.discogsId ?? editingVinyl?.discogsId);
      throw error;
    }
  }, [editingVinyl, updateVinyl, createVinyl, fetchStats, setEditingVinyl, closeModal, setSelectedVinyl, openModal, showVinylSubscriptionError]);

  const handleDeleteVinyl = useCallback(async (id: number) => {
    await deleteVinyl(id);
    await fetchStats();
  }, [deleteVinyl, fetchStats]);

  const handleToggleStatus = useCallback(async (id: number) => {
    try {
      await toggleStatus(id);
      await fetchStats();
    } catch (error) {
      const quota = getVinylSubscriptionError(error, selectedVinyl?.discogsId);
      if (!quota) throw error;
      setSubscriptionError(quota);
    }
  }, [toggleStatus, fetchStats, selectedVinyl, setSubscriptionError]);

  const handleUpdateVinyl = useCallback(async (id: number, data: UpdateVinylRequest) => {
    await updateVinyl(id, data);
    await fetchStats();
    setSelectedVinyl(selectedVinyl ? { ...selectedVinyl, ...data } as VinylRecord : null);
  }, [updateVinyl, fetchStats, setSelectedVinyl, selectedVinyl]);

  const handleScanSave = useCallback(async (data: CreateVinylRequest) => {
    const createdVinyl = await createVinylWithQuotaCheck(data);
    await fetchStats();
    return createdVinyl;
  }, [createVinylWithQuotaCheck, fetchStats]);

  // Map nav paths to their prefetch importers (matches React.lazy() paths exactly)
  const navPrefetchMap: Record<string, () => Promise<unknown>> = {
    '/stats': routePrefetchers.stats,
    '/tools': routePrefetchers.tools,
    '/blind-test-app': routePrefetchers.blindTest,
    '/community-vote': routePrefetchers.votePoll,
    '/digger': routePrefetchers.digger,
    '/my-page': routePrefetchers.myPage,
    '/admin': routePrefetchers.admin,
    '/contact': routePrefetchers.contact,
    '/settings': routePrefetchers.settings,
  };

  const prefetchOnHover = (path: string) => () => {
    navPrefetchMap[path]?.().catch(() => {});
  };

  // Bottom nav items — 4 items split 2 left / 2 right around the central scanner
  const navItems: NavRoute[] = useMemo(() => [
    { path: '/app', icon: House, label: 'Accueil' },
    { path: '/collection', icon: Archive, label: 'Collection' },
    { path: '/wishlist', icon: Heart, label: 'Souhaits' },
    { path: '/more', icon: Ellipsis, label: 'Plus' },
  ], []);

  return (
    <div className="vv-shell min-h-screen bg-slate-900 pb-24">
      {/* Impersonation Banner */}
      {isImpersonating && (
        <div className="bg-red-600 text-white px-4 py-2 flex items-center justify-between">
          <p className="text-sm font-medium">
            Vous utilisez le compte de <strong>{user?.email}</strong>
          </p>
          <button
            onClick={async () => {
              try {
                await stopImpersonation();
                navigate('/admin');
              } catch (error) {
                console.error('Failed to stop impersonation:', error);
              }
            }}
            className="px-3 py-1 bg-white text-red-600 hover:bg-red-50 rounded text-sm font-medium transition-colors"
          >
            Revenir à mon compte
          </button>
        </div>
      )}

      {/* Email verification banner */}
      {user && user.emailVerified === false && (
        <div className="bg-amber-600 text-white px-4 py-2 flex items-center justify-between">
          <p className="text-sm">
            Veuillez vérifier votre adresse email. Consultez votre boîte de réception.
          </p>
          <button
            onClick={async () => {
              try {
                await apiClient.post('/api/auth/resend-verification');
                showToast('Email de vérification renvoyé !', 'success');
              } catch {
                showToast('Erreur lors du renvoi', 'error');
              }
            }}
            className="px-3 py-1 bg-white text-amber-600 hover:bg-amber-50 rounded text-sm font-medium transition-colors shrink-0"
          >
            Renvoyer
          </button>
        </div>
      )}

      {/* Header */}
      <header className="bg-slate-800 border-b border-slate-700 fixed inset-x-0 top-0 z-40">
        <div className="max-w-7xl mx-auto px-3 sm:px-4 h-16 flex items-center justify-between gap-2">
          <button
            onClick={() => navigate('/app')}
            className="flex items-center gap-2 hover:opacity-80 transition-opacity"
          >
            <Disc3 className="w-8 h-8 text-amber-500" />
            <h1 className="text-base sm:text-xl font-bold text-white">VinylVault</h1>
          </button>
          <div className="flex items-center gap-2">
            <button
              onClick={() => openModal('add')}
              className="p-2 bg-amber-600 hover:bg-amber-700 rounded-lg transition-colors disabled:opacity-50"
              title="Ajouter un vinyle"
              aria-label="Ajouter un vinyle"
            >
              <Plus className="w-5 h-5 text-white" />
            </button>
            <UserAvatarMenu />
          </div>
        </div>
      </header>


      {/* Main Content — pages rendered via <Outlet /> */}
      <main className="max-w-7xl mx-auto px-4 py-6">
        <Suspense fallback={<LoadingSpinner />}>
          <Outlet />
        </Suspense>
      </main>

      {/* Bottom Navigation */}
      <nav className="fixed bottom-0 left-0 right-0 bg-slate-800 border-t border-slate-700 z-40">
        <div className="max-w-7xl mx-auto px-2">
          <div className="flex items-end justify-around relative">
            {/* Left nav items (2) */}
            {navItems.slice(0, 2).map(({ path, icon: Icon, label }) => (
              <button
                key={path} aria-current={location.pathname === path ? 'page' : undefined}
                onClick={() => navigate(path)}
                onMouseEnter={prefetchOnHover(path)}
                onFocus={prefetchOnHover(path)}
                className={`flex flex-col items-center py-3 px-1.5 transition-colors ${
                  location.pathname === path
                    ? 'text-amber-500'
                    : 'text-slate-400 hover:text-slate-300'
                }`}
              >
                <Icon className="w-6 h-6" />
                <span className="text-[11px] mt-0.5">{label}</span>
              </button>
            ))}

            {/* Center Scan Button */}
            <button
              onClick={() => openModal('scan')}
              className="flex flex-col items-center -mt-4 transition-transform active:scale-95 disabled:opacity-50"
              aria-label="Scanner un vinyle"
            >
              <div className="w-16 h-16 bg-emerald-500 hover:bg-emerald-400 rounded-full flex items-center justify-center shadow-lg shadow-emerald-500/30 border-4 border-slate-800">
                <ScanLine className="w-8 h-8 text-white" />
              </div>
              <span className="text-[11px] mt-0.5 text-emerald-400 font-medium">Scanner</span>
            </button>

            {/* Right nav items (2) */}
            {navItems.slice(2).map(({ path, icon: Icon, label }) => (
              <button
                key={path} aria-current={location.pathname === path ? 'page' : undefined}
                onClick={() => navigate(path)}
                onMouseEnter={prefetchOnHover(path)}
                onFocus={prefetchOnHover(path)}
                className={`flex flex-col items-center py-3 px-1.5 transition-colors ${
                  location.pathname === path
                    ? 'text-amber-500'
                    : 'text-slate-400 hover:text-slate-300'
                }`}
              >
                <Icon className="w-6 h-6" />
                <span className="text-[11px] mt-0.5">{label}</span>
              </button>
            ))}
          </div>
        </div>
      </nav>

      {/* Global Modals */}
      {(editingVinyl !== null || isModalOpen('add')) && <Suspense fallback={<LoadingSpinner />}>
        <AddVinylModal
        isOpen={editingVinyl !== null || isModalOpen('add')}
        onClose={() => {
          setEditingVinyl(null);
          setInitialBarcode(undefined);
          closeModal();
        }}
        onSave={handleSaveVinyl}
        editingVinyl={editingVinyl}
        discogsToken={discogsToken}
        initialBarcode={initialBarcode}
        onOpenScanner={initialBarcode ? undefined : () => {
          setSelectedTrendingReleaseId(undefined);
          openModal('scan');
        }}
        onOpenMassAdd={() => {
          closeModal();
          openModal('massAdd');
        }}
      /></Suspense>}

      {isModalOpen('scan') && <Suspense fallback={<LoadingSpinner />}>
        <ScanVinylModal
        isOpen={isModalOpen('scan')}
        onClose={() => {
          closeModal();
          setSelectedTrendingReleaseId(undefined);
        }}
        onSave={handleScanSave}
        onUpdate={handleUpdateVinyl}
        onOpenManualSearch={() => {
          setInitialBarcode(undefined);
          closeModal();
          openModal('add');
        }}
        onAddFromBarcode={(barcode) => {
          setInitialBarcode(barcode);
          openModal('add');
        }}
        discogsToken={discogsToken}
        initialReleaseId={selectedTrendingReleaseId}
      /></Suspense>}

      {(isModalOpen('share')) && <Suspense fallback={<LoadingSpinner />}>
        <ShareLinkManager
        isOpen={isModalOpen('share')}
        onClose={closeModal}
      /></Suspense>}

      {(isModalOpen('detail')) && <Suspense fallback={<LoadingSpinner />}>
        <VinylDetailModal
        isOpen={isModalOpen('detail')}
        onClose={() => {
          closeModal();
          setSelectedVinyl(null);
        }}
        vinyl={selectedVinyl}
        onSave={handleUpdateVinyl}
        onDelete={handleDeleteVinyl}
        onToggleStatus={handleToggleStatus}
        discogsToken={discogsToken}
        privateDeezerBetaEnabled={user?.privateDeezerBetaEnabled && !isImpersonating}
      /></Suspense>}

      <SubscriptionErrorModal
        isOpen={subscriptionError !== null}
        onClose={closeSubscriptionError}
        errorType={subscriptionError?.type || ''}
        message={subscriptionError?.message || ''}
        limit={subscriptionError?.limit}
        discogsId={subscriptionError?.discogsId}
      />

      {isModalOpen('blindTestSetup') && (
        <Suspense fallback={<LoadingSpinner />}>
        <BlindTestSetup
          isOpen={isModalOpen('blindTestSetup')}
          onClose={closeModal}
          onCreated={(id) => {
            closeModal();
            setActiveBlindTestId(id);
          }}
        />
      </Suspense>)}

      {activeBlindTestId !== null && finishedBlindTest === null && (
        <Suspense fallback={<LoadingSpinner />}>
          <BlindTestGame
            blindTestId={activeBlindTestId}
            onClose={() => {
              setActiveBlindTestId(null);
              navigate('/blind-test-app');
            }}
            onFinished={(blindTest) => {
              if (blindTest) {
                setFinishedBlindTest(blindTest);
              } else {
                setActiveBlindTestId(null);
                navigate('/blind-test-app');
              }
            }}
          />
        </Suspense>
      )}

      {finishedBlindTest !== null && (
        <Suspense fallback={<LoadingSpinner />}>
          <BlindTestResults
            blindTest={finishedBlindTest}
            onClose={() => {
              setActiveBlindTestId(null);
              setFinishedBlindTest(null);
              navigate('/blind-test-app');
            }}
          />
        </Suspense>
      )}

      {isModalOpen('votePollSetup') && (
        <Suspense fallback={<LoadingSpinner />}>
        <VotePollSetup
          isOpen={isModalOpen('votePollSetup')}
          onClose={closeModal}
          onCreated={() => {
            closeModal();
            navigate('/community-vote');
            triggerVotePollRefresh();
          }}
          vinyls={vinyls}
        />
      </Suspense>)}

      {isModalOpen('massAdd') && (
        <Suspense fallback={<LoadingSpinner />}>
        <MassAddVinylModal
          isOpen={isModalOpen('massAdd')}
          onClose={closeModal}
          onSave={createVinylWithQuotaCheck}
            onSaved={fetchStats}
        />
      </Suspense>)}

      {isModalOpen('aiChat') && (
        <Suspense fallback={<LoadingSpinner />}>
        <AiChatModal
          isOpen={isModalOpen('aiChat')}
          onClose={closeModal}
          onSave={handleScanSave}
        />
      </Suspense>)}

      {isModalOpen('socialShare') && (
        <Suspense fallback={<LoadingSpinner />}>
        <SocialShareGenerator
          vinyls={vinyls}
          isOpen={isModalOpen('socialShare')}
          onClose={closeModal}
        />
      </Suspense>)}

      {/* Overlays */}
      {!hasOpenModal && <CookieBanner />}
      <InstallPWA />
      <PWAPrompt />
      <OfflineIndicator />

      {/* Single toast host — every notification (including useModal().showToast
          and API 429 warnings from non-React modules) renders here. */}
      <GlobalToastHost />
    </div>
  );
}

export default AppLayout;
