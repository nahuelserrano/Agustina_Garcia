import { NextRequest, NextResponse } from 'next/server';

const AUTH_COOKIE_NAME = 'ag_admin_session';
const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001';

async function isValidSession(cookieHeader: string): Promise<boolean> {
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

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (!pathname.startsWith('/administracion')) {
    return NextResponse.next();
  }

  const hasSession = Boolean(request.cookies.get(AUTH_COOKIE_NAME)?.value);
  const isLoginRoute = pathname === '/administracion/login';

  if (!hasSession && !isLoginRoute) {
    const loginUrl = new URL('/administracion/login', request.url);
    return NextResponse.redirect(loginUrl);
  }

  if (hasSession && isLoginRoute) {
    const valid = await isValidSession(request.headers.get('cookie') ?? '');
    if (valid) {
      const adminUrl = new URL('/administracion', request.url);
      return NextResponse.redirect(adminUrl);
    }

    const response = NextResponse.next();
    response.cookies.delete(AUTH_COOKIE_NAME);
    return response;
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/administracion/:path*'],
};
