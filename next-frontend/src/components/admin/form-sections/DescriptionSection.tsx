'use client';

import { useWatch, type Control, type FieldErrors, type UseFormRegister } from 'react-hook-form';
import type { PropertyFormValues } from '@/lib/validations/admin-property';

interface DescriptionSectionProps {
  control: Control<PropertyFormValues>;
  register: UseFormRegister<PropertyFormValues>;
  errors: FieldErrors<PropertyFormValues>;
}

export default function DescriptionSection({
  control,
  register,
  errors,
}: DescriptionSectionProps) {
  const description = useWatch({ control, name: 'description' }) ?? '';
  const currentLength = description.length;
  return (
    <section className="rounded-2xl border border-arena bg-white p-6 shadow-card">
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="font-sans text-xl font-semibold text-noche">Descripción</h2>
        <span
          className={`text-xs font-medium ${
            currentLength > 1000 ? 'text-red-600' : 'text-noche/55'
          }`}
        >
          {currentLength} / 1000
        </span>
      </div>

      <div className="mt-4">
        <label htmlFor="prop-description" className="block text-sm font-medium text-noche">
          Detalle de la propiedad <span className="text-red-600">*</span>
        </label>
        <textarea
          id="prop-description"
          rows={6}
          maxLength={1000}
          placeholder="Describí distribución, orientación, terminaciones, cercanías y puntos destacados..."
          {...register('description')}
          className="mt-1.5 w-full rounded-xl border border-arena bg-white p-3.5 text-sm leading-relaxed text-noche outline-none transition-colors focus:border-verde focus:ring-2 focus:ring-verde/20"
        />
        {errors.description && (
          <p className="mt-1 text-xs text-red-600">{errors.description.message}</p>
        )}
      </div>
    </section>
  );
}
