
'use client';

import { useEffect, useState } from 'react';

type Passenger = {
  name: string;
  type: string;
  dateOfBirth: string;
  documentNumber: string;
};

type Booking = {
  _id: string;
  reference: string;
  status: string;
  passengers: Passenger[];
  legs: {
    flightId: string;
    cabinClass: string;
    flightNumber?: string;
  }[];
  seats: number;
};

type ManifestResponse = {
  data: Booking[];
  total: number;
  page: number;
  limit: number;
};

export default function PassengerManifest({
  flightId,
}: {
  flightId: string;
}) {
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState('');

  const limit = 10;
  const totalPages = Math.max(1, Math.ceil(total / limit));

  useEffect(() => {
    async function loadManifest() {
      setLoading(true);
      setMessage('');

      try {
        const response = await fetch(
          `/api/flights/${flightId}/bookings?page=${page}&limit=${limit}`,
          { credentials: 'include' },
        );

        const result = await response.json();

        if (!response.ok) {
          throw new Error(result?.message || 'Could not load passenger manifest.');
        }

        const manifest = result as ManifestResponse;
        setBookings(manifest.data);
        setTotal(manifest.total);
      } catch (error) {
        setMessage(
          error instanceof Error ? error.message : 'Something went wrong.',
        );
      } finally {
        setLoading(false);
      }
    }

    loadManifest();
  }, [flightId, page]);

  async function exportPassengers() {
    setMessage('');

    try {
      const response = await fetch(
        `/api/flights/${flightId}/passengers/export`,
        { credentials: 'include' },
      );

      if (!response.ok) {
        const result = await response.json().catch(() => null);
        throw new Error(result?.message || 'Could not export passengers.');
      }

      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');

      link.href = url;
      link.download = 'passengers.csv';
      link.click();

      URL.revokeObjectURL(url);
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : 'Something went wrong.',
      );
    }
  }

  return (
    <section style={{ marginTop: '20px' }}>
      <h3>Passenger Manifest</h3>

      <button type="button" onClick={exportPassengers}>
        Export Passengers CSV
      </button>

      {loading ? (
        <p>Loading passengers...</p>
      ) : bookings.length === 0 ? (
        <p>No bookings found for this flight.</p>
      ) : (
        <>
          {bookings.map((booking) => {
            const leg = booking.legs.find(
              (item) => String(item.flightId) === flightId,
            );

            return (
              <article
                key={booking._id}
                style={{
                  border: '1px solid #ddd',
                  borderRadius: '8px',
                  padding: '12px',
                  marginTop: '12px',
                }}
              >
                <h4>Booking: {booking.reference}</h4>
                <p>Status: {booking.status}</p>
                <p>Cabin: {leg?.cabinClass || 'Unknown'}</p>
                <p>Seats: {booking.seats}</p>

                <h5>Passengers</h5>

                {booking.passengers.map((passenger, index) => (
                  <div key={`${booking._id}-${index}`}>
                    <p>
                      {passenger.name} — {passenger.type}
                    </p>
                  </div>
                ))}
              </article>
            );
          })}

          <div style={{ marginTop: '16px' }}>
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((current) => current - 1)}
            >
              Previous
            </button>

            <span style={{ margin: '0 12px' }}>
              Page {page} of {totalPages} ({total} bookings)
            </span>

            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => setPage((current) => current + 1)}
            >
              Next
            </button>
          </div>
        </>
      )}

      {message && <p>{message}</p>}
    </section>
  );
}
