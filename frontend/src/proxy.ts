import { NextResponse, type NextRequest } from 'next/server';

/**
 * Fast first check for private areas: no session cookie means "go sign in".
 * Roles are checked in each area's server layout, and the backend checks everything again.
 */
export function proxy(request: NextRequest) {
  const hasSession = request.cookies.has('refresh_token') || request.cookies.has('access_token');
  if (hasSession) return NextResponse.next();
  const login = new URL('/login', request.url);
  login.searchParams.set('next', request.nextUrl.pathname + request.nextUrl.search);
  return NextResponse.redirect(login);
}

export const config = {
  matcher: ['/blog/mine', '/blog/new', '/blog/:id/edit', '/account/:path*', '/admin/:path*', '/moderator/:path*', '/my-reservations/:path*', '/itineraries', '/itineraries/new', '/itineraries/((?!explore|public)[^/]+)/:path*'],
};
