import { useState } from 'react';
import { X } from 'lucide-react';
import { votePollApi } from '@/modules/vote-poll/api/votePollApi';
import type { CreateVotePollRequest } from '@/shared/types/votePoll';
import { RecordStatus, type VinylRecord } from '@/shared/types/vinyl';

interface VotePollSetupProps {
  isOpen: boolean;
  onClose: () => void;
  onCreated: () => void;
  vinyls: VinylRecord[];
}

export function VotePollSetup({ isOpen, onClose, onCreated, vinyls }: VotePollSetupProps) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const wishlistVinyls = vinyls.filter(v => v.status === RecordStatus.WISHLIST);

  const filteredVinyls = wishlistVinyls.filter(vinyl =>
    searchQuery === '' ||
    vinyl.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
    vinyl.artist.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const handleCreate = async () => {
    if (selectedIds.length < 2) {
      alert('Sélectionnez au moins 2 vinyles');
      return;
    }

    try {
      setIsLoading(true);
      const request: CreateVotePollRequest = { title, description, vinylIds: selectedIds };
      await votePollApi.create(request);
      onCreated();
      handleClose();
    } catch (err) {
      console.error(err);
      alert('Erreur lors de la création');
    } finally {
      setIsLoading(false);
    }
  };

  const handleClose = () => {
    setTitle('');
    setDescription('');
    setSelectedIds([]);
    onClose();
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-50 p-4">
      <div className="bg-slate-800 rounded-xl max-w-2xl w-full max-h-[90vh] overflow-hidden border border-slate-700">
        <div className="p-6 border-b border-slate-700 flex items-center justify-between">
          <h2 className="text-xl font-bold text-white">Nouveau Sondage</h2>
          <button onClick={handleClose}><X className="w-5 h-5 text-slate-400 hover:text-white" /></button>
        </div>

        <div className="p-6 overflow-y-auto max-h-[70vh] space-y-4">
          <div>
            <label className="block text-sm font-medium text-white mb-2">Titre</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Quel vinyle acheter ?"
              className="w-full bg-slate-900 border border-slate-700 rounded-lg px-4 py-2 text-white focus:border-purple-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-white mb-2">Description (optionnelle)</label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Aidez-moi à choisir..."
              rows={3}
              className="w-full bg-slate-900 border border-slate-700 rounded-lg px-4 py-2 text-white focus:border-purple-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-white mb-2">
              Sélectionnez des vinyles de votre wishlist (min 2)
            </label>

            {wishlistVinyls.length === 0 ? (
              <p className="text-slate-400 text-sm">Aucun vinyle dans votre wishlist</p>
            ) : (
              <>
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Rechercher un vinyle..."
                  className="w-full mb-3 bg-slate-900 border border-slate-700 rounded-lg px-4 py-2 text-white focus:border-purple-500 focus:outline-none"
                />

                <div className="grid grid-cols-2 gap-3 max-h-96 overflow-y-auto">
                  {filteredVinyls.map(vinyl => (
                    <button
                      key={vinyl.id}
                      onClick={() => setSelectedIds(prev =>
                        prev.includes(vinyl.id) ? prev.filter(id => id !== vinyl.id) : [...prev, vinyl.id]
                      )}
                      className={`p-3 rounded-lg border-2 text-left transition-all flex gap-3 ${
                        selectedIds.includes(vinyl.id)
                          ? 'border-purple-500 bg-purple-500/10'
                          : 'border-slate-700 hover:border-slate-600'
                      }`}
                    >
                      {vinyl.coverUrl && (
                        <img
                          src={vinyl.coverUrl}
                          alt={vinyl.title}
                          className="w-16 h-16 object-cover rounded flex-shrink-0"
                          onError={(e) => {
                            e.currentTarget.style.display = 'none';
                          }}
                        />
                      )}
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-white truncate">{vinyl.title}</p>
                        <p className="text-xs text-slate-400 truncate">{vinyl.artist}</p>
                      </div>
                    </button>
                  ))}
                  {filteredVinyls.length === 0 && (
                    <p className="text-slate-400 text-sm col-span-2 text-center py-4">
                      Aucun vinyle trouvé
                    </p>
                  )}
                </div>
              </>
            )}
          </div>
        </div>

        <div className="p-6 border-t border-slate-700 flex justify-between">
          <button onClick={handleClose} className="px-4 py-2 bg-slate-700 rounded-lg">Annuler</button>
          <button
            onClick={handleCreate}
            disabled={!title.trim() || selectedIds.length < 2 || isLoading}
            className="px-4 py-2 bg-purple-500 hover:bg-purple-400 text-white rounded-lg disabled:opacity-50"
          >
            {isLoading ? 'Création...' : 'Créer le sondage'}
          </button>
        </div>
      </div>
    </div>
  );
}
