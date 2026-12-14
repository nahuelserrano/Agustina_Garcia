import { Injectable, Logger } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { firstValueFrom } from 'rxjs';

export interface CitySuggestion {
  name: string;
  province: string;
  lat: number;
  lng: number;
}

export interface GeocodeResult {
  lat: number;
  lng: number;
  neighborhood?: string;
}

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

const CACHE_TTL_MS = 24 * 60 * 60 * 1000;
const MAX_CACHE_ENTRIES = 500;

export const DEFAULT_CITY: CitySuggestion = {
  name: 'Tandil',
  province: 'Buenos Aires',
  lat: -37.3217,
  lng: -59.1332,
};

@Injectable()
export class GeocodingService {
  private readonly logger = new Logger(GeocodingService.name);
  private readonly cityCache = new Map<string, CacheEntry<CitySuggestion[]>>();
  private readonly geocodeCache = new Map<string, CacheEntry<GeocodeResult | null>>();

  constructor(private readonly httpService: HttpService) {}

  async searchCities(query: string): Promise<CitySuggestion[]> {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      return [DEFAULT_CITY];
    }

    const cacheKey = trimmed.toLowerCase();
    const cached = this.getCached(this.cityCache, cacheKey);
    if (cached) return cached;

    try {
      const response = await firstValueFrom(
        this.httpService.get<{
          localidades?: Array<{
            nombre?: string;
            provincia?: { nombre?: string };
            centroide?: { lat?: number; lon?: number };
          }>;
        }>('https://apis.datos.gob.ar/georef/api/localidades', {
          params: { nombre: trimmed, max: 8 },
          timeout: 5000,
        }),
      );

      const seen = new Set<string>();
      const cities: CitySuggestion[] = [];

      for (const item of response.data.localidades ?? []) {
        const name = item.nombre?.trim();
        const province = item.provincia?.nombre?.trim() ?? '';
        const lat = item.centroide?.lat;
        const lng = item.centroide?.lon;
        if (!name || typeof lat !== 'number' || typeof lng !== 'number') continue;

        const key = `${name.toLowerCase()}|${province.toLowerCase()}`;
        if (seen.has(key)) continue;
        seen.add(key);

        cities.push({ name, province, lat, lng });
      }

      this.setCached(this.cityCache, cacheKey, cities);
      return cities;
    } catch (error) {
      this.logger.warn(`Error buscando ciudades en Georef para "${trimmed}"`, error);
      return trimmed.toLowerCase().includes('tandil') ? [DEFAULT_CITY] : [];
    }
  }

  async geocodeAddress(address: string, city = 'Tandil'): Promise<GeocodeResult | null> {
    const cleanAddress = address.trim();
    const cleanCity = city.trim() || 'Tandil';
    if (cleanAddress.length < 3) return null;

    const cacheKey = `${cleanAddress.toLowerCase()}|${cleanCity.toLowerCase()}`;
    const cached = this.getCached(this.geocodeCache, cacheKey);
    if (cached !== undefined) return cached;

    try {
      const response = await firstValueFrom(
        this.httpService.get<
          Array<{
            lat?: string;
            lon?: string;
            address?: {
              suburb?: string;
              neighbourhood?: string;
              quarter?: string;
            };
          }>
        >('https://nominatim.openstreetmap.org/search', {
          params: {
            q: `${cleanAddress}, ${cleanCity}, Argentina`,
            format: 'json',
            addressdetails: 1,
            limit: 1,
            countrycodes: 'ar',
          },
          headers: {
            'User-Agent': 'AgustinaGarciaInmobiliaria/1.0',
            'Accept-Language': 'es-AR,es;q=0.9',
          },
          timeout: 5000,
        }),
      );

      const first = response.data?.[0];
      if (!first?.lat || !first?.lon) {
        this.setCached(this.geocodeCache, cacheKey, null);
        return null;
      }

      const lat = Number(first.lat);
      const lng = Number(first.lon);
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
        this.setCached(this.geocodeCache, cacheKey, null);
        return null;
      }

      const neighborhood =
        first.address?.neighbourhood || first.address?.suburb || first.address?.quarter || undefined;

      const result: GeocodeResult = { lat, lng, neighborhood };
      this.setCached(this.geocodeCache, cacheKey, result);
      return result;
    } catch (error) {
      this.logger.warn(`Error geocodificando "${cleanAddress}, ${cleanCity}"`, error);
      return null;
    }
  }

  private getCached<T>(map: Map<string, CacheEntry<T>>, key: string): T | undefined {
    const entry = map.get(key);
    if (!entry) return undefined;
    if (Date.now() > entry.expiresAt) {
      map.delete(key);
      return undefined;
    }
    return entry.value;
  }

  private setCached<T>(map: Map<string, CacheEntry<T>>, key: string, value: T): void {
    if (map.size >= MAX_CACHE_ENTRIES) {
      const oldestKey = map.keys().next().value;
      if (oldestKey !== undefined) map.delete(oldestKey);
    }
    map.set(key, { value, expiresAt: Date.now() + CACHE_TTL_MS });
  }
}
