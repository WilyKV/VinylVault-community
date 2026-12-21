import { useEffect, useRef, useState, useCallback } from 'react';
import { MapContainer, TileLayer, Marker, Popup, useMapEvents } from 'react-leaflet';
import MarkerClusterGroup from 'react-leaflet-cluster';
import L from 'leaflet';
import { Navigation, MapPin as MapPinIcon, Pencil, ExternalLink } from 'lucide-react';
import type { RecordShop } from '@/shared/types/recordShop';
import 'leaflet/dist/leaflet.css';

// Fix default marker icons
import icon from 'leaflet/dist/images/marker-icon.png';
import iconShadow from 'leaflet/dist/images/marker-shadow.png';

const DefaultIcon = L.icon({
  iconUrl: icon,
  shadowUrl: iconShadow,
  iconSize: [25, 41],
  iconAnchor: [12, 41],
});

// Helper function to encode SVG to base64 (handles Unicode)
const encodeSvg = (svg: string): string => {
  return btoa(unescape(encodeURIComponent(svg)));
};

const FavoriteIcon = L.icon({
  iconUrl: 'data:image/svg+xml;base64,' + encodeSvg(`
    <svg xmlns="http://www.w3.org/2000/svg" width="25" height="41" viewBox="0 0 25 41">
      <path fill="#FFD700" stroke="#000" stroke-width="1" d="M12.5 0 L25 15 L12.5 41 L0 15 Z"/>
      <circle cx="12.5" cy="15" r="8" fill="#FFA500" stroke="#000" stroke-width="1"/>
      <path fill="#FFF" d="M12.5 9 L13.8 12.6 L17.7 12.6 L14.5 14.9 L15.8 18.5 L12.5 16.2 L9.2 18.5 L10.5 14.9 L7.3 12.6 L11.2 12.6 Z"/>
    </svg>
  `),
  shadowUrl: iconShadow,
  iconSize: [25, 41],
  iconAnchor: [12, 41],
});

const TempPinIcon = L.icon({
  iconUrl: 'data:image/svg+xml;base64,' + encodeSvg(`
    <svg xmlns="http://www.w3.org/2000/svg" width="25" height="41" viewBox="0 0 25 41">
      <path fill="#f97316" stroke="#000" stroke-width="1" d="M12.5 0C5.6 0 0 5.6 0 12.5 0 21.9 12.5 41 12.5 41S25 21.9 25 12.5C25 5.6 19.4 0 12.5 0Z"/>
      <circle cx="12.5" cy="12.5" r="6" fill="#fff" stroke="#f97316" stroke-width="2"/>
    </svg>
  `),
  shadowUrl: iconShadow,
  iconSize: [25, 41],
  iconAnchor: [12, 41],
});

L.Marker.prototype.options.icon = DefaultIcon;

interface RecordShopMapProps {
  shops: RecordShop[];
  selectedShopId: number | null;
  onShopSelect: (shopId: number) => void;
  onAddShop: (location: { lat: number; lng: number }) => void;
  onEditShop?: (shopId: number) => void;
}

function MapClickHandler({ onPlacePin }: { onPlacePin: (location: { lat: number; lng: number }) => void }) {
  const longPressTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const touchStartPos = useRef<{ x: number; y: number } | null>(null);

  useMapEvents({
    contextmenu: (e) => {
      L.DomEvent.preventDefault(e.originalEvent);
      onPlacePin({ lat: e.latlng.lat, lng: e.latlng.lng });
    },
  });

  useEffect(() => {
    const map = document.querySelector('.leaflet-container');
    if (!map) return;

    const handleTouchStart = (e: TouchEvent) => {
      if (e.touches.length !== 1) return;
      const touch = e.touches[0];
      touchStartPos.current = { x: touch.clientX, y: touch.clientY };
      longPressTimer.current = setTimeout(() => {
        // Get map instance from the container
        const mapEl = map as HTMLElement;
        const rect = mapEl.getBoundingClientRect();
        const x = touch.clientX - rect.left;
        const y = touch.clientY - rect.top;
        // Fire a custom event for the long press handler
        mapEl.dispatchEvent(new CustomEvent('longpress', { detail: { x, y } }));
      }, 500);
    };

    const handleTouchMove = (e: TouchEvent) => {
      if (!touchStartPos.current || e.touches.length !== 1) return;
      const touch = e.touches[0];
      const dx = Math.abs(touch.clientX - touchStartPos.current.x);
      const dy = Math.abs(touch.clientY - touchStartPos.current.y);
      if (dx > 10 || dy > 10) {
        if (longPressTimer.current) clearTimeout(longPressTimer.current);
      }
    };

    const handleTouchEnd = () => {
      if (longPressTimer.current) clearTimeout(longPressTimer.current);
      touchStartPos.current = null;
    };

    map.addEventListener('touchstart', handleTouchStart as EventListener, { passive: true });
    map.addEventListener('touchmove', handleTouchMove as EventListener, { passive: true });
    map.addEventListener('touchend', handleTouchEnd as EventListener);

    return () => {
      map.removeEventListener('touchstart', handleTouchStart as EventListener);
      map.removeEventListener('touchmove', handleTouchMove as EventListener);
      map.removeEventListener('touchend', handleTouchEnd as EventListener);
    };
  }, [onPlacePin]);

  return null;
}

