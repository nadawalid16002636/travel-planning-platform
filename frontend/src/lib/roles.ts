import type { User } from './hotel-types';

/** Must match backend/src/common/roles.ts */
export const ROLE = {
  USER: 'user',
  ADMIN: 'admin',
  AIRLINE_MOD: 'airline_moderator',
  HOTEL_MOD: 'hotel_moderator',
} as const;

export const ROLE_LABEL: Record<string, string> = {
  user: 'Traveler',
  admin: 'Administrator',
  airline_moderator: 'Airline moderator',
  hotel_moderator: 'Hotel moderator',
};

/** Same rule as the backend (ACC-01): 8 to 64 characters with at least one letter and one digit. */
export const PASSWORD_RULE = 'At least 8 characters, with at least one letter and one digit.';
export function passwordProblem(password: string): string | null {
  if (password.length < 8 || password.length > 64) return 'Password must be 8 to 64 characters.';
  if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) return 'Password must include a letter and a digit.';
  return null;
}

export const CHANGE_PASSWORD_PATH = '/account/password';

/**
 * Where a user lands after signing in.
 * Moderator dashboards (P7) live under /moderator/airline and /moderator/hotel.
 */
export function homeFor(user: Pick<User, 'role' | 'mustChangePassword'>): string {
  if (user.mustChangePassword) return CHANGE_PASSWORD_PATH; // ACC-07a / ACC-13
  if (user.role === ROLE.ADMIN) return '/admin';
  if (user.role === ROLE.AIRLINE_MOD) return '/moderator/airline';
  if (user.role === ROLE.HOTEL_MOD) return '/moderator/hotel';
  return '/';
}

/** Only allow same-site relative redirects from ?next= */
export function safeNext(next: string | null | undefined): string | null {
  return next && next.startsWith('/') && !next.startsWith('//') ? next : null;
}
