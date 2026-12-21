import { useState, useEffect } from 'react';
import { Plus, MapPin, Star, Calendar, Heart } from 'lucide-react';
import { useSubscription } from '@/shared/subscription/SubscriptionContext';
import FeatureGate from './FeatureGate';
import { RecordShopMap } from './RecordShopMap';
import { RecordShopForm } from './RecordShopForm';
import { useRecordShops } from '@/modules/digger/hooks/useRecordShops';
import { useSubscriptionInfo } from '@/shared/subscription/useSubscriptionInfo';
import type { RecordShop, CreateRecordShopRequest } from '@/shared/types/recordShop';

type FilterMode = 'all' | 'favorites' | 'city';

export function DiggerNotebook() {
  const { canAccess } = useSubscription();
  const { info: subInfo } = useSubscriptionInfo();
  const { shops, isLoading, error, fetchShops, createShop, updateShop, deleteShop } = useRecordShops();
  const [selectedShopId, setSelectedShopId] = useState<number | null>(null);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingShop, setEditingShop] = useState<RecordShop | null>(null);
  const [initialLocation, setInitialLocation] = useState<{ lat: number; lng: number } | undefined>(undefined);
  const [filterMode, setFilterMode] = useState<FilterMode>('all');
  const [cityFilter, setCityFilter] = useState<string>('');

  useEffect(() => {
    if (canAccess('digger_notebook')) {
      fetchShops();
    }
  }, [canAccess, fetchShops]);

  const handleShopSelect = (shopId: number) => {
    setSelectedShopId(shopId);
  };

  const handleAddShop = (location?: { lat: number; lng: number }) => {
    setEditingShop(null);
    setInitialLocation(location);
    setIsFormOpen(true);
  };

  const handleEditShop = (shop: RecordShop) => {
    setEditingShop(shop);
    setInitialLocation(undefined);
    setIsFormOpen(true);
  };

  const handleSaveShop = async (data: CreateRecordShopRequest) => {
    if (editingShop) {
      await updateShop(editingShop.id, data);
    } else {
      await createShop(data);
    }
    setIsFormOpen(false);
    setEditingShop(null);
    setInitialLocation(undefined);
  };

  const handleDeleteShop = async (id: number) => {
    await deleteShop(id);
    setIsFormOpen(false);
    setEditingShop(null);
  };

  const handleCloseForm = () => {
    setIsFormOpen(false);
    setEditingShop(null);
    setInitialLocation(undefined);
  };

  // Filter shops
  const filteredShops = shops.filter((shop) => {
    if (filterMode === 'favorites' && !shop.isFavorite) return false;
    if (filterMode === 'city' && cityFilter && shop.city !== cityFilter) return false;
    return true;
  });

  const cities = Array.from(new Set(shops.map((s) => s.city).filter(Boolean))) as string[];

  const content = (
    <div className="min-h-[calc(100vh-120px)] flex flex-col gap-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-white">Carnet du Diggeur</h2>
          <p className="text-slate-400 text-sm mt-1">
            Cartographiez vos disquaires favoris
            {subInfo && subInfo.digger_notebook_limit != null && subInfo.digger_notebook_limit > 0 && (
              <span className="ml-2 text-xs text-slate-500">({subInfo.current_record_shop_count}/{subInfo.digger_notebook_limit} boutiques)</span>
            )}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <select
            value={filterMode}
            onChange={(e) => setFilterMode(e.target.value as FilterMode)}
            className="px-3 py-2 bg-slate-800 border border-slate-600 rounded-lg text-white text-sm"
          >
            <option value="all">Tous ({shops.length})</option>
            <option value="favorites">Favoris ({shops.filter((s) => s.isFavorite).length})</option>
            {cities.length > 0 && <option value="city">Par ville</option>}
          </select>

          {filterMode === 'city' && (
            <select
              value={cityFilter}
              onChange={(e) => setCityFilter(e.target.value)}
              className="px-3 py-2 bg-slate-800 border border-slate-600 rounded-lg text-white text-sm"
            >
              <option value="">Sélectionner une ville</option>
              {cities.map((city) => (
                <option key={city} value={city}>
                  {city}
                </option>
              ))}
            </select>
          )}
        </div>
      </div>

      {/* Map */}
      <div className="bg-slate-800 rounded-xl border border-slate-700 overflow-hidden" style={{ height: '400px' }}>
        <RecordShopMap
          shops={filteredShops}
          selectedShopId={selectedShopId}
          onShopSelect={handleShopSelect}
          onAddShop={handleAddShop}
        />
      </div>

      {/* Shop List */}
      {isLoading ? (
        <div className="flex justify-center py-12">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500"></div>
        </div>
      ) : error ? (
        <div className="text-center py-12">
          <p className="text-red-400">{error}</p>
        </div>
      ) : filteredShops.length === 0 ? (
        <div className="text-center py-12">
          <MapPin className="w-16 h-16 mx-auto mb-4 text-slate-600" />
          <h3 className="text-xl font-semibold text-white mb-2">
            {filterMode === 'all' ? 'Aucun disquaire enregistré' : 'Aucun disquaire trouvé'}
          </h3>
          <p className="text-slate-400 mb-6">
            {filterMode === 'all'
              ? 'Ajoutez votre premier disquaire en cliquant sur le bouton + ou en faisant un clic droit sur la carte'
              : 'Essayez un autre filtre'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredShops.map((shop) => (
            <div
              key={shop.id}
              onClick={() => handleShopSelect(shop.id)}
              className={`bg-slate-800 rounded-xl p-5 border transition-all cursor-pointer ${
                selectedShopId === shop.id
                  ? 'border-blue-500 ring-2 ring-blue-500/50'
                  : 'border-slate-700 hover:border-slate-600'
              }`}
            >
              <div className="flex items-start justify-between mb-3">
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-1">
                    <h3 className="text-lg font-semibold text-white">{shop.name}</h3>
                    {shop.isFavorite && (
                      <Heart className="w-4 h-4 fill-pink-500 text-pink-500" />
                    )}
                  </div>
                  {shop.city && (
                    <p className="text-slate-400 text-sm">
                      {shop.city}{shop.country && `, ${shop.country}`}
                    </p>
                  )}
                </div>
              </div>

              {shop.rating && (
                <div className="flex items-center gap-1 mb-2">
                  {Array.from({ length: shop.rating }).map((_, i) => (
                    <Star key={i} className="w-4 h-4 fill-yellow-500 text-yellow-500" />
                  ))}
                </div>
              )}

              {shop.specialties && shop.specialties.length > 0 && (
                <div className="flex flex-wrap gap-1 mb-3">
                  {shop.specialties.slice(0, 3).map((specialty) => (
                    <span
                      key={specialty}
                      className="px-2 py-0.5 bg-slate-700 text-slate-300 text-xs rounded"
                    >
                      {specialty}
                    </span>
                  ))}
                  {shop.specialties.length > 3 && (
                    <span className="px-2 py-0.5 bg-slate-700 text-slate-300 text-xs rounded">
                      +{shop.specialties.length - 3}
                    </span>
                  )}
                </div>
              )}

              <div className="flex items-center justify-between text-sm text-slate-400 pt-3 border-t border-slate-700">
                <div className="flex items-center gap-1">
                  <Calendar className="w-3 h-3" />
                  <span>{shop.visitsCount} visite{shop.visitsCount > 1 ? 's' : ''}</span>
                </div>
                {shop.lastVisitedAt && (
                  <span className="text-xs">
                    {new Date(shop.lastVisitedAt).toLocaleDateString('fr-FR')}
                  </span>
                )}
              </div>

              <button
                onClick={(e) => {
                  e.stopPropagation();
                  handleEditShop(shop);
                }}
                className="w-full mt-3 px-3 py-2 bg-slate-700 hover:bg-slate-600 text-white rounded-lg text-sm transition-colors"
              >
                Modifier
              </button>
            </div>
          ))}
        </div>
      )}

      {/* FAB Button */}
      <button
        onClick={() => handleAddShop()}
        disabled={subInfo != null && subInfo.digger_notebook_limit != null && subInfo.digger_notebook_limit > 0 && subInfo.current_record_shop_count >= subInfo.digger_notebook_limit}
        className="fixed bottom-24 right-6 z-40 w-14 h-14 bg-blue-600 hover:bg-blue-700 disabled:bg-slate-600 disabled:cursor-not-allowed text-white rounded-full shadow-lg flex items-center justify-center transition-all hover:scale-110 disabled:hover:scale-100"
        title="Ajouter un disquaire"
      >
        <Plus className="w-6 h-6" />
      </button>

      {/* Form Modal */}
      <RecordShopForm
        isOpen={isFormOpen}
        onClose={handleCloseForm}
        shop={editingShop}
        initialLocation={initialLocation}
        onSave={handleSaveShop}
        onDelete={handleDeleteShop}
      />
    </div>
  );

  return <FeatureGate feature="digger_notebook">{content}</FeatureGate>;
}

export default DiggerNotebook;
