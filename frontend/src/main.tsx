import React, { Suspense, lazy } from 'react';
import ReactDOM from 'react-dom/client';
import * as Sentry from '@sentry/react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router';
import { ErrorBoundary } from '@/shared/ui/ErrorBoundary';
import { AuthProvider } from '@/shared/auth/AuthContext';
import { SubscriptionProvider } from '@/shared/subscription/SubscriptionContext';
import { ModalProvider } from '@/contexts/ModalContext';
import { VinylDataProvider } from '@/contexts/VinylDataContext';
import { ProtectedRoute } from '@/shared/auth/ProtectedRoute';
import { LoginForm } from '@/shared/auth/LoginForm';
import { blindTestEnabled } from '@/shared/config/musicFeatures';
import { BlindTestPaused } from '@/modules/blind-test/pages/BlindTestPaused';
const PublicSharePage = lazy(() => import('@/modules/public/pages/PublicSharePage').then(m=>({default:m.PublicSharePage})));
const PublicVotePage = lazy(() => import('@/modules/vote-poll/components/PublicVotePage').then(m=>({default:m.PublicVotePage})));
const PublicBlindTestPage = lazy(() => import('@/modules/blind-test/components/PublicBlindTestPage').then(m=>({default:m.PublicBlindTestPage})));
const JoinBlindTestTeamPage = lazy(() => import('@/modules/blind-test/components/JoinBlindTestTeamPage').then(m=>({default:m.JoinBlindTestTeamPage})));
const LandingPage = lazy(() => import('@/modules/public/pages/LandingPage').then(m=>({default:m.LandingPage})));
const AccountDeletionPage = lazy(() => import('@/modules/public/pages/AccountDeletionPage'));
const FeatureBlindTestPage = lazy(() => import('@/modules/public/pages/FeatureBlindTestPage').then(m=>({default:m.FeatureBlindTestPage})));
const FeatureDiggerPage = lazy(() => import('@/modules/public/pages/FeatureDiggerPage').then(m=>({default:m.FeatureDiggerPage})));
const FeatureStatsPage = lazy(() => import('@/modules/public/pages/FeatureStatsPage').then(m=>({default:m.FeatureStatsPage})));
const LegalPage = lazy(() => import('@/modules/legal/pages/LegalPage').then(m=>({default:m.LegalPage})));
const AppLayout = lazy(() => import('@/layouts/AppLayout').then(m=>({default:m.AppLayout})));
const DashboardPage = lazy(() => import('@/modules/dashboard/pages/DashboardPage'));
const CollectionPage = lazy(() => import('@/modules/collection/pages/CollectionPage'));
const WishlistPage = lazy(() => import('@/modules/collection/pages/WishlistPage'));
import './index.css';

window.addEventListener('beforeinstallprompt', event => {
  event.preventDefault();
  window.deferredPWAPrompt = event as Window['deferredPWAPrompt'];
  window.dispatchEvent(new Event('pwaPromptCaptured'));
});

const VerifyEmailPage = lazy(()=>import('@/shared/auth/VerifyEmailPage'));
const PasswordRecoveryPage = lazy(() => import('@/shared/auth/PasswordRecoveryPage'));
const MorePage = lazy(()=>import('@/modules/dashboard/pages/MorePage'));
// Lazy-loaded pages
const ContactPage = lazy(() => import('@/modules/contact/pages/ContactPage'));
const ProfileSettings = lazy(() =>
  import('@/modules/settings/pages/ProfileSettings').then(m => ({ default: m.ProfileSettings }))
);
const StatsPageWrapper = lazy(() => import('@/modules/stats/pages/StatsPageWrapper'));
const ToolsPageWrapper = lazy(() => import('@/modules/tools/pages/ToolsPageWrapper'));
const BlindTestPageWrapper = lazy(() => import('@/modules/blind-test/pages/BlindTestPageWrapper'));
const VotePollPageWrapper = lazy(() => import('@/modules/vote-poll/pages/VotePollPageWrapper'));
const DiggerNotebook = lazy(() => import('@/modules/digger/pages/DiggerNotebook').then(m => ({ default: m.DiggerNotebook })));
const PersonalPageWrapper = lazy(() => import('@/modules/personal-page/pages/PersonalPageWrapper'));
const AdminPanelWrapper = lazy(() => import('@/modules/admin/pages/AdminPanelWrapper'));

// Initialize Sentry (only when DSN is configured)
if (import.meta.env.VITE_SENTRY_DSN) {
  Sentry.init({
    dsn: import.meta.env.VITE_SENTRY_DSN,
    environment: import.meta.env.MODE,
    tracesSampleRate: 0.1,
    sendDefaultPii: false,
  });
}


