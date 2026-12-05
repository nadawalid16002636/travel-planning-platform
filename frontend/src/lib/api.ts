/**
 * Browser calls go to the frontend's own origin; next.config.ts rewrites /api/* to the backend
 * (BACKEND_API_URL). The session cookies are then first-party and no CORS is involved.
 */
export const API_BASE_URL = '/api';

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    /** Backend error code, e.g. PASSWORD_CHANGE_REQUIRED (ACC-07a). */
    readonly code?: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

export function messageFromBody(body: unknown): string {
  if (typeof body === 'string') return body;
  if (typeof body !== 'object' || body === null) return 'The request failed.';

  const message = 'message' in body ? body.message : undefined;
  if (Array.isArray(message)) return message.join(', ');
  if (typeof message === 'string') return message;
  return 'The request failed.';
}

export async function api<T>(
  path: string,
  init: RequestInit = {},
): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body && !(init.body instanceof FormData)) {
    headers.set('Content-Type', 'application/json');
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...init,
    headers,
    credentials: 'include',
  });
  const responseText = await response.text();
  let body: unknown;
  if (responseText) {
    try {
      body = JSON.parse(responseText);
    } catch {
      body = responseText;
    }
  }

  if (!response.ok) {
    throw new ApiError(messageFromBody(body), response.status, codeFromBody(body));
  }
  return body as T;
}

export function codeFromBody(body: unknown): string | undefined {
  if (typeof body !== 'object' || body === null || !('code' in body)) return undefined;
  return typeof body.code === 'string' ? body.code : undefined;
}

export function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'Something went wrong.';
}
