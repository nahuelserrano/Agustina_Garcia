'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { LayoutGrid, LogOut, Plus } from 'lucide-react';
import { fetchAdminMe, logoutAdmin } from '@/lib/api/admin-properties';
import type { AdminUser } from '@/types/admin-property';

export default function AdminTopBar() {
  const pathname = usePathname();
  const router = useRouter();
  const [user, setUser] = useState<AdminUser | null>(null);
  const [loggingOut, setLoggingOut] = useState(false);

  const isLoginPage = pathname === '/administracion/login';

  useEffect(() => {
    if (isLoginPage) return;

    let cancelled = false;
    fetchAdminMe()
      .then((res) => {
        if (!cancelled) setUser(res.user);
      })
      .catch(() => {
        if (!cancelled) {
          router.replace('/administracion/login');
        }
      });

    return () => {
      cancelled = true;
    };
  }, [isLoginPage, router]);

  if (isLoginPage) return null;

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      await logoutAdmin();
    } finally {
      router.replace('/administracion/login');
      router.refresh();
    }
  };

  return (
    <div className="bg-crema-50">
      <div className="container-max flex flex-wrap items-center justify-between gap-4 pb-2 pt-8">
        <div className="flex items-center gap-3">
          <Link
            href="/administracion"
            className="inline-flex items-center gap-2.5 font-sans text-xl font-semibold tracking-tight text-noche transition-colors hover:text-verde sm:text-2xl"
          >
            <LayoutGrid size={22} className="text-verde" aria-hidden />
            <span>Panel de Administración</span>
          </Link>
          {user && (
            <span className="hidden rounded-full border border-arena bg-white/80 px-3 py-1 text-xs font-medium text-noche/65 sm:inline-flex">
              {user.name}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            href="/administracion/crear"
            className="btn btn-primary gap-1.5 px-5 py-2.5 text-sm shadow-sm"
          >
            <Plus size={18} aria-hidden />
            <span>Nueva propiedad</span>
          </Link>

          <button
            type="button"
            onClick={handleLogout}
            disabled={loggingOut}
            aria-label="Cerrar sesión"
            className="inline-flex items-center gap-1.5 rounded-full border border-arena bg-white/80 px-3.5 py-2.5 text-sm font-medium text-noche/65 transition-colors hover:border-red-300 hover:bg-white hover:text-red-700 disabled:opacity-50"
          >
            <LogOut size={16} aria-hidden />
            <span className="hidden sm:inline">{loggingOut ? 'Saliendo...' : 'Salir'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
