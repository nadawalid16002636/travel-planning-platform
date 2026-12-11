
'use client';

import { useState } from 'react';

type Cabin = {
  _id: string;
  cabinClass: 'economy' | 'premium-economy' | 'business' | 'first';
  capacity: number;
  freeBags: number;
  maxWeightKgPerBag: number;
  reserved: number;
  priceMinor: number;
  currency: string;
};

type Props = {
  flightId: string;
  cabins: Cabin[];
};

const cabinClasses = ['economy', 'premium-economy', 'business', 'first'] as const;

export default function CabinsManager({ flightId, cabins }: Props) {
  const [message, setMessage] = useState('');
  const [saving, setSaving] = useState(false);

  const [newCabin, setNewCabin] = useState({
    cabinClass: 'economy',
    capacity: '100',
    priceMinor: '50000',
    currency: 'USD',
    freeBags: '1',
    maxWeightKgPerBag: '23',
  });

  async function sendRequest(url: string, method: string, body: object) {
    const response = await fetch(url, {
      method,
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });

    const result = await response.json().catch(() => null);

    if (!response.ok) {
      throw new Error(
        result?.message || 'The cabin could not be saved.',
      );
    }

    return result;
  }

  async function addCabin(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setMessage('');

    try {
      await sendRequest(`/api/flights/${flightId}/cabins`, 'POST', {
        ...newCabin,
        capacity: Number(newCabin.capacity),
        priceMinor: Number(newCabin.priceMinor),
        freeBags: Number(newCabin.freeBags),
        maxWeightKgPerBag: Number(newCabin.maxWeightKgPerBag),
      });

      setMessage('Cabin added successfully. Refreshing...');
      window.location.reload();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Something went wrong.');
    } finally {
      setSaving(false);
    }
  }

  async function updateCabin(cabin: Cabin, event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setMessage('');

    const form = new FormData(event.currentTarget);

    const body = {
      capacity: Number(form.get('capacity')),
      priceMinor: Number(form.get('priceMinor')),
      currency: String(form.get('currency')),
      freeBags: Number(form.get('freeBags')),
      maxWeightKgPerBag: Number(form.get('maxWeightKgPerBag')),
    };

    try {
      await sendRequest(
        `/api/flights/${flightId}/cabins/${cabin._id}`,
        'PATCH',
        body,
      );

      setMessage('Cabin updated successfully. Refreshing...');
      window.location.reload();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Something went wrong.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <section style={{ marginTop: '20px' }}>
      <h3>Cabin Management</h3>

      <h4>Add a Cabin</h4>

      <form onSubmit={addCabin}>
        <label>
          Cabin class
          <select
            value={newCabin.cabinClass}
            onChange={(e) =>
              setNewCabin({ ...newCabin, cabinClass: e.target.value })
            }
          >
            {cabinClasses.map((cabinClass) => (
              <option key={cabinClass} value={cabinClass}>
                {cabinClass}
              </option>
            ))}
          </select>
        </label>

        <label>
          Capacity
          <input
            type="number"
            min="1"
            required
            value={newCabin.capacity}
            onChange={(e) =>
              setNewCabin({ ...newCabin, capacity: e.target.value })
            }
          />
        </label>

        <label>
          Price (minor units)
          <input
            type="number"
            min="1"
            required
            value={newCabin.priceMinor}
            onChange={(e) =>
              setNewCabin({ ...newCabin, priceMinor: e.target.value })
            }
          />
        </label>

        <label>
          Currency
          <input
            maxLength={3}
            required
            value={newCabin.currency}
            onChange={(e) =>
              setNewCabin({ ...newCabin, currency: e.target.value.toUpperCase() })
            }
          />
        </label>

        <label>
          Free bags
          <input
            type="number"
            min="0"
            required
            value={newCabin.freeBags}
            onChange={(e) =>
              setNewCabin({ ...newCabin, freeBags: e.target.value })
            }
          />
        </label>

        <label>
          Maximum weight per bag (kg)
          <input
            type="number"
            min="0.1"
            step="0.1"
            required
            value={newCabin.maxWeightKgPerBag}
            onChange={(e) =>
              setNewCabin({ ...newCabin, maxWeightKgPerBag: e.target.value })
            }
          />
        </label>

        <button type="submit" disabled={saving}>
          {saving ? 'Saving...' : 'Add Cabin'}
        </button>
      </form>

      <h4>Existing Cabins</h4>

      {cabins.length === 0 ? (
        <p>No cabins found.</p>
      ) : (
        cabins.map((cabin) => (
          <form
            key={cabin._id}
            onSubmit={(event) => updateCabin(cabin, event)}
            style={{
              border: '1px solid #ddd',
              borderRadius: '8px',
              padding: '12px',
              marginBottom: '12px',
            }}
          >
            <h5>{cabin.cabinClass}</h5>
            <p>Reserved seats: {cabin.reserved}</p>

            <label>
              Capacity
              <input
                name="capacity"
                type="number"
                min={Math.max(1, cabin.reserved)}
                defaultValue={cabin.capacity}
                required
              />
            </label>

            <label>
              Price (minor units)
              <input
                name="priceMinor"
                type="number"
                min="1"
                defaultValue={cabin.priceMinor}
                required
              />
            </label>

            <label>
              Currency
              <input
                name="currency"
                maxLength={3}
                defaultValue={cabin.currency}
                required
              />
            </label>

            <label>
              Free bags
              <input
                name="freeBags"
                type="number"
                min="0"
                defaultValue={cabin.freeBags}
                required
              />
            </label>

            <label>
              Maximum weight per bag (kg)
              <input
                name="maxWeightKgPerBag"
                type="number"
                min="0.1"
                step="0.1"
                defaultValue={cabin.maxWeightKgPerBag}
                required
              />
            </label>

            <button type="submit" disabled={saving}>
              {saving ? 'Saving...' : 'Save Cabin Changes'}
            </button>
          </form>
        ))
      )}

      {message && <p>{message}</p>}
    </section>
  );
}
