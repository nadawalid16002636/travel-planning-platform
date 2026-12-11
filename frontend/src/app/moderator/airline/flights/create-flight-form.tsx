
'use client';

import { useState } from 'react';

type Cabin = {
  cabinClass: string;
  capacity: number;
  priceMinor: number;
  currency: string;
  freeBags: number;
  maxWeightKgPerBag: number;
};

export default function CreateFlightForm({
  airlineId,
}: {
  airlineId: string;
}) {
  const [flightNumber, setFlightNumber] = useState('');
  const [departureAirport, setDepartureAirport] = useState('');
  const [arrivalAirport, setArrivalAirport] = useState('');
  const [departureAt, setDepartureAt] = useState('');
  const [arrivalAt, setArrivalAt] = useState('');
  const [message, setMessage] = useState('');
  const [saving, setSaving] = useState(false);

  const [cabins, setCabins] = useState<Cabin[]>([
    {
      cabinClass: 'economy',
      capacity: 150,
      priceMinor: 50000,
      currency: 'USD',
      freeBags: 1,
      maxWeightKgPerBag: 23,
    },
  ]);

  function updateCabin(index: number, field: keyof Cabin, value: string) {
    setCabins((current) =>
      current.map((cabin, i) =>
        i === index
          ? {
              ...cabin,
              [field]:
                field === 'cabinClass' || field === 'currency'
                  ? value
                  : Number(value),
            }
          : cabin,
      ),
    );
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage('');

    if (departureAirport === arrivalAirport) {
      setMessage('Departure and arrival airports must be different.');
      return;
    }

    if (new Set(cabins.map((cabin) => cabin.cabinClass)).size !== cabins.length) {
      setMessage('Each cabin class must be unique.');
      return;
    }

    if (new Set(cabins.map((cabin) => cabin.currency)).size !== 1) {
      setMessage('All cabins must use the same currency.');
      return;
    }

    setSaving(true);

    try {
      const response = await fetch('/api/flights', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          flightNumber,
          airlineId,
          departureAirport: departureAirport.toUpperCase(),
          arrivalAirport: arrivalAirport.toUpperCase(),
          departureAt,
          arrivalAt,
          cabins,
        }),
      });

      const result = await response.json().catch(() => null);

      if (!response.ok) {
        throw new Error(
          result?.message || 'Could not create the flight.',
        );
      }

      setMessage('Flight created successfully. Refresh the page to see it.');
      setFlightNumber('');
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

  return (
    <section style={{ marginBottom: '30px' }}>
      <h2>Create New Flight</h2>

      <form onSubmit={handleSubmit}>
        <p>
          <label>
            Flight number
            <input
              required
              value={flightNumber}
              onChange={(e) => setFlightNumber(e.target.value)}
              placeholder="MS123"
            />
          </label>
        </p>

        <p>
          <label>
            Departure airport code
            <input
              required
              maxLength={3}
              value={departureAirport}
              onChange={(e) => setDepartureAirport(e.target.value.toUpperCase())}
              placeholder="CAI"
            />
          </label>
        </p>

        <p>
          <label>
            Arrival airport code
            <input
              required
              maxLength={3}
              value={arrivalAirport}
              onChange={(e) => setArrivalAirport(e.target.value.toUpperCase())}
              placeholder="LHR"
            />
          </label>
        </p>

        <p>
          <label>
            Departure date and local time
            <input
              required
              type="datetime-local"
              value={departureAt}
              onChange={(e) => setDepartureAt(e.target.value)}
            />
          </label>
        </p>

        <p>
          <label>
            Arrival date and local time
            <input
              required
              type="datetime-local"
              value={arrivalAt}
              onChange={(e) => setArrivalAt(e.target.value)}
            />
          </label>
        </p>

        <h3>Cabins</h3>

        {cabins.map((cabin, index) => (
          <div
            key={index}
            style={{
              border: '1px solid #ddd',
              borderRadius: '8px',
              padding: '12px',
              marginBottom: '12px',
            }}
          >
            <p>
              <label>
                Cabin class
                <select
                  value={cabin.cabinClass}
                  onChange={(e) =>
                    updateCabin(index, 'cabinClass', e.target.value)
                  }
                >
                  <option value="economy">Economy</option>
                  <option value="premium-economy">Premium Economy</option>
                  <option value="business">Business</option>
                  <option value="first">First</option>
                </select>
              </label>
            </p>

            <p>
              <label>
                Capacity
                <input
                  type="number"
                  min="1"
                  required
                  value={cabin.capacity}
                  onChange={(e) =>
                    updateCabin(index, 'capacity', e.target.value)
                  }
                />
              </label>
            </p>

            <p>
              <label>
                Price per seat (minor units)
                <input
                  type="number"
                  min="1"
                  required
                  value={cabin.priceMinor}
                  onChange={(e) =>
                    updateCabin(index, 'priceMinor', e.target.value)
                  }
                />
              </label>
            </p>

            <p>
              <label>
                Currency
                <input
                  required
                  maxLength={3}
                  value={cabin.currency}
                  onChange={(e) =>
                    updateCabin(index, 'currency', e.target.value.toUpperCase())
                  }
                />
              </label>
            </p>

            <p>
              <label>
                Free bags
                <input
                  type="number"
                  min="0"
                  required
                  value={cabin.freeBags}
                  onChange={(e) =>
                    updateCabin(index, 'freeBags', e.target.value)
                  }
                />
              </label>
            </p>

            <p>
              <label>
                Maximum weight per bag (kg)
                <input
                  type="number"
                  min="0.1"
                  step="0.1"
                  required
                  value={cabin.maxWeightKgPerBag}
                  onChange={(e) =>
                    updateCabin(index, 'maxWeightKgPerBag', e.target.value)
                  }
                />
              </label>
            </p>

            {cabins.length > 1 && (
              <button
                type="button"
                onClick={() =>
                  setCabins(cabins.filter((_, i) => i !== index))
                }
              >
                Remove cabin
              </button>
            )}
          </div>
        ))}

        <button
          type="button"
          onClick={() =>
            setCabins([
              ...cabins,
              {
                cabinClass: 'business',
                capacity: 30,
                priceMinor: 100000,
                currency: cabins[0]?.currency || 'USD',
                freeBags: 2,
                maxWeightKgPerBag: 23,
              },
            ])
          }
        >
          Add cabin
        </button>

        <p>
          <button type="submit" disabled={saving}>
            {saving ? 'Creating...' : 'Create Flight'}
          </button>
        </p>

        {message && <p role="status">{message}</p>}
      </form>
    </section>
  );
}
