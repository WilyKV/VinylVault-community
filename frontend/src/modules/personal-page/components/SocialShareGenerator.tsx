import { useState, useEffect } from 'react';
import { Download, Loader2, X, Sparkles } from 'lucide-react';
import type { VinylRecord } from '@/shared/types/vinyl';
import {
  useSocialShareGenerator,
  type TemplateType,
  type FormatType,
} from '@/modules/personal-page/hooks/useSocialShareGenerator';
import FeatureGate from './FeatureGate';
import { useAuth } from '@/shared/auth/AuthContext';

interface SocialShareGeneratorProps {
  vinyls: VinylRecord[];
  isOpen: boolean;
  onClose: () => void;
}

const TEMPLATES: Array<{ value: TemplateType; label: string; minVinyls: number; icon: string }> = [
  { value: 'grid-2x2', label: 'Grille 2×2', minVinyls: 4, icon: '⊞' },
  { value: 'grid-3x3', label: 'Grille 3×3', minVinyls: 9, icon: '⊟' },
  { value: 'top-5', label: 'Top 5', minVinyls: 5, icon: '🏆' },
  { value: 'carousel', label: 'Carrousel', minVinyls: 3, icon: '🎠' },
];

const FORMATS: Array<{ value: FormatType; label: string; dimensions: string }> = [
  { value: 'instagram-story', label: 'Story', dimensions: '9:16' },
  { value: 'instagram-post', label: 'Post', dimensions: '1:1' },
  { value: 'tiktok', label: 'TikTok', dimensions: '9:16' },
];

const BG_COLORS = [
  { value: '#0f172a', label: 'Ardoise foncée' },
  { value: '#7c3aed', label: 'Violet' },
  { value: '#ec4899', label: 'Rose' },
  { value: '#10b981', label: 'Vert' },
  { value: '#000000', label: 'Noir' },
  { value: '#ffffff', label: 'Blanc' },
];

