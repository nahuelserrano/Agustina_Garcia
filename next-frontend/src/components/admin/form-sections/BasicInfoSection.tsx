'use client';

import type { FieldErrors, UseFormRegister } from 'react-hook-form';
import {
  OPERATION_OPTIONS,
  PROPERTY_TYPE_OPTIONS,
  STATUS_OPTIONS,
} from '@/types/admin-property';
import type { PropertyFormValues } from '@/lib/validations/admin-property';

interface BasicInfoSectionProps {
  mode: 'create' | 'edit';
  register: UseFormRegister<PropertyFormValues>;
  errors: FieldErrors<PropertyFormValues>;
}

export default function BasicInfoSection({
  mode,
  register,
  errors,
}: BasicInfoSectionProps) {
  return (
    <section className="rounded-2xl border border-arena bg-white p-6 shadow-card">
      <h2 className="font-sans text-xl font-semibold text-noche">Información básica</h2>

      <div className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        <div>
          <label htmlFor="prop-type" className="block text-sm font-medium text-noche">
            Tipo de propiedad <span className="text-red-600">*</span>
          </label>
          <select id="prop-type" {...register('type')} className="admin-field">
            <option value="">Seleccioná un tipo...</option>
            {PROPERTY_TYPE_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
          {errors.type && <p className="mt-1 text-xs text-red-600">{errors.type.message}</p>}
        </div>

        <div>
          <label htmlFor="prop-category" className="block text-sm font-medium text-noche">
            Operación <span className="text-red-600">*</span>
          </label>
          <select id="prop-category" {...register('category')} className="admin-field">
            <option value="">Seleccioná operación...</option>
            {OPERATION_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
          {errors.category && (
            <p className="mt-1 text-xs text-red-600">{errors.category.message}</p>
          )}
        </div>

        {mode === 'edit' && (
          <div>
            <label htmlFor="prop-status" className="block text-sm font-medium text-noche">
              Estado de publicación
            </label>
            <select id="prop-status" {...register('status')} className="admin-field">
              {STATUS_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
            {errors.status && <p className="mt-1 text-xs text-red-600">{errors.status.message}</p>}
          </div>
        )}
      </div>
    </section>
  );
}
