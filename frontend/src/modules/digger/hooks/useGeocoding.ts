import { useState, useCallback } from 'react';

interface GeocodingResult {
  lat: number;
  lng: number;
  address?: string;
  city?: string;
  country?: string;
}

export interface AddressSuggestion {
  displayName: string;
  lat: number;
  lng: number;
  address: string;
  city: string;
  country: string;
}

export function useGeocoding() {
  const [isGeocoding, setIsGeocoding] = useState(false);

  /**
   * Geocode an address to coordinates
   */
  const geocodeAddress = useCallback(async (
    address: string,
    city?: string,
    country?: string
  ): Promise<GeocodingResult | null> => {
    setIsGeocoding(true);
    try {
      const query = [address, city, country].filter(Boolean).join(', ');
      if (!query.trim()) return null;

      const response = await fetch(
        `https://nominatim.openstreetmap.org/search?` +
        `q=${encodeURIComponent(query)}&format=json&limit=1`,
        {
          headers: {
            'User-Agent': 'VinylVault/1.0',
          },
        }
      );

      const data = await response.json();
      if (data && data.length > 0) {
        return {
          lat: parseFloat(data[0].lat),
          lng: parseFloat(data[0].lon),
        };
      }
      return null;
    } catch (error) {
      console.error('Geocoding error:', error);
      return null;
    } finally {
      setIsGeocoding(false);
    }
  }, []);

  /**
   * Reverse geocode coordinates to address
   */
  const reverseGeocode = useCallback(async (
    lat: number,
    lng: number
  ): Promise<GeocodingResult | null> => {
    setIsGeocoding(true);
    try {
      const response = await fetch(
        `https://nominatim.openstreetmap.org/reverse?` +
        `lat=${lat}&lon=${lng}&format=json`,
        {
          headers: {
            'User-Agent': 'VinylVault/1.0',
          },
        }
      );

      const data = await response.json();
      if (data && data.address) {
        return {
          lat,
          lng,
          address: data.address.road || data.address.pedestrian || '',
          city: data.address.city || data.address.town || data.address.village || '',
          country: data.address.country || '',
        };
      }
      return null;
    } catch (error) {
      console.error('Reverse geocoding error:', error);
      return null;
    } finally {
      setIsGeocoding(false);
    }
  }, []);

  /**
   * Search for address suggestions (autocomplete)
   */
  const searchAddress = useCallback(async (
    query: string
  ): Promise<AddressSuggestion[]> => {
    if (!query || query.length < 3) return [];
    try {
      const response = await fetch(
        `https://nominatim.openstreetmap.org/search?` +
        `q=${encodeURIComponent(query)}&format=json&addressdetails=1&limit=5`,
        {
          headers: {
            'User-Agent': 'VinylVault/1.0',
          },
        }
      );

      const data = await response.json();
      return (data || []).map((item: {
        display_name: string;
        lat: string;
        lon: string;
        address?: {
          road?: string;
          pedestrian?: string;
          house_number?: string;
          city?: string;
          town?: string;
          village?: string;
          country?: string;
        };
      }) => ({
        displayName: item.display_name,
        lat: parseFloat(item.lat),
        lng: parseFloat(item.lon),
        address: [item.address?.house_number, item.address?.road || item.address?.pedestrian].filter(Boolean).join(' ') || '',
        city: item.address?.city || item.address?.town || item.address?.village || '',
        country: item.address?.country || '',
      }));
    } catch (error) {
      console.error('Address search error:', error);
      return [];
    }
  }, []);

  return {
    geocodeAddress,
    reverseGeocode,
    searchAddress,
    isGeocoding,
  };
}
