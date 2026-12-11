
'use client';

import { useState } from 'react';

export default function CreateRoomForm({
  hotelId,
}: {
  hotelId: string;
}) {
  const [form, setForm] = useState({
    name: '',
    type: '',
    bedCount: '1',
    maxOccupancy: '2',
    pricePerNight: '10000',
    currency: 'USD',
    amenities: 'wifi, tv',
  });

  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setMessage('');

    try {
      const response = await fetch(`/api/hotels/${hotelId}/rooms`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: form.name,
          type: form.type,
          bedCount: Number(form.bedCount),
          maxOccupancy: Number(form.maxOccupancy),
          pricePerNight: Number(form.pricePerNight),
          currency: form.currency.toUpperCase(),
          amenities: form.amenities
            .split(',')
            .map((item) => item.trim())
            .filter(Boolean),
        }),
      });

      const result = await response.json().catch(() => null);

      if (!response.ok) {
        throw new Error(result?.message || 'Could not create room.');
      }

      setMessage('Room created successfully. Refreshing...');
      window.location.reload();
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : 'Something went wrong.',
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <section style={{ marginBottom: '24px' }}>
      <h2>Add New Room</h2>

      <form onSubmit={handleSubmit}>
        <label>
          Room name
          <input
            required
            maxLength={100}
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
          />
        </label>

        <label>
          Room type
          <input
            required
            maxLength={60}
            placeholder="e.g. Deluxe double"
            value={form.type}
            onChange={(e) => setForm({ ...form, type: e.target.value })}
          />
        </label>

        <label>
          Number of beds
          <input
            type="number"
            min="1"
            max="20"
            required
            value={form.bedCount}
            onChange={(e) => setForm({ ...form, bedCount: e.target.value })}
          />
        </label>

        <label>
          Maximum occupancy
          <input
            type="number"
            min="1"
            max="20"
            required
            value={form.maxOccupancy}
            onChange={(e) =>
              setForm({ ...form, maxOccupancy: e.target.value })
            }
          />
        </label>

        <label>
          Price per night (minor currency units)
          <input
            type="number"
            min="1"
            required
            value={form.pricePerNight}
            onChange={(e) =>
              setForm({ ...form, pricePerNight: e.target.value })
            }
          />
        </label>

        <label>
          Currency
          <input
            required
            minLength={3}
            maxLength={3}
            value={form.currency}
            onChange={(e) =>
              setForm({ ...form, currency: e.target.value.toUpperCase() })
            }
          />
        </label>

        <label>
          Amenities (separate with commas)
          <input
            value={form.amenities}
            onChange={(e) =>
              setForm({ ...form, amenities: e.target.value })
            }
          />
        </label>

        <button type="submit" disabled={saving}>
          {saving ? 'Creating...' : 'Create Room'}
        </button>
      </form>

      {message && <p>{message}</p>}
    </section>
  );
}
