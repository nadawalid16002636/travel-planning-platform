
'use client';

import { useEffect, useState } from 'react';

type BaggagePolicy = {
  checkedBaggageKg: number;
  cabinBaggageKg: number;
  extraBagPriceMinor: number;
  maxExtraBagsPerPassenger: number;
  currency: string;
};

type CancellationTier = {
  daysBeforeDeparture: number;
  refundPercent: number;
};

type Airline = {
  baggagePolicy?: BaggagePolicy;
  cancellationPolicy?: {
    tiers: CancellationTier[];
  };
};

export default function AirlinePoliciesPage() {
  const [airlineId, setAirlineId] = useState('');
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState('');

  const [baggage, setBaggage] = useState<BaggagePolicy>({
    checkedBaggageKg: 23,
    cabinBaggageKg: 7,
    extraBagPriceMinor: 1000,
    maxExtraBagsPerPassenger: 2,
    currency: 'USD',
  });

  const [tiers, setTiers] = useState<CancellationTier[]>([]);

  useEffect(() => {
    async function loadPolicies() {
      try {
        const userResponse = await fetch('/api/auth/me', {
          credentials: 'include',
        });

        if (!userResponse.ok) throw new Error('Could not load your account.');

        const user = await userResponse.json();
        if (!user.providerId) throw new Error('No airline is assigned.');

        setAirlineId(user.providerId);

        const airlineResponse = await fetch(
          `/api/airlines/${user.providerId}`,
          { credentials: 'include' },
        );

        if (!airlineResponse.ok) {
          throw new Error('Could not load airline policies.');
        }

        const airline: Airline = await airlineResponse.json();

        if (airline.baggagePolicy) {
          setBaggage(airline.baggagePolicy);
        }

        if (airline.cancellationPolicy?.tiers) {
          setTiers(airline.cancellationPolicy.tiers);
        }
      } catch (error) {
        setMessage(
          error instanceof Error ? error.message : 'Something went wrong.',
        );
      } finally {
        setLoading(false);
      }
    }

    loadPolicies();
  }, []);

  async function savePolicy(endpoint: string, body: unknown) {
    try {
      setMessage('Saving...');

      const response = await fetch(endpoint, {
        method: 'PUT',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });

      if (!response.ok) {
        const error = await response.json().catch(() => null);
        throw new Error(error?.message || 'Could not save policy.');
      }

      setMessage('Policy saved successfully.');
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : 'Something went wrong.',
      );
    }
  }

  if (loading) return <p>Loading policies...</p>;

  if (!airlineId) {
    return (
      <section>
        <h1>Airline Policies</h1>
        <p role="alert">{message || 'Airline information unavailable.'}</p>
      </section>
    );
  }

  return (
    <section>
      <h1>Airline Policies</h1>
      <p>Manage baggage and cancellation policies for your airline.</p>

      {message && <p role="status">{message}</p>}

      <h2>Baggage Policy</h2>

      <form
        onSubmit={(event) => {
          event.preventDefault();
          savePolicy(
            `/api/airlines/${airlineId}/baggage-policy`,
            baggage,
          );
        }}
      >
        {(
          [
            ['checkedBaggageKg', 'Checked baggage (kg)'],
            ['cabinBaggageKg', 'Cabin baggage (kg)'],
            ['extraBagPriceMinor', 'Extra bag price (minor units)'],
            ['maxExtraBagsPerPassenger', 'Maximum extra bags per passenger'],
          ] as const
        ).map(([key, label]) => (
          <p key={key}>
            <label>
              {label}
              <input
                type="number"
                min={key === 'extraBagPriceMinor' ? 1 : 0}
                value={baggage[key]}
                onChange={(event) =>
                  setBaggage({
                    ...baggage,
                    [key]: Number(event.target.value),
                  })
                }
                required
              />
            </label>
          </p>
        ))}

        <p>
          <label>
            Currency
            <input
              value={baggage.currency}
              maxLength={3}
              onChange={(event) =>
                setBaggage({
                  ...baggage,
                  currency: event.target.value.toUpperCase(),
                })
              }
              required
            />
          </label>
        </p>

        <button type="submit">Save Baggage Policy</button>
      </form>

      <hr />

      <h2>Cancellation Policy</h2>

      {tiers.map((tier, index) => (
        <div key={index}>
          <p>
            <label>
              Days before departure
              <input
                type="number"
                min="0"
                value={tier.daysBeforeDeparture}
                onChange={(event) =>
                  setTiers(
                    tiers.map((item, i) =>
                      i === index
                        ? { ...item, daysBeforeDeparture: Number(event.target.value) }
                        : item,
                    ),
                  )
                }
                required
              />
            </label>
          </p>

          <p>
            <label>
              Refund percentage
              <input
                type="number"
                min="0"
                max="100"
                value={tier.refundPercent}
                onChange={(event) =>
                  setTiers(
                    tiers.map((item, i) =>
                      i === index
                        ? { ...item, refundPercent: Number(event.target.value) }
                        : item,
                    ),
                  )
                }
                required
              />
            </label>
          </p>

          <button
            type="button"
            onClick={() =>
              setTiers(tiers.filter((_, i) => i !== index))
            }
          >
            Remove tier
          </button>
        </div>
      ))}

      <button
        type="button"
        onClick={() =>
          setTiers([
            ...tiers,
            { daysBeforeDeparture: 0, refundPercent: 0 },
          ])
        }
      >
        Add cancellation tier
      </button>

      <p>
        <button
          type="button"
          onClick={() =>
            savePolicy(
              `/api/airlines/${airlineId}/cancellation-policy`,
              { tiers },
            )
          }
        >
          Save Cancellation Policy
        </button>
      </p>
    </section>
  );
}
