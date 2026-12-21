import { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { QRCodeSVG } from 'qrcode.react';
import {
  User,
  Shield,
  Lock,
  LogOut,
  Loader2,
  AlertCircle,
  CheckCircle,
  Disc3,
  ExternalLink,
  Trash2,
  Users,
  Plus,
  ChevronDown,
  Archive,
  Download,
  Bell,
  Cookie,
} from 'lucide-react';
import { useAuth } from '@/shared/auth/AuthContext';
import { profileApi, type UserProfile, type TwoFactorSetupResponse } from '@/modules/settings/api/profileApi';
import { userApi, adminApi, type UserPreferences as UserPrefsType } from '@/modules/settings/api/userApi';
import { subscriptionApi, type SubscriptionInfo } from '@/shared/subscription/subscriptionApi';
import { initiateDiscogsAuth, getDiscogsAuthStatus, disconnectDiscogs } from '@/shared/api/discogsApi';
import { DiscogsTransferNotice } from '@/shared/ui/DiscogsTransferNotice';
import type { ChangePasswordRequest, User as UserType, CreateUserRequest } from '@/shared/types/user';
// Section IDs for expandable state
type SectionId = 'profile' | 'limits' | 'security' | 'discogs' | 'preferences' | 'admin' | 'danger';

export function ProfileSettings() {
  const { logout, refreshUser, user: authUser } = useAuth();
  const navigate = useNavigate();
  const [query] = useSearchParams();
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  // Expandable sections state - all collapsed by default
  const [expandedSections, setExpandedSections] = useState<Set<SectionId>>(
    () => new Set(query.get('section') === 'suppression' ? ['danger'] : []),
  );

  const toggleSection = (section: SectionId) => {
    setExpandedSections(prev => {
      const newSet = new Set(prev);
      if (newSet.has(section)) {
        newSet.delete(section);
      } else {
        newSet.add(section);
      }
      return newSet;
    });
  };

  // Profile fields
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [displayName, setDisplayName] = useState('');

  // Password fields
  const [passwordData, setPasswordData] = useState<ChangePasswordRequest>({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });
  const [isChangingPassword, setIsChangingPassword] = useState(false);

  // 2FA states
  const [show2FASetup, setShow2FASetup] = useState(false);
  const [twoFactorData, setTwoFactorData] = useState<TwoFactorSetupResponse | null>(null);
  const [totpCode, setTotpCode] = useState('');
  const [is2FALoading, setIs2FALoading] = useState(false);
  const [show2FADisable, setShow2FADisable] = useState(false);
  const [disableCode, setDisableCode] = useState('');

  // Discogs OAuth states
  const [isConnectedToDiscogs, setIsConnectedToDiscogs] = useState(authUser?.isConnectedToDiscogs ?? false);
  const [discogsUsername, setDiscogsUsername] = useState<string | null>(null);
  const [isLoadingDiscogs, setIsLoadingDiscogs] = useState(false);


  // Subscription states
  const [subscriptionInfo, setSubscriptionInfo] = useState<SubscriptionInfo | null>(null);
  const [isLoadingSubscription, setIsLoadingSubscription] = useState(false);

  // Admin states
  const [users, setUsers] = useState<UserType[]>([]);
  const [isLoadingUsers, setIsLoadingUsers] = useState(false);
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [isCreatingUser, setIsCreatingUser] = useState(false);
  const [newUser, setNewUser] = useState<CreateUserRequest>({
    email: '',
    password: '',
    displayName: '',
  });

  // Preferences states
  const [preferences, setPreferences] = useState<UserPrefsType | null>(null);
  const [isLoadingPreferences, setIsLoadingPreferences] = useState(false);
  const [hasLoadedPreferences, setHasLoadedPreferences] = useState(false);

  // Account deletion states
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  const [isDeletingAccount, setIsDeletingAccount] = useState(false);

  useEffect(() => {
    loadProfile();
    loadDiscogsStatus();
    loadSubscriptionInfo();
  }, []);

  useEffect(() => {
    if (authUser?.isAdmin) {
      loadUsers();
    }
  }, [authUser?.isAdmin]);

  // Lazy load preferences when section is opened
  useEffect(() => {
    if (expandedSections.has('preferences') && !hasLoadedPreferences) {
      loadPreferences();
    }
  }, [expandedSections, hasLoadedPreferences]);

  const loadProfile = async () => {
    try {
      setIsLoading(true);
      const data = await profileApi.getProfile();
      setProfile(data);
      setFirstName(data.firstName || '');
      setLastName(data.lastName || '');
      setDisplayName(data.displayName || '');
    } catch {
      setError('Erreur lors du chargement du profil');
    } finally {
      setIsLoading(false);
    }
  };

  const loadDiscogsStatus = async () => {
    try {
      const status = await getDiscogsAuthStatus();
      setIsConnectedToDiscogs(status.connected);
      setDiscogsUsername(status.username);
    } catch {
      // Ignore error
    }
  };

  const loadSubscriptionInfo = async () => {
    try {
      setIsLoadingSubscription(true);
      const data = await subscriptionApi.getInfo();
      setSubscriptionInfo(data);
    } catch {
      // Ignore error
    } finally {
      setIsLoadingSubscription(false);
    }
  };

  const handleConnectDiscogs = async () => {
    try {
      setIsLoadingDiscogs(true);
      const { authorizeUrl } = await initiateDiscogsAuth();
      window.location.href = authorizeUrl;
    } catch (err) {
      setError('Erreur lors de la connexion à Discogs');
      setIsLoadingDiscogs(false);
    }
  };

  const handleDisconnectDiscogs = async () => {
    if (!confirm('Voulez-vous vraiment déconnecter votre compte Discogs ?')) return;

    try {
      setIsLoadingDiscogs(true);
      await disconnectDiscogs();
      setIsConnectedToDiscogs(false);
      setDiscogsUsername(null);
      setSuccess('Compte Discogs déconnecté');
      await refreshUser();
    } catch (err) {
      setError('Erreur lors de la déconnexion');
    } finally {
      setIsLoadingDiscogs(false);
    }
  };


  const loadUsers = async () => {
    try {
      setIsLoadingUsers(true);
      const data = await adminApi.getUsers();
      setUsers(data);
    } catch {
      // Ignore error
    } finally {
      setIsLoadingUsers(false);
    }
  };

  const clearMessages = () => {
    setError(null);
    setSuccess(null);
  };

  const handleSaveProfile = async () => {
    setIsSaving(true);
    clearMessages();

    try {
      await profileApi.updateProfile({
        firstName: firstName || undefined,
        lastName: lastName || undefined,
        displayName: displayName || undefined,
      });
      setSuccess('Profil mis à jour avec succès');
      await loadProfile();
    } catch {
      setError('Erreur lors de la mise à jour du profil');
    } finally {
      setIsSaving(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    clearMessages();

    if (passwordData.newPassword !== passwordData.confirmPassword) {
      setError('Les mots de passe ne correspondent pas');
      return;
    }

    if (passwordData.newPassword.length < 8) {
      setError('Le nouveau mot de passe doit contenir au moins 8 caractères');
      return;
    }

    setIsChangingPassword(true);

    try {
      await userApi.changePassword(passwordData);
      setSuccess('Mot de passe modifié avec succès');
      setPasswordData({ currentPassword: '', newPassword: '', confirmPassword: '' });
    } catch {
      setError('Erreur lors du changement de mot de passe');
    } finally {
      setIsChangingPassword(false);
    }
  };

  const handleSetup2FA = async () => {
    setIs2FALoading(true);
    clearMessages();

    try {
      const data = await profileApi.setup2FA();
      setTwoFactorData(data);
      setShow2FASetup(true);
    } catch {
      setError('Erreur lors de la configuration 2FA');
    } finally {
      setIs2FALoading(false);
    }
  };

  const handleVerify2FA = async () => {
    if (totpCode.length !== 6) return;

    setIs2FALoading(true);
    clearMessages();

    try {
      await profileApi.verify2FA(totpCode);
      setSuccess('2FA activé avec succès');
      setShow2FASetup(false);
      setTwoFactorData(null);
      setTotpCode('');
      await loadProfile();
    } catch {
      setError('Code invalide. Veuillez réessayer.');
    } finally {
      setIs2FALoading(false);
    }
  };

  const handleDisable2FA = async () => {
    if (disableCode.length !== 6) return;

    setIs2FALoading(true);
    clearMessages();

    try {
      await profileApi.disable2FA(disableCode);
      setSuccess('2FA désactivé avec succès');
      setShow2FADisable(false);
      setDisableCode('');
      await loadProfile();
    } catch {
      setError('Code invalide. Veuillez réessayer.');
    } finally {
      setIs2FALoading(false);
    }
  };


  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newUser.email || !newUser.password) return;

    setIsCreatingUser(true);
    clearMessages();

    try {
      await adminApi.createUser(newUser);
      setSuccess('Utilisateur créé avec succès');
      setNewUser({ email: '', password: '', displayName: '' });
      setShowCreateForm(false);
      await loadUsers();
    } catch {
      setError('Erreur lors de la création de l\'utilisateur');
    } finally {
      setIsCreatingUser(false);
    }
  };

  const loadPreferences = async () => {
    try {
      setIsLoadingPreferences(true);
      const data = await userApi.getPreferences();
      setPreferences(data);
      setHasLoadedPreferences(true);
    } catch {
      setHasLoadedPreferences(true);
    } finally {
      setIsLoadingPreferences(false);
    }
  };

  const handleTogglePreference = async (key: keyof UserPrefsType, value: boolean) => {
    if (!preferences) return;
    const updated = { ...preferences, [key]: value };
    setPreferences(updated);
    try {
      await userApi.updatePreferences({ [key]: value });
    } catch {
      setPreferences(preferences);
      setError('Erreur lors de la mise a jour des preferences');
    }
  };

  const handleExportData = async () => {
    try {
      const response = await userApi.exportData();
      const blob = new Blob([JSON.stringify(response, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `vinylvault-export-${new Date().toISOString().split('T')[0]}.json`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      setError('Erreur lors de l\'export des données');
    }
  };

  const handleDeleteAccount = async () => {
    if (deleteConfirmText !== 'SUPPRIMER') return;

    setIsDeletingAccount(true);
    clearMessages();

    try {
      await userApi.deleteAccount();
      logout();
    } catch {
      setError('Erreur lors de la suppression du compte');
      setIsDeletingAccount(false);
    }
  };

  const handleDeleteUser = async (userId: number) => {
    if (!confirm('Êtes-vous sûr de vouloir supprimer cet utilisateur ?')) return;

    clearMessages();

    try {
      await adminApi.deleteUser(userId);
      setSuccess('Utilisateur supprimé');
      await loadUsers();
    } catch {
      setError('Erreur lors de la suppression');
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="w-8 h-8 text-amber-500 animate-spin" />
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      {/* Header */}
      <h2 className="text-2xl font-bold text-white">Réglages</h2>

      {error && (
        <div className="flex items-center gap-2 p-3 bg-red-900/30 border border-red-700 rounded-lg text-red-400 text-sm">
          <AlertCircle className="w-4 h-4 flex-shrink-0" />
          {error}
        </div>
      )}

      {success && (
        <div className="flex items-center gap-2 p-3 bg-emerald-900/30 border border-emerald-700 rounded-lg text-emerald-400 text-sm">
          <CheckCircle className="w-4 h-4 flex-shrink-0" />
          {success}
        </div>
      )}

      {/* Section 1: Mon Profil */}
      <div className="bg-slate-800 rounded-xl overflow-hidden">
        <button
          onClick={() => toggleSection('profile')}
          className="w-full flex items-center justify-between p-4 hover:bg-slate-700/50 transition-colors"
        >
          <div className="flex items-center gap-2">
            <User className="w-5 h-5 text-amber-500" />
            <h3 className="text-lg font-semibold text-white">Mon profil</h3>
          </div>
          <ChevronDown
            className={`w-5 h-5 text-slate-400 transition-transform duration-200 ${
              expandedSections.has('profile') ? 'rotate-180' : ''
            }`}
          />
        </button>

        {expandedSections.has('profile') && (
          <div className="p-4 pt-3 space-y-4 border-t border-slate-700">
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1">Email</label>
              <input
                type="email"
                value={profile?.email || ''}
                disabled
                className="w-full px-3 py-2 bg-slate-700/50 border border-slate-600 rounded-lg text-slate-400 cursor-not-allowed"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-sm font-medium text-slate-300 mb-1">Prénom</label>
                <input
                  type="text"
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-700 border border-slate-600 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-amber-500"
                  placeholder="Votre prénom"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-300 mb-1">Nom</label>
                <input
                  type="text"
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-700 border border-slate-600 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-amber-500"
                  placeholder="Votre nom"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1">Nom d'affichage</label>
              <input
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="w-full px-3 py-2 bg-slate-700 border border-slate-600 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-amber-500"
                placeholder="Comment vous souhaitez être appelé"
              />
            </div>

            <button
              onClick={handleSaveProfile}
              disabled={isSaving}
              className="w-full py-2 bg-amber-600 hover:bg-amber-700 disabled:bg-amber-800 text-white rounded-lg transition-colors flex items-center justify-center gap-2"
            >
              {isSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
              {isSaving ? 'Enregistrement...' : 'Enregistrer'}
            </button>
          </div>
        )}
      </div>

      {/* Limites du compte */}
      <div className="bg-slate-800 rounded-xl overflow-hidden">
        <button
          onClick={() => toggleSection('limits')}
          className="w-full flex items-center justify-between p-4 hover:bg-slate-700/50 transition-colors"
        >
          <div className="flex items-center gap-2">
            <Archive className="w-5 h-5 text-amber-500" />
            <h3 className="text-lg font-semibold text-white">Mes limites</h3>
          </div>
          <ChevronDown
            className={`w-5 h-5 text-slate-400 transition-transform duration-200 ${
              expandedSections.has('limits') ? 'rotate-180' : ''
            }`}
          />
        </button>

        {expandedSections.has('limits') && (
          <div className="p-4 pt-3 space-y-4 border-t border-slate-700">
            {isLoadingSubscription ? (
              <div className="py-4 text-center">
                <Loader2 className="w-6 h-6 text-amber-500 animate-spin mx-auto" />
              </div>
            ) : subscriptionInfo ? (
              <>
                {/* Usage progress bars */}
                <div className="space-y-3">
                  <UsageBar
                    label="Collection"
                    current={subscriptionInfo.current_collection_count}
                    limit={subscriptionInfo.collection_limit}
                    color="emerald"
                  />
                  <UsageBar
                    label="Liste de souhaits"
                    current={subscriptionInfo.current_wishlist_count}
                    limit={subscriptionInfo.wishlist_limit}
                    color="pink"
                  />
                  <UsageBar
                    label="Liens de partage"
                    current={subscriptionInfo.current_share_link_count}
                    limit={subscriptionInfo.share_link_limit}
                    color="blue"
                  />
                </div>

              </>
            ) : (
              <p className="text-slate-400 text-sm text-center py-4">Impossible de charger les limites du compte</p>
            )}
          </div>
        )}
      </div>

      {/* Section 4: Sécurité */}
      <div className="bg-slate-800 rounded-xl overflow-hidden">
        <button
          onClick={() => toggleSection('security')}
          className="w-full flex items-center justify-between p-4 hover:bg-slate-700/50 transition-colors"
        >
          <div className="flex items-center gap-2">
            <Shield className="w-5 h-5 text-amber-500" />
            <h3 className="text-lg font-semibold text-white">Sécurité</h3>
          </div>
          <ChevronDown
            className={`w-5 h-5 text-slate-400 transition-transform duration-200 ${
              expandedSections.has('security') ? 'rotate-180' : ''
            }`}
          />
        </button>

        {expandedSections.has('security') && (
          <div className="p-4 pt-3 space-y-6 border-t border-slate-700">
            {/* Change Password */}
            <div className="space-y-4 pb-6 border-b border-slate-700">
              <div className="flex items-center gap-2">
                <Lock className="w-4 h-4 text-slate-400" />
                <h4 className="font-medium text-white">Changer le mot de passe</h4>
              </div>

              <form onSubmit={handleChangePassword} className="space-y-3">
                <input
                  type="password"
                  value={passwordData.currentPassword}
                  onChange={(e) => setPasswordData({ ...passwordData, currentPassword: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-700 border border-slate-600 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-amber-500"
                  placeholder="Mot de passe actuel"
                  required
                />
                <input
                  type="password"
                  value={passwordData.newPassword}
                  onChange={(e) => setPasswordData({ ...passwordData, newPassword: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-700 border border-slate-600 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-amber-500"
                  placeholder="Nouveau mot de passe"
                  minLength={8}
                  required
                />
                <input
                  type="password"
                  value={passwordData.confirmPassword}
                  onChange={(e) => setPasswordData({ ...passwordData, confirmPassword: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-700 border border-slate-600 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-amber-500"
                  placeholder="Confirmer le nouveau mot de passe"
                  required
                />
                <button
                  type="submit"
                  disabled={isChangingPassword}
                  className="w-full py-2 bg-slate-700 hover:bg-slate-600 disabled:bg-slate-800 text-white rounded-lg transition-colors flex items-center justify-center gap-2"
                >
                  {isChangingPassword ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
                  {isChangingPassword ? 'Modification...' : 'Modifier le mot de passe'}
                </button>
              </form>
            </div>

            {/* 2FA */}
            <div className="space-y-4">
              <div className="flex items-center gap-2">
                <Shield className="w-4 h-4 text-slate-400" />
                <h4 className="font-medium text-white">Authentification à deux facteurs</h4>
              </div>

              {profile?.twoFactorEnabled ? (
                <div className="space-y-3">
                  <div className="flex items-center gap-2 text-emerald-400">
                    <CheckCircle className="w-5 h-5" />
                    <span>2FA activé</span>
                  </div>

                  {show2FADisable ? (
                    <div className="space-y-3">
                      <p className="text-slate-400 text-sm">Entrez un code pour désactiver le 2FA.</p>
                      <input
                        type="text"
                        value={disableCode}
                        onChange={(e) => setDisableCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                        placeholder="000000"
                        className="w-full px-3 py-2 bg-slate-700 border border-slate-600 rounded-lg text-white text-center text-2xl tracking-widest font-mono focus:outline-none focus:ring-2 focus:ring-amber-500"
                        maxLength={6}
                      />
                      <div className="flex gap-2">
                        <button
                          onClick={() => setShow2FADisable(false)}
                          className="flex-1 py-2 bg-slate-700 hover:bg-slate-600 text-white rounded-lg"
                        >
                          Annuler
                        </button>
                        <button
                          onClick={handleDisable2FA}
                          disabled={is2FALoading || disableCode.length !== 6}
                          className="flex-1 py-2 bg-red-600 hover:bg-red-500 disabled:bg-red-800 text-white rounded-lg flex items-center justify-center gap-2"
                        >
                          {is2FALoading ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Désactiver'}
                        </button>
                      </div>
                    </div>
                  ) : (
                    <button
                      onClick={() => setShow2FADisable(true)}
                      className="w-full py-2 bg-red-600/20 hover:bg-red-600/30 text-red-400 border border-red-600/50 rounded-lg"
                    >
                      Désactiver le 2FA
                    </button>
                  )}
                </div>
              ) : show2FASetup && twoFactorData ? (
                <div className="space-y-4">
                  <p className="text-slate-400 text-sm">
                    Scannez ce QR code avec votre application d'authentification :
                  </p>
                  <div className="flex justify-center p-4 bg-white rounded-lg">
                    <QRCodeSVG
                      value={twoFactorData.qrCodeUrl}
                      size={160}
                      bgColor="#ffffff"
                      fgColor="#000000"
                    />
                  </div>
                  <p className="text-slate-400 text-sm">
                    Ou entrez ce code : <code className="text-amber-400 bg-slate-700 px-2 py-1 rounded">{twoFactorData.secret}</code>
                  </p>
                  <input
                    type="text"
                    value={totpCode}
                    onChange={(e) => setTotpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    placeholder="Code à 6 chiffres"
                    className="w-full px-3 py-2 bg-slate-700 border border-slate-600 rounded-lg text-white text-center text-2xl tracking-widest font-mono focus:outline-none focus:ring-2 focus:ring-amber-500"
                    maxLength={6}
                  />
                  <div className="flex gap-2">
                    <button
                      onClick={() => { setShow2FASetup(false); setTwoFactorData(null); setTotpCode(''); }}
                      className="flex-1 py-2 bg-slate-700 hover:bg-slate-600 text-white rounded-lg"
                    >
                      Annuler
                    </button>
                    <button
                      onClick={handleVerify2FA}
                      disabled={is2FALoading || totpCode.length !== 6}
                      className="flex-1 py-2 bg-emerald-600 hover:bg-emerald-500 disabled:bg-emerald-800 text-white rounded-lg flex items-center justify-center gap-2"
                    >
                      {is2FALoading ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Activer'}
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  <p className="text-slate-400 text-sm">
                    Protégez votre compte avec l'authentification à deux facteurs.
                  </p>
                  <button
                    onClick={handleSetup2FA}
                    disabled={is2FALoading}
                    className="w-full py-2 bg-emerald-600 hover:bg-emerald-500 disabled:bg-emerald-800 text-white rounded-lg flex items-center justify-center gap-2"
                  >
                    {is2FALoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Shield className="w-4 h-4" />}
                    {is2FALoading ? 'Configuration...' : 'Activer le 2FA'}
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Section 3: Intégration Discogs */}
      <div className="bg-slate-800 rounded-xl overflow-hidden">
        <button
          onClick={() => toggleSection('discogs')}
          className="w-full flex items-center justify-between p-4 hover:bg-slate-700/50 transition-colors"
        >
          <div className="flex items-center gap-2">
            <Disc3 className="w-5 h-5 text-amber-500" />
            <h3 className="text-lg font-semibold text-white">Intégration Discogs</h3>
            {isConnectedToDiscogs && (
              <span className="px-2 py-0.5 bg-emerald-600/20 text-emerald-400 text-xs rounded-full">Connecté</span>
            )}
          </div>
          <ChevronDown
            className={`w-5 h-5 text-slate-400 transition-transform duration-200 ${
              expandedSections.has('discogs') ? 'rotate-180' : ''
            }`}
          />
        </button>

        {expandedSections.has('discogs') && (
          <div className="p-4 pt-3 space-y-4 border-t border-slate-700">
            <p className="text-slate-400 text-sm">
              Connectez votre compte Discogs pour rechercher et ajouter des vinyles.
            </p>

            {isConnectedToDiscogs ? (
              <div className="space-y-3">
                <div className="flex items-center gap-2 text-emerald-400">
                  <CheckCircle className="w-5 h-5" />
                  <span>{discogsUsername ? <>Compte associé <strong>@{discogsUsername}</strong></> : 'Compte Discogs associé'}</span>
                </div>
                <button
                  onClick={handleDisconnectDiscogs}
                  disabled={isLoadingDiscogs}
                  className="w-full py-2 bg-red-600/20 hover:bg-red-600/30 text-red-400 border border-red-600/50 rounded-lg flex items-center justify-center gap-2"
                >
                  {isLoadingDiscogs ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
                  Déconnecter mon compte Discogs
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                <DiscogsTransferNotice />
                <button
                  onClick={handleConnectDiscogs}
                  disabled={isLoadingDiscogs}
                  className="w-full py-3 bg-gradient-to-r from-orange-600 to-red-600 hover:from-orange-700 hover:to-red-700 text-white rounded-lg flex items-center justify-center gap-2 font-medium"
                >
                  {isLoadingDiscogs ? <Loader2 className="w-5 h-5 animate-spin" /> : <ExternalLink className="w-5 h-5" />}
                  Connecter mon compte Discogs
                </button>
                <p className="text-slate-500 text-xs text-center">
                  Vous serez redirigé vers Discogs pour autoriser l'accès
                </p>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Section: Preferences */}
      <div className="bg-slate-800 rounded-xl overflow-hidden">
        <button
          onClick={() => toggleSection('preferences')}
          className="w-full flex items-center justify-between p-4 hover:bg-slate-700/50 transition-colors"
        >
          <div className="flex items-center gap-2">
            <Bell className="w-5 h-5 text-amber-500" />
            <h3 className="text-lg font-semibold text-white">Préférences</h3>
          </div>
          <ChevronDown
            className={`w-5 h-5 text-slate-400 transition-transform duration-200 ${
              expandedSections.has('preferences') ? 'rotate-180' : ''
            }`}
          />
        </button>

        {expandedSections.has('preferences') && (
          <div className="p-4 pt-3 space-y-6 border-t border-slate-700">
            {isLoadingPreferences ? (
              <div className="py-4 text-center">
                <Loader2 className="w-6 h-6 text-amber-500 animate-spin mx-auto" />
              </div>
            ) : preferences ? (
              <>
                {/* Notifications */}
                <div className="space-y-3">
                  <div className="flex items-center gap-2 mb-2">
                    <Bell className="w-4 h-4 text-slate-400" />
                    <h4 className="font-medium text-white">Notifications</h4>
                  </div>

                  <ToggleRow
                    label="Notifications push"
                    description="Recevoir des notifications push dans le navigateur"
                    checked={preferences.notificationPushEnabled}
                    onChange={(v) => handleTogglePreference('notificationPushEnabled', v)}
                  />
                  <ToggleRow
                    label="Notifications email"
                    description="Recevoir des notifications par email"
                    checked={preferences.notificationEmailEnabled}
                    onChange={(v) => handleTogglePreference('notificationEmailEnabled', v)}
                  />

                  <div className="pl-4 border-l-2 border-slate-700 space-y-3 mt-2">
                    <ToggleRow
                      label="Nouvelles fonctionnalités"
                      checked={preferences.notifyNewFeatures}
                      onChange={(v) => handleTogglePreference('notifyNewFeatures', v)}
                    />
                    <ToggleRow
                      label="Promotions"
                      checked={preferences.notifyPromotions}
                      onChange={(v) => handleTogglePreference('notifyPromotions', v)}
                    />
                    <ToggleRow
                      label="Activité du compte"
                      checked={preferences.notifyAccountActivity}
                      onChange={(v) => handleTogglePreference('notifyAccountActivity', v)}
                    />
                    <ToggleRow
                      label="Communauté"
                      checked={preferences.notifyCommunityUpdates}
                      onChange={(v) => handleTogglePreference('notifyCommunityUpdates', v)}
                    />
                  </div>
                </div>

                {/* Cookies */}
                <div className="space-y-3 pt-4 border-t border-slate-700">
                  <div className="flex items-center gap-2 mb-2">
                    <Cookie className="w-4 h-4 text-slate-400" />
                    <h4 className="font-medium text-white">Cookies</h4>
                  </div>

                  <ToggleRow
                    label="Cookies analytiques"
                    description="Nous aident à améliorer l'application"
                    checked={preferences.cookieAnalytics}
                    onChange={(v) => handleTogglePreference('cookieAnalytics', v)}
                  />
                  <ToggleRow
                    label="Cookies marketing"
                    description="Personnalisation des publicités"
                    checked={preferences.cookieMarketing}
                    onChange={(v) => handleTogglePreference('cookieMarketing', v)}
                  />
                </div>
              </>
            ) : (
              <p className="text-slate-400 text-sm text-center py-4">Impossible de charger les préférences</p>
            )}
          </div>
        )}
      </div>

      {/* Section 4: Administration (Admin only) */}
      {authUser?.isAdmin && (
        <div className="bg-slate-800 rounded-xl overflow-hidden">
          <button
            onClick={() => toggleSection('admin')}
            className="w-full flex items-center justify-between p-4 hover:bg-slate-700/50 transition-colors"
          >
            <div className="flex items-center gap-2">
              <Users className="w-5 h-5 text-amber-500" />
              <h3 className="text-lg font-semibold text-white">Administration</h3>
              <span className="px-2 py-0.5 bg-amber-600/20 text-amber-400 text-xs rounded-full">Admin</span>
            </div>
            <ChevronDown
              className={`w-5 h-5 text-slate-400 transition-transform duration-200 ${
                expandedSections.has('admin') ? 'rotate-180' : ''
              }`}
            />
          </button>

          {expandedSections.has('admin') && (
            <div className="p-4 pt-3 space-y-4 border-t border-slate-700">
              {/* Full admin panel link */}
              <button
                onClick={() => navigate('/admin')}
                className="w-full flex items-center justify-center gap-2 px-4 py-3 bg-gradient-to-r from-purple-600 to-purple-700 hover:from-purple-500 hover:to-purple-600 text-white rounded-lg font-medium transition-all"
              >
                <Shield className="w-5 h-5" />
                Panneau d'administration complet
              </button>

              <div className="flex items-center justify-between">
                <p className="text-slate-400 text-sm">Gérer les utilisateurs de l'application</p>
                <button
                  onClick={() => setShowCreateForm(!showCreateForm)}
                  className="flex items-center gap-2 px-3 py-1.5 bg-amber-600 hover:bg-amber-700 text-white text-sm rounded-lg"
                >
                  <Plus className="w-4 h-4" />
                  Nouvel utilisateur
                </button>
              </div>

              {/* Create User Form */}
              {showCreateForm && (
                <form onSubmit={handleCreateUser} className="space-y-3 p-4 bg-slate-700/50 rounded-lg">
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    <input
                      type="email"
                      value={newUser.email}
                      onChange={(e) => setNewUser({ ...newUser, email: e.target.value })}
                      className="px-3 py-2 bg-slate-700 border border-slate-600 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-amber-500"
                      placeholder="Email *"
                      required
                    />
                    <input
                      type="password"
                      value={newUser.password}
                      onChange={(e) => setNewUser({ ...newUser, password: e.target.value })}
                      className="px-3 py-2 bg-slate-700 border border-slate-600 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-amber-500"
                      placeholder="Mot de passe *"
                      minLength={8}
                      required
                    />
                    <input
                      type="text"
                      value={newUser.displayName || ''}
                      onChange={(e) => setNewUser({ ...newUser, displayName: e.target.value })}
                      className="px-3 py-2 bg-slate-700 border border-slate-600 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-amber-500"
                      placeholder="Nom d'affichage"
                    />
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setShowCreateForm(false)}
                      className="px-4 py-2 bg-slate-700 hover:bg-slate-600 text-white rounded-lg"
                    >
                      Annuler
                    </button>
                    <button
                      type="submit"
                      disabled={isCreatingUser}
                      className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 disabled:bg-emerald-800 text-white rounded-lg flex items-center gap-2"
                    >
                      {isCreatingUser ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
                      Créer
                    </button>
                  </div>
                </form>
              )}

              {/* Users List */}
              <div className="divide-y divide-slate-700">
                {isLoadingUsers ? (
                  <div className="py-4 text-center">
                    <Loader2 className="w-6 h-6 text-amber-500 animate-spin mx-auto" />
                  </div>
                ) : users.length === 0 ? (
                  <div className="py-4 text-center text-slate-400">Aucun utilisateur</div>
                ) : (
                  users.map((user) => (
                    <div key={user.id} className="py-3 flex items-center justify-between">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-white">{user.email}</span>
                          {user.isAdmin && (
                            <span className="px-2 py-0.5 bg-amber-600/20 text-amber-400 text-xs rounded-full">Admin</span>
                          )}
                          {user.id === authUser?.id && (
                            <span className="px-2 py-0.5 bg-emerald-600/20 text-emerald-400 text-xs rounded-full">Vous</span>
                          )}
                        </div>
                        {user.displayName && <p className="text-sm text-slate-400">{user.displayName}</p>}
                      </div>
                      {user.id !== authUser?.id && !user.isAdmin && (
                        <button
                          onClick={() => handleDeleteUser(user.id)}
                          className="p-2 text-red-400 hover:bg-red-900/30 rounded-lg"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Section: Zone de danger */}
      <div className="bg-slate-800 rounded-xl overflow-hidden border border-red-900/30">
        <button
          onClick={() => toggleSection('danger')}
          className="w-full flex items-center justify-between p-4 hover:bg-slate-700/50 transition-colors"
        >
          <div className="flex items-center gap-2">
            <Trash2 className="w-5 h-5 text-red-500" />
            <h3 className="text-lg font-semibold text-red-400">Zone de danger</h3>
          </div>
          <ChevronDown
            className={`w-5 h-5 text-slate-400 transition-transform duration-200 ${
              expandedSections.has('danger') ? 'rotate-180' : ''
            }`}
          />
        </button>

        {expandedSections.has('danger') && (
          <div className="p-4 pt-3 space-y-4 border-t border-red-900/30">
            <div>
              <p className="text-slate-300 text-sm font-medium mb-1">Exporter mes données (RGPD Art. 20)</p>
              <p className="text-slate-500 text-xs mb-2">
                Télécharge un fichier JSON avec votre profil, votre collection et vos préférences.
              </p>
              <button
                onClick={handleExportData}
                className="w-full py-2.5 bg-slate-700 hover:bg-slate-600 text-slate-300 border border-slate-600 rounded-lg transition-colors flex items-center justify-center gap-2 font-medium"
              >
                <Download className="w-4 h-4" />
                Exporter mes données
              </button>
            </div>

            <div className="border-t border-red-900/30 pt-4">
              <p className="text-slate-400 text-sm mb-3">
                La suppression de votre compte est irréversible. Toutes vos données seront supprimées.
              </p>
              <button
                onClick={() => setShowDeleteModal(true)}
                className="w-full py-2.5 bg-red-600/20 hover:bg-red-600/30 text-red-400 border border-red-600/50 rounded-lg transition-colors flex items-center justify-center gap-2 font-medium"
              >
                <Trash2 className="w-4 h-4" />
                Supprimer mon compte
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Delete Account Modal */}
      {showDeleteModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4" onClick={() => setShowDeleteModal(false)}>
          <div className="bg-slate-800 rounded-xl p-6 max-w-md w-full border border-red-700/50" onClick={e => e.stopPropagation()}>
            <div className="flex items-center gap-3 mb-4">
              <div className="p-2 bg-red-600/20 rounded-lg">
                <AlertCircle className="w-6 h-6 text-red-400" />
              </div>
              <h3 className="text-lg font-bold text-white">Supprimer mon compte</h3>
            </div>

            <p className="mb-4 text-sm text-slate-300">
              Cette action est définitive et ne peut pas être annulée.
            </p>

            <div className="mb-4">
              <label className="block text-sm text-slate-400 mb-1.5">
                Tapez <strong className="text-red-400">SUPPRIMER</strong> pour confirmer
              </label>
              <input
                type="text"
                value={deleteConfirmText}
                onChange={(e) => setDeleteConfirmText(e.target.value)}
                className="w-full px-3 py-2 bg-slate-700 border border-slate-600 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-red-500"
                placeholder="SUPPRIMER"
              />
            </div>

            <div className="flex gap-2">
              <button
                onClick={() => { setShowDeleteModal(false); setDeleteConfirmText(''); }}
                className="flex-1 py-2.5 bg-slate-700 hover:bg-slate-600 text-white rounded-lg transition-colors"
              >
                Annuler
              </button>
              <button
                onClick={handleDeleteAccount}
                disabled={deleteConfirmText !== 'SUPPRIMER' || isDeletingAccount}
                className="flex-1 py-2.5 bg-red-600 hover:bg-red-500 disabled:bg-red-800 disabled:cursor-not-allowed text-white rounded-lg transition-colors flex items-center justify-center gap-2"
              >
                {isDeletingAccount ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
                {isDeletingAccount ? 'Suppression...' : 'Confirmer'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Logout Button */}
      <button
        onClick={logout}
        className="w-full py-3 bg-red-600/20 hover:bg-red-600/30 text-red-400 border border-red-600/50 rounded-xl transition-colors flex items-center justify-center gap-2"
      >
        <LogOut className="w-5 h-5" />
        Se déconnecter
      </button>

    </div>
  );
}

function UsageBar({ label, current, limit, color }: { label: string; current: number; limit: number | null; color: 'emerald' | 'pink' | 'blue' }) {
  const percentage = limit ? Math.min((current / limit) * 100, 100) : 0;
  const isNearLimit = limit ? percentage >= 80 : false;

  const colorMap = {
    emerald: { bar: 'bg-emerald-500', text: 'text-emerald-400' },
    pink: { bar: 'bg-pink-500', text: 'text-pink-400' },
    blue: { bar: 'bg-blue-500', text: 'text-blue-400' },
  };

  return (
    <div>
      <div className="flex items-center justify-between mb-1">
        <span className="text-slate-300 text-sm">{label}</span>
        <span className={`text-xs font-medium ${isNearLimit ? 'text-amber-400' : 'text-slate-400'}`}>
          {current}{limit !== null ? `/${limit}` : ''}
        </span>
      </div>
      {limit !== null && (
        <div className="h-2 bg-slate-700 rounded-full overflow-hidden">
          <div
            className={`h-full rounded-full transition-all duration-500 ${isNearLimit ? 'bg-amber-500' : colorMap[color].bar}`}
            style={{ width: `${percentage}%` }}
          />
        </div>
      )}
    </div>
  );
}

function ToggleRow({ label, description, checked, onChange }: { label: string; description?: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <div className="flex-1 min-w-0">
        <span className="text-sm text-slate-300">{label}</span>
        {description && <p className="text-xs text-slate-500">{description}</p>}
      </div>
      <button
        onClick={() => onChange(!checked)}
        className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors shrink-0 ${
          checked ? 'bg-amber-600' : 'bg-slate-600'
        }`}
      >
        <span
          className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
            checked ? 'translate-x-6' : 'translate-x-1'
          }`}
        />
      </button>
    </div>
  );
}

export default ProfileSettings;
