/** Shared P4 types. Amounts from the payments API are in the currency's smallest unit. */

export type BookingType = 'flight' | 'hotel';
export type ReportTarget = 'post' | 'comment' | 'review' | 'itinerary';
export type UploadPurpose = 'airline-logo' | 'hotel' | 'post' | 'activity';

export interface PaymentView {
  id: string;
  bookingType: BookingType;
  bookingId: string;
  amount: number;
  currency: string;
  status: string;
  expiresAt?: string;
  refund: { id: string; amount: number; currency: string; status: string } | null;
}

export interface RefundView {
  id: string;
  bookingType: BookingType;
  bookingId: string;
  amount: number;
  currency: string;
  status: 'Pending' | 'Refunded' | 'Failed' | string;
}

export interface PaymentStart {
  paymentId: string;
  clientSecret: string;
}

export interface AppNotification {
  _id: string;
  type: string;
  title: string;
  payload: Record<string, unknown>;
  read: boolean;
  createdAt: string;
}

export interface ContentReport {
  _id: string;
  reporterId: string;
  targetType: ReportTarget;
  targetId: string;
  reason: string;
  status: 'open' | 'dismissed' | 'hidden' | 'deleted';
  createdAt: string;
}

export interface StoredImage {
  id: string;
  url: string;
}

const ZERO_DECIMAL = new Set(['BIF', 'CLP', 'DJF', 'GNF', 'JPY', 'KMF', 'KRW', 'MGA', 'PYG', 'RWF', 'UGX', 'VND', 'VUV', 'XAF', 'XOF', 'XPF']);

export function formatMinor(amount: number, currency: string): string {
  const code = currency.toUpperCase();
  const major = ZERO_DECIMAL.has(code) ? amount : amount / 100;
  try {
    return new Intl.NumberFormat('en-US', { style: 'currency', currency: code }).format(major);
  } catch {
    return `${major.toFixed(2)} ${code}`;
  }
}

export function bookingHref(type: BookingType, id: string): string {
  return type === 'hotel' ? `/my-reservations/${id}` : `/flights/bookings/${id}`;
}
