import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import AdminTopBar from '@/components/admin/AdminTopBar';

export const metadata: Metadata = {
  title: 'Administración',
  robots: { index: false, follow: false },
};

export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-[75vh] bg-crema-50">
      <AdminTopBar />
      {children}
    </div>
  );
}
