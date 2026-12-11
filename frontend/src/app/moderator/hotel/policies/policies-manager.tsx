
'use client';

import { useState } from 'react';

type CancellationTier = {
  daysBeforeCheckIn: number;
  refundPercent: number;
};

type Policy = {
  checkInTime?: string;
  checkOutTime?: string;
  cancellationTiers?: CancellationTier[];
};

export default function PoliciesManager({
  hotelId,
  initialPolicy,
}: {
  hotelId: string;
  initialPolicy?: Policy;
}) {
  const [checkInTime, setCheckInTime] = useState(
    initialPolicy?.checkInTime || '14:00',
  );
  const [checkOutTime, setCheckOutTime] = useState(
    initialPolicy?.checkOutTime || '12:00',
  );
  const [tiers, setTiers] = useState<CancellationTier[]>(
    initialPolicy?.cancellationTiers || [
      { daysBeforeCheckIn: 7, refundPercent: 100 },
      { daysBeforeCheckIn: 3, refundPercent: 50 },
      { daysBeforeCheckIn: 0, refundPercent: 0 },
    ],
  );
  const [message, setMessage] = useState('');
  const [saving, setSaving] = useState(false);

  function updateTier(
    index: number,
    field: keyof CancellationTier,
    value: number,
  ) {
    setTiers((current) =>
      current.map((tier, i) =>
        i === index ? { ...tier, [field]: value } : tier,
      ),
    );
  }

  function addTier() {
    setTiers((current) => [
      ...current,
      { daysBeforeCheckIn: 1, refundPercent: 0 },
    ]);
  }

  function removeTier(index: number) {
    setTiers((current) => current.filter((_, i) => i !== index));
  }

  async function savePolicies() {
    if (
      tiers.some(
        (tier) =>
          tier.daysBeforeCheckIn < 0 ||
          tier.refundPercent < 0 ||
          tier.refundPercent > 100,
      )
    ) {
      setMessage('Days cannot be negative and refunds must be between 0 and 100%.');
      return;
    }

    setSaving(true);
    setMessage('');

    try {
      const response = await fetch(`/api/hotels/${hotelId}/policies`, {
        method: 'PUT',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          checkInTime,
          checkOutTime,
          cancellationTiers: tiers,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || 'Could not save hotel policies.');
      }

      setMessage('Hotel policies saved successfully.');
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : 'Something went wrong.',
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <section>
      <h2>Check-in and Check-out</h2>

      <label>
        Check-in time
        <input
          type="time"
          value={checkInTime}
          onChange={(e) => setCheckInTime(e.target.value)}
        />
      </label>

      <br />

      <label>
        Check-out time
        <input
          type="time"
          value={checkOutTime}
          onChange={(e) => setCheckOutTime(e.target.value)}
        />
      </label>

      <h2>Cancellation Policy</h2>
      <p>
        Set how much of the booking price is refunded based on how many days
        before check-in the cancellation happens.
      </p>

      {tiers.map((tier, index) => (
        <div key={index}>
          <label>
            Days before check-in
            <input
              type="number"
              min="0"
              value={tier.daysBeforeCheckIn}
              onChange={(e) =>
                updateTier(index, 'daysBeforeCheckIn', Number(e.target.value))
              }
            />
          </label>

          <label>
            Refund percentage
            <input
              type="number"
              min="0"
              max="100"
              value={tier.refundPercent}
              onChange={(e) =>
                updateTier(index, 'refundPercent', Number(e.target.value))
              }
            />
          </label>

          <button type="button" onClick={() => removeTier(index)}>
            Remove
          </button>
        </div>
      ))}

      <button type="button" onClick={addTier}>
        Add Cancellation Rule
      </button>

      <br />
      <br />

      <button type="button" onClick={savePolicies} disabled={saving}>
        {saving ? 'Saving...' : 'Save Policies'}
      </button>

      {message && <p>{message}</p>}
    </section>
  );
}
