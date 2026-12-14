import type {
  AdminProperty,
  AdminPublicationView,
  AdminUser,
  CitySuggestion,
  GeocodeResult,
  PropertyStatus,
} from '@/types/admin-property';

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001';

export class AdminApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = 'AdminApiError';
  }
}

async function extractErrorMessage(response: Response, fallback: string): Promise<string> {
  if (response.status === 413) {
    return 'Las fotos superan el tamaño máximo permitido por envío. Probá con menos fotos y agregá el resto editando.';
  }
  try {
    const payload = (await response.json()) as {
      message?: string | string[];
      error?: string;
      errors?: { fieldErrors?: Record<string, string[] | undefined>; formErrors?: string[] };
    };
    const fieldError = payload.errors?.fieldErrors
      ? Object.entries(payload.errors.fieldErrors).find(([, msgs]) => msgs && msgs.length > 0)
      : undefined;
    if (fieldError?.[1]?.[0]) return fieldError[1][0];
    if (payload.errors?.formErrors?.[0]) return payload.errors.formErrors[0];
    if (Array.isArray(payload.message) && payload.message[0]) return payload.message[0];
    if (typeof payload.message === 'string' && payload.message.trim()) return payload.message;
    if (typeof payload.error === 'string' && payload.error.trim()) return payload.error;
    return fallback;
  } catch {
    return fallback;
  }
}

async function adminFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_URL}${path}`, {
    ...init,
    credentials: 'include',
    cache: 'no-store',
  });

  if (!response.ok) {
    const message = await extractErrorMessage(
      response,
      `Error en la solicitud (${response.status})`,
    );
    throw new AdminApiError(message, response.status);
  }

  return response.json() as Promise<T>;
}

export async function loginAdmin(email: string, password: string): Promise<{ user: AdminUser }> {
  return adminFetch<{ user: AdminUser }>('/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
}

export async function logoutAdmin(): Promise<void> {
  await adminFetch('/auth/logout', { method: 'POST' });
}

export async function fetchAdminMe(): Promise<{ user: AdminUser }> {
  return adminFetch<{ user: AdminUser }>('/auth/me');
}

export async function fetchAdminStats(): Promise<{ tandilPropCount: number }> {
  return adminFetch<{ tandilPropCount: number }>('/admin/properties/stats');
}

export async function fetchAdminProperties(params?: {
  q?: string;
  view?: AdminPublicationView;
}): Promise<AdminProperty[]> {
  const search = new URLSearchParams();
  if (params?.q?.trim()) search.set('q', params.q.trim());
  if (params?.view && params.view !== 'all') search.set('view', params.view);
  const qs = search.toString();
  return adminFetch<AdminProperty[]>(`/admin/properties${qs ? `?${qs}` : ''}`);
}

export async function fetchAdminProperty(id: string | number): Promise<AdminProperty> {
  return adminFetch<AdminProperty>(`/admin/properties/${encodeURIComponent(String(id))}`);
}

export async function createAdminProperty(formData: FormData): Promise<AdminProperty> {
  const created = await adminFetch<AdminProperty>('/admin/properties', {
    method: 'POST',
    body: formData,
  });
  await triggerPublicRevalidate(created.id);
  return created;
}

export async function updateAdminProperty(
  id: string | number,
  formData: FormData,
): Promise<AdminProperty> {
  const updated = await adminFetch<AdminProperty>(
    `/admin/properties/${encodeURIComponent(String(id))}`,
    {
      method: 'PUT',
      body: formData,
    },
  );
  await triggerPublicRevalidate(updated.id);
  return updated;
}

export async function updateAdminPropertyStatus(
  id: number,
  status: PropertyStatus,
): Promise<AdminProperty> {
  const updated = await adminFetch<AdminProperty>(`/admin/properties/${id}/status`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ status }),
  });
  await triggerPublicRevalidate(id);
  return updated;
}

export async function deleteAdminProperty(id: number): Promise<void> {
  await adminFetch(`/admin/properties/${id}`, { method: 'DELETE' });
  await triggerPublicRevalidate(id);
}

export async function searchAdminCities(
  q: string,
  signal?: AbortSignal,
): Promise<CitySuggestion[]> {
  return adminFetch<CitySuggestion[]>(`/admin/properties/cities?q=${encodeURIComponent(q)}`, {
    signal,
  });
}

export async function geocodeAdminAddress(
  address: string,
  city: string,
): Promise<GeocodeResult | null> {
  return adminFetch<GeocodeResult | null>(
    `/admin/properties/geocode?address=${encodeURIComponent(address)}&city=${encodeURIComponent(city)}`,
  );
}

async function triggerPublicRevalidate(propertyId?: number): Promise<void> {
  try {
    await fetch('/api/revalidate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ propertyId }),
    });
  } catch {
    // Revalidación best-effort; la caché pública igualmente expira cada 60 s.
  }
}
