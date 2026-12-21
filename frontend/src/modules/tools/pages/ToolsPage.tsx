import { useState } from 'react';
import { Gauge, Share2, Wrench, Info, Trophy, Users, Sparkles } from 'lucide-react';
import FeatureGate from './FeatureGate';
import { RPMDetectionModal } from './RPMDetectionModal';
import { blindTestEnabled } from '@/shared/config/musicFeatures';

interface ToolsPageProps {
  onNavigateToBlindTest?: () => void;
  onNavigateToCommunityVote?: () => void;
  onOpenAiChat?: () => void;
}

export default function ToolsPage({ onNavigateToBlindTest, onNavigateToCommunityVote, onOpenAiChat }: ToolsPageProps) {
  const [showRPMModal, setShowRPMModal] = useState(false);

  return (
    <div className="max-w-6xl mx-auto">
      <h2 className="text-2xl font-bold text-white mb-6">Outils</h2>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {/* AI Chat */}
        <FeatureGate feature="ai_chat">
          <div className="bg-slate-800 rounded-xl p-5">
            <div className="flex items-center gap-3 mb-3">
              <div className="w-10 h-10 bg-purple-600/20 rounded-full flex items-center justify-center">
                <Sparkles className="w-5 h-5 text-purple-400" />
              </div>
              <div>
                <h3 className="font-semibold text-white">Assistant IA</h3>
                <p className="text-slate-400 text-xs">Découvrez de la musique avec l'IA</p>
              </div>
            </div>
            <p className="text-slate-400 text-sm mb-4">
              Décrivez vos goûts musicaux et recevez des suggestions personnalisées que vous pouvez ajouter directement en wishlist.
            </p>
            {onOpenAiChat && (
              <button
                onClick={onOpenAiChat}
                className="w-full py-2.5 bg-purple-600 hover:bg-purple-700 text-white rounded-lg transition-colors flex items-center justify-center gap-2"
              >
                <Sparkles className="w-4 h-4" />
                Ouvrir l'Assistant IA
              </button>
            )}
          </div>
        </FeatureGate>

        {/* Community Vote */}
        <FeatureGate feature="community_vote">
        <div className="bg-slate-800 rounded-xl p-5">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-10 h-10 bg-purple-600/20 rounded-full flex items-center justify-center">
              <Users className="w-5 h-5 text-purple-400" />
            </div>
            <div>
              <h3 className="font-semibold text-white">Sondage Communautaire</h3>
              <p className="text-slate-400 text-xs">Demandez l'avis de vos amis</p>
            </div>
          </div>
          <p className="text-slate-400 text-sm mb-4">
            Créez des sondages depuis votre wishlist et partagez le lien pour que vos amis votent !
          </p>
          {onNavigateToCommunityVote && (
            <button
              onClick={onNavigateToCommunityVote}
              className="w-full py-2.5 bg-purple-600 hover:bg-purple-700 text-white rounded-lg transition-colors flex items-center justify-center gap-2"
            >
              <Users className="w-4 h-4" />
              Accéder aux Sondages
            </button>
          )}
        </div>
      </FeatureGate>

      {/* Blind Test */}
      {blindTestEnabled && <FeatureGate feature="blind_test">
        <div className="bg-slate-800 rounded-xl p-5">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-10 h-10 bg-amber-600/20 rounded-full flex items-center justify-center">
              <Trophy className="w-5 h-5 text-amber-500" />
            </div>
            <div>
              <h3 className="font-semibold text-white">Blind Test</h3>
              <p className="text-slate-400 text-xs">Testez vos connaissances musicales</p>
            </div>
          </div>
          <p className="text-slate-400 text-sm mb-4">
            Créez des blind tests musicaux avec votre collection et défiez vos amis en équipe !
          </p>
          {onNavigateToBlindTest && (
            <button
              onClick={onNavigateToBlindTest}
              className="w-full py-2.5 bg-amber-600 hover:bg-amber-700 text-white rounded-lg transition-colors flex items-center justify-center gap-2"
            >
              <Trophy className="w-4 h-4" />
              Accéder au Blind Test
            </button>
          )}
        </div>
      </FeatureGate>}

      {/* RPM Detection */}
      <FeatureGate feature="rpm_detection">
        <div className="bg-slate-800 rounded-xl p-5">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-10 h-10 bg-amber-600/20 rounded-full flex items-center justify-center">
              <Gauge className="w-5 h-5 text-amber-500" />
            </div>
            <div>
              <h3 className="font-semibold text-white">Détection RPM</h3>
              <p className="text-slate-400 text-xs">Mesurer la vitesse de rotation</p>
            </div>
          </div>
          <p className="text-slate-400 text-sm mb-4">
            Utilisez la caméra de votre appareil pour mesurer précisément la vitesse de rotation (RPM) de votre platine vinyle.
          </p>
          <button
            onClick={() => setShowRPMModal(true)}
            className="w-full py-2.5 bg-amber-600 hover:bg-amber-700 text-white rounded-lg transition-colors flex items-center justify-center gap-2"
          >
            <Gauge className="w-4 h-4" />
            Lancer la détection RPM
          </button>
        </div>
      </FeatureGate>

      {/* Social Share Generator */}
      <FeatureGate feature="social_share">
        <div className="bg-slate-800 rounded-xl p-5">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-10 h-10 bg-purple-600/20 rounded-full flex items-center justify-center">
              <Share2 className="w-5 h-5 text-purple-400" />
            </div>
            <div>
              <h3 className="font-semibold text-white">Générateur de visuels</h3>
              <p className="text-slate-400 text-xs">Créez des visuels pour les réseaux sociaux</p>
            </div>
          </div>
          <p className="text-slate-400 text-sm">
            Générez de superbes visuels de votre collection pour Instagram, TikTok et plus encore. Accessible depuis la vue Collection.
          </p>
        </div>
      </FeatureGate>

      {/* Maintenance Journal Info */}
      <FeatureGate feature="maintenance_journal">
        <div className="bg-slate-800 rounded-xl p-5">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-10 h-10 bg-emerald-600/20 rounded-full flex items-center justify-center">
              <Wrench className="w-5 h-5 text-emerald-400" />
            </div>
            <div>
              <h3 className="font-semibold text-white">Journal d'entretien</h3>
              <p className="text-slate-400 text-xs">Suivez l'entretien de vos vinyles</p>
            </div>
          </div>
          <p className="text-slate-400 text-sm flex items-start gap-2">
            <Info className="w-4 h-4 mt-0.5 flex-shrink-0 text-blue-400" />
            Le journal d'entretien est accessible depuis la fiche détaillée de chaque vinyle de votre collection.
          </p>
        </div>
      </FeatureGate>
      </div>

      <RPMDetectionModal isOpen={showRPMModal} onClose={() => setShowRPMModal(false)} />
    </div>
  );
}
