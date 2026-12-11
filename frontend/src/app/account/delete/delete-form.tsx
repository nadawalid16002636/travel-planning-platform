'use client';

import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { useAuth } from '@/components/app-shell';
import { api, errorMessage } from '@/lib/api';

export function DeleteForm() {
  const router = useRouter();
  const { signIn } = useAuth();
  const [password, setPassword] = useState('');
  const [confirmed, setConfirmed] = useState(false);
  const [error, setError] = useState('');
  const [working, setWorking] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    if (!confirmed) return setError('Please confirm that you understand this cannot be undone.');
    setWorking(true);
    try {
      await api('/users/me', { method: 'DELETE', body: JSON.stringify({ password }) });
      signIn(null); // the backend has already ended the session
      router.replace('/?account=deleted');
      router.refresh();
    } catch (cause) {
      setError(errorMessage(cause));
    } finally {
      setWorking(false);
    }
  }

  return (
    <form className="panel danger-panel stack" onSubmit={submit}>
      <div>
        <h2>Delete account</h2>
        <p className="panel-lead">
          Your account is deactivated and you are signed out. Your reviews, posts and comments stay on the platform
          under the name “Deleted user”. You cannot delete your account while you have upcoming confirmed bookings —
          cancel them first.
        </p>
      </div>
      <label className="control-label">
        Confirm with your password
        <input
          className="text-input"
          type="password"
          required
          autoComplete="current-password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
        />
      </label>
      <label className="check-line">
        <input type="checkbox" checked={confirmed} onChange={(event) => setConfirmed(event.target.checked)} />
        <span>I understand that this cannot be undone.</span>
      </label>
      {error && (
        <p className="form-note form-note-error" role="alert">
          {error}
        </p>
      )}
      <div className="actions-row">
        <button className="button button-danger" disabled={working}>
          {working ? 'Deleting…' : 'Delete my account'}
        </button>
      </div>
    </form>
  );
}
