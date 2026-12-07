import type { User } from '@/lib/hotel-types';

export interface Page<T> {
  data: T[];
  page: number;
  limit: number;
  total: number;
}

export type Account = User & { id: string; status: string };

export interface ProviderRow {
  id: string;
  type: 'airline' | 'hotel';
  name: string;
  code?: string;
  location: string;
  active: boolean;
}

export interface BookingRow {
  type: 'flight' | 'hotel';
  id: string;
  reference: string | null;
  status: string;
  user: { id: string; name: string | null; email: string | null };
  provider: { id: string | null; name: string | null };
  startDate: string | null;
  endDate: string | null;
  amount: number;
  currency: string;
  createdAt: string;
}

export interface AuditEntry {
  _id: string;
  actorId: string;
  action: string;
  targetType: string;
  targetId: string;
  meta?: Record<string, unknown>;
  createdAt: string;
}

export function formatDate(value: string | null | undefined, withTime = false) {
  if (!value) return '—';
  const date = new Date(value);
  return withTime
    ? date.toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })
    : date.toLocaleDateString('en-GB', { dateStyle: 'medium' });
}

export function formatMoney(amount: number, currency: string) {
  try {
    return new Intl.NumberFormat('en-US', { style: 'currency', currency }).format(amount);
  } catch {
    return `${amount.toFixed(2)} ${currency}`;
  }
}
