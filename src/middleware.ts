import { NextRequest, NextResponse } from 'next/server';

const PUBLIC = new Set(['/login', '/api/auth/login', '/api/auth/logout']);
const SESSION_COOKIE = 'lc_sid';

/**
 * Fast-path gate: redirects clearly unauthenticated visitors to /login.
 * This only checks cookie *presence* (edge runtime has no Node crypto);
 * cryptographic verification happens in every API route (requireAuth/
 * requireAdmin) and in the server-rendered page before any data is fetched.
 */
export function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;

  if (PUBLIC.has(pathname)) return NextResponse.next();

  const hasSession = Boolean(req.cookies.get(SESSION_COOKIE)?.value);
  if (!hasSession) {
    if (pathname.startsWith('/api/')) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const url = req.nextUrl.clone();
    url.pathname = '/login';
    return NextResponse.redirect(url);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon\\.ico).*)'],
};
