import { auth } from '@/lib/auth/config';
import { NextResponse } from 'next/server';

const PUBLIC_ROUTES = new Set(['/', '/login', '/register', '/reset-password']);

export default auth((req) => {
  const { pathname } = req.nextUrl;
  const isLoggedIn = !!req.auth;
  const isAdmin = req.auth?.user?.role === 'ADMIN';

  const isPublic = PUBLIC_ROUTES.has(pathname);
  const isAuthPage = pathname === '/login' || pathname === '/register';
  const isAdminPage = pathname.startsWith('/admin');

  // Redirect logged-in users away from auth pages
  if (isAuthPage && isLoggedIn) {
    return NextResponse.redirect(new URL('/dashboard', req.url));
  }

  // Redirect unauthenticated users to login, preserving intended destination
  if (!isPublic && !isLoggedIn) {
    const loginUrl = new URL('/login', req.url);
    loginUrl.searchParams.set('callbackUrl', pathname);
    return NextResponse.redirect(loginUrl);
  }

  // Redirect non-admins away from admin pages
  if (isAdminPage && isLoggedIn && !isAdmin) {
    return NextResponse.redirect(new URL('/dashboard', req.url));
  }

  return NextResponse.next();
});

export const config = {
  // Skip API routes (they check auth themselves), Next.js internals, image and text
  // files, and what a phone loads for notifications (sw.js, manifest.webmanifest). Without the file rule, signed-out visitors got the logo and tab icon
  // redirected to /login, so they showed as broken images on the landing and sign-in pages.
  matcher: ['/((?!api|_next/static|_next/image|.*\\.(?:png|jpe?g|gif|svg|ico|webp|txt|xml|js|webmanifest)$).*)'],
};
