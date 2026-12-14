'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  useWatch,
  type Control,
  type FieldErrors,
  type UseFormRegister,
  type UseFormSetValue,
} from 'react-hook-form';
import * as maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { Info, Loader2, Search } from 'lucide-react';
import osmRasterStyle from '@/components/map/osmConfig';
import { geocodeAdminAddress, searchAdminCities } from '@/lib/api/admin-properties';
import type { CitySuggestion } from '@/types/admin-property';
import type { PropertyFormValues } from '@/lib/validations/admin-property';

const TANDIL_CENTER = { lat: -37.3217, lng: -59.1332 };
const CITY_SEARCH_DEBOUNCE_MS = 280;

interface LocationSectionProps {
  control: Control<PropertyFormValues>;
  register: UseFormRegister<PropertyFormValues>;
  setValue: UseFormSetValue<PropertyFormValues>;
  errors: FieldErrors<PropertyFormValues>;
}

function createPinElement(): HTMLDivElement {
  const el = document.createElement('div');
  el.style.width = '22px';
  el.style.height = '22px';
  el.style.borderRadius = '999px';
  el.style.border = '3px solid #ffffff';
  el.style.background = '#37937e';
  el.style.boxShadow = '0 6px 16px rgba(34, 43, 58, 0.35)';
  el.style.cursor = 'grab';
  return el;
}

