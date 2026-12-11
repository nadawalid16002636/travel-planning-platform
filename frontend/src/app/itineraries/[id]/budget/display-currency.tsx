'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { CurrencySelect } from '@/components/itineraries/pickers';
import { api, errorMessage } from '@/lib/api';

/** ITN-18: the display currency is the traveler's profile preference, so it is saved, then the summary reloads. */
export function DisplayCurrency({ current, language }: { current: string; language?: string }) {
  const router = useRouter();
  const [value, setValue] = useState(current);
  const [working, setWorking] = useState(false);
  const [error, setError] = useState('');

  async function change(next: string) {
    setValue(next);
    setError('');
    setWorking(true);
    try {
      await api('/users/me', {
        method: 'PATCH',
        body: JSON.stringify({ preferences: { currency: next, ...(language ? { language } : {}) } }),
      });
      router.refresh();
    } catch (cause) {
      setValue(current);
      setError(errorMessage(cause));
    } finally {
      setWorking(false);
    }
  }

  return (
    <div className="itn-currency">
      <CurrencySelect label={working ? 'Updating…' : 'Show totals in'} value={value} onChange={change} />
      {error && (
        <p className="form-note form-note-error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
