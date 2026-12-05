import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { ApiError, codeFromBody, messageFromBody } from './api';
import type { User } from './hotel-types';
import { CHANGE_PASSWORD_PATH } from './roles';

/**
 * Server-side calls to the backend (Server Components). The browser's httpOnly session cookies
 * are forwarded, so the backend still does all authentication and authorization.
 */
const BACKEND = (process.env.BACKEND_API_URL ?? process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3000/api').replace(
  /\/$/,
  '',
);

export async function serverApi<T>(path: string): Promise<T> {
  const cookieHeader = (await cookies()).toString();
  const response = await fetch(BACKEND + path, {
    headers: cookieHeader ? { cookie: cookieHeader } : {},
    cache: 'no-store',
  });
  const text = await response.text();
  let body: unknown;
  if (text) {
    try {
      body = JSON.parse(text);
    } catch {
      body = text;
    }
  }
  if (!response.ok) throw new ApiError(messageFromBody(body), response.status, codeFromBody(body));
  return body as T;
}

/** The signed-in user, or null when there is no valid session. */
export async function getSessionUser(): Promise<User | null> {
  try {
    return await serverApi<User>('/auth/me');
  } catch (error) {
    if (error instanceof ApiError && (error.status === 401 || error.status === 403)) return null;
    throw error;
  }
}

/**
 * Route protection for Server Components. Redirects guests to /login, users with a pending
 * password change to the change-password page, and the wrong role to /not-allowed.
 * The backend enforces the same rules on every request; this only improves the experience.
 */
export async function requireUser(currentPath: string, roles?: readonly string[]): Promise<User> {
  const user = await getSessionUser();
  if (!user) redirect('/login?next=' + encodeURIComponent(currentPath));
  if (user.mustChangePassword && currentPath !== CHANGE_PASSWORD_PATH) redirect(CHANGE_PASSWORD_PATH);
  if (roles && !roles.includes(user.role)) redirect('/not-allowed');
  return user;
}

/** Builds a query string from defined values only. */
export function toQuery(params: Record<string, string | number | undefined | null>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '') search.set(key, String(value));
  }
  const text = search.toString();
  return text ? '?' + text : '';
}
