import { useState, useEffect } from 'react';
import { Plus, Trash2, Calendar, Star } from 'lucide-react';
import { recordShopApi } from '@/modules/digger/api/recordShopApi';
import type { ShopVisit, CreateShopVisitRequest } from '@/shared/types/recordShop';

interface ShopVisitListProps {
  shopId: number;
}

export function ShopVisitList({ shopId }: ShopVisitListProps) {
  const [visits, setVisits] = useState<ShopVisit[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isAdding, setIsAdding] = useState(false);
  const [formData, setFormData] = useState<CreateShopVisitRequest>({
    visitedAt: new Date().toISOString().slice(0, 16),
    notes: '',
    purchases: [],
    rating: undefined,
  });
  const [purchaseInput, setPurchaseInput] = useState('');

  useEffect(() => {
    loadVisits();
  }, [shopId]);

  const loadVisits = async () => {
    try {
      setIsLoading(true);
      const data = await recordShopApi.getVisits(shopId);
      setVisits(data);
    } catch (error) {
      console.error('Failed to load visits:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const data = {
        ...formData,
        purchases: purchaseInput ? purchaseInput.split(',').map((p) => p.trim()).filter(Boolean) : [],
      };

      await recordShopApi.createVisit(shopId, data);
      setIsAdding(false);
      setFormData({
        visitedAt: new Date().toISOString().slice(0, 16),
        notes: '',
        purchases: [],
        rating: undefined,
      });
      setPurchaseInput('');
      await loadVisits();
    } catch (error) {
      console.error('Failed to create visit:', error);
    }
  };

  const handleDelete = async (visitId: number) => {
    if (!confirm('Supprimer cette visite ?')) return;

    try {
      await recordShopApi.deleteVisit(shopId, visitId);
      await loadVisits();
    } catch (error) {
      console.error('Failed to delete visit:', error);
    }
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('fr-FR', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const renderStars = (rating: number | null, interactive: boolean = false, onRate?: (rating: number) => void) => {
    return (
      <div className="flex gap-0.5">
        {[1, 2, 3, 4, 5].map((star) => (
          <button
            key={star}
            type="button"
            onClick={() => interactive && onRate && onRate(star)}
            disabled={!interactive}
            className={`${interactive ? 'hover:scale-110 cursor-pointer' : 'cursor-default'} transition-transform`}
          >
            <Star
              className={`w-4 h-4 ${
                rating && star <= rating
                  ? 'fill-yellow-500 text-yellow-500'
                  : 'text-slate-500'
              }`}
            />
          </button>
        ))}
      </div>
    );
  };

  return (
    <div className="p-4">
      <div className="flex justify-between items-center mb-4">
        <h3 className="text-lg font-semibold text-white">Historique des visites</h3>
        {!isAdding && (
          <button
            onClick={() => setIsAdding(true)}
            className="flex items-center gap-2 px-3 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm transition-colors"
          >
            <Plus className="w-4 h-4" />
            Ajouter
          </button>
        )}
      </div>

      {isAdding && (
        <form onSubmit={handleSubmit} className="mb-6 p-4 bg-slate-700 rounded-lg">
          <div className="grid grid-cols-1 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1">
                Date de visite
              </label>
              <input
                type="datetime-local"
                value={formData.visitedAt}
                onChange={(e) => setFormData({ ...formData, visitedAt: e.target.value })}
                className="w-full px-3 py-2 bg-slate-800 border border-slate-600 rounded-lg text-white"
                required
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1">
                Note (optionnel)
              </label>
              {renderStars(formData.rating || null, true, (rating) =>
                setFormData({ ...formData, rating })
              )}
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1">
                Achats (séparés par des virgules, optionnel)
              </label>
              <input
                type="text"
                value={purchaseInput}
                onChange={(e) => setPurchaseInput(e.target.value)}
                className="w-full px-3 py-2 bg-slate-800 border border-slate-600 rounded-lg text-white"
                placeholder="Miles Davis - Kind of Blue, John Coltrane - Blue Train"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1">
                Notes (optionnel)
              </label>
              <textarea
                value={formData.notes}
                onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                className="w-full px-3 py-2 bg-slate-800 border border-slate-600 rounded-lg text-white resize-none"
                rows={3}
                placeholder="Notes sur cette visite..."
              />
            </div>
          </div>

          <div className="flex gap-2 mt-4">
            <button
              type="submit"
              className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm transition-colors"
            >
              Ajouter
            </button>
            <button
              type="button"
              onClick={() => {
                setIsAdding(false);
                setFormData({
                  visitedAt: new Date().toISOString().slice(0, 16),
                  notes: '',
                  purchases: [],
                  rating: undefined,
                });
                setPurchaseInput('');
              }}
              className="px-4 py-2 bg-slate-600 hover:bg-slate-700 text-white rounded-lg text-sm transition-colors"
            >
              Annuler
            </button>
          </div>
        </form>
      )}

      {isLoading ? (
        <div className="flex justify-center py-8">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500"></div>
        </div>
      ) : visits.length === 0 ? (
        <div className="text-center py-8 text-slate-400">
          <Calendar className="w-12 h-12 mx-auto mb-3 text-slate-600" />
          <p>Aucune visite enregistrée.</p>
          <p className="text-sm mt-2">Ajoutez votre première visite pour suivre vos trouvailles !</p>
        </div>
      ) : (
        <div className="space-y-3">
          {visits.map((visit) => (
            <div key={visit.id} className="bg-slate-700 rounded-lg p-4 relative">
              <div className="flex justify-between items-start mb-2">
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <Calendar className="w-4 h-4 text-slate-400" />
                    <p className="text-sm text-slate-300">{formatDate(visit.visitedAt)}</p>
                  </div>
                  {visit.rating && (
                    <div className="flex items-center gap-2">
                      {renderStars(visit.rating)}
                    </div>
                  )}
                </div>
                <button
                  onClick={() => handleDelete(visit.id)}
                  className="p-2 hover:bg-slate-600 rounded-lg transition-colors"
                  title="Supprimer"
                >
                  <Trash2 className="w-4 h-4 text-red-400" />
                </button>
              </div>

              {visit.notes && (
                <p className="text-slate-300 text-sm mb-2">{visit.notes}</p>
              )}

              {visit.purchases && visit.purchases.length > 0 && (
                <div className="flex flex-wrap gap-2 mt-2">
                  {visit.purchases.map((purchase, idx) => (
                    <span
                      key={idx}
                      className="px-2 py-1 bg-slate-800 text-slate-300 text-xs rounded"
                    >
                      🎵 {purchase}
                    </span>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default ShopVisitList;