export default function SocialShareGenerator({ vinyls, isOpen, onClose }: SocialShareGeneratorProps) {
  const { user } = useAuth();
  const { generateImage, isGenerating } = useSocialShareGenerator();

  const [selectedVinyls, setSelectedVinyls] = useState<number[]>([]);
  const [template, setTemplate] = useState<TemplateType>('grid-2x2');
  const [format, setFormat] = useState<FormatType>('instagram-post');
  const [backgroundColor, setBackgroundColor] = useState('#0f172a');
  const [title, setTitle] = useState('Ma Collection');
  const [username, setUsername] = useState(user?.displayName || '');
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen && selectedVinyls.length === 0 && vinyls.length > 0) {
      const selectedTemplate = TEMPLATES.find((t) => t.value === template);
      const count = selectedTemplate?.minVinyls || 4;
      setSelectedVinyls(vinyls.slice(0, count).map((v) => v.id));
    }
  }, [isOpen, vinyls, template, selectedVinyls.length]);

  const handleToggleVinyl = (id: number) => {
    setSelectedVinyls((prev) =>
      prev.includes(id) ? prev.filter((vid) => vid !== id) : [...prev, id]
    );
  };

  const handleGenerate = async () => {
    const selectedVinylRecords = vinyls.filter((v) => selectedVinyls.includes(v.id));

    if (selectedVinylRecords.length === 0) {
      alert('Sélectionnez au moins un vinyle');
      return;
    }

    try {
      const blob = await generateImage(selectedVinylRecords, {
        template,
        format,
        backgroundColor,
        title,
        username,
      });

      const url = URL.createObjectURL(blob);
      setPreviewUrl(url);
    } catch (error) {
      console.error('Failed to generate image:', error);
      alert('Erreur lors de la génération');
    }
  };

  const handleDownload = () => {
    if (!previewUrl) return;

    const link = document.createElement('a');
    link.href = previewUrl;
    link.download = `vinylvault-${format}-${Date.now()}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleClose = () => {
    setPreviewUrl(null);
    onClose();
  };

  if (!isOpen) return null;

  const content = (
    <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-slate-900 border border-slate-700 rounded-2xl max-w-6xl w-full max-h-[90vh] overflow-hidden shadow-2xl">
        {/* Header */}
        <div className="bg-gradient-to-r from-purple-600 to-pink-600 p-6 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Sparkles className="w-8 h-8 text-white" />
            <div>
              <h2 className="text-2xl font-bold text-white">Générateur de Visuels</h2>
              <p className="text-purple-100 text-sm">Créez des images pour vos réseaux sociaux</p>
            </div>
          </div>
          <button
            onClick={handleClose}
            className="p-2 hover:bg-white/20 rounded-lg transition-colors"
          >
            <X className="w-6 h-6 text-white" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 overflow-y-auto max-h-[calc(90vh-100px)]">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Left: Settings */}
            <div className="lg:col-span-1 space-y-4">
              {/* Template */}
              <div>
                <label className="block text-sm font-semibold text-white mb-3">Template</label>
                <div className="grid grid-cols-2 gap-2">
                  {TEMPLATES.map((t) => (
                    <button
                      key={t.value}
                      onClick={() => setTemplate(t.value)}
                      disabled={selectedVinyls.length < t.minVinyls}
                      className={`p-3 rounded-xl border-2 transition-all ${
                        template === t.value
                          ? 'bg-purple-600 border-purple-500 text-white'
                          : 'bg-slate-800 border-slate-700 text-slate-300 hover:border-slate-600 disabled:opacity-40 disabled:cursor-not-allowed'
                      }`}
                    >
                      <div className="text-2xl mb-1">{t.icon}</div>
                      <div className="text-xs font-medium">{t.label}</div>
                      <div className="text-[10px] text-slate-400">min. {t.minVinyls}</div>
                    </button>
                  ))}
                </div>
              </div>

              {/* Format */}
              <div>
                <label className="block text-sm font-semibold text-white mb-3">Format</label>
                <div className="flex gap-2">
                  {FORMATS.map((f) => (
                    <button
                      key={f.value}
                      onClick={() => setFormat(f.value)}
                      className={`flex-1 p-3 rounded-xl border-2 transition-all ${
                        format === f.value
                          ? 'bg-purple-600 border-purple-500 text-white'
                          : 'bg-slate-800 border-slate-700 text-slate-300 hover:border-slate-600'
                      }`}
                    >
                      <div className="text-xs font-medium">{f.label}</div>
                      <div className="text-[10px] text-slate-400">{f.dimensions}</div>
                    </button>
                  ))}
                </div>
              </div>

              {/* Background Color */}
              <div>
                <label className="block text-sm font-semibold text-white mb-3">Couleur de fond</label>
                <div className="flex gap-2">
                  {BG_COLORS.map((color) => (
                    <button
                      key={color.value}
                      onClick={() => setBackgroundColor(color.value)}
                      className={`w-12 h-12 rounded-xl border-3 transition-all ${
                        backgroundColor === color.value
                          ? 'border-white ring-2 ring-white/50 scale-110'
                          : 'border-slate-600 hover:border-slate-500'
                      }`}
                      style={{ backgroundColor: color.value }}
                      title={color.label}
                    />
                  ))}
                </div>
              </div>

              {/* Title & Username */}
              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-2">
                    Titre (optionnel)
                  </label>
                  <input
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-white text-sm focus:border-purple-500 focus:outline-none"
                    placeholder="Ma Collection"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-2">
                    Nom d'utilisateur (optionnel)
                  </label>
                  <input
                    type="text"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-white text-sm focus:border-purple-500 focus:outline-none"
                    placeholder="@username"
                  />
                </div>
              </div>

              {/* Actions */}
              <div className="pt-4 space-y-2">
                <button
                  onClick={handleGenerate}
                  disabled={isGenerating || selectedVinyls.length === 0}
                  className="w-full flex items-center justify-center gap-2 px-4 py-3 bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-700 hover:to-pink-700 text-white rounded-xl font-semibold transition-all disabled:opacity-50 disabled:cursor-not-allowed shadow-lg"
                >
                  {isGenerating ? (
                    <>
                      <Loader2 className="w-5 h-5 animate-spin" />
                      Génération...
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-5 h-5" />
                      Générer
                    </>
                  )}
                </button>

                {previewUrl && (
                  <button
                    onClick={handleDownload}
                    className="w-full flex items-center justify-center gap-2 px-4 py-3 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-semibold transition-all shadow-lg"
                  >
                    <Download className="w-5 h-5" />
                    Télécharger
                  </button>
                )}
              </div>
            </div>

            {/* Right: Vinyl Selection & Preview */}
            <div className="lg:col-span-2 space-y-4">
              {/* Vinyl Selection */}
              <div>
                <label className="block text-sm font-semibold text-white mb-3">
                  Vos vinyles ({selectedVinyls.length} sélectionnés)
                </label>
                <div className="grid grid-cols-4 gap-3 p-4 bg-slate-800/50 rounded-xl max-h-64 overflow-y-auto">
                  {vinyls.map((vinyl) => (
                    <button
                      key={vinyl.id}
                      onClick={() => handleToggleVinyl(vinyl.id)}
                      className={`relative aspect-square rounded-lg overflow-hidden border-2 transition-all ${
                        selectedVinyls.includes(vinyl.id)
                          ? 'border-purple-500 ring-2 ring-purple-500/50 scale-95'
                          : 'border-transparent hover:border-slate-600'
                      }`}
                    >
                      <img
                        src={vinyl.coverUrl || `https://via.placeholder.com/200x200/1e293b/64748b?text=${vinyl.title[0]}`}
                        alt={vinyl.title}
                        className="w-full h-full object-cover"
                        onError={(e) => {
                          e.currentTarget.src = `https://via.placeholder.com/200x200/1e293b/64748b?text=${vinyl.title[0]}`;
                        }}
                      />
                      {selectedVinyls.includes(vinyl.id) && (
                        <div className="absolute inset-0 bg-purple-600/30 flex items-center justify-center">
                          <div className="bg-purple-600 text-white rounded-full w-8 h-8 flex items-center justify-center text-sm font-bold shadow-lg">
                            {selectedVinyls.indexOf(vinyl.id) + 1}
                          </div>
                        </div>
                      )}
                    </button>
                  ))}
                </div>
              </div>

              {/* Preview */}
              {previewUrl && (
                <div>
                  <label className="block text-sm font-semibold text-white mb-3">
                    Aperçu
                  </label>
                  <div className="relative bg-slate-800/50 rounded-xl p-6 flex items-center justify-center">
                    <img
                      src={previewUrl}
                      alt="Preview"
                      className="max-w-full max-h-[400px] rounded-lg shadow-2xl"
                    />
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );

  return <FeatureGate feature="social_share">{content}</FeatureGate>;
}
