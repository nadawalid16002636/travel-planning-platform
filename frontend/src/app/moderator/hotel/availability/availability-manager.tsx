
'use client';

import { useState } from 'react';

type RoomDate = {
  date: string;
  status: 'Booked' | 'Blocked' | 'Available';
  reference?: string;
};

type RoomAvailability = {
  roomId: string;
  roomName: string;
  dates: RoomDate[];
};

export default function AvailabilityManager({
  hotelId,
}: {
  hotelId: string;
}) {
  const [checkIn, setCheckIn] = useState('');
  const [checkOut, setCheckOut] = useState('');
  const [rooms, setRooms] = useState<RoomAvailability[]>([]);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');

  async function loadAvailability() {
    if (!checkIn || !checkOut || checkOut <= checkIn) {
      setMessage('Please select a valid check-in and check-out date.');
      return;
    }

    setLoading(true);
    setMessage('');

    try {
      const response = await fetch(
        `/api/hotels/${hotelId}/availability?checkIn=${checkIn}&checkOut=${checkOut}`,
        { credentials: 'include' },
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || 'Could not load availability.');
      }

      setRooms(data);
      setMessage('Availability loaded successfully.');
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : 'Something went wrong.',
      );
    } finally {
      setLoading(false);
    }
  }

  async function changeDate(
    roomId: string,
    date: string,
    action: 'block' | 'unblock',
  ) {
    setMessage('');

    try {
      const response = await fetch(
        `/api/hotels/${hotelId}/rooms/${roomId}/availability`,
        {
          method: 'PATCH',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(
            action === 'block'
              ? { blockedDates: [date] }
              : { unblockedDates: [date] },
          ),
        },
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || 'Could not update availability.');
      }

      setMessage(
        action === 'block'
          ? 'Date blocked successfully.'
          : 'Date unblocked successfully.',
      );

      await loadAvailability();
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : 'Something went wrong.',
      );
    }
  }

  return (
    <section>
      <h2>Check room availability</h2>

      <div>
        <label>
          Check-in date
          <input
            type="date"
            value={checkIn}
            onChange={(e) => setCheckIn(e.target.value)}
          />
        </label>

        <label>
          Check-out date
          <input
            type="date"
            value={checkOut}
            onChange={(e) => setCheckOut(e.target.value)}
          />
        </label>

        <button type="button" onClick={loadAvailability} disabled={loading}>
          {loading ? 'Loading...' : 'Check Availability'}
        </button>
      </div>

      {message && <p>{message}</p>}

      {rooms.map((room) => (
        <article key={room.roomId}>
          <h3>{room.roomName}</h3>

         {room.dates.map((day) => (
  <div
    key={day.date}
    style={{ display: 'flex', gap: '12px', alignItems: 'center' }}
  >
    <span>
      {day.date} — <strong>{day.status}</strong>
    </span>

    {day.status !== 'Booked' && (
      <button
        type="button"
        onClick={() =>
          changeDate(
            room.roomId,
            day.date,
            day.status === 'Blocked' ? 'unblock' : 'block',
          )
        }
      >
        {day.status === 'Blocked' ? 'Unblock' : 'Block'}
      </button>
    )}
  </div>
))}
        </article>
      ))}
    </section>
  );
}
