'use client';

import type { FieldErrors, UseFormRegister } from 'react-hook-form';
import type { PropertyFormValues } from '@/lib/validations/admin-property';

interface PriceSectionProps {
  register: UseFormRegister<PropertyFormValues>;
  errors: FieldErrors<PropertyFormValues>;
}

export default function PriceSection({ register, errors }: PriceSectionProps) {
  return (
    <section className="rounded-2xl border border-arena bg-white p-6 shadow-card">
      <h2 className="font-sans text-xl font-semibold text-noche">Precio</h2>

      <div className="mt-5 grid gap-5 sm:grid-cols-3">
        <div>
          <label htmlFor="prop-currency" className="block text-sm font-medium text-noche">
            Moneda <span className="text-red-600">*</span>
          </label>
          <select id="prop-currency" {...register('currency')} className="admin-field">
            <option value="USD">Dólares (USD)</option>
            <option value="ARS">Pesos (ARS)</option>
          </select>
        </div>

        <div className="sm:col-span-2">
          <label htmlFor="prop-price" className="block text-sm font-medium text-noche">
            Valor <span className="text-red-600">*</span>
          </label>
          <input
            id="prop-price"
            type="number"
            min={1}
            step={1}
            {...register('price', { valueAsNumber: true })}
            className="admin-field"
          />
          {errors.price && <p className="mt-1 text-xs text-red-600">{errors.price.message}</p>}
        </div>
      </div>

      <div className="mt-5 flex flex-wrap gap-6">
        <label className="inline-flex cursor-pointer items-center gap-2.5 text-sm text-noche/85">
          <input
            type="checkbox"
            {...register('hidePrice')}
            className="h-4 w-4 rounded border-arena accent-verde"
          />
          <span>Ocultar precio</span>
        </label>

        <label className="inline-flex cursor-pointer items-center gap-2.5 text-sm text-noche/85">
          <input
            type="checkbox"
            {...register('isMortgageEligible')}
            className="h-4 w-4 rounded border-arena accent-verde"
          />
          <span>Apta crédito hipotecario</span>
        </label>
      </div>
    </section>
  );
}