const LoadingFallback = () => (
  <div className="flex justify-center py-20">
    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-amber-500" />
  </div>
);

function AppRoutes() {
  return (
    <AuthProvider>
      <SubscriptionProvider>
        <Routes>
          {/* Routes publiques (sans auth) */}
          <Route path="/share/:token" element={<ProtectedRoute><PublicSharePage /></ProtectedRoute>} />
          <Route path="/vote/:token" element={<ProtectedRoute><PublicVotePage /></ProtectedRoute>} />
          <Route path="/blind-test/:token/join" element={<ProtectedRoute>{blindTestEnabled ? <JoinBlindTestTeamPage /> : <BlindTestPaused />}</ProtectedRoute>} />
          <Route path="/blind-test/:token" element={<ProtectedRoute>{blindTestEnabled ? <PublicBlindTestPage /> : <BlindTestPaused />}</ProtectedRoute>} />
          <Route path="/legal/cgv" element={<LegalPage slug="cgu" />} />
          <Route path="/legal/privacy" element={<LegalPage slug="confidentialite" />} />
          <Route path="/account-deletion" element={<AccountDeletionPage />} />
          <Route path="/legal/mentions-legales" element={<LegalPage slug="mentions-legales" />} />

          <Route path="/" element={<LandingPage />} />

          {/* Connexion des membres */}
          <Route path="/verify-email" element={<VerifyEmailPage />} />
          <Route path="/login" element={<LoginForm />} />
          <Route path="/register" element={<Navigate to="/login" replace />} />
          <Route path="/forgot-password" element={<PasswordRecoveryPage key="request" />} />
          <Route path="/reset-password" element={<PasswordRecoveryPage key="reset" reset />} />

          {/* Pages features SEO — accessibles sans auth */}
          <Route path="/features/blind-test" element={blindTestEnabled ? <FeatureBlindTestPage /> : <BlindTestPaused />} />
          <Route path="/features/digger" element={<FeatureDiggerPage />} />
          <Route path="/features/stats" element={<FeatureStatsPage />} />

          {/* Routes authentifiées avec layout */}
          <Route
            element={
              <ProtectedRoute>
                <ModalProvider>
                  <VinylDataProvider>
                    <AppLayout />
                  </VinylDataProvider>
                </ModalProvider>
              </ProtectedRoute>
            }
          >
            <Route path="app" element={<DashboardPage />} />
            <Route path="catalogue" element={<Navigate to="/collection" replace />} />
            <Route path="more" element={<MorePage />} />
            <Route path="collection" element={<CollectionPage />} />
            <Route path="wishlist" element={<WishlistPage />} />
            <Route
              path="stats"
              element={
                <Suspense fallback={<LoadingFallback />}>
                  <StatsPageWrapper />
                </Suspense>
              }
            />
            <Route
              path="tools"
              element={
                <Suspense fallback={<LoadingFallback />}>
                  <ToolsPageWrapper />
                </Suspense>
              }
            />
            <Route
              path="blind-test-app"
              element={
                <Suspense fallback={<LoadingFallback />}>
                  {blindTestEnabled ? <BlindTestPageWrapper /> : <BlindTestPaused />}
                </Suspense>
              }
            />
            <Route
              path="community-vote"
              element={
                <Suspense fallback={<LoadingFallback />}>
                  <VotePollPageWrapper />
                </Suspense>
              }
            />
            <Route
              path="digger"
              element={
                <Suspense fallback={<LoadingFallback />}>
                  <DiggerNotebook />
                </Suspense>
              }
            />
            <Route
              path="my-page"
              element={
                <Suspense fallback={<LoadingFallback />}>
                  <PersonalPageWrapper />
                </Suspense>
              }
            />
            <Route path="plans" element={<Navigate to="/settings" replace />} />
            <Route
              path="contact"
              element={
                <Suspense fallback={<LoadingFallback />}>
                  <ContactPage />
                </Suspense>
              }
            />
            <Route
              path="settings"
              element={
                <Suspense fallback={<LoadingFallback />}>
                  <ProfileSettings />
                </Suspense>
              }
            />
            <Route
              path="admin"
              element={
                <Suspense fallback={<LoadingFallback />}>
                  <AdminPanelWrapper />
                </Suspense>
              }
            />
          </Route>
        </Routes>
      </SubscriptionProvider>
    </AuthProvider>
  );
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <ErrorBoundary>
      <BrowserRouter>
        <Suspense fallback={<LoadingFallback />}>
        <AppRoutes />
        </Suspense>
      </BrowserRouter>
    </ErrorBoundary>
  </React.StrictMode>
);
