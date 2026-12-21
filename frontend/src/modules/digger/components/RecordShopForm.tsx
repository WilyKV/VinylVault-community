import { useState, useEffect, useRef, useCallback } from 'react';
import { X, Star, Heart, MapPin } from 'lucide-react';
import { ShopVisitList } from './ShopVisitList';
import { useGeocoding, type AddressSuggestion } from '@/modules/digger/hooks/useGeocoding';
import type { RecordShop, CreateRecordShopRequest } from '@/shared/types/recordShop';

interface RecordShopFormProps {
  isOpen: boolean;
  onClose: () => void;
  shop: RecordShop | null;
  initialLocation?: { lat: number; lng: number };
  onSave: (data: CreateRecordShopRequest) => Promise<void>;
  onDelete?: (id: number) => Promise<void>;
}

type TabType = 'info' | 'visits';

const SPECIALTY_OPTIONS = ['Punk', 'Jazz', 'Electro', 'Rock', 'Hip-Hop', 'Vintage', 'Neuf', 'Occasion', 'Vinyles rares'];

export function RecordShopForm({ isOpen, onClose, shop, initialLocation, onSave, onDelete }: RecordShopFormProps) {
  const { reverseGeocode, searchAddress, isGeocoding } = useGeocoding();
  const [activeTab, setActiveTab] = useState<TabType>('info');
  const [isSaving, setIsSaving] = useState(false);
  const [formData, setFormData] = useState<CreateRecordShopRequest>({
    name: '',
    address: '',
    city: '',
    country: '',
    latitude: initialLocation?.lat,
    longitude: initialLocation?.lng,
    description: '',
    rating: undefined,
    specialties: [],
    website: '',
    phone: '',
    isFavorite: false,
  });
  const [selectedSpecialties, setSelectedSpecialties] = useState<string[]>([]);
  const [customSpecialty, setCustomSpecialty] = useState('');

  // Address autocomplete state
  const [addressQuery, setAddressQuery] = useState('');
  const [addressSuggestions, setAddressSuggestions] = useState<AddressSuggestion[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const suggestionsRef = useRef<HTMLDivElement>(null);

  const handleAddressSearch = useCallback((query: string) => {
    setAddressQuery(query);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    if (query.length < 3) {
      setAddressSuggestions([]);
      setShowSuggestions(false);
      return;
    }
    debounceRef.current = setTimeout(async () => {
      const results = await searchAddress(query);
      setAddressSuggestions(results);
      setShowSuggestions(results.length > 0);
    }, 400);
  }, [searchAddress]);

  const selectSuggestion = useCallback((suggestion: AddressSuggestion) => {
    setFormData(prev => ({
      ...prev,
      address: suggestion.address,
      city: suggestion.city,
      country: suggestion.country,
      latitude: suggestion.lat,
      longitude: suggestion.lng,
    }));
    setAddressQuery(suggestion.displayName);
    setShowSuggestions(false);
    setAddressSuggestions([]);
  }, []);

  // Close suggestions on click outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (suggestionsRef.current && !suggestionsRef.current.contains(e.target as Node)) {
        setShowSuggestions(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    if (shop) {
      setFormData({
        name: shop.name,
        address: shop.address || '',
        city: shop.city || '',
        country: shop.country || '',
        latitude: shop.latitude || undefined,
        longitude: shop.longitude || undefined,
        description: shop.description || '',
        rating: shop.rating || undefined,
        specialties: shop.specialties || [],
        website: shop.website || '',
        phone: shop.phone || '',
        isFavorite: shop.isFavorite,
      });
      setSelectedSpecialties(shop.specialties || []);
    } else if (initialLocation) {
      // Reverse geocode when clicking on map
      reverseGeocode(initialLocation.lat, initialLocation.lng).then((result) => {
        if (result) {
          setFormData((prev) => ({
            ...prev,
            address: result.address || '',
            city: result.city || '',
            country: result.country || '',
            latitude: result.lat,
            longitude: result.lng,
          }));
        } else {
          setFormData((prev) => ({
            ...prev,
            latitude: initialLocation.lat,
            longitude: initialLocation.lng,
          }));
        }
      });
    }
  }, [shop, initialLocation, reverseGeocode]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    try {
      await onSave({
        ...formData,
        specialties: selectedSpecialties.length > 0 ? selectedSpecialties : undefined,
      });
      onClose();
    } catch (error) {
      console.error('Failed to save shop:', error);
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!shop || !onDelete) return;
    if (!confirm(`Supprimer le disquaire "${shop.name}" ?`)) return;

    try {
      await onDelete(shop.id);
      onClose();
    } catch (error) {
      console.error('Failed to delete shop:', error);
    }
  };

  const toggleSpecialty = (specialty: string) => {
    setSelectedSpecialties((prev) =>
      prev.includes(specialty)
        ? prev.filter((s) => s !== specialty)
        : [...prev, specialty]
    );
  };

  const addCustomSpecialty = () => {
    if (customSpecialty.trim() && !selectedSpecialties.includes(customSpecialty.trim())) {
      setSelectedSpecialties([...selectedSpecialties, customSpecialty.trim()]);
      setCustomSpecialty('');
    }
  };

  const renderStars = (rating: number | undefined) => {
    return (
      <div className="flex gap-1">
        {[1, 2, 3, 4, 5].map((star) => (
          <button
            key={star}
            type="button"
            onClick={() => setFormData({ ...formData, rating: star })}
            className="hover:scale-110 transition-transform"
          >
            <Star
              className={`w-5 h-5 ${
                rating && star <= rating
                  ? 'fill-yellow-500 text-yellow-500'
                  : 'text-slate-500'
              }`}
            />
          </button>
        ))}
        {rating && (
          <button
            type="button"
            onClick={() => setFormData({ ...formData, rating: undefined })}
            className="ml-2 text-xs text-slate-400 hover:text-slate-300"
          >
            Effacer
          </button>
        )}
      </div>
    );
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-[1000]">
      <div className="bg-slate-800 rounded-xl max-w-2xl w-full max-h-[90vh] overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-slate-700">
          <h2 className="text-xl font-bold text-white">
            {shop ? 'Modifier le disquaire' : 'Nouveau disquaire'}
          </h2>
          <button
            onClick={onClose}
            className="p-2 hover:bg-slate-700 rounded-lg transition-colors"
          >
            <X className="w-5 h-5 text-slate-400" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex border-b border-slate-700">
          <button
            onClick={() => setActiveTab('info')}
            className={`flex-1 px-6 py-3 font-medium transition-colors ${
              activeTab === 'info'
                ? 'text-blue-500 border-b-2 border-blue-500'
                : 'text-slate-400 hover:text-slate-300'
            }`}
          >
            Informations
          </button>
          {shop && (
            <button
              onClick={() => setActiveTab('visits')}
              className={`flex-1 px-6 py-3 font-medium transition-colors ${
                activeTab === 'visits'
                  ? 'text-blue-500 border-b-2 border-blue-500'
                  : 'text-slate-400 hover:text-slate-300'
              }`}
            >
              Historique ({shop.visitsCount})
            </button>
          )}
        </div>

        {/* Content */}
        <div className="overflow-y-auto max-h-[calc(90vh-200px)]">
          {activeTab === 'info' ? (
            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              {/* Name */}
              <div>
                <label className="block text-sm font-medium text-slate-300 mb-1">
                  Nom <span className="text-red-400">*</span>
                </label>
                <input
                  type="text"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-700 border border-slate-600 rounded-lg text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  required
                  placeholder="Nom du disquaire"
                />
              </div>

              {/* Address Autocomplete */}
              <div className="relative" ref={suggestionsRef}>
                <label className="block text-sm font-medium text-slate-300 mb-1">
                  Rechercher une adresse
                </label>
                <input
                  type="text"
                  value={addressQuery}
                  onChange={(e) => handleAddressSearch(e.target.value)}
                  onFocus={() => addressSuggestions.length > 0 && setShowSuggestions(true)}
                  className="w-full px-3 py-2 bg-slate-700 border border-slate-600 rounded-lg text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  placeholder="Tapez une adresse pour rechercher..."
                />
                {isGeocoding && (
                  <div className="absolute right-3 top-9 text-xs text-slate-400">Recherche...</div>
                )}
                {showSuggestions && addressSuggestions.length > 0 && (
                  <div className="absolute z-50 w-full mt-1 bg-slate-700 border border-slate-600 rounded-lg max-h-48 overflow-y-auto shadow-xl">
                    {addressSuggestions.map((suggestion, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => selectSuggestion(suggestion)}
                        className="w-full px-3 py-2 text-left text-sm text-white hover:bg-slate-600 transition-colors border-b border-slate-600 last:border-b-0"
                      >
                        <span className="line-clamp-2">{suggestion.displayName}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Address Details */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-300 mb-1">
                    Adresse
                  </label>
                  <input
                    type="text"
                    value={formData.address}
                    onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-700 border border-slate-600 rounded-lg text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    placeholder="123 rue de la Musique"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-300 mb-1">
                    Ville
                  </label>
                  <input
                    type="text"
                    value={formData.city}
                    onChange={(e) => setFormData({ ...formData, city: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-700 border border-slate-600 rounded-lg text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    placeholder="Paris"
                  />
                </div>
              </div>

              <div className="flex items-center gap-4">
                <div className="flex-1">
                  <label className="block text-sm font-medium text-slate-300 mb-1">
                    Pays
                  </label>
                  <input
                    type="text"
                    value={formData.country}
                    onChange={(e) => setFormData({ ...formData, country: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-700 border border-slate-600 rounded-lg text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    placeholder="France"
                  />
                </div>
                {formData.latitude && formData.longitude && (
                  <span className="text-sm text-green-400 flex items-center gap-1 mt-6">
                    <MapPin className="w-4 h-4" />
                    Position définie
                  </span>
                )}
              </div>

              {/* Description */}
              <div>
                <label className="block text-sm font-medium text-slate-300 mb-1">
                  Description
                </label>
                <textarea
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-700 border border-slate-600 rounded-lg text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent resize-none"
                  rows={3}
                  placeholder="Notes sur ce disquaire..."
                />
              </div>

              {/* Rating */}
              <div>
                <label className="block text-sm font-medium text-slate-300 mb-1">
                  Note
                </label>
                {renderStars(formData.rating)}
              </div>

              {/* Specialties */}
              <div>
                <label className="block text-sm font-medium text-slate-300 mb-2">
                  Spécialités
                </label>
                <div className="flex flex-wrap gap-2 mb-2">
                  {SPECIALTY_OPTIONS.map((specialty) => (
                    <button
                      key={specialty}
                      type="button"
                      onClick={() => toggleSpecialty(specialty)}
                      className={`px-3 py-1 rounded-full text-sm transition-colors ${
                        selectedSpecialties.includes(specialty)
                          ? 'bg-blue-600 text-white'
                          : 'bg-slate-700 text-slate-300 hover:bg-slate-600'
                      }`}
                    >
                      {specialty}
                    </button>
                  ))}
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={customSpecialty}
                    onChange={(e) => setCustomSpecialty(e.target.value)}
                    onKeyPress={(e) => e.key === 'Enter' && (e.preventDefault(), addCustomSpecialty())}
                    className="flex-1 px-3 py-2 bg-slate-700 border border-slate-600 rounded-lg text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    placeholder="Ajouter une spécialité personnalisée"
                  />
                  <button
                    type="button"
                    onClick={addCustomSpecialty}
                    className="px-4 py-2 bg-slate-700 hover:bg-slate-600 text-white rounded-lg transition-colors"
                  >
                    +
                  </button>
                </div>
              </div>

              {/* Website & Phone */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-300 mb-1">
                    Site web
                  </label>
                  <input
                    type="url"
                    value={formData.website}
                    onChange={(e) => setFormData({ ...formData, website: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-700 border border-slate-600 rounded-lg text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    placeholder="https://example.com"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-300 mb-1">
                    Téléphone
                  </label>
                  <input
                    type="tel"
                    value={formData.phone}
                    onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-700 border border-slate-600 rounded-lg text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    placeholder="+33 1 23 45 67 89"
                  />
                </div>
              </div>

              {/* Favorite */}
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setFormData({ ...formData, isFavorite: !formData.isFavorite })}
                  className={`flex items-center gap-2 px-4 py-2 rounded-lg transition-colors ${
                    formData.isFavorite
                      ? 'bg-pink-600 text-white'
                      : 'bg-slate-700 text-slate-300 hover:bg-slate-600'
                  }`}
                >
                  <Heart className={`w-4 h-4 ${formData.isFavorite ? 'fill-white' : ''}`} />
                  Favori
                </button>
              </div>

              {/* Actions */}
              <div className="flex gap-2 pt-4 border-t border-slate-700">
                <button
                  type="submit"
                  disabled={isSaving}
                  className="flex-1 px-4 py-2 bg-green-600 hover:bg-green-700 disabled:bg-green-800 disabled:opacity-50 text-white rounded-lg transition-colors"
                >
                  {isSaving ? 'Enregistrement...' : shop ? 'Modifier' : 'Créer'}
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 bg-slate-700 hover:bg-slate-600 text-white rounded-lg transition-colors"
                >
                  Annuler
                </button>
                {shop && onDelete && (
                  <button
                    type="button"
                    onClick={handleDelete}
                    className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg transition-colors"
                  >
                    Supprimer
                  </button>
                )}
              </div>
            </form>
          ) : shop ? (
            <ShopVisitList shopId={shop.id} />
          ) : null}
        </div>
      </div>
    </div>
  );
}

export default RecordShopForm;
