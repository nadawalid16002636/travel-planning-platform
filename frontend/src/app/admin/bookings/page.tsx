import type { Metadata } from 'next';
import { Pager, pageFrom } from '@/components/p1/pager';
import { serverApi, toQuery } from '@/lib/server-api';
import { formatDate, formatMoney, type BookingRow, type Page } from '../types';

export const metadata: Metadata = { title: 'All bookings', robots: { index: false } };

const STATUSES = ['pending_payment', 'confirmed', 'completed', 'cancelled', 'expired', 'payment_failed', 'cancellation_pending'];
const isDate = (value?: string) => (value && /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : undefined);

type Search = { type?: string; status?: string; from?: string; to?: string; page?: string };

/** ACC-17: read-only list of every flight and hotel booking with filters. */
export default async function AdminBookingsPage({ searchParams }: { searchParams: Promise<Search> }) {
  const params = await searchParams;
  const page = pageFrom(params.page);
  const filters = {
    type: params.type === 'flight' || params.type === 'hotel' ? params.type : undefined,
    status: STATUSES.includes(params.status ?? '') ? params.status : undefined,
    from: isDate(params.from),
    to: isDate(params.to),
  };
  const result = await serverApi<Page<BookingRow>>('/admin/bookings' + toQuery({ ...filters, page, limit: 10 }));

  return (
    <>
      <p className="eyebrow">Administrator</p>
      <h1 className="console-title">All bookings</h1>
      <form className="filter-bar" method="get">
        <label className="control-label">
          Type
          <select className="select-input" name="type" defaultValue={filters.type ?? ''}>
            <option value="">Flights and hotels</option>
            <option value="flight">Flights</option>
            <option value="hotel">Hotels</option>
          </select>
        </label>
        <label className="control-label">
          Status
          <select className="select-input" name="status" defaultValue={filters.status ?? ''}>
            <option value="">All statuses</option>
            {STATUSES.map((status) => (
              <option key={status} value={status}>
                {status.replace(/_/g, ' ')}
              </option>
            ))}
          </select>
        </label>
        <label className="control-label">
          Travel from
          <input className="text-input" type="date" name="from" defaultValue={filters.from} />
        </label>
        <label className="control-label">
          Travel to
          <input className="text-input" type="date" name="to" defaultValue={filters.to} />
        </label>
        <button className="button button-dark">Filter</button>
      </form>
      {result.data.length ? (
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Booking</th>
                <th>Traveler</th>
                <th>Provider</th>
                <th>Travel dates</th>
                <th>Amount</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {result.data.map((booking) => (
                <tr key={booking.type + booking.id}>
                  <td>
                    <span className="cell-main">{booking.type === 'flight' ? 'Flight' : 'Hotel'}</span>
                    <span className="cell-sub mono">{booking.reference ?? booking.id}</span>
                  </td>
                  <td>
                    {booking.user.name ?? '—'}
                    <span className="cell-sub">{booking.user.email}</span>
                  </td>
                  <td>{booking.provider.name ?? '—'}</td>
                  <td>
                    {formatDate(booking.startDate)}
                    <span className="cell-sub">to {formatDate(booking.endDate)}</span>
                  </td>
                  <td>{formatMoney(booking.amount, booking.currency)}</td>
                  <td>
                    <span className={`status-pill ${booking.status}`}>{booking.status.replace(/_/g, ' ')}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="empty-state">No bookings match these filters.</div>
      )}
      <Pager basePath="/admin/bookings" params={filters} page={page} limit={10} total={result.total} />
    </>
  );
}
