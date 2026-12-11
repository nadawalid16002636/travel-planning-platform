'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { api, errorMessage } from '@/lib/api';
import { ROLE } from '@/lib/roles';
import type { Account } from '../types';

/** Row actions. Each one is confirmed first and checked again by the backend. */
export function AccountActions({ account }: { account: Account }) {
  const router = useRouter();
  const [mode, setMode] = useState<'idle' | 'suspend' | 'reset'>('idle');
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [temporaryPassword, setTemporaryPassword] = useState('');

  if (account.role === ROLE.ADMIN) return <span className="cell-sub">Administrator</span>;

  async function run(action: () => Promise<unknown>) {
    setBusy(true);
    setError('');
    try {
      await action();
      setMode('idle');
      setReason('');
      router.refresh();
    } catch (cause) {
      setError(errorMessage(cause));
    } finally {
      setBusy(false);
    }
  }

  const suspend = () =>
    run(() =>
      api(`/admin/accounts/${account.id}/suspend`, {
        method: 'PATCH',
        body: JSON.stringify(reason.trim() ? { reason: reason.trim() } : {}),
      }),
    );
  const reactivate = () => run(() => api(`/admin/accounts/${account.id}/reactivate`, { method: 'PATCH' }));
  const resetPassword = () =>
    run(async () => {
      const result = await api<{ temporaryPassword: string }>(`/admin/users/${account.id}/reset-password`, {
        method: 'POST',
      });
      setTemporaryPassword(result.temporaryPassword);
    });

  if (temporaryPassword) {
    return (
      <div>
        <span className="cell-sub">Temporary password — give it to the user privately. It is shown once.</span>
        <span className="temp-password">{temporaryPassword}</span>
        <div>
          <button className="button-link" onClick={() => setTemporaryPassword('')}>
            Done
          </button>
        </div>
      </div>
    );
  }

  if (mode === 'suspend') {
    return (
      <div className="stack" style={{ gap: 6, minWidth: 210 }}>
        <input
          className="text-input"
          placeholder="Reason (optional, sent to the user)"
          maxLength={500}
          value={reason}
          onChange={(event) => setReason(event.target.value)}
        />
        <div className="actions-row">
          <button className="button button-danger button-small" disabled={busy} onClick={suspend}>
            {busy ? 'Suspending…' : 'Confirm suspend'}
          </button>
          <button className="button-link" onClick={() => setMode('idle')}>
            Cancel
          </button>
        </div>
        {error && <span className="form-note form-note-error">{error}</span>}
      </div>
    );
  }

  if (mode === 'reset') {
    return (
      <div className="stack" style={{ gap: 6, minWidth: 210 }}>
        <span className="cell-sub">Reset the password and sign the user out everywhere?</span>
        <div className="actions-row">
          <button className="button button-dark button-small" disabled={busy} onClick={resetPassword}>
            {busy ? 'Resetting…' : 'Confirm reset'}
          </button>
          <button className="button-link" onClick={() => setMode('idle')}>
            Cancel
          </button>
        </div>
        {error && <span className="form-note form-note-error">{error}</span>}
      </div>
    );
  }

  return (
    <div className="stack" style={{ gap: 6 }}>
      <div className="actions-row">
        {account.status === 'active' && (
          <button className="button button-outline button-small" onClick={() => setMode('suspend')}>
            Suspend
          </button>
        )}
        {account.status === 'suspended' && (
          <button className="button button-outline button-small" disabled={busy} onClick={reactivate}>
            {busy ? 'Reactivating…' : 'Reactivate'}
          </button>
        )}
        {account.status !== 'deactivated' && (
          <button className="button-link" onClick={() => setMode('reset')}>
            Reset password
          </button>
        )}
      </div>
      {error && <span className="form-note form-note-error">{error}</span>}
    </div>
  );
}
