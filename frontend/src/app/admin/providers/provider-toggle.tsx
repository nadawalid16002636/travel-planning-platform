'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { api, errorMessage } from '@/lib/api';
import type { ProviderRow } from '../types';

export function ProviderToggle({ provider }: { provider: ProviderRow }) {
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const action = provider.active ? 'deactivate' : 'reactivate';

  async function run() {
    setBusy(true);
    setMessage('');
    try {
      const result = await api<{ notified?: number }>(`/admin/providers/${provider.type}/${provider.id}/${action}`, {
        method: 'PATCH',
      });
      setConfirming(false);
      setMessage(`Done · ${result.notified ?? 0} people notified`);
      router.refresh();
    } catch (cause) {
      setMessage(errorMessage(cause));
    } finally {
      setBusy(false);
    }
  }

  if (confirming) {
    return (
      <div className="stack" style={{ gap: 6 }}>
        <span className="cell-sub">
          {provider.active ? `Hide ${provider.name} from search and stop new bookings?` : `Make ${provider.name} bookable again?`}
        </span>
        <div className="actions-row">
          <button
            className={`button button-small ${provider.active ? 'button-danger' : 'button-dark'}`}
            disabled={busy}
            onClick={run}
          >
            {busy ? 'Working…' : `Confirm ${action}`}
          </button>
          <button className="button-link" onClick={() => setConfirming(false)}>
            Cancel
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="stack" style={{ gap: 4 }}>
      <button className="button button-outline button-small" onClick={() => setConfirming(true)}>
        {provider.active ? 'Deactivate' : 'Reactivate'}
      </button>
      {message && <span className="cell-sub">{message}</span>}
    </div>
  );
}
