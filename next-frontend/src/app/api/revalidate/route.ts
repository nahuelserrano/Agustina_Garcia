import { revalidatePath } from 'next/cache';
import { NextRequest, NextResponse } from 'next/server';

const AUTH_COOKIE_NAME = 'ag_admin_session';
const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001';

async function isValidAdminSession(cookieHeader: string): Promise<boolean> {
  try {
    const res = await fetch(`${API_URL}/auth/me`, {
      headers: { cookie: cookieHeader, Accept: 'application/json' },
      cache: 'no-store',
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function POST(request: NextRequest) {
  const hasSession = Boolean(request.cookies.get(AUTH_COOKIE_NAME)?.value);
  if (!hasSession) {
    return NextResponse.json({ message: 'No autorizado' }, { status: 401 });
  }

  const valid = await isValidAdminSession(request.headers.get('cookie') ?? '');
  if (!valid) {
    return NextResponse.json({ message: 'Sesión inválida o expirada' }, { status: 401 });
  }

  let propertyId: number | undefined;
  try {
    const body = (await request.json()) as { propertyId?: number };
    if (typeof body.propertyId === 'number') {
      propertyId = body.propertyId;
    }
  } catch {
    // Cuerpo vacío es válido.
  }

  revalidatePath('/');
  revalidatePath('/propiedades');
  if (propertyId) {
    revalidatePath(`/propiedades/local-${propertyId}`);
  }

  return NextResponse.json({ revalidated: true });
}