export function RecordShopMap({ shops, selectedShopId, onShopSelect, onAddShop, onEditShop }: RecordShopMapProps) {
  const mapRef = useRef<L.Map>(null);
  const [userLocation, setUserLocation] = useState<[number, number] | null>(null);
  const [tempPin, setTempPin] = useState<{ lat: number; lng: number } | null>(null);
  const [showNavMenu, setShowNavMenu] = useState<number | null>(null);
  const defaultCenter: [number, number] = [48.8566, 2.3522]; // Paris

  useEffect(() => {
    if (selectedShopId && mapRef.current) {
      const shop = shops.find((s) => s.id === selectedShopId);
      if (shop && shop.latitude && shop.longitude) {
        mapRef.current.setView([shop.latitude, shop.longitude], 14);
      }
    }
  }, [selectedShopId, shops]);

  // Handle long-press events from touch
  useEffect(() => {
    const container = document.querySelector('.leaflet-container');
    if (!container || !mapRef.current) return;

    const handleLongPress = (e: Event) => {
      const detail = (e as CustomEvent).detail;
      if (detail && mapRef.current) {
        const point = L.point(detail.x, detail.y);
        const latlng = mapRef.current.containerPointToLatLng(point);
        setTempPin({ lat: latlng.lat, lng: latlng.lng });
      }
    };

    container.addEventListener('longpress', handleLongPress);
    return () => container.removeEventListener('longpress', handleLongPress);
  }, []);

  const handlePlacePin = useCallback((location: { lat: number; lng: number }) => {
    setTempPin(location);
  }, []);

  const handleGeolocation = () => {
    if ('geolocation' in navigator) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          const { latitude, longitude } = position.coords;
          setUserLocation([latitude, longitude]);
          if (mapRef.current) {
            mapRef.current.setView([latitude, longitude], 13);
          }
        },
        (error) => {
          console.error('Geolocation error:', error);
          alert('Impossible d\'obtenir votre position. Vérifiez les autorisations.');
        }
      );
    } else {
      alert('La géolocalisation n\'est pas disponible sur ce navigateur.');
    }
  };

  const openNavigation = (lat: number, lng: number, app: 'google' | 'waze' | 'coyote') => {
    const urls = {
      google: `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`,
      waze: `https://waze.com/ul?ll=${lat},${lng}&navigate=yes`,
      coyote: `https://www.moncoyote.com/itineraire?lat=${lat}&lng=${lng}`,
    };
    window.open(urls[app], '_blank');
    setShowNavMenu(null);
  };

  const validShops = shops.filter((s) => s.latitude !== null && s.longitude !== null);

  return (
    <div className="relative w-full h-full">
      <MapContainer
        center={userLocation || defaultCenter}
        zoom={12}
        className="w-full h-full rounded-xl"
        ref={mapRef}
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />

        <MapClickHandler onPlacePin={handlePlacePin} />

        <MarkerClusterGroup chunkedLoading>
          {validShops.map((shop) => (
            <Marker
              key={shop.id}
              position={[shop.latitude!, shop.longitude!]}
              icon={shop.isFavorite ? FavoriteIcon : DefaultIcon}
              eventHandlers={{
                click: () => onShopSelect(shop.id),
              }}
            >
              <Popup>
                <div className="text-sm min-w-[200px]">
                  <h3 className="font-bold text-base mb-1">{shop.name}</h3>
                  {shop.address && <p className="text-gray-600">{shop.address}</p>}
                  {shop.city && <p className="text-gray-600">{shop.city}</p>}
                  {shop.rating && (
                    <div className="flex items-center gap-1 mt-1">
                      {'⭐'.repeat(shop.rating)}
                    </div>
                  )}
                  {shop.visitsCount > 0 && (
                    <p className="text-xs text-gray-500 mt-1">{shop.visitsCount} visite{shop.visitsCount > 1 ? 's' : ''}</p>
                  )}
                  <div className="flex gap-1.5 mt-2 pt-2 border-t border-gray-200">
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setShowNavMenu(showNavMenu === shop.id ? null : shop.id);
                      }}
                      className="flex-1 flex items-center justify-center gap-1 px-2 py-1.5 bg-blue-500 hover:bg-blue-600 text-white rounded text-xs font-medium transition-colors"
                    >
                      <ExternalLink className="w-3 h-3" />
                      Y aller
                    </button>
                    {onEditShop && (
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          onEditShop(shop.id);
                        }}
                        className="flex items-center justify-center gap-1 px-2 py-1.5 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded text-xs font-medium transition-colors"
                      >
                        <Pencil className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                  {showNavMenu === shop.id && (
                    <div className="flex gap-1 mt-1.5">
                      <button
                        onClick={() => openNavigation(shop.latitude!, shop.longitude!, 'google')}
                        className="flex-1 px-1.5 py-1 bg-green-100 hover:bg-green-200 text-green-700 rounded text-[10px] font-medium transition-colors"
                      >
                        Google Maps
                      </button>
                      <button
                        onClick={() => openNavigation(shop.latitude!, shop.longitude!, 'waze')}
                        className="flex-1 px-1.5 py-1 bg-blue-100 hover:bg-blue-200 text-blue-700 rounded text-[10px] font-medium transition-colors"
                      >
                        Waze
                      </button>
                      <button
                        onClick={() => openNavigation(shop.latitude!, shop.longitude!, 'coyote')}
                        className="flex-1 px-1.5 py-1 bg-orange-100 hover:bg-orange-200 text-orange-700 rounded text-[10px] font-medium transition-colors"
                      >
                        Coyote
                      </button>
                    </div>
                  )}
                </div>
              </Popup>
            </Marker>
          ))}
        </MarkerClusterGroup>

        {/* Temporary draggable pin */}
        {tempPin && (
          <Marker
            position={[tempPin.lat, tempPin.lng]}
            icon={TempPinIcon}
            draggable
            eventHandlers={{
              dragend: (e) => {
                const marker = e.target;
                const pos = marker.getLatLng();
                setTempPin({ lat: pos.lat, lng: pos.lng });
              },
            }}
          >
            <Popup>
              <div className="text-sm text-center">
                <p className="text-gray-500 text-xs mb-2">Glissez pour ajuster</p>
                <button
                  onClick={() => {
                    onAddShop(tempPin);
                    setTempPin(null);
                  }}
                  className="w-full flex items-center justify-center gap-1 px-3 py-1.5 bg-orange-500 hover:bg-orange-600 text-white rounded text-xs font-medium transition-colors"
                >
                  <MapPinIcon className="w-3 h-3" />
                  Ajouter ici
                </button>
                <button
                  onClick={() => setTempPin(null)}
                  className="w-full mt-1 px-3 py-1 text-gray-400 hover:text-gray-600 text-xs transition-colors"
                >
                  Annuler
                </button>
              </div>
            </Popup>
          </Marker>
        )}

        {userLocation && (
          <Marker position={userLocation} icon={L.divIcon({
            className: 'user-location-marker',
            html: '<div style="background: #3b82f6; width: 16px; height: 16px; border-radius: 50%; border: 3px solid white; box-shadow: 0 0 10px rgba(59, 130, 246, 0.5);"></div>',
            iconSize: [16, 16],
            iconAnchor: [8, 8],
          })}>
            <Popup>Votre position</Popup>
          </Marker>
        )}
      </MapContainer>

      {/* Geolocation Button */}
      <button
        onClick={handleGeolocation}
        className="absolute top-4 right-4 z-[1000] p-3 bg-white hover:bg-gray-100 rounded-lg shadow-lg transition-colors"
        title="Trouver ma position"
      >
        <Navigation className="w-5 h-5 text-blue-600" />
      </button>

      {/* Instructions */}
      <div className="absolute bottom-4 left-4 z-[1000] bg-white/90 backdrop-blur-sm rounded-lg shadow-lg p-3 text-xs text-gray-700">
        <p><strong>Clic</strong> sur un marqueur pour les détails</p>
        <p><strong>Appui long / Clic droit</strong> pour placer un pin</p>
      </div>
    </div>
  );
}

export default RecordShopMap;
