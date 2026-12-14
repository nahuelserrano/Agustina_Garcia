'use client';

import {
  useWatch,
  type Control,
  type FieldErrors,
  type UseFormRegister,
  type UseFormSetValue,
} from 'react-hook-form';
import {
  CONDITION_OPTIONS,
  SERVICE_OPTIONS,
  type PropertyService,
  type PropertyType,
} from '@/types/admin-property';
import type { PropertyFormValues } from '@/lib/validations/admin-property';

interface DetailsSectionProps {
  control: Control<PropertyFormValues>;
  register: UseFormRegister<PropertyFormValues>;
  setValue: UseFormSetValue<PropertyFormValues>;
  errors: FieldErrors<PropertyFormValues>;
}

const TYPES_WITHOUT_CONDITION = new Set<PropertyType>(['lote', 'cochera']);
const RESIDENTIAL_TYPES = new Set<PropertyType>([
  'casa',
  'departamento',
  'quinta',
  'cabanas_hoteles_otros',
]);

export default function DetailsSection({
  control,
  register,
  setValue,
  errors,
}: DetailsSectionProps) {
  const type = useWatch({ control, name: 'type' });
  const selectedServices = useWatch({ control, name: 'services' }) ?? [];
  const isDept = type === 'departamento';
  const isLote = type === 'lote';
  const isCasa = type === 'casa';
  const showCondition = !type || !TYPES_WITHOUT_CONDITION.has(type);
  const showRooms = !type || RESIDENTIAL_TYPES.has(type);
  const showBathrooms = !isLote && type !== 'cochera';
  const showGarage = !isLote && type !== 'cochera';

  const toggleService = (service: PropertyService) => {
    const next = selectedServices.includes(service)
      ? selectedServices.filter((s) => s !== service)
      : [...selectedServices, service];
    setValue('services', next, { shouldDirty: true });
  };

  return (
    <section className="rounded-2xl border border-arena bg-white p-6 shadow-card">
      <h2 className="font-sans text-xl font-semibold text-noche">Características y superficies</h2>

      <div className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {!isDept ? (
          <div>
            <label htmlFor="prop-surface" className="block text-sm font-medium text-noche">
              Superficie total (m²) <span className="text-red-600">*</span>
            </label>
            <input
              id="prop-surface"
              type="number"
              min={1}
              step={1}
              placeholder="Ej: 250"
              {...register('surface')}
              className="admin-field"
            />
            {errors.surface && (
              <p className="mt-1 text-xs text-red-600">{errors.surface.message}</p>
            )}
          </div>
        ) : (
          <div>
            <label htmlFor="prop-constructed" className="block text-sm font-medium text-noche">
              Superficie cubierta (m²) <span className="text-red-600">*</span>
            </label>
            <input
              id="prop-constructed"
              type="number"
              min={1}
              step={1}
              {...register('constructedArea')}
              className="admin-field"
            />
            {errors.constructedArea && (
              <p className="mt-1 text-xs text-red-600">{errors.constructedArea.message}</p>
            )}
          </div>
        )}

        {!isDept && !isLote && type !== 'campo' && (
          <div>
            <label htmlFor="prop-constructed-opt" className="block text-sm font-medium text-noche">
              Superficie cubierta (m²)
            </label>
            <input
              id="prop-constructed-opt"
              type="number"
              min={1}
              step={1}
              placeholder="Ej: 140"
              {...register('constructedArea')}
              className="admin-field"
            />
          </div>
        )}

        {isDept && (
          <>
            <div>
              <label htmlFor="prop-semicovered" className="block text-sm font-medium text-noche">
                Sup. semicubierta (m²)
              </label>
              <input
                id="prop-semicovered"
                type="number"
                min={0}
                step={1}
                {...register('semicoveredSurface')}
                className="admin-field"
              />
            </div>
            <div>
              <label htmlFor="prop-uncovered" className="block text-sm font-medium text-noche">
                Sup. descubierta (m²)
              </label>
              <input
                id="prop-uncovered"
                type="number"
                min={0}
                step={1}
                {...register('uncoveredSurface')}
                className="admin-field"
              />
            </div>
          </>
        )}

        {isLote && (
          <>
            <div>
              <label htmlFor="prop-front" className="block text-sm font-medium text-noche">
                Frente (m)
              </label>
              <input
                id="prop-front"
                type="number"
                min={0}
                step="0.01"
                placeholder="Ej: 10"
                {...register('frontMs')}
                className="admin-field"
              />
            </div>
            <div>
              <label htmlFor="prop-back" className="block text-sm font-medium text-noche">
                Fondo (m)
              </label>
              <input
                id="prop-back"
                type="number"
                min={0}
                step="0.01"
                placeholder="Ej: 30"
                {...register('backgroundMs')}
                className="admin-field"
              />
            </div>
          </>
        )}

        {showRooms && (
          <div>
            <label htmlFor="prop-bedrooms" className="block text-sm font-medium text-noche">
              Dormitorios {(isCasa || isDept) && <span className="text-red-600">*</span>}
            </label>
            <input
              id="prop-bedrooms"
              type="number"
              min={isDept ? 0 : 1}
              max={50}
              step={1}
              placeholder={isDept ? '0 = monoambiente' : 'Ej: 3'}
              {...register('bedrooms')}
              className="admin-field"
            />
            {errors.bedrooms && (
              <p className="mt-1 text-xs text-red-600">{errors.bedrooms.message}</p>
            )}
          </div>
        )}

        {showBathrooms && (
          <div>
            <label htmlFor="prop-bathrooms" className="block text-sm font-medium text-noche">
              Baños {(isCasa || isDept) && <span className="text-red-600">*</span>}
            </label>
            <input
              id="prop-bathrooms"
              type="number"
              min={0}
              max={50}
              step={1}
              {...register('bathrooms')}
              className="admin-field"
            />
            {errors.bathrooms && (
              <p className="mt-1 text-xs text-red-600">{errors.bathrooms.message}</p>
            )}
          </div>
        )}

        {showGarage && (
          <div>
            <label htmlFor="prop-garage" className="block text-sm font-medium text-noche">
              Cocheras
            </label>
            <input
              id="prop-garage"
              type="number"
              min={0}
              max={50}
              step={1}
              placeholder="Ej: 1"
              {...register('garage')}
              className="admin-field"
            />
          </div>
        )}

        {!isLote && !isDept && type !== 'cochera' && (
          <div>
            <label htmlFor="prop-floors" className="block text-sm font-medium text-noche">
              Plantas
            </label>
            <input
              id="prop-floors"
              type="number"
              min={1}
              max={200}
              step={1}
              placeholder="Ej: 1"
              {...register('floors')}
              className="admin-field"
            />
          </div>
        )}

        {!isLote && (
          <div>
            <label htmlFor="prop-antiquity" className="block text-sm font-medium text-noche">
              Antigüedad (años)
            </label>
            <input
              id="prop-antiquity"
              type="number"
              min={0}
              max={500}
              step={1}
              {...register('antiquity')}
              className="admin-field"
            />
          </div>
        )}

        {showCondition && (
          <div>
            <label htmlFor="prop-condition" className="block text-sm font-medium text-noche">
              Estado de conservación <span className="text-red-600">*</span>
            </label>
            <select id="prop-condition" {...register('condition')} className="admin-field">
              <option value="">Seleccioná estado...</option>
              {CONDITION_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
            {errors.condition && (
              <p className="mt-1 text-xs text-red-600">{errors.condition.message}</p>
            )}
          </div>
        )}
      </div>

      <div className="mt-6 border-t border-arena pt-5">
        <p className="text-sm font-medium text-noche">Servicios</p>
        <div className="mt-3 flex flex-wrap gap-2.5">
          {SERVICE_OPTIONS.map((service) => {
            const active = selectedServices.includes(service.value);
            return (
              <button
                key={service.value}
                type="button"
                onClick={() => toggleService(service.value)}
                className={`rounded-full border px-4 py-1.5 text-sm font-medium transition-colors ${active
                  ? 'border-verde bg-verde text-white'
                  : 'border-arena bg-crema-50 text-noche/80 hover:border-verde hover:text-verde'
                  }`}
              >
                {service.label}
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
