import { useState, useEffect } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import {
  Link2,
  Copy,
  Trash2,
  Clock,
  Globe,
  X,
  Check,
  Loader2,
  Eye,
  Calendar,
  Archive,
  Heart,
  Disc3,
  AlertCircle,
  Share2,
  QrCode,
  ExternalLink,
  Palette,
  ChevronUp,
  Save,
} from 'lucide-react';
import { useShareLinks } from '@/modules/personal-page/hooks/useShareLinks';
import { ShareLinkType, ShareScope } from '@/shared/types/share';
import type { ShowcaseConfig } from '@/shared/types/share';

interface ShareLinkManagerProps {
  isOpen: boolean;
  onClose: () => void;
}

export function ShareLinkManager({ isOpen, onClose }: ShareLinkManagerProps) {
  const { shareLinks, isLoading, fetchShareLinks, createShareLink, revokeShareLink, deleteShareLink, updateShowcase } = useShareLinks();
  const [isCreating, setIsCreating] = useState(false);
  const [copiedId, setCopiedId] = useState<number | null>(null);
  const [showQRCode, setShowQRCode] = useState<number | null>(null);
  const [activeTab, setActiveTab] = useState<'create' | 'manage'>('create');
  const [expandedShowcase, setExpandedShowcase] = useState<number | null>(null);
  const [showcaseConfigs, setShowcaseConfigs] = useState<Record<number, ShowcaseConfig>>({});
  const [savingShowcase, setSavingShowcase] = useState<number | null>(null);

  const [newLink, setNewLink] = useState({
    type: ShareLinkType.TEMPORARY,
    scope: ShareScope.ALL,
    expiresIn: 604800, // 7 days in seconds
  });

  useEffect(() => {
    if (isOpen) {
      fetchShareLinks();
    }
  }, [isOpen, fetchShareLinks]);

  const handleCreate = async () => {
    setIsCreating(true);
    try {
      await createShareLink({
        type: newLink.type,
        scope: newLink.scope,
        expiresIn: newLink.type === ShareLinkType.TEMPORARY ? newLink.expiresIn : undefined,
      });
      // Switch to manage tab after creating
      setActiveTab('manage');
    } catch (error) {
      console.error('Failed to create share link:', error);
    } finally {
      setIsCreating(false);
    }
  };

  const handleCopy = async (url: string, id: number) => {
    await navigator.clipboard.writeText(url);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const getShowcaseConfig = (linkId: number): ShowcaseConfig => {
    if (showcaseConfigs[linkId]) return showcaseConfigs[linkId];
    const link = shareLinks.find(l => l.id === linkId);
    return link?.showcaseConfig || {
      showStats: true,
      showTopGenres: true,
      showTopArtists: true,
      showRecentAdditions: true,
      showRatings: true,
      showBio: false,
      bio: '',
      headerColor: '#d97706',
      displayMode: 'grid',
    };
  };

  const updateLocalShowcase = (linkId: number, updates: Partial<ShowcaseConfig>) => {
    setShowcaseConfigs(prev => ({
      ...prev,
      [linkId]: { ...getShowcaseConfig(linkId), ...updates },
    }));
  };

  const handleSaveShowcase = async (linkId: number) => {
    setSavingShowcase(linkId);
    try {
      await updateShowcase(linkId, showcaseConfigs[linkId] || getShowcaseConfig(linkId));
    } catch (error) {
      console.error('Failed to save showcase config:', error);
    } finally {
      setSavingShowcase(null);
    }
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('fr-FR', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const formatExpiry = (dateString: string) => {
    const date = new Date(dateString);
    const now = new Date();
    const diff = date.getTime() - now.getTime();

    if (diff < 0) return 'Expiré';

    const days = Math.floor(diff / (1000 * 60 * 60 * 24));
    const hours = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));

    if (days > 0) return `${days}j ${hours}h`;
    if (hours > 0) return `${hours}h`;
    return 'Moins d\'une heure';
  };

  const getScopeIcon = (scope: ShareScope) => {
    switch (scope) {
      case ShareScope.COLLECTION:
        return <Archive className="w-4 h-4 text-emerald-400" />;
      case ShareScope.WISHLIST:
        return <Heart className="w-4 h-4 text-pink-400" />;
      default:
        return <Disc3 className="w-4 h-4 text-amber-400" />;
    }
  };

  const getScopeLabel = (scope: ShareScope) => {
    switch (scope) {
      case ShareScope.COLLECTION:
        return 'Collection';
      case ShareScope.WISHLIST:
        return 'Liste de souhaits';
      default:
        return 'Tous les vinyles';
    }
  };

  const getExpirationLabel = (seconds: number) => {
    switch (seconds) {
      case 3600:
        return '1 heure';
      case 86400:
        return '1 jour';
      case 604800:
        return '7 jours';
      case 2592000:
        return '30 jours';
      default:
        return `${Math.floor(seconds / 86400)} jours`;
    }
  };

  const activeLinks = shareLinks.filter(l => l.isActive);
  const inactiveLinks = shareLinks.filter(l => !l.isActive);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4" onClick={onClose}>
      <div className="bg-slate-800 rounded-xl w-full max-w-lg md:max-w-2xl max-h-[90vh] overflow-hidden flex flex-col" onClick={(e) => e.stopPropagation()}>
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-slate-700">
          <div className="flex items-center gap-2">
            <Share2 className="w-5 h-5 text-amber-500" />
            <h2 className="text-xl font-semibold text-white">Partager ma collection</h2>
          </div>
          <button onClick={onClose} className="p-1 hover:bg-slate-700 rounded-lg transition-colors">
            <X className="w-6 h-6 text-slate-400" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex border-b border-slate-700">
          <button
            onClick={() => setActiveTab('create')}
            className={`flex-1 py-3 px-4 text-sm font-medium transition-colors ${
              activeTab === 'create'
                ? 'text-amber-400 border-b-2 border-amber-400 bg-slate-700/30'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <div className="flex items-center justify-center gap-2">
              <Link2 className="w-4 h-4" />
              <span>Créer un lien</span>
            </div>
          </button>
          <button
            onClick={() => setActiveTab('manage')}
            className={`flex-1 py-3 px-4 text-sm font-medium transition-colors ${
              activeTab === 'manage'
                ? 'text-amber-400 border-b-2 border-amber-400 bg-slate-700/30'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <div className="flex items-center justify-center gap-2">
              <Eye className="w-4 h-4" />
              <span>Mes liens ({shareLinks.length})</span>
            </div>
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4">
          {/* Create Tab */}
          {activeTab === 'create' && (
            <div className="space-y-6">
              {/* Link Type Selection */}
              <div>
                <label className="block text-sm font-medium text-slate-300 mb-3">Type de lien</label>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    onClick={() => setNewLink({ ...newLink, type: ShareLinkType.TEMPORARY })}
                    className={`p-4 rounded-xl border-2 transition-all ${
                      newLink.type === ShareLinkType.TEMPORARY
                        ? 'border-amber-500 bg-amber-600/10'
                        : 'border-slate-700 hover:border-slate-600'
                    }`}
                  >
                    <Clock className={`w-6 h-6 mx-auto mb-2 ${
                      newLink.type === ShareLinkType.TEMPORARY ? 'text-amber-500' : 'text-slate-400'
                    }`} />
                    <p className={`font-medium ${
                      newLink.type === ShareLinkType.TEMPORARY ? 'text-amber-400' : 'text-white'
                    }`}>Temporaire</p>
                    <p className="text-xs text-slate-400 mt-1">Expire automatiquement</p>
                  </button>
                  <button
                    onClick={() => setNewLink({ ...newLink, type: ShareLinkType.PERMANENT })}
                    className={`p-4 rounded-xl border-2 transition-all ${
                      newLink.type === ShareLinkType.PERMANENT
                        ? 'border-amber-500 bg-amber-600/10'
                        : 'border-slate-700 hover:border-slate-600'
                    }`}
                  >
                    <Globe className={`w-6 h-6 mx-auto mb-2 ${
                      newLink.type === ShareLinkType.PERMANENT ? 'text-amber-500' : 'text-slate-400'
                    }`} />
                    <p className={`font-medium ${
                      newLink.type === ShareLinkType.PERMANENT ? 'text-amber-400' : 'text-white'
                    }`}>Permanent</p>
                    <p className="text-xs text-slate-400 mt-1">Toujours accessible</p>
                  </button>
                </div>
              </div>

              {/* Scope Selection */}
              <div>
                <label className="block text-sm font-medium text-slate-300 mb-3">Contenu à partager</label>
                <div className="space-y-2">
                  {[
                    { value: ShareScope.ALL, label: 'Tous les vinyles', icon: Disc3, color: 'amber' },
                    { value: ShareScope.COLLECTION, label: 'Collection uniquement', icon: Archive, color: 'emerald' },
                    { value: ShareScope.WISHLIST, label: 'Liste de souhaits uniquement', icon: Heart, color: 'pink' },
                  ].map(({ value, label, icon: Icon, color }) => (
                    <button
                      key={value}
                      onClick={() => setNewLink({ ...newLink, scope: value })}
                      className={`w-full flex items-center gap-3 p-3 rounded-lg border transition-all ${
                        newLink.scope === value
                          ? `border-${color}-500 bg-${color}-600/10`
                          : 'border-slate-700 hover:border-slate-600'
                      }`}
                    >
                      <Icon className={`w-5 h-5 ${
                        newLink.scope === value ? `text-${color}-400` : 'text-slate-400'
                      }`} />
                      <span className={newLink.scope === value ? `text-${color}-400` : 'text-white'}>{label}</span>
                      {newLink.scope === value && (
                        <Check className={`w-4 h-4 ml-auto text-${color}-400`} />
                      )}
                    </button>
                  ))}
                </div>
              </div>

              {/* Expiration Selection (only for temporary) */}
              {newLink.type === ShareLinkType.TEMPORARY && (
                <div>
                  <label className="block text-sm font-medium text-slate-300 mb-3">Durée de validité</label>
                  <div className="grid grid-cols-4 gap-2">
                    {[
                      { value: 3600, label: '1h' },
                      { value: 86400, label: '1j' },
                      { value: 604800, label: '7j' },
                      { value: 2592000, label: '30j' },
                    ].map(({ value, label }) => (
                      <button
                        key={value}
                        onClick={() => setNewLink({ ...newLink, expiresIn: value })}
                        className={`py-2 px-3 rounded-lg text-sm font-medium transition-all ${
                          newLink.expiresIn === value
                            ? 'bg-amber-600 text-white'
                            : 'bg-slate-700 text-slate-300 hover:bg-slate-600'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Summary */}
              <div className="bg-slate-700/50 rounded-lg p-4">
                <h4 className="text-sm font-medium text-slate-300 mb-2">Résumé</h4>
                <div className="flex items-center gap-4 text-sm text-slate-400">
                  <div className="flex items-center gap-2">
                    {newLink.type === ShareLinkType.PERMANENT ? (
                      <Globe className="w-4 h-4 text-emerald-400" />
                    ) : (
                      <Clock className="w-4 h-4 text-amber-400" />
                    )}
                    <span>
                      {newLink.type === ShareLinkType.PERMANENT
                        ? 'Permanent'
                        : `Expire dans ${getExpirationLabel(newLink.expiresIn)}`
                      }
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    {getScopeIcon(newLink.scope)}
                    <span>{getScopeLabel(newLink.scope)}</span>
                  </div>
                </div>
              </div>

              {/* Create Button */}
              <button
                onClick={handleCreate}
                disabled={isCreating}
                className="w-full py-3 bg-amber-600 hover:bg-amber-700 disabled:bg-amber-800 text-white rounded-lg transition-colors flex items-center justify-center gap-2 font-medium"
              >
                {isCreating ? (
                  <>
                    <Loader2 className="w-5 h-5 animate-spin" />
                    Création en cours...
                  </>
                ) : (
                  <>
                    <Link2 className="w-5 h-5" />
                    Créer le lien de partage
                  </>
                )}
              </button>
            </div>
          )}

          {/* Manage Tab */}
          {activeTab === 'manage' && (
            <div className="space-y-4">
              {isLoading ? (
                <div className="flex items-center justify-center py-12">
                  <Loader2 className="w-8 h-8 text-amber-500 animate-spin" />
                </div>
              ) : shareLinks.length === 0 ? (
                <div className="text-center py-12">
                  <Link2 className="w-12 h-12 text-slate-600 mx-auto mb-4" />
                  <h3 className="text-lg font-medium text-white mb-2">Aucun lien de partage</h3>
                  <p className="text-slate-400 text-sm mb-4">
                    Créez votre premier lien pour partager votre collection
                  </p>
                  <button
                    onClick={() => setActiveTab('create')}
                    className="px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white rounded-lg transition-colors"
                  >
                    Créer un lien
                  </button>
                </div>
              ) : (
                <>
                  {/* Active Links */}
                  {activeLinks.length > 0 && (
                    <div>
                      <h3 className="text-sm font-medium text-slate-400 mb-3 flex items-center gap-2">
                        <Check className="w-4 h-4 text-emerald-400" />
                        Liens actifs ({activeLinks.length})
                      </h3>
                      <div className="space-y-3">
                        {activeLinks.map((link) => (
                          <div
                            key={link.id}
                            className="bg-slate-700/50 rounded-xl p-4 border border-slate-700"
                          >
                            {/* Link Header */}
                            <div className="flex items-center justify-between mb-3">
                              <div className="flex items-center gap-3">
                                {link.type === ShareLinkType.PERMANENT ? (
                                  <div className="w-10 h-10 bg-emerald-600/20 rounded-full flex items-center justify-center">
                                    <Globe className="w-5 h-5 text-emerald-400" />
                                  </div>
                                ) : (
                                  <div className="w-10 h-10 bg-amber-600/20 rounded-full flex items-center justify-center">
                                    <Clock className="w-5 h-5 text-amber-400" />
                                  </div>
                                )}
                                <div>
                                  <div className="flex items-center gap-2">
                                    {getScopeIcon(link.scope)}
                                    <span className="text-white font-medium">{getScopeLabel(link.scope)}</span>
                                  </div>
                                  <p className="text-xs text-slate-400">
                                    {link.type === ShareLinkType.PERMANENT ? 'Permanent' : 'Temporaire'}
                                  </p>
                                </div>
                              </div>
                              <div className="flex items-center gap-1">
                                <button
                                  onClick={() => setShowQRCode(showQRCode === link.id ? null : link.id)}
                                  className="p-2 hover:bg-slate-600 rounded-lg transition-colors"
                                  title="QR Code"
                                >
                                  <QrCode className="w-4 h-4 text-slate-400" />
                                </button>
                                <button
                                  onClick={() => handleCopy(link.url, link.id)}
                                  className="p-2 hover:bg-slate-600 rounded-lg transition-colors"
                                  title="Copier le lien"
                                >
                                  {copiedId === link.id ? (
                                    <Check className="w-4 h-4 text-emerald-400" />
                                  ) : (
                                    <Copy className="w-4 h-4 text-slate-400" />
                                  )}
                                </button>
                                <a
                                  href={link.url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="p-2 hover:bg-slate-600 rounded-lg transition-colors"
                                  title="Ouvrir"
                                >
                                  <ExternalLink className="w-4 h-4 text-slate-400" />
                                </a>
                              </div>
                            </div>

                            {/* QR Code (if shown) */}
                            {showQRCode === link.id && (
                              <div className="mb-3 flex justify-center p-4 bg-white rounded-lg">
                                <QRCodeSVG
                                  value={link.url}
                                  size={150}
                                  bgColor="#ffffff"
                                  fgColor="#000000"
                                />
                              </div>
                            )}

                            {/* Link Stats */}
                            <div className="flex items-center gap-4 text-xs text-slate-400 mb-3">
                              <div className="flex items-center gap-1">
                                <Eye className="w-3 h-3" />
                                <span>{link.viewCount} vue{link.viewCount !== 1 ? 's' : ''}</span>
                              </div>
                              {link.expiresAt && (
                                <div className="flex items-center gap-1">
                                  <Clock className="w-3 h-3" />
                                  <span>Expire dans {formatExpiry(link.expiresAt)}</span>
                                </div>
                              )}
                              <div className="flex items-center gap-1">
                                <Calendar className="w-3 h-3" />
                                <span>Créé le {formatDate(link.createdAt)}</span>
                              </div>
                            </div>

                            {/* Actions */}
                            <div className="flex gap-2">
                              <button
                                onClick={() => handleCopy(link.url, link.id)}
                                className="flex-1 py-2 bg-slate-600 hover:bg-slate-500 text-white rounded-lg transition-colors flex items-center justify-center gap-2 text-sm"
                              >
                                {copiedId === link.id ? (
                                  <>
                                    <Check className="w-4 h-4" />
                                    Copié !
                                  </>
                                ) : (
                                  <>
                                    <Copy className="w-4 h-4" />
                                    Copier le lien
                                  </>
                                )}
                              </button>
                              <button
                                onClick={() => setExpandedShowcase(expandedShowcase === link.id ? null : link.id)}
                                className="px-3 py-2 bg-amber-600/20 hover:bg-amber-600/30 text-amber-400 rounded-lg transition-colors flex items-center justify-center gap-2 text-sm"
                                title="Personnaliser la vitrine"
                              >
                                <Palette className="w-4 h-4" />
                              </button>
                              <button
                                onClick={() => revokeShareLink(link.id)}
                                className="px-3 py-2 bg-red-600/20 hover:bg-red-600/30 text-red-400 rounded-lg transition-colors flex items-center justify-center gap-2 text-sm"
                                title="Révoquer"
                              >
                                <X className="w-4 h-4" />
                              </button>
                            </div>

                            {/* Showcase Config */}
                            {expandedShowcase === link.id && (
                              <div className="mt-3 pt-3 border-t border-slate-600 space-y-3">
                                <div className="flex items-center justify-between">
                                  <h4 className="text-sm font-medium text-amber-400 flex items-center gap-2">
                                    <Palette className="w-4 h-4" />
                                    Personnaliser la vitrine
                                  </h4>
                                  <button
                                    onClick={() => setExpandedShowcase(null)}
                                    className="text-slate-400 hover:text-white"
                                  >
                                    <ChevronUp className="w-4 h-4" />
                                  </button>
                                </div>

                                {/* Toggle Sections */}
                                <div className="space-y-2">
                                  {[
                                    { key: 'showStats' as const, label: 'Statistiques' },
                                    { key: 'showTopGenres' as const, label: 'Top genres' },
                                    { key: 'showTopArtists' as const, label: 'Top artistes' },
                                    { key: 'showRecentAdditions' as const, label: 'Derniers ajouts' },
                                    { key: 'showRatings' as const, label: 'Notes moyennes' },
                                    { key: 'showBio' as const, label: 'Bio personnalisée' },
                                  ].map(({ key, label }) => {
                                    const config = getShowcaseConfig(link.id);
                                    const isChecked = config[key] !== false;
                                    return (
                                      <label key={key} className="flex items-center justify-between cursor-pointer">
                                        <span className="text-sm text-slate-300">{label}</span>
                                        <button
                                          type="button"
                                          onClick={() => updateLocalShowcase(link.id, { [key]: !isChecked })}
                                          className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors ${
                                            isChecked ? 'bg-amber-600' : 'bg-slate-600'
                                          }`}
                                        >
                                          <span
                                            className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform ${
                                              isChecked ? 'translate-x-4.5' : 'translate-x-0.5'
                                            }`}
                                          />
                                        </button>
                                      </label>
                                    );
                                  })}
                                </div>

                                {/* Bio Field */}
                                {getShowcaseConfig(link.id).showBio !== false && (
                                  <div>
                                    <label className="block text-xs text-slate-400 mb-1">Bio</label>
                                    <textarea
                                      value={getShowcaseConfig(link.id).bio || ''}
                                      onChange={(e) => updateLocalShowcase(link.id, { bio: e.target.value })}
                                      placeholder="Décrivez votre collection..."
                                      className="w-full px-3 py-2 bg-slate-700 border border-slate-600 rounded-lg text-white text-sm placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-amber-500 resize-none"
                                      rows={2}
                                    />
                                  </div>
                                )}

                                {/* Header Color */}
                                <div>
                                  <label className="block text-xs text-slate-400 mb-1">Couleur d'en-tête</label>
                                  <div className="flex items-center gap-2">
                                    <input
                                      type="color"
                                      value={getShowcaseConfig(link.id).headerColor || '#d97706'}
                                      onChange={(e) => updateLocalShowcase(link.id, { headerColor: e.target.value })}
                                      className="w-8 h-8 rounded cursor-pointer border-0 bg-transparent"
                                    />
                                    <div className="flex gap-1">
                                      {['#d97706', '#059669', '#2563eb', '#7c3aed', '#dc2626', '#ec4899'].map(color => (
                                        <button
                                          key={color}
                                          onClick={() => updateLocalShowcase(link.id, { headerColor: color })}
                                          className={`w-6 h-6 rounded-full border-2 transition-all ${
                                            getShowcaseConfig(link.id).headerColor === color ? 'border-white scale-110' : 'border-transparent'
                                          }`}
                                          style={{ backgroundColor: color }}
                                        />
                                      ))}
                                    </div>
                                  </div>
                                </div>

                                {/* Save Button */}
                                <div className="flex gap-2">
                                  <button
                                    onClick={() => handleSaveShowcase(link.id)}
                                    disabled={savingShowcase === link.id}
                                    className="flex-1 py-2 bg-amber-600 hover:bg-amber-700 disabled:bg-amber-800 text-white rounded-lg transition-colors flex items-center justify-center gap-2 text-sm font-medium"
                                  >
                                    {savingShowcase === link.id ? (
                                      <Loader2 className="w-4 h-4 animate-spin" />
                                    ) : (
                                      <Save className="w-4 h-4" />
                                    )}
                                    Enregistrer
                                  </button>
                                  <a
                                    href={link.url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="px-4 py-2 bg-slate-600 hover:bg-slate-500 text-white rounded-lg transition-colors flex items-center justify-center gap-2 text-sm"
                                  >
                                    <Eye className="w-4 h-4" />
                                    Voir
                                  </a>
                                </div>
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Inactive Links */}
                  {inactiveLinks.length > 0 && (
                    <div className="mt-6">
                      <h3 className="text-sm font-medium text-slate-400 mb-3 flex items-center gap-2">
                        <AlertCircle className="w-4 h-4 text-red-400" />
                        Liens révoqués ({inactiveLinks.length})
                      </h3>
                      <div className="space-y-2">
                        {inactiveLinks.map((link) => (
                          <div
                            key={link.id}
                            className="bg-slate-800/50 rounded-lg p-3 flex items-center justify-between opacity-60"
                          >
                            <div className="flex items-center gap-3">
                              <div className="w-8 h-8 bg-slate-700 rounded-full flex items-center justify-center">
                                {getScopeIcon(link.scope)}
                              </div>
                              <div>
                                <span className="text-white text-sm">{getScopeLabel(link.scope)}</span>
                                <p className="text-xs text-slate-500">
                                  Créé le {formatDate(link.createdAt)}
                                </p>
                              </div>
                            </div>
                            <button
                              onClick={() => deleteShareLink(link.id)}
                              className="p-2 hover:bg-red-500/20 rounded-lg transition-colors"
                              title="Supprimer définitivement"
                            >
                              <Trash2 className="w-4 h-4 text-red-400" />
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default ShareLinkManager;
