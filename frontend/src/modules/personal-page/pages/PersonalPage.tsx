import { useState } from 'react';
import { Link2, Image, Share2 } from 'lucide-react';
import { ShareLinkManager } from '@/modules/personal-page/components/ShareLinkManager';
import SocialShareGenerator from '@/modules/personal-page/components/SocialShareGenerator';
import FeatureGate from '@/shared/subscription/FeatureGate';
import type { VinylRecord, CollectionStats } from '@/shared/types/vinyl';

interface PersonalPageProps {
  vinyls: VinylRecord[];
  stats: CollectionStats | null;
}

type TabType = 'showcase' | 'visuals';

export function PersonalPage({ vinyls }: PersonalPageProps) {
  const [activeTab, setActiveTab] = useState<TabType>('showcase');
  const [isShareOpen, setIsShareOpen] = useState(false);
  const [isSocialOpen, setIsSocialOpen] = useState(false);

  const tabs: { key: TabType; label: string; icon: React.ReactNode }[] = [
    { key: 'showcase', label: 'Showcase / Partage', icon: <Link2 className="w-4 h-4" /> },
    { key: 'visuals', label: 'Visuels Réseaux', icon: <Image className="w-4 h-4" /> },
  ];

  return (
    <FeatureGate feature="personal_page">
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-2xl font-bold text-white">Ma Page</h2>
            <p className="text-sm text-slate-400 mt-1">Gérez votre page publique et créez des visuels à partager</p>
          </div>
          <Share2 className="w-6 h-6 text-amber-500" />
        </div>

        {/* Tabs */}
        <div className="flex gap-1 bg-slate-800 rounded-xl p-1 border border-slate-700">
          {tabs.map(tab => (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key)}
              className={`flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium transition-all ${
                activeTab === tab.key
                  ? 'bg-amber-600 text-white shadow-lg'
                  : 'text-slate-400 hover:text-white hover:bg-slate-700'
              }`}
            >
              {tab.icon}
              {tab.label}
            </button>
          ))}
        </div>

        {/* Tab content */}
        {activeTab === 'showcase' && (
          <div className="space-y-4">
            <div className="bg-slate-800 rounded-xl border border-slate-700 p-6">
              <h3 className="text-lg font-semibold text-white mb-2">Liens de partage</h3>
              <p className="text-sm text-slate-400 mb-4">
                Créez et gérez vos liens de partage pour montrer votre collection ou wishlist au monde.
              </p>
              <button
                onClick={() => setIsShareOpen(true)}
                className="px-4 py-2.5 bg-amber-600 hover:bg-amber-500 text-white rounded-lg font-medium transition-colors flex items-center gap-2"
              >
                <Link2 className="w-4 h-4" />
                Gérer mes liens de partage
              </button>
            </div>
          </div>
        )}

        {activeTab === 'visuals' && (
          <div className="space-y-4">
            <div className="bg-slate-800 rounded-xl border border-slate-700 p-6">
              <h3 className="text-lg font-semibold text-white mb-2">Visuels pour réseaux sociaux</h3>
              <p className="text-sm text-slate-400 mb-4">
                Générez de beaux visuels de votre collection à partager sur Instagram, Twitter, etc.
              </p>
              <button
                onClick={() => setIsSocialOpen(true)}
                className="px-4 py-2.5 bg-amber-600 hover:bg-amber-500 text-white rounded-lg font-medium transition-colors flex items-center gap-2"
              >
                <Image className="w-4 h-4" />
                Créer un visuel
              </button>
            </div>
          </div>
        )}

        {/* Modals */}
        <ShareLinkManager isOpen={isShareOpen} onClose={() => setIsShareOpen(false)} />
        <SocialShareGenerator vinyls={vinyls} isOpen={isSocialOpen} onClose={() => setIsSocialOpen(false)} />
      </div>
    </FeatureGate>
  );
}
