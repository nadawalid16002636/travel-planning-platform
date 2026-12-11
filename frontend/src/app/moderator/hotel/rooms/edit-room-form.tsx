
'use client';

import { useState } from 'react';

type Props = {
  hotelId: string;
  room: {
    _id: string;
    name: string;
    type: string;
    bedCount: number;
    maxOccupancy: number;
    pricePerNight: number;
    currency: string;
    amenities: string[];
    isActive: boolean;
  };
};

export default function EditRoomForm({ hotelId, room }: Props) {
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setMessage('');

    const form = new FormData(event.currentTarget);

    const body = {
      name: String(form.get('name')),
      type: String(form.get('type')),
      bedCount: Number(form.get('bedCount')),
      maxOccupancy: Number(form.get('maxOccupancy')),
      pricePerNight: Number(form.get('pricePerNight')),
      currency: String(form.get('currency')).toUpperCase(),
      amenities: String(form.get('amenities'))
        .split(',')
        .map((item) => item.trim())
        .filter(Boolean),
      isActive: form.get('isActive') === 'on',
    };

    try {
      const response = await fetch(
        `/api/hotels/${hotelId}/rooms/${room._id}`,
        {
          method: 'PATCH',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        },
      );

      const result = await response.json().catch(() => null);

      if (!response.ok) {
        throw new Error(result?.message || 'Could not update room.');
      }

      setMessage('Room updated successfully. Refreshing...');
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
    <details style={{ marginTop: '12px' }}>
      <summary>Edit Room</summary>

      <form onSubmit={handleSubmit}>
        <label>
          Room name
          <input name="name" defaultValue={room.name} required maxLength={100} />
        </label>

        <label>
          Room type
          <input name="type" defaultValue={room.type} required maxLength={60} />
        </label>

        <label>
          Number of beds
          <input
            name="bedCount"
            type="number"
            min="1"
            max="20"
            defaultValue={room.bedCount}
            required
          />
        </label>

        <label>
          Maximum occupancy
          <input
            name="maxOccupancy"
            type="number"
            min="1"
            max="20"
            defaultValue={room.maxOccupancy}
            required
          />
        </label>

        <label>
          Price per night (minor units)
          <input
            name="pricePerNight"
            type="number"
            min="1"
            defaultValue={room.pricePerNight}
            required
          />
        </label>

        <label>
          Currency
          <input
            name="currency"
            defaultValue={room.currency}
            minLength={3}
            maxLength={3}
            required
          />
        </label>

        <label>
          Amenities (separate with commas)
          <input
            name="amenities"
            defaultValue={room.amenities.join(', ')}
          />
        </label>

        <label>
          <input
            name="isActive"
            type="checkbox"
            defaultChecked={room.isActive}
          />
          Room is active
        </label>

        <button type="submit" disabled={saving}>
          {saving ? 'Saving...' : 'Save Room Changes'}
        </button>
      </form>

      {message && <p>{message}</p>}
    </details>
  );
}