export default function LocationSection({
  control,
  register,
  setValue,
  errors,
}: LocationSectionProps) {
  const [city = '', address = '', lat, lng] = useWatch({
    control,
    name: ['city', 'address', 'lat', 'lng'],
  });

  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const markerRef = useRef<maplibregl.Marker | null>(null);
  const cityDebounceRef = useRef<number | null>(null);
  const cityAbortRef = useRef<AbortController | null>(null);

  const [citySuggestions, setCitySuggestions] = useState<CitySuggestion[]>([]);
  const [showCityDropdown, setShowCityDropdown] = useState(false);
  const [isGeocoding, setIsGeocoding] = useState(false);
  const [geocodeHint, setGeocodeHint] = useState<string | null>(null);

  const hasCoords =
    typeof lat === 'number' && Number.isFinite(lat) && typeof lng === 'number' && Number.isFinite(lng);

  const ensureMarker = useCallback(
    (map: maplibregl.Map, nextLng: number, nextLat: number) => {
      if (!markerRef.current) {
        const marker = new maplibregl.Marker({
          element: createPinElement(),
          draggable: true,
        })
          .setLngLat([nextLng, nextLat])
          .addTo(map);

        marker.on('dragend', () => {
          const pos = marker.getLngLat();
          setValue('lat', Number(pos.lat.toFixed(6)), { shouldValidate: true, shouldDirty: true });
          setValue('lng', Number(pos.lng.toFixed(6)), { shouldValidate: true, shouldDirty: true });
        });

        markerRef.current = marker;
      } else {
        markerRef.current.setLngLat([nextLng, nextLat]);
      }
    },
    [setValue],
  );

  // Inicializar mapa MapLibre interactivo
  useEffect(() => {
    const container = mapContainerRef.current;
    if (!container) return;

    const initialCenter: [number, number] = hasCoords
      ? [lng!, lat!]
      : [TANDIL_CENTER.lng, TANDIL_CENTER.lat];

    const map = new maplibregl.Map({
      container,
      style: osmRasterStyle,
      center: initialCenter,
      zoom: hasCoords ? 15 : 13,
      attributionControl: false,
    });

    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');
    mapRef.current = map;

    if (hasCoords) {
      ensureMarker(map, lng!, lat!);
    }

    map.on('click', (e) => {
      const clickedLat = Number(e.lngLat.lat.toFixed(6));
      const clickedLng = Number(e.lngLat.lng.toFixed(6));
      ensureMarker(map, clickedLng, clickedLat);
      setValue('lat', clickedLat, { shouldValidate: true, shouldDirty: true });
      setValue('lng', clickedLng, { shouldValidate: true, shouldDirty: true });
      setGeocodeHint(null);
    });

    return () => {
      markerRef.current?.remove();
      markerRef.current = null;
      map.remove();
      mapRef.current = null;
    };
    // Solo montamos una vez el mapa; las actualizaciones de coordenadas se sincronizan en el efecto siguiente.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Sincronizar marcador cuando lat/lng cambian por geocoding o selección de ciudad
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !hasCoords) return;
    ensureMarker(map, lng!, lat!);
  }, [hasCoords, lat, lng, ensureMarker]);

  // Limpiar debounce y requests en vuelo al desmontar
  useEffect(() => {
    return () => {
      if (cityDebounceRef.current) window.clearTimeout(cityDebounceRef.current);
      cityAbortRef.current?.abort();
    };
  }, []);

  const handleCityInputChange = (value: string) => {
    setValue('city', value, { shouldValidate: true, shouldDirty: true });

    if (cityDebounceRef.current) window.clearTimeout(cityDebounceRef.current);
    cityAbortRef.current?.abort();

    if (value.trim().length < 2) {
      setCitySuggestions([]);
      return;
    }

    cityDebounceRef.current = window.setTimeout(async () => {
      const controller = new AbortController();
      cityAbortRef.current = controller;
      try {
        const results = await searchAdminCities(value, controller.signal);
        if (!controller.signal.aborted) {
          setCitySuggestions(results);
          setShowCityDropdown(true);
        }
      } catch {
        if (!controller.signal.aborted) {
          setCitySuggestions([]);
        }
      }
    }, CITY_SEARCH_DEBOUNCE_MS);
  };

  const handleSelectCity = (suggestion: CitySuggestion) => {
    setValue('city', suggestion.name, { shouldValidate: true, shouldDirty: true });
    setShowCityDropdown(false);
    mapRef.current?.flyTo({ center: [suggestion.lng, suggestion.lat], zoom: 13 });
  };

  const handleGeocodeAddress = async () => {
    const trimmedAddress = address?.trim() ?? '';
    if (trimmedAddress.length < 3) {
      setGeocodeHint('Escribí una dirección para buscarla en el mapa.');
      return;
    }

    setIsGeocoding(true);
    setGeocodeHint(null);
    try {
      const result = await geocodeAdminAddress(trimmedAddress, city || 'Tandil');
      if (!result) {
        setGeocodeHint(
          'No encontramos esa dirección exacta. Hacé clic en el mapa para marcar el punto manualmente.',
        );
        return;
      }

      setValue('lat', Number(result.lat.toFixed(6)), { shouldValidate: true, shouldDirty: true });
      setValue('lng', Number(result.lng.toFixed(6)), { shouldValidate: true, shouldDirty: true });
      mapRef.current?.flyTo({ center: [result.lng, result.lat], zoom: 16 });
    } catch {
      setGeocodeHint('No se pudo consultar el mapa. Podés marcar la ubicación con un clic.');
    } finally {
      setIsGeocoding(false);
    }
  };

  const locationError = errors.lat?.message || errors.lng?.message;

  return (
    <section className="rounded-2xl border border-arena bg-white p-6 shadow-card">
      <h2 className="font-sans text-xl font-semibold text-noche">Ubicación</h2>

      <div className="relative mt-5">
        <label htmlFor="prop-city" className="block text-sm font-medium text-noche">
          Ciudad <span className="text-red-600">*</span>
        </label>
        <input
          id="prop-city"
          type="text"
          value={city}
          onChange={(e) => handleCityInputChange(e.target.value)}
          onFocus={() => citySuggestions.length > 0 && setShowCityDropdown(true)}
          onBlur={() => window.setTimeout(() => setShowCityDropdown(false), 180)}
          placeholder="Ej: Tandil"
          autoComplete="off"
          className="admin-field"
        />
        {showCityDropdown && citySuggestions.length > 0 && (
          <ul className="absolute z-20 mt-1 max-h-48 w-full overflow-auto rounded-xl border border-arena bg-white py-1 shadow-lift">
            {citySuggestions.map((item) => (
              <li key={`${item.name}-${item.province}`}>
                <button
                  type="button"
                  onMouseDown={() => handleSelectCity(item)}
                  className="flex w-full items-center justify-between px-3.5 py-2 text-left text-sm text-noche hover:bg-crema-50"
                >
                  <span className="font-medium">{item.name}</span>
                  {item.province && (
                    <span className="text-xs text-noche/55">{item.province}</span>
                  )}
                </button>
              </li>
            ))}
          </ul>
        )}
        {errors.city && <p className="mt-1 text-xs text-red-600">{errors.city.message}</p>}
      </div>

      <div className="mt-5">
        <label htmlFor="prop-address" className="block text-sm font-medium text-noche">
          Dirección <span className="text-red-600">*</span>
        </label>
        <div className="mt-1.5 flex flex-col gap-2.5 sm:flex-row">
          <input
            id="prop-address"
            type="text"
            placeholder="Ej: Belgrano 800"
            {...register('address')}
            className="w-full flex-1 rounded-xl border border-arena bg-white px-3.5 py-2.5 text-sm text-noche outline-none transition-colors focus:border-verde focus:ring-2 focus:ring-verde/20"
          />
          <button
            type="button"
            onClick={() => void handleGeocodeAddress()}
            disabled={isGeocoding}
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl border border-verde bg-verde/10 px-4 py-2.5 text-sm font-semibold text-verde transition-colors hover:bg-verde hover:text-white disabled:opacity-60"
          >
            {isGeocoding ? (
              <Loader2 size={16} className="animate-spin" aria-hidden />
            ) : (
              <Search size={16} aria-hidden />
            )}
            <span>Ubicar en el mapa</span>
          </button>
        </div>
        {errors.address && <p className="mt-1 text-xs text-red-600">{errors.address.message}</p>}
        {geocodeHint && <p className="mt-1.5 text-xs text-amber-700">{geocodeHint}</p>}
      </div>

      <div className="mt-5">
        <div className="mb-2.5 flex items-center gap-2 rounded-xl bg-crema-50 px-3.5 py-2 text-xs text-noche/75">
          <Info size={15} className="shrink-0 text-verde" aria-hidden />
          <span>
            Hacé clic en el mapa o arrastrá el indicador verde para fijar la ubicación exacta de la
            propiedad.
          </span>
        </div>

        <div className="relative h-72 overflow-hidden rounded-xl border border-arena sm:h-80">
          <div ref={mapContainerRef} className="h-full w-full" />
        </div>

        {locationError && <p className="mt-2 text-xs font-medium text-red-600">{locationError}</p>}
      </div>
    </section>
  );
}
