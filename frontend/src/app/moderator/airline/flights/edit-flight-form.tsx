
'use client';

import { useState } from 'react';

type Props = {
  flightId: string;
  departureAirport: string;
  arrivalAirport: string;
  status: string;
};

export default function EditFlightForm({
  flightId,
  departureAirport: initialDeparture,
  arrivalAirport: initialArrival,
  status,
}: Props) {
  const [departureAirport, setDepartureAirport] = useState('');
  const [arrivalAirport, setArrivalAirport] = useState('');
  const [departureAt, setDepartureAt] = useState('');
  const [arrivalAt, setArrivalAt] = useState('');
  const [message, setMessage] = useState('');
  const [saving, setSaving] = useState(false);
const [cancelling, setCancelling] = useState(false);
  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage('');

    if (
      !departureAirport &&
      !arrivalAirport &&
      !departureAt &&
      !arrivalAt
    ) {
      setMessage('Enter at least one field to update.');
      return;
    }

    if (
      departureAirport &&
      arrivalAirport &&
      departureAirport.toUpperCase() === arrivalAirport.toUpperCase()
    ) {
      setMessage('Departure and arrival airports must be different.');
      return;
    }

    setSaving(true);

    try {
      const body: Record<string, string> = {};

      if (departureAirport) {
        body.departureAirport = departureAirport.toUpperCase();
      }

      if (arrivalAirport) {
        body.arrivalAirport = arrivalAirport.toUpperCase();
      }

      if (departureAt) body.departureAt = departureAt;
      if (arrivalAt) body.arrivalAt = arrivalAt;

      const response = await fetch(`/api/flights/${flightId}`, {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });

      const result = await response.json().catch(() => null);

      if (!response.ok) {
        throw new Error(result?.message || 'Could not update the flight.');
      }

      setMessage('Flight schedule updated successfully. Refresh the page.');
      setDepartureAirport('');
      setArrivalAirport('');
      setDepartureAt('');
      setArrivalAt('');
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : 'Something went wrong.',
      );
    } finally {
      setSaving(false);
    }
  }
async function handleCancel() {
  const confirmed = window.confirm(
    'Are you sure you want to cancel this flight?'
  );

  if (!confirmed) return;

  setCancelling(true);
  setMessage('');

  try {
    const response = await fetch(`/api/flights/${flightId}/cancel`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
body: JSON.stringify({ confirmed: true }),
    });

    const result = await response.json().catch(() => null);

    if (!response.ok) {
      throw new Error(result?.message || 'Could not cancel the flight.');
    }

    setMessage('Flight cancelled successfully. Refresh the page.');
  } catch (error) {
    setMessage(
      error instanceof Error ? error.message : 'Something went wrong.'
    );
  } finally {
    setCancelling(false);
  }
}

  if (status !== 'scheduled') {
    return <p>Only scheduled flights can be edited.</p>;
  }

  return (
    <details style={{ marginTop: '12px' }}>
      <summary>Edit Flight Schedule</summary>

      <form onSubmit={handleSubmit}>
<p>Leave fields empty if you don&apos;t want to change them.</p>
        <p>
          <label>
            New departure airport
            <input
              maxLength={3}
              value={departureAirport}
              onChange={(e) =>
                setDepartureAirport(e.target.value.toUpperCase())
              }
              placeholder={initialDeparture}
            />
          </label>
        </p>

        <p>
          <label>
            New arrival airport
            <input
              maxLength={3}
              value={arrivalAirport}
              onChange={(e) =>
                setArrivalAirport(e.target.value.toUpperCase())
              }
              placeholder={initialArrival}
            />
          </label>
        </p>

        <p>
          <label>
            New departure date and local time
            <input
              type="datetime-local"
              value={departureAt}
              onChange={(e) => setDepartureAt(e.target.value)}
            />
          </label>
        </p>

        <p>
          <label>
            New arrival date and local time
            <input
              type="datetime-local"
              value={arrivalAt}
              onChange={(e) => setArrivalAt(e.target.value)}
            />
          </label>
        </p>

        <button type="submit" disabled={saving}>
          {saving ? 'Saving...' : 'Save Changes'}
        </button>
<button
  type="button"
  onClick={handleCancel}
  disabled={cancelling}
  style={{ marginTop: '12px' }}
>
  {cancelling ? 'Cancelling...' : 'Cancel Flight'}
</button>
        {message && <p role="status">{message}</p>}
      </form>
    </details>
  );
}
