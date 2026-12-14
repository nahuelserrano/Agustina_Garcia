'use client';

import Image from 'next/image';
import Link from 'next/link';
import { ExternalLink, MapPin, Pencil, Trash2 } from 'lucide-react';
import {
  ACTIVE_PROPERTY_STATUSES,
  STATUS_OPTIONS,
  type AdminProperty,
  type PropertyStatus,
} from '@/types/admin-property';
import { formatPrice, operationLabel, propertyTypeLabel } from '@/lib/format';

interface AdminPropertyCardProps {
  property: AdminProperty;
  isUpdating: boolean;
  onStatusChange: (id: number, status: PropertyStatus) => void;
  onDeleteRequest: (property: AdminProperty) => void;
}

export default function AdminPropertyCard({
  property,
  isUpdating,
  onStatusChange,
  onDeleteRequest,
}: AdminPropertyCardProps) {
  const cover = property.images.find((img) => img.isMain)?.url ?? property.images[0]?.url;
  const isPublic = ACTIVE_PROPERTY_STATUSES.has(property.status);

  return (
    <article className="flex flex-col overflow-hidden rounded-2xl border border-arena bg-white shadow-card transition-shadow hover:shadow-lift">
      <div className="relative aspect-[16/10] bg-crema-200/60">
        {cover ? (
          <Image
            src={cover}
            alt={property.address}
            fill
            sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
            className="object-cover"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center text-verde/50">
            <MapPin size={40} strokeWidth={1.4} aria-hidden />
          </div>
        )}

        <div className="absolute left-3 top-3 flex flex-wrap gap-1.5">
          <span className="rounded-lg bg-verde px-2.5 py-1 text-xs font-semibold uppercase tracking-widecaps text-white">
            {operationLabel(property.category)}
          </span>
          <span className="rounded-lg bg-dorado px-2.5 py-1 text-xs font-semibold uppercase tracking-widecaps text-white">
            {propertyTypeLabel(property.type)}
          </span>
        </div>
      </div>

      <div className="flex flex-1 flex-col p-5">
        <h3 className="font-sans text-lg font-semibold leading-snug text-noche">
          {property.address}
        </h3>
        <p className="mt-1 flex items-center gap-1.5 text-sm text-noche/60">
          <MapPin size={15} className="shrink-0 text-verde" aria-hidden />
          <span className="truncate">
            {[property.neighborhood, property.city].filter(Boolean).join(', ')}
          </span>
        </p>

        <p className="mt-3 font-sans text-lg font-semibold text-noche">
          {formatPrice({
            currency: property.currency,
            amount: property.price,
            hidden: property.hidePrice,
          })}
        </p>

        <div className="mt-4 border-t border-arena pt-4">
          <label className="block text-xs font-medium text-noche/65">
            Estado de publicación
            <select
              value={property.status}
              disabled={isUpdating}
              onChange={(e) => onStatusChange(property.id, e.target.value as PropertyStatus)}
              className="mt-1.5 w-full rounded-xl border border-arena bg-crema-50/70 px-3 py-2 text-sm font-medium text-noche outline-none transition-colors focus:border-verde disabled:opacity-60"
            >
              {STATUS_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="mt-4 flex items-center justify-between gap-2 pt-1">
          <div className="flex items-center gap-2">
            <Link
              href={`/administracion/${property.id}/editar`}
              className="inline-flex items-center gap-1.5 rounded-xl border border-arena bg-white px-3 py-2 text-xs font-semibold text-noche transition-colors hover:border-verde hover:text-verde"
            >
              <Pencil size={14} aria-hidden />
              Editar
            </Link>

            {isPublic && (
              <Link
                href={`/propiedades/local-${property.id}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-xl border border-arena bg-white px-3 py-2 text-xs font-medium text-noche/75 transition-colors hover:border-verde hover:text-verde"
              >
                <ExternalLink size={14} aria-hidden />
                Ver
              </Link>
            )}
          </div>

          <button
            type="button"
            onClick={() => onDeleteRequest(property)}
            className="inline-flex items-center gap-1 rounded-xl border border-transparent px-2.5 py-2 text-xs font-medium text-red-600 transition-colors hover:border-red-200 hover:bg-red-50"
            aria-label={`Eliminar ${property.address}`}
          >
            <Trash2 size={15} aria-hidden />
            Eliminar
          </button>
        </div>
      </div>
    </article>
  );
}
