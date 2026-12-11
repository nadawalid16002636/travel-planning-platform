import type { Metadata } from 'next';
import Link from 'next/link';
import { errorMessage } from '@/lib/api';
import type { HotelBookingGroups } from '@/lib/hotel-types';
import { hotelNameOf } from '@/lib/hotel-types';
import { ROLE } from '@/lib/roles';
import { requireUser, serverApi } from '@/lib/server-api';

export const metadata: Metadata = { title: 'My reservations', robots: { index: false } };

type ReservationGroup = 'upcoming' | 'past' | 'cancelled';

const groupLabels: Record<ReservationGroup, string> = {
  upcoming: 'Upcoming',
  past: 'Past stays',
  cancelled: 'Cancelled',
};

/**
 * HTL-20: my hotel reservations grouped as Upcoming, Past and Cancelled.
 * Dynamic SSR: private, per-user data loaded on the server with the session cookie, never cached.
 */
export default async function MyReservationsPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  await requireUser('/my-reservations', [ROLE.USER]);
  const tab = (await searchParams).tab;
  const group: ReservationGroup = tab === 'past' || tab === 'cancelled' ? tab : 'upcoming';

  let reservations: HotelBookingGroups | null = null;
  let error = '';
  try {
    reservations = await serverApi<HotelBookingGroups>('/hotel-bookings?page=1&limit=20');
  } catch (cause) {
    error = errorMessage(cause);
  }
  const items = reservations?.[group].data ?? [];

  return (
    <main className="page-width page-pad">
      <p className="eyebrow">Your travels</p>
      <h1 className="page-heading">My reservations.</h1>
      <p className="page-subheading">Everything about your stays, from the first plan to the last checkout.</p>
      <nav className="reservation-tabs" aria-label="Reservation categories">
        {(Object.keys(groupLabels) as ReservationGroup[]).map((value) => (
          <Link
            className={`reservation-tab${group === value ? ' active' : ''}`}
            key={value}
            href={value === 'upcoming' ? '/my-reservations' : `/my-reservations?tab=${value}`}
            aria-current={group === value ? 'page' : undefined}
          >
            {groupLabels[value]}
            {reservations && <span> ({reservations[value].total})</span>}
          </Link>
        ))}
      </nav>
      {error ? (
        <div className="error-state" role="alert">
          Couldn’t load your reservations: {error}
        </div>
      ) : items.length ? (
        <div className="reservation-list">
          {items.map((booking) => (
            <article className="reservation-card" key={booking._id}>
              <div>
                <p className="eyebrow">{booking.reference ?? `Reservation ${booking._id.slice(-6).toUpperCase()}`}</p>
                <h3>{hotelNameOf(booking)}</h3>
                <p>
                  {new Date(booking.checkIn).toLocaleDateString()} – {new Date(booking.checkOut).toLocaleDateString()} ·{' '}
                  {booking.rooms.length} {booking.rooms.length === 1 ? 'room' : 'rooms'}
                </p>
                <p>{booking.rooms.map((room) => room.roomName).join(', ')}</p>
              </div>
              <div className="reservation-card-actions">
                <span className={`status-pill ${booking.status}`}>{booking.status.replaceAll('_', ' ')}</span>
                <Link className="button button-outline button-small" href={`/my-reservations/${booking._id}`}>
                  View details
                </Link>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <div className="empty-state">
          <h2>No {groupLabels[group].toLowerCase()} stays yet</h2>
          <p>When you make a reservation, its details will be waiting here.</p>
          <Link className="button button-dark" href="/hotels">
            Explore stays
          </Link>
        </div>
      )}
    </main>
  );
}
