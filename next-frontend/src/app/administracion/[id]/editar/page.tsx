'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import PropertyForm from '@/components/admin/PropertyForm';
import { fetchAdminProperty } from '@/lib/api/admin-properties';
import type { AdminProperty } from '@/types/admin-property';

export default function EditPropertyPage() {
  const params = useParams<{ id: string }>();
  const id = params?.id;

  const [property, setProperty] = useState<AdminProperty | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    let cancelled = false;

    fetchAdminProperty(id)
      .then((data) => {
        if (!cancelled) setProperty(data);
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'No se pudo cargar la propiedad.');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [id]);

  if (loading) {
    return (
      <div className="container-max max-w-4xl py-10">
        <div className="space-y-6">
          <div className="h-10 w-64 animate-pulse rounded-xl bg-white/80" />
          <div className="h-56 animate-pulse rounded-2xl border border-arena bg-white/80" />
          <div className="h-72 animate-pulse rounded-2xl border border-arena bg-white/80" />
        </div>
      </div>
    );
  }

  if (error || !property) {
    return (
      <div className="container-max max-w-2xl py-16 text-center">
        <p className="font-sans text-xl font-semibold text-noche">
          {error ?? 'Propiedad no encontrada.'}
        </p>
        <Link
          href="/administracion"
          className="mt-6 inline-flex items-center gap-2 text-sm font-medium text-verde hover:underline"
        >
          <ArrowLeft size={16} />
          Volver al panel de administración
        </Link>
      </div>
    );
  }

  return <PropertyForm mode="edit" initialProperty={property} />;
}
