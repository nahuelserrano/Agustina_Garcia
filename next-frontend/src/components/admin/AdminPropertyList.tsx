'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { CalendarCheck, CheckCircle2, Home, MonitorCheck, Plus, Search } from 'lucide-react';
import {
  deleteAdminProperty,
  fetchAdminProperties,
  fetchAdminStats,
  updateAdminPropertyStatus,
} from '@/lib/api/admin-properties';
import {
  ACTIVE_PROPERTY_STATUSES,
  CLOSED_PROPERTY_STATUSES,
  type AdminProperty,
  type AdminPublicationView,
  type PropertyStatus,
} from '@/types/admin-property';
import AdminPropertyCard from './AdminPropertyCard';
import DeleteConfirmModal from './DeleteConfirmModal';

export default function AdminPropertyList() {
  const [properties, setProperties] = useState<AdminProperty[]>([]);
  const [tandilPropCount, setTandilPropCount] = useState<number>(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [view, setView] = useState<AdminPublicationView>('all');
  const [updatingId, setUpdatingId] = useState<number | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<AdminProperty | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const loadProperties = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [list, statsResult] = await Promise.all([
        fetchAdminProperties(),
        fetchAdminStats().catch(() => ({ tandilPropCount: 0 })),
      ]);
      setProperties(list);
      setTandilPropCount(statsResult.tandilPropCount);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudieron cargar las propiedades.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadProperties();
  }, [loadProperties]);

  const counts = useMemo(() => {
    let active = 0;
    let closed = 0;
    for (const prop of properties) {
      if (ACTIVE_PROPERTY_STATUSES.has(prop.status)) active += 1;
      else if (CLOSED_PROPERTY_STATUSES.has(prop.status)) closed += 1;
    }
    return { total: properties.length, active, closed };
  }, [properties]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return properties.filter((prop) => {
      if (view === 'active' && !ACTIVE_PROPERTY_STATUSES.has(prop.status)) return false;
      if (view === 'closed' && !CLOSED_PROPERTY_STATUSES.has(prop.status)) return false;
      if (!q) return true;
      return (
        prop.address.toLowerCase().includes(q) ||
        prop.city.toLowerCase().includes(q) ||
        (prop.neighborhood?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [properties, searchQuery, view]);

  const showTempFeedback = (msg: string) => {
    setFeedback(msg);
    window.setTimeout(() => setFeedback(null), 3000);
  };

  const handleStatusChange = async (id: number, status: PropertyStatus) => {
    setUpdatingId(id);
    setError(null);
    try {
      const updated = await updateAdminPropertyStatus(id, status);
      setProperties((prev) => prev.map((p) => (p.id === id ? updated : p)));
      showTempFeedback(`Estado actualizado a "${status}".`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo actualizar el estado.');
    } finally {
      setUpdatingId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    setError(null);
    try {
      await deleteAdminProperty(deleteTarget.id);
      setProperties((prev) => prev.filter((p) => p.id !== deleteTarget.id));
      setDeleteTarget(null);
      showTempFeedback('Propiedad eliminada correctamente.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo eliminar la propiedad.');
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="container-max pb-14 pt-5">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { label: 'Subidas', value: counts.total, Icon: Home },
          { label: 'De TandilProp', value: tandilPropCount, Icon: MonitorCheck },
          { label: 'Activas', value: counts.active + tandilPropCount, Icon: CheckCircle2 },
          { label: 'Cerradas', value: counts.closed, Icon: CalendarCheck },
        ].map(({ label, value, Icon }) => (
          <div
            key={label}
            className="flex items-center gap-4 rounded-2xl border border-arena/70 bg-white p-5 shadow-[0_8px_24px_-12px_rgba(34,43,58,0.12)]"
          >
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-crema-100 text-[#9B7E4E]">
              <Icon size={21} strokeWidth={1.75} aria-hidden />
            </div>
            <div className="min-w-0">
              <p className="text-[11px] font-medium uppercase tracking-wider text-noche/50">
                {label}
              </p>
              <p className="mt-1 font-sans text-2xl font-bold leading-none text-noche">{value}</p>
            </div>
          </div>
        ))}
      </div>

      <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 sm:max-w-md">
          <Search
            size={18}
            className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-noche/40"
            aria-hidden
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Buscar por dirección, barrio o ciudad..."
            className="w-full rounded-xl border border-arena/80 bg-white py-2.5 pl-10 pr-4 text-sm text-noche shadow-[0_2px_10px_-6px_rgba(34,43,58,0.1)] outline-none transition-colors placeholder:text-noche/40 focus:border-verde focus:ring-2 focus:ring-verde/20"
          />
        </div>

        <select
          value={view}
          onChange={(e) => setView(e.target.value as AdminPublicationView)}
          aria-label="Filtrar por estado"
          className="rounded-xl border border-arena/80 bg-white px-4 py-2.5 text-sm font-medium text-noche shadow-[0_2px_10px_-6px_rgba(34,43,58,0.1)] outline-none transition-colors focus:border-verde"
        >
          <option value="all">Todas ({counts.total})</option>
          <option value="active">Activas ({counts.active})</option>
          <option value="closed">Cerradas ({counts.closed})</option>
        </select>
      </div>

      {feedback && (
        <div className="mt-5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          {feedback}
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="mt-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          {error}
        </div>
      )}

      {loading ? (
        <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 3 }).map((_, idx) => (
            <div
              key={idx}
              className="h-96 animate-pulse rounded-2xl border border-arena/70 bg-white/70"
            />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="mt-6 rounded-2xl border border-arena/70 bg-white px-6 py-16 text-center shadow-[0_10px_30px_-14px_rgba(34,43,58,0.12)]">
          <p className="font-sans text-xl font-semibold text-noche">
            {properties.length === 0
              ? 'Todavía no cargaste propiedades propias'
              : 'No se encontraron propiedades con esos filtros'}
          </p>
          <p className="mx-auto mt-2 max-w-md text-sm text-noche/60">
            {properties.length === 0
              ? 'Las propiedades que agregues acá se mostrarán en tu web junto a las de TandilProp.'
              : 'Probá limpiando el buscador o cambiando el filtro de estado.'}
          </p>
          {properties.length === 0 && (
            <Link
              href="/administracion/crear"
              className="btn mt-7 gap-2 border border-verde bg-transparent px-6 py-2.5 text-sm font-medium text-verde hover:bg-verde hover:text-white"
            >
              <Plus size={18} aria-hidden />
              Crear primera propiedad
            </Link>
          )}
        </div>
      ) : (
        <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((prop) => (
            <AdminPropertyCard
              key={prop.id}
              property={prop}
              isUpdating={updatingId === prop.id}
              onStatusChange={handleStatusChange}
              onDeleteRequest={setDeleteTarget}
            />
          ))}
        </div>
      )}

      <DeleteConfirmModal
        open={Boolean(deleteTarget)}
        address={deleteTarget?.address ?? ''}
        isDeleting={isDeleting}
        onConfirm={handleConfirmDelete}
        onClose={() => !isDeleting && setDeleteTarget(null)}
      />
    </div>
  );
}
