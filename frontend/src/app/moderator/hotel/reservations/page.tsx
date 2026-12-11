import type { Metadata } from 'next';
import { Pager, pageFrom } from '@/components/p1/pager';
import { ROLE } from '@/lib/roles';
import { requireUser, serverApi, toQuery } from '@/lib/server-api';

export const metadata: Metadata = { title: 'Reservations', robots: { index: false } };

type Reservation = {
  _id: string;
  reference?: string;
  userId: { _id: string; firstName?: string; lastName?: string; email?: string } | string | null;
  rooms: { roomName: string; adults: number; childrenAges?: number[] }[];
  checkIn: string;
  checkOut: string;
  nights: number;
  totalAmount: number;
  currency: string;
  status: string;
};

const money = (amount: number, currency: string) => {
  try {
    return new Intl.NumberFormat('en', { style: 'currency', currency }).format(amount);
  } catch {
    return `${amount} ${currency}`;
  }
};

/**
 * HTL-22: reservations of the moderator's hotel (guest, dates, status). Dynamic SSR: private,
 * always current, loaded on the server; the backend only returns the assigned hotel's bookings.
 */
export default async function HotelReservationsPage({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  const user = await requireUser('/moderator/hotel/reservations', [ROLE.HOTEL_MOD]);
  if (!user.providerId) return <p className="notice">No hotel is assigned to your moderator account.</p>;
  const page = pageFrom((await searchParams).page);
  const result = await serverApi<{ data: Reservation[]; page: number; limit: number; total: number }>(
    `/hotels/${user.providerId}/reservations` + toQuery({ page, limit: 10 }),
  );

  return (
    <section>
      <p className="eyebrow">Hotel moderator</p>
      <h1 className="console-title">Reservations</h1>
      <p className="panel-lead">Every reservation at your hotel, ordered by check-in date.</p>
      {result.data.length ? (
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Guest</th>
                <th>Rooms</th>
                <th>Stay</th>
                <th>Total</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {result.data.map((booking) => {
                const guest = typeof booking.userId === 'object' && booking.userId ? booking.userId : null;
                const guests = booking.rooms.reduce((sum, room) => sum + room.adults + (room.childrenAges?.length ?? 0), 0);
                return (
                  <tr key={booking._id}>
                    <td>
                      <span className="cell-main">
                        {guest ? `${guest.firstName ?? ''} ${guest.lastName ?? ''}`.trim() || 'Guest' : 'Deleted user'}
                      </span>
                      <span className="cell-sub">{guest?.email}</span>
                      <span className="cell-sub mono">{booking.reference ?? booking._id}</span>
                    </td>
                    <td>
                      {booking.rooms.map((room) => room.roomName).join(', ')}
                      <span className="cell-sub">
                        {guests} {guests === 1 ? 'guest' : 'guests'}
                      </span>
                    </td>
                    <td>
                      {new Date(booking.checkIn).toLocaleDateString('en-GB', { dateStyle: 'medium' })}
                      <span className="cell-sub">
                        to {new Date(booking.checkOut).toLocaleDateString('en-GB', { dateStyle: 'medium' })} · {booking.nights}{' '}
                        {booking.nights === 1 ? 'night' : 'nights'}
                      </span>
                    </td>
                    <td>{money(booking.totalAmount, booking.currency)}</td>
                    <td>
                      <span className={`status-pill ${booking.status}`}>{booking.status.replaceAll('_', ' ')}</span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="empty-state">No reservations yet.</div>
      )}
      <Pager basePath="/moderator/hotel/reservations" params={{}} page={page} limit={10} total={result.total} />
    </section>
  );
}
